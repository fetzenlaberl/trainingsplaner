-- Online tip game ("🌐 Online-Tippspiel") for the Trainingsplaner.
-- Paste this whole file once into the Supabase SQL Editor and press "Run".
-- Running it again is safe: it only (re)creates what is missing and replaces the functions.
--
-- Nobody reads or writes the tables directly: Row Level Security is on without any policy,
-- and the app only calls the functions below. The game master proves itself with a secret
-- key (kept in the app), a fellow player with a device token from tip_join (name + 4-digit PIN).
-- Only hashes of keys, tokens and PINs are stored.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.tip_games (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  owner_hash text not null,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tip_matches (
  game_id uuid not null references public.tip_games on delete cascade,
  match_id text not null,
  day_id text not null,
  kickoff timestamptz,
  primary key (game_id, match_id)
);

create table if not exists public.tip_members (
  game_id uuid not null references public.tip_games on delete cascade,
  player_id text not null,
  name text not null,
  pin_hash text not null,
  failed int not null default 0,
  locked_until timestamptz,
  joined_at timestamptz not null default now(),
  primary key (game_id, player_id)
);
create unique index if not exists tip_members_name on public.tip_members (game_id, lower(name));

create table if not exists public.tip_sessions (
  token_hash text primary key,
  game_id uuid not null,
  player_id text not null,
  created_at timestamptz not null default now(),
  foreign key (game_id, player_id) references public.tip_members on delete cascade
);

-- A tip with home/away null is a deleted tip (so the game master also sees deletions).
create table if not exists public.tip_tips (
  game_id uuid not null references public.tip_games on delete cascade,
  match_id text not null,
  player_id text not null,
  home smallint check (home between 0 and 99),
  away smallint check (away between 0 and 99),
  updated_at timestamptz not null default now(),
  primary key (game_id, match_id, player_id)
);
create index if not exists tip_tips_updated on public.tip_tips (game_id, updated_at);

-- match_id null = joker taken back
create table if not exists public.tip_jokers (
  game_id uuid not null references public.tip_games on delete cascade,
  day_id text not null,
  player_id text not null,
  match_id text,
  updated_at timestamptz not null default now(),
  primary key (game_id, day_id, player_id)
);

alter table public.tip_games enable row level security;
alter table public.tip_matches enable row level security;
alter table public.tip_members enable row level security;
alter table public.tip_sessions enable row level security;
alter table public.tip_tips enable row level security;
alter table public.tip_jokers enable row level security;
revoke all on public.tip_games, public.tip_matches, public.tip_members, public.tip_sessions, public.tip_tips, public.tip_jokers from public, anon, authenticated;

-- ------------------------------------------------------------------ helpers (not callable from the app)

create or replace function public.tip_hash(p text) returns text
language sql immutable set search_path = '' as $$
  select encode(extensions.digest(p, 'sha256'), 'hex')
$$;

create or replace function public.tip_secret() returns text
language sql volatile set search_path = '' as $$
  select translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/=', '-_')
$$;

/** Kick-off in Vienna time from "YYYY-MM-DD" and "HH:MM" (no time = start of the day). */
create or replace function public.tip_kickoff(p_date text, p_time text) returns timestamptz
language sql immutable set search_path = '' as $$
  select case when p_date ~ '^\d{4}-\d{2}-\d{2}$'
    then ((p_date || ' ' || case when p_time ~ '^\d{2}:\d{2}$' then p_time else '00:00' end)::timestamp at time zone 'Europe/Vienna')
  end
$$;

create or replace function public.tip_is_owner(p_game uuid, p_key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.tip_games g where g.id = p_game and g.owner_hash = public.tip_hash(coalesce(p_key, '')))
$$;

/** Player id of a device token, null when unknown. */
create or replace function public.tip_player(p_game uuid, p_token text) returns text
language sql stable security definer set search_path = '' as $$
  select s.player_id from public.tip_sessions s where s.game_id = p_game and s.token_hash = public.tip_hash(coalesce(p_token, ''))
$$;

-- ------------------------------------------------------------------ game master

/**
 * Puts a tip game online or updates it. Without p_game a new online game is created and the
 * answer carries the secret key (only this once). p_data: name, season, rules, teams, days, players, jokerOn.
 */
create or replace function public.tip_publish(p_data jsonb, p_game uuid default null, p_key text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_id uuid := p_game;
  v_code text;
  v_key text;
  v_alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if jsonb_typeof(p_data) <> 'object' or jsonb_typeof(p_data -> 'days') <> 'array' then
    return jsonb_build_object('error', 'data');
  end if;
  if octet_length(p_data::text) > 400000 then
    return jsonb_build_object('error', 'size');
  end if;
  if v_id is null then
    v_key := public.tip_secret();
    loop
      select string_agg(substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1), '') into v_code from generate_series(1, 6);
      exit when not exists (select 1 from public.tip_games where code = v_code);
    end loop;
    insert into public.tip_games (code, owner_hash, data) values (v_code, public.tip_hash(v_key), p_data) returning id into v_id;
  else
    if not public.tip_is_owner(v_id, p_key) then
      return jsonb_build_object('error', 'owner');
    end if;
    update public.tip_games set data = p_data, updated_at = now() where id = v_id returning code into v_code;
  end if;
  delete from public.tip_matches where game_id = v_id;
  insert into public.tip_matches (game_id, match_id, day_id, kickoff)
    select distinct on (m ->> 'id') v_id, m ->> 'id', d ->> 'id', public.tip_kickoff(m ->> 'date', m ->> 'time')
    from jsonb_array_elements(p_data -> 'days') d, jsonb_array_elements(d -> 'matches') m
    where jsonb_typeof(d) = 'object' and jsonb_typeof(m) = 'object' and m ->> 'id' is not null and d ->> 'id' is not null
    limit 5000;
  return jsonb_build_object('id', v_id, 'code', v_code) || case when v_key is null then '{}'::jsonb else jsonb_build_object('key', v_key) end;
end
$$;

/** Members and the tips/jokers changed since p_since (all with null). "now" is the next p_since. */
create or replace function public.tip_owner_pull(p_game uuid, p_key text, p_since timestamptz default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.tip_is_owner(p_game, p_key) then
    return jsonb_build_object('error', 'owner');
  end if;
  return jsonb_build_object(
    'now', now(),
    'members', coalesce((select jsonb_agg(jsonb_build_object('p', player_id, 'n', name) order by joined_at) from public.tip_members where game_id = p_game), '[]'),
    'tips', coalesce((select jsonb_agg(jsonb_build_object('m', match_id, 'p', player_id, 'h', home, 'a', away)) from public.tip_tips
                      where game_id = p_game and (p_since is null or updated_at >= p_since)), '[]'),
    'jokers', coalesce((select jsonb_agg(jsonb_build_object('d', day_id, 'p', player_id, 'm', match_id)) from public.tip_jokers
                        where game_id = p_game and (p_since is null or updated_at >= p_since)), '[]'));
end
$$;

/** Forgotten PIN: removes the member's PIN and sign-ins; the player joins again with the same name and a new PIN (tips stay). */
create or replace function public.tip_owner_reset(p_game uuid, p_key text, p_player text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.tip_is_owner(p_game, p_key) then
    return jsonb_build_object('error', 'owner');
  end if;
  delete from public.tip_members where game_id = p_game and player_id = p_player;
  return jsonb_build_object('ok', found);
end
$$;

/** Takes the game offline: everything on the server is deleted. */
create or replace function public.tip_unpublish(p_game uuid, p_key text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.tip_is_owner(p_game, p_key) then
    return jsonb_build_object('error', 'owner');
  end if;
  delete from public.tip_games where id = p_game;
  return jsonb_build_object('ok', true);
end
$$;

-- ------------------------------------------------------------------ fellow players

/**
 * Join with the code, a name and a 4-digit PIN. A new name becomes a new member (or takes over a
 * player of the same name the game master has entered); a known name needs its PIN (new phone).
 * After 5 wrong PINs the name is locked for 15 minutes. Answers a device token.
 */
create or replace function public.tip_join(p_code text, p_name text, p_pin text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_game public.tip_games;
  v_name text := left(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 40);
  v_member public.tip_members;
  v_player text;
  v_claimed text;
  v_token text := public.tip_secret();
begin
  select * into v_game from public.tip_games where code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if v_game.id is null then
    return jsonb_build_object('error', 'code');
  end if;
  if v_name = '' then
    return jsonb_build_object('error', 'name');
  end if;
  if coalesce(p_pin, '') !~ '^\d{4}$' then
    return jsonb_build_object('error', 'pin-format');
  end if;
  select * into v_member from public.tip_members where game_id = v_game.id and lower(name) = lower(v_name) for update;
  if v_member.player_id is not null then
    if v_member.locked_until is not null and v_member.locked_until > now() then
      return jsonb_build_object('error', 'locked', 'until', v_member.locked_until);
    end if;
    if v_member.pin_hash <> extensions.crypt(p_pin, v_member.pin_hash) then
      update public.tip_members set failed = failed + 1, locked_until = case when failed + 1 >= 5 then now() + interval '15 minutes' end
        where game_id = v_game.id and player_id = v_member.player_id;
      return jsonb_build_object('error', 'pin', 'left', greatest(0, 4 - v_member.failed));
    end if;
    update public.tip_members set failed = 0, locked_until = null where game_id = v_game.id and player_id = v_member.player_id;
    v_player := v_member.player_id;
    v_name := v_member.name;
  else
    if (select count(*) from public.tip_members where game_id = v_game.id) >= 200 then
      return jsonb_build_object('error', 'full');
    end if;
    -- a player of that name the game master has entered and nobody has claimed yet
    select p ->> 'id', left(btrim(p ->> 'name'), 40) into v_player, v_claimed from jsonb_array_elements(case when jsonb_typeof(v_game.data -> 'players') = 'array' then v_game.data -> 'players' else '[]' end) p
      where lower(btrim(p ->> 'name')) = lower(v_name)
        and not exists (select 1 from public.tip_members x where x.game_id = v_game.id and x.player_id = p ->> 'id')
      limit 1;
    v_name := coalesce(nullif(v_claimed, ''), v_name);
    v_player := coalesce(v_player, 'on' || substr(md5(random()::text || clock_timestamp()::text), 1, 12));
    insert into public.tip_members (game_id, player_id, name, pin_hash) values (v_game.id, v_player, v_name, extensions.crypt(p_pin, extensions.gen_salt('bf')));
  end if;
  insert into public.tip_sessions (token_hash, game_id, player_id) values (public.tip_hash(v_token), v_game.id, v_player);
  return jsonb_build_object('game', v_game.id, 'code', v_game.code, 'player', v_player, 'name', v_name, 'token', v_token);
end
$$;

/** What a fellow player sees: the game (without other players' tips), the own tips and jokers. */
/**
 * The tip game as fellow players see it: the expert's tips ("expert" → "tips") only for matches that
 * have kicked off or have a result, so nobody can copy them.
 */
create or replace function public.tip_member_data(p_game uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when jsonb_typeof(g.data -> 'expert' -> 'tips') = 'object' then
    jsonb_set(g.data, '{expert,tips}', coalesce((
      select jsonb_object_agg(e.key, e.value) from jsonb_each(g.data -> 'expert' -> 'tips') e
      where exists (select 1 from public.tip_matches tm where tm.game_id = g.id and tm.match_id = e.key and tm.kickoff <= now())
         or exists (select 1 from jsonb_array_elements(g.data -> 'days') d, jsonb_array_elements(d -> 'matches') m
                    where m ->> 'id' = e.key and jsonb_typeof(m -> 'result') = 'object')), '{}'))
  else g.data end
  from public.tip_games g where g.id = p_game
$$;

create or replace function public.tip_member_state(p_game uuid, p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_player text := public.tip_player(p_game, p_token);
begin
  if v_player is null then
    return jsonb_build_object('error', 'token');
  end if;
  return jsonb_build_object(
    'now', now(),
    'player', v_player,
    'name', (select name from public.tip_members where game_id = p_game and player_id = v_player),
    'data', public.tip_member_data(p_game),
    'tips', coalesce((select jsonb_agg(jsonb_build_object('m', match_id, 'h', home, 'a', away)) from public.tip_tips
                      where game_id = p_game and player_id = v_player and home is not null), '[]'),
    'jokers', coalesce((select jsonb_object_agg(day_id, match_id) from public.tip_jokers
                        where game_id = p_game and player_id = v_player and match_id is not null), '{}'));
end
$$;

/**
 * The tips of the other fellow players for matches that have kicked off (not before: nobody can copy).
 * Only tips of players who joined online; the game master's own entries are not on the server.
 */
create or replace function public.tip_match_tips(p_game uuid, p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if public.tip_player(p_game, p_token) is null then
    return jsonb_build_object('error', 'token');
  end if;
  return jsonb_build_object('tips', coalesce((
    select jsonb_agg(jsonb_build_object('m', t.match_id, 'p', t.player_id, 'n', mem.name, 'h', t.home, 'a', t.away))
    from public.tip_tips t
    join public.tip_matches tm on tm.game_id = t.game_id and tm.match_id = t.match_id
    join public.tip_members mem on mem.game_id = t.game_id and mem.player_id = t.player_id
    where t.game_id = p_game and t.home is not null and t.away is not null
      and tm.kickoff is not null and tm.kickoff <= now()), '[]'));
end
$$;

/**
 * Saves own tips: p_tips = [{"m": match id, "h": 2, "a": 1}] (h/a null = delete),
 * p_jokers = {"day id": "match id" or null}. Matches that have started are refused and listed in "late".
 */
create or replace function public.tip_save(p_game uuid, p_token text, p_tips jsonb default '[]', p_jokers jsonb default '{}') returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_player text := public.tip_player(p_game, p_token);
  v_late text[] := '{}';
  v_saved int := 0;
  t jsonb;
  j record;
  v_match public.tip_matches;
  v_old text;
  v_h int;
  v_a int;
begin
  if v_player is null then
    return jsonb_build_object('error', 'token');
  end if;
  for t in select * from jsonb_array_elements(case when jsonb_typeof(p_tips) = 'array' then p_tips else '[]' end) limit 200 loop
    select * into v_match from public.tip_matches where game_id = p_game and match_id = t ->> 'm';
    if v_match.match_id is null then continue; end if;
    if v_match.kickoff is not null and v_match.kickoff <= now() then
      v_late := v_late || v_match.match_id;
      continue;
    end if;
    v_h := case when jsonb_typeof(t -> 'h') = 'number' then (t ->> 'h')::numeric::int end;
    v_a := case when jsonb_typeof(t -> 'a') = 'number' then (t ->> 'a')::numeric::int end;
    if v_h is null or v_a is null or v_h not between 0 and 99 or v_a not between 0 and 99 then
      v_h := null; v_a := null;
    end if;
    insert into public.tip_tips (game_id, match_id, player_id, home, away) values (p_game, v_match.match_id, v_player, v_h, v_a)
      on conflict (game_id, match_id, player_id) do update set home = excluded.home, away = excluded.away, updated_at = now();
    v_saved := v_saved + 1;
  end loop;
  if jsonb_typeof(p_jokers) = 'object' and coalesce((select data -> 'jokerOn' = 'true' from public.tip_games where id = p_game), false) then
    for j in select key, value from jsonb_each(p_jokers) loop
      select match_id into v_old from public.tip_jokers where game_id = p_game and day_id = j.key and player_id = v_player;
      -- the joker can only move while both the old and the new match have not started
      if v_old is not null and exists (select 1 from public.tip_matches where game_id = p_game and match_id = v_old and kickoff <= now()) then
        v_late := v_late || v_old;
        continue;
      end if;
      if jsonb_typeof(j.value) = 'string' then
        select * into v_match from public.tip_matches where game_id = p_game and match_id = j.value #>> '{}' and day_id = j.key;
        if v_match.match_id is null then continue; end if;
        if v_match.kickoff is not null and v_match.kickoff <= now() then
          v_late := v_late || v_match.match_id;
          continue;
        end if;
      end if;
      insert into public.tip_jokers (game_id, day_id, player_id, match_id) values (p_game, j.key, v_player, case when jsonb_typeof(j.value) = 'string' then j.value #>> '{}' end)
        on conflict (game_id, day_id, player_id) do update set match_id = excluded.match_id, updated_at = now();
    end loop;
  end if;
  return jsonb_build_object('saved', v_saved, 'late', to_jsonb(v_late));
end
$$;

/** Keeps the free project awake (called by the publishing workflow every 3 hours). */
create or replace function public.tip_ping() returns text
language sql stable set search_path = '' as $$ select 'ok'::text $$;

/** What this server version can do; the app only sends the expert's tips when "expert" is true. */
create or replace function public.tip_features() returns jsonb
language sql stable set search_path = '' as $$ select '{"expert": true}'::jsonb $$;

-- ------------------------------------------------------------------ who may call what

revoke execute on function public.tip_hash(text), public.tip_secret(), public.tip_kickoff(text, text), public.tip_is_owner(uuid, text), public.tip_player(uuid, text), public.tip_member_data(uuid),
  public.tip_publish(jsonb, uuid, text), public.tip_owner_pull(uuid, text, timestamptz), public.tip_unpublish(uuid, text), public.tip_owner_reset(uuid, text, text),
  public.tip_join(text, text, text), public.tip_member_state(uuid, text), public.tip_match_tips(uuid, text), public.tip_save(uuid, text, jsonb, jsonb), public.tip_ping(), public.tip_features()
  from public, anon, authenticated;
grant execute on function public.tip_publish(jsonb, uuid, text), public.tip_owner_pull(uuid, text, timestamptz), public.tip_unpublish(uuid, text), public.tip_owner_reset(uuid, text, text),
  public.tip_join(text, text, text), public.tip_member_state(uuid, text), public.tip_match_tips(uuid, text), public.tip_save(uuid, text, jsonb, jsonb), public.tip_ping(), public.tip_features()
  to anon, authenticated;

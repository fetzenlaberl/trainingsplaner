-- Expert tip link for the online tip game.
-- Run tippspiel.sql first.
-- Paste this whole file once into the Supabase SQL Editor, press Run.
-- Running it again is safe.
--
-- The game master makes a link just for the expert. The expert opens
-- it on the phone without any sign-in, types a name and the tips and
-- sends them once. The tips are kept here until the game master's app
-- fetches them and makes them the expert tips of the round.
--
-- Nobody reads or writes the tables directly (RLS on, no policy).
-- Only the hash of the link token is stored.

create table if not exists public.tip_expert_links (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.tip_games on delete cascade,
  token_hash text not null unique,
  -- null = all matches that have not started, else one match day
  day_id text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  expert_name text
);
create index if not exists tip_expert_links_game
  on public.tip_expert_links (game_id, created_at);

-- Tips sent by the expert, one per match (a newer link overwrites).
create table if not exists public.tip_expert_tips (
  game_id uuid not null references public.tip_games on delete cascade,
  match_id text not null,
  home smallint not null check (home between 0 and 99),
  away smallint not null check (away between 0 and 99),
  name text not null,
  updated_at timestamptz not null default now(),
  primary key (game_id, match_id)
);
create index if not exists tip_expert_tips_updated
  on public.tip_expert_tips (game_id, updated_at);

alter table public.tip_expert_links enable row level security;
alter table public.tip_expert_tips enable row level security;
revoke all on public.tip_expert_links, public.tip_expert_tips
  from public, anon, authenticated;

-- ---------------------------------------- helpers (not callable)

-- Link row of a token (null fields when unknown).
create or replace function public.tip_expert_find(p_token text)
returns public.tip_expert_links
language sql stable security definer set search_path = '' as $$
  select l.* from public.tip_expert_links l
  where l.token_hash = public.tip_hash(coalesce(p_token, ''))
$$;

-- Does the link still have a match that has not started?
create or replace function public.tip_expert_open_match(p_link public.tip_expert_links)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.tip_matches m
    where m.game_id = p_link.game_id
      and (p_link.day_id is null or m.day_id = p_link.day_id)
      and (m.kickoff is null or m.kickoff > now()))
$$;

-- ---------------------------------------- game master

-- Tells the app that this server knows the expert link.
create or replace function public.tip_expert_link_ok() returns text
language sql stable set search_path = '' as $$ select 'ok'::text $$;

-- New link. The token is only in this answer, never again.
create or replace function public.tip_expert_link_create(
  p_game uuid, p_key text, p_day text default null, p_days int default 5)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_token text := public.tip_secret();
  v_id uuid;
  v_exp timestamptz;
begin
  if not public.tip_is_owner(p_game, p_key) then
    return jsonb_build_object('error', 'owner');
  end if;
  if (select count(*) from public.tip_expert_links
      where game_id = p_game and used_at is null
        and expires_at > now()) >= 20 then
    return jsonb_build_object('error', 'link-limit');
  end if;
  v_exp := now() + make_interval(days => greatest(1, least(coalesce(p_days, 5), 14)));
  insert into public.tip_expert_links (game_id, token_hash, day_id, expires_at)
    values (p_game, public.tip_hash(v_token), nullif(p_day, ''), v_exp)
    returning id into v_id;
  return jsonb_build_object('id', v_id, 'token', v_token, 'expires', v_exp);
end
$$;

-- The latest links with their state.
create or replace function public.tip_expert_link_list(p_game uuid, p_key text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.tip_is_owner(p_game, p_key) then
    return jsonb_build_object('error', 'owner');
  end if;
  return jsonb_build_object('links', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', l.id, 'day', l.day_id, 'created', l.created_at,
      'expires', l.expires_at, 'used', l.used_at, 'name', l.expert_name)
      order by l.created_at desc)
    from (select * from public.tip_expert_links
          where game_id = p_game order by created_at desc limit 20) l
  ), '[]'));
end
$$;

-- Withdraws a link (an unused one stops working at once).
create or replace function public.tip_expert_link_revoke(
  p_game uuid, p_key text, p_id uuid)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.tip_is_owner(p_game, p_key) then
    return jsonb_build_object('error', 'owner');
  end if;
  delete from public.tip_expert_links where game_id = p_game and id = p_id;
  return jsonb_build_object('ok', found);
end
$$;

-- Expert tips sent since p_since (all with null), each with the name
-- of the expert who sent it (n): a different expert each week.
create or replace function public.tip_expert_pull(
  p_game uuid, p_key text, p_since timestamptz default null)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.tip_is_owner(p_game, p_key) then
    return jsonb_build_object('error', 'owner');
  end if;
  return jsonb_build_object(
    'name', (select t.name from public.tip_expert_tips t
             where t.game_id = p_game
               and (p_since is null or t.updated_at >= p_since)
             order by t.updated_at desc limit 1),
    'tips', coalesce((
      select jsonb_agg(jsonb_build_object(
        'm', match_id, 'h', home, 'a', away, 'n', name))
      from public.tip_expert_tips
      where game_id = p_game
        and (p_since is null or updated_at >= p_since)), '[]'));
end
$$;

-- ---------------------------------------- the expert

-- Opens the link: the round without tips, ranking and expert tips.
-- Errors: link (unknown), used, expired.
create or replace function public.tip_expert_open(p_token text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  l public.tip_expert_links := public.tip_expert_find(p_token);
  v_data jsonb;
begin
  if l.id is null then
    return jsonb_build_object('error', 'link');
  end if;
  if l.used_at is not null then
    return jsonb_build_object('error', 'used');
  end if;
  if l.expires_at <= now() or not public.tip_expert_open_match(l) then
    return jsonb_build_object('error', 'expired');
  end if;
  select g.data - 'expert' - 'standings' - 'players' into v_data
    from public.tip_games g where g.id = l.game_id;
  return jsonb_build_object(
    'now', now(), 'game', l.game_id, 'day', l.day_id,
    'expires', l.expires_at, 'data', v_data);
end
$$;

-- Sends the tips once: p_tips = [{"m": match id, "h": 2, "a": 1}].
-- Matches that have started or are outside the link are listed in
-- "late". Without any valid tip the link stays open (error none).
create or replace function public.tip_expert_submit(
  p_token text, p_name text, p_tips jsonb default '[]')
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  l public.tip_expert_links;
  v_name text := left(btrim(regexp_replace(
    coalesce(p_name, ''), '[[:cntrl:]]', '', 'g')), 40);
  v_late text[] := '{}';
  v_saved int := 0;
  v_ok jsonb := '[]';
  t jsonb;
  v_match public.tip_matches;
  v_h int;
  v_a int;
begin
  select * into l from public.tip_expert_links
    where token_hash = public.tip_hash(coalesce(p_token, '')) for update;
  if l.id is null then
    return jsonb_build_object('error', 'link');
  end if;
  if l.used_at is not null then
    return jsonb_build_object('error', 'used');
  end if;
  if l.expires_at <= now() then
    return jsonb_build_object('error', 'expired');
  end if;
  if v_name = '' then
    return jsonb_build_object('error', 'name');
  end if;
  for t in select * from jsonb_array_elements(
      case when jsonb_typeof(p_tips) = 'array' then p_tips else '[]' end)
      limit 200 loop
    select * into v_match from public.tip_matches
      where game_id = l.game_id and match_id = t ->> 'm'
        and (l.day_id is null or day_id = l.day_id);
    if v_match.match_id is null then continue; end if;
    if v_match.kickoff is not null and v_match.kickoff <= now() then
      v_late := v_late || v_match.match_id;
      continue;
    end if;
    v_h := case when jsonb_typeof(t -> 'h') = 'number'
                then (t ->> 'h')::numeric::int end;
    v_a := case when jsonb_typeof(t -> 'a') = 'number'
                then (t ->> 'a')::numeric::int end;
    if v_h is null or v_a is null
       or v_h not between 0 and 99 or v_a not between 0 and 99 then
      continue;
    end if;
    v_ok := v_ok || jsonb_build_object(
      'm', v_match.match_id, 'h', v_h, 'a', v_a);
  end loop;
  if jsonb_array_length(v_ok) = 0 then
    return jsonb_build_object('error', 'none', 'late', to_jsonb(v_late));
  end if;
  for t in select * from jsonb_array_elements(v_ok) loop
    insert into public.tip_expert_tips
      (game_id, match_id, home, away, name)
      values (l.game_id, t ->> 'm', (t ->> 'h')::int,
              (t ->> 'a')::int, v_name)
      on conflict (game_id, match_id) do update
        set home = excluded.home, away = excluded.away,
            name = excluded.name, updated_at = now();
    v_saved := v_saved + 1;
  end loop;
  update public.tip_expert_links
    set used_at = now(), expert_name = v_name where id = l.id;
  return jsonb_build_object('saved', v_saved, 'late', to_jsonb(v_late));
end
$$;

-- ---------------------------------------- what the players see

-- Replaces tip_member_data of tippspiel.sql. (Run this file again
-- after running tippspiel.sql again.) The expert tips and names sent over a
-- link are laid over the published expert data as long as the game
-- master's app has not fetched them (sent after the last publish).
-- So the players see them from kick-off without the app being open.
-- Expert tips stay hidden until kick-off or a result, as before.
create or replace function public.tip_member_data(p_game uuid)
returns jsonb
language sql stable security definer set search_path = '' as $$
  with g as (
    select id, updated_at, data from public.tip_games where id = p_game),
  m as (
    select g.id, g.data,
      coalesce(g.data -> 'expert' -> 'tips', '{}'::jsonb)
      || coalesce((
        select jsonb_object_agg(t.match_id,
          jsonb_build_object('home', t.home, 'away', t.away))
        from public.tip_expert_tips t
        where t.game_id = g.id and t.updated_at > g.updated_at),
        '{}'::jsonb) as tips,
      coalesce(g.data -> 'expert' -> 'days', '{}'::jsonb)
      || coalesce((
        select jsonb_object_agg(tm.day_id, t.name)
        from public.tip_expert_tips t
        join public.tip_matches tm
          on tm.game_id = t.game_id and tm.match_id = t.match_id
        where t.game_id = g.id and t.updated_at > g.updated_at),
        '{}'::jsonb) as days
    from g)
  select case when jsonb_typeof(m.data -> 'expert') = 'object' then
    jsonb_set(jsonb_set(m.data, '{expert,days}', m.days), '{expert,tips}',
      coalesce((
        select jsonb_object_agg(e.key, e.value)
        from jsonb_each(m.tips) e
        where exists (select 1 from public.tip_matches tm
                      where tm.game_id = m.id and tm.match_id = e.key
                        and tm.kickoff <= now())
           or exists (select 1
                      from jsonb_array_elements(m.data -> 'days') d,
                           jsonb_array_elements(d -> 'matches') mm
                      where mm ->> 'id' = e.key
                        and jsonb_typeof(mm -> 'result') = 'object')
      ), '{}'::jsonb))
  else m.data end
  from m
$$;

-- ---------------------------------------- who may call what

revoke execute on function
  public.tip_expert_find(text),
  public.tip_expert_open_match(public.tip_expert_links),
  public.tip_expert_link_ok(),
  public.tip_expert_link_create(uuid, text, text, int),
  public.tip_expert_link_list(uuid, text),
  public.tip_expert_link_revoke(uuid, text, uuid),
  public.tip_expert_pull(uuid, text, timestamptz),
  public.tip_expert_open(text),
  public.tip_expert_submit(text, text, jsonb),
  public.tip_member_data(uuid)
  from public, anon, authenticated;
grant execute on function
  public.tip_expert_link_ok(),
  public.tip_expert_link_create(uuid, text, text, int),
  public.tip_expert_link_list(uuid, text),
  public.tip_expert_link_revoke(uuid, text, uuid),
  public.tip_expert_pull(uuid, text, timestamptz),
  public.tip_expert_open(text),
  public.tip_expert_submit(text, text, jsonb)
  to anon, authenticated;

-- Online Schocken for the Trainingsplaner.
-- Paste this whole file once into the Supabase SQL Editor (same
-- project as the online tip game) and press "Run". Running it again
-- is safe: it only (re)creates what is missing and replaces the
-- functions.
--
-- The server only rolls the dice and checks whose turn it is, how
-- often they may throw and which dice they may put aside. Who wins a
-- round and how many discs move is computed by the host's app
-- (src/schocken/evening.ts), which then publishes the new table
-- state. There are no Schocken rules about discs, halves or the cash
-- here.
--
-- Nobody reads or writes the tables directly: Row Level Security is
-- on without any policy, and the app only calls the functions below.
-- The host proves itself with a secret key (kept in the app), a
-- fellow player with a device token from schock_join (name + 4-digit
-- PIN). Only hashes are stored. Tables nobody touched for 3 days are
-- removed.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.schock_tables (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  owner_hash text not null,
  -- what everybody sees: players with discs, middle, half, last
  -- results (published by the host)
  data jsonb not null,
  -- the round being thrown (same shape as DiceRound in
  -- src/schocken/dice.ts), null between rounds
  round jsonb,
  round_no int not null default 0,
  -- raised at every change, so polling devices only download news
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.schock_members (
  table_id uuid not null references public.schock_tables on delete cascade,
  player_id text not null,
  name text not null,
  pin_hash text not null,
  failed int not null default 0,
  locked_until timestamptz,
  joined_at timestamptz not null default now(),
  primary key (table_id, player_id)
);

create table if not exists public.schock_sessions (
  token_hash text primary key,
  table_id uuid not null,
  player_id text not null,
  created_at timestamptz not null default now(),
  foreign key (table_id, player_id) references public.schock_members on delete cascade
);

-- "Stop" at the table: {"by": player id, null = the host}; null = the game goes on
alter table public.schock_tables add column if not exists pause jsonb;

-- when the host's app / the phone of a player last asked for the table
alter table public.schock_tables add column if not exists host_seen_at timestamptz;
alter table public.schock_members add column if not exists seen_at timestamptz;

alter table public.schock_tables enable row level security;
alter table public.schock_members enable row level security;
alter table public.schock_sessions enable row level security;
revoke all on public.schock_tables, public.schock_members, public.schock_sessions from public, anon, authenticated;

-- ------------------------------------------------------------------
-- helpers (not callable from the app)

create or replace function public.schock_hash(p text) returns text
language sql immutable set search_path = '' as $$
  select encode(extensions.digest(p, 'sha256'), 'hex')
$$;

create or replace function public.schock_secret() returns text
language sql volatile set search_path = '' as $$
  select translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/=', '-_')
$$;

-- One die 1-6 from the server's crypto random numbers (no modulo
-- bias).
create or replace function public.schock_die() returns int
language plpgsql volatile set search_path = '' as $$
declare
  b int;
begin
  loop
    b := get_byte(extensions.gen_random_bytes(1), 0);
    if b < 252 then
      return (b % 6) + 1;
    end if;
  end loop;
end
$$;

create or replace function public.schock_is_owner(p_table uuid, p_key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_key is not null and exists (select 1 from public.schock_tables t where t.id = p_table and t.owner_hash = public.schock_hash(p_key))
$$;

-- Player id of a device token, null when unknown.
create or replace function public.schock_player(p_table uuid, p_token text) returns text
language sql stable security definer set search_path = '' as $$
  select s.player_id from public.schock_sessions s where s.table_id = p_table and s.token_hash = public.schock_hash(coalesce(p_token, ''))
$$;

-- The last possible throw of a finished turn lies under the cup until
-- its player uncovers it. Whoever stops earlier leaves an open throw.
-- Bauchstich (limit 1) is never covered: it is uncovered at once.
create or replace function public.schock_covered(p_turn jsonb, p_limit int) returns boolean
language sql immutable set search_path = '' as $$
  select p_limit > 1 and coalesce((p_turn ->> 'done')::boolean, false) and (p_turn ->> 'throws')::int >= p_limit and not coalesce((p_turn ->> 'shown')::boolean, false)
$$;

-- Who is there: seconds since the host's app and each phone last
-- asked for the table, {"host": 2, "players": {"p1": 3}} (null = not
-- yet). Not part of the version: it comes with every answer.
create or replace function public.schock_seen(p_table uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'host', extract(epoch from now() - t.host_seen_at)::int,
    'players', coalesce((select jsonb_object_agg(m.player_id, extract(epoch from now() - m.seen_at)::int) from public.schock_members m where m.table_id = t.id), '{}'))
  from public.schock_tables t where t.id = p_table
$$;

-- The table as one device sees it. While the round is not revealed
-- and the rules say "hidden", covered throws of other players come
-- without dice ("hidden": true); their earlier throws ("earlier")
-- stay visible.
create or replace function public.schock_view(p_table uuid, p_viewer text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'version', t.version,
    'code', t.code,
    'roundNo', t.round_no,
    'data', t.data,
    'pause', t.pause,
    'seen', public.schock_seen(t.id),
    'members', coalesce((select jsonb_agg(m.player_id) from public.schock_members m where m.table_id = t.id), '[]'),
    'round', case
      when t.round is null then null
      when coalesce((t.round ->> 'revealed')::boolean, false) or not coalesce((t.round -> 'rules' ->> 'hidden')::boolean, true) then t.round
      else jsonb_set(t.round, '{turns}', (
        select coalesce(jsonb_agg(case
          when public.schock_covered(x.turn, (t.round ->> 'limit')::int) and x.turn ->> 'playerId' is distinct from p_viewer
            then x.turn || '{"dice": [0, 0, 0], "kept": [false, false, false], "served": false, "hidden": true}'
          else x.turn end order by x.n), '[]')
        from jsonb_array_elements(t.round -> 'turns') with ordinality as x(turn, n)))
      end)
  from public.schock_tables t where t.id = p_table
$$;

-- ------------------------------------------------------------------
-- host

-- Puts a table online or updates what everybody sees. Without
-- p_table a new table is created and the answer carries the secret
-- key (only this once). p_data: players [{id, name, discs}], middle,
-- half, ...
create or replace function public.schock_publish(p_data jsonb, p_table uuid default null, p_key text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_id uuid := p_table;
  v_code text;
  v_key text;
  v_alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if jsonb_typeof(p_data) <> 'object' or jsonb_typeof(p_data -> 'players') <> 'array' then
    return jsonb_build_object('error', 'data');
  end if;
  if octet_length(p_data::text) > 60000 then
    return jsonb_build_object('error', 'size');
  end if;
  -- housekeeping: tables of past evenings
  delete from public.schock_tables where updated_at < now() - interval '3 days';
  if v_id is null then
    v_key := public.schock_secret();
    loop
      select string_agg(substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1), '') into v_code from generate_series(1, 6);
      exit when not exists (select 1 from public.schock_tables where code = v_code);
    end loop;
    insert into public.schock_tables (code, owner_hash, data) values (v_code, public.schock_hash(v_key), p_data) returning id into v_id;
  else
    if not public.schock_is_owner(v_id, p_key) then
      return jsonb_build_object('error', 'owner');
    end if;
    update public.schock_tables set data = p_data, version = version + 1, updated_at = now() where id = v_id returning code into v_code;
  end if;
  return jsonb_build_object('id', v_id, 'code', v_code) || case when v_key is null then '{}'::jsonb else jsonb_build_object('key', v_key) end;
end
$$;

-- Starts the next round (or clears it with p_round null). The host's
-- app sends the order, the limit, Bauchstich and the dice rules; the
-- turns always start empty here. "uncover": the players uncover their
-- last throw themselves (older apps leave it out, then the server
-- reveals by itself). "after": number of the round this one follows,
-- so that two devices of the host cannot start it twice.
create or replace function public.schock_start_round(p_table uuid, p_key text, p_round jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_round jsonb;
  v_n int;
  v_limit int;
begin
  if not public.schock_is_owner(p_table, p_key) then
    return jsonb_build_object('error', 'owner');
  end if;
  if p_round is not null then
    if jsonb_typeof(p_round -> 'order') <> 'array' or jsonb_typeof(p_round -> 'rules') <> 'object' then
      return jsonb_build_object('error', 'data');
    end if;
    if jsonb_typeof(p_round -> 'after') = 'number'
      and (p_round ->> 'after')::numeric is distinct from (select t.round_no from public.schock_tables t where t.id = p_table for update) then
      return jsonb_build_object('error', 'stale');
    end if;
    v_n := jsonb_array_length(p_round -> 'order');
    v_limit := case when jsonb_typeof(p_round -> 'limit') = 'number' then (p_round ->> 'limit')::numeric::int end;
    if v_n < 2 or v_n > 20 or v_limit is null or v_limit not between 1 and 3
      or exists (select 1 from jsonb_array_elements(p_round -> 'order') o where jsonb_typeof(o) <> 'string') then
      return jsonb_build_object('error', 'data');
    end if;
    v_round := jsonb_build_object(
      'order', p_round -> 'order',
      'limit', v_limit,
      'belly', coalesce((p_round ->> 'belly')::boolean, false),
      'index', 0,
      'revealed', false,
      'uncover', coalesce((p_round ->> 'uncover')::boolean, false),
      'rules', jsonb_build_object(
        'maxThrows', least(3, greatest(1, coalesce((p_round -> 'rules' ->> 'maxThrows')::numeric::int, 3))),
        'starterSetsLimit', coalesce((p_round -> 'rules' ->> 'starterSetsLimit')::boolean, true),
        'keep', case when p_round -> 'rules' ->> 'keep' = 'ones' then 'ones' else 'any' end,
        'turnSixes', coalesce((p_round -> 'rules' ->> 'turnSixes')::boolean, true),
        'hidden', coalesce((p_round -> 'rules' ->> 'hidden')::boolean, true)),
      'turns', (select jsonb_agg(jsonb_build_object('playerId', o #>> '{}', 'dice', '[0, 0, 0]'::jsonb, 'kept', '[false, false, false]'::jsonb, 'throws', 0, 'served', false, 'done', false) order by n)
        from jsonb_array_elements(p_round -> 'order') with ordinality as x(o, n)));
  end if;
  update public.schock_tables set round = v_round, round_no = round_no + 1, version = version + 1, updated_at = now() where id = p_table;
  return public.schock_view(p_table, null);
end
$$;

-- Takes the table offline (members are logged out).
create or replace function public.schock_unpublish(p_table uuid, p_key text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.schock_is_owner(p_table, p_key) then
    return jsonb_build_object('error', 'owner');
  end if;
  delete from public.schock_tables where id = p_table;
  return jsonb_build_object('ok', true);
end
$$;

-- ------------------------------------------------------------------
-- everybody at the table

-- Joins a table with the code, the own name (as the host entered it
-- for the evening) and a PIN. Same name + same PIN on another phone
-- works too. 5 wrong PINs lock the name for 15 minutes.
create or replace function public.schock_join(p_code text, p_name text, p_pin text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_table public.schock_tables;
  v_name text := left(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 40);
  v_member public.schock_members;
  v_player text;
  v_token text := public.schock_secret();
begin
  select * into v_table from public.schock_tables where code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if v_table.id is null then
    return jsonb_build_object('error', 'code');
  end if;
  if v_name = '' then
    return jsonb_build_object('error', 'name');
  end if;
  if coalesce(p_pin, '') !~ '^\d{4}$' then
    return jsonb_build_object('error', 'pin-format');
  end if;
  select p ->> 'id', left(btrim(p ->> 'name'), 40) into v_player, v_name from jsonb_array_elements(v_table.data -> 'players') p
    where lower(btrim(p ->> 'name')) = lower(v_name) limit 1;
  if v_player is null then
    return jsonb_build_object('error', 'seat');
  end if;
  select * into v_member from public.schock_members where table_id = v_table.id and player_id = v_player for update;
  if v_member.player_id is not null then
    if v_member.locked_until is not null and v_member.locked_until > now() then
      return jsonb_build_object('error', 'locked', 'until', v_member.locked_until);
    end if;
    if v_member.pin_hash <> extensions.crypt(p_pin, v_member.pin_hash) then
      update public.schock_members set failed = failed + 1, locked_until = case when failed + 1 >= 5 then now() + interval '15 minutes' end
        where table_id = v_table.id and player_id = v_player;
      return jsonb_build_object('error', 'pin', 'left', greatest(0, 4 - v_member.failed));
    end if;
    update public.schock_members set failed = 0, locked_until = null, seen_at = now() where table_id = v_table.id and player_id = v_player;
  else
    insert into public.schock_members (table_id, player_id, name, pin_hash, seen_at) values (v_table.id, v_player, v_name, extensions.crypt(p_pin, extensions.gen_salt('bf')), now());
    update public.schock_tables set version = version + 1 where id = v_table.id;
  end if;
  insert into public.schock_sessions (token_hash, table_id, player_id) values (public.schock_hash(v_token), v_table.id, v_player);
  return jsonb_build_object('table', v_table.id, 'code', v_table.code, 'player', v_player, 'name', v_name, 'token', v_token);
end
$$;

-- The table for a member (token) or the host (key). With p_since =
-- the version the device already has, the answer is only {"version":
-- ..., "same": true, "seen": ...}. Asking also notes that the device
-- is there (written at most every 5 seconds).
create or replace function public.schock_state(p_table uuid, p_token text default null, p_key text default null, p_since int default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_player text;
  v_version int;
begin
  select version into v_version from public.schock_tables where id = p_table;
  if v_version is null then
    return jsonb_build_object('error', 'gone');
  end if;
  if not public.schock_is_owner(p_table, p_key) then
    v_player := public.schock_player(p_table, p_token);
    if v_player is null then
      return jsonb_build_object('error', 'token');
    end if;
    update public.schock_members set seen_at = now()
      where table_id = p_table and player_id = v_player and (seen_at is null or seen_at < now() - interval '5 seconds');
  else
    update public.schock_tables set host_seen_at = now()
      where id = p_table and (host_seen_at is null or host_seen_at < now() - interval '5 seconds');
  end if;
  if p_since is not null and p_since = v_version then
    return jsonb_build_object('version', v_version, 'same', true, 'seen', public.schock_seen(p_table));
  end if;
  return public.schock_view(p_table, v_player) || case when v_player is null then '{}'::jsonb else jsonb_build_object('me', v_player) end;
end
$$;

-- "Stop" and "Weiter". Everybody at the table may stop at any time;
-- the game goes on when the same player or the host says so.
create or replace function public.schock_pause(p_table uuid, p_on boolean, p_token text default null, p_key text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_t public.schock_tables;
  v_player text;
begin
  select * into v_t from public.schock_tables where id = p_table for update;
  if v_t.id is null then
    return jsonb_build_object('error', 'gone');
  end if;
  if not public.schock_is_owner(p_table, p_key) then
    v_player := public.schock_player(p_table, p_token);
    if v_player is null then
      return jsonb_build_object('error', 'token');
    end if;
  end if;
  if p_on and v_t.pause is null then
    update public.schock_tables set pause = jsonb_build_object('by', v_player), version = version + 1, updated_at = now() where id = p_table;
  elsif not coalesce(p_on, false) and v_t.pause is not null then
    if v_player is not null and v_player is distinct from v_t.pause ->> 'by' then
      return jsonb_build_object('error', 'pause-owner');
    end if;
    update public.schock_tables set pause = null, version = version + 1, updated_at = now() where id = p_table;
  end if;
  return public.schock_view(p_table, v_player) || case when v_player is null then '{}'::jsonb else jsonb_build_object('me', v_player) end;
end
$$;

-- One step of the player whose turn it is: "roll" (p_keep = three
-- booleans: dice to put aside before this throw), "sixes" (turn
-- two/three sixes into ones) or "finish". The host (key) may act for
-- the player whose turn it is, e.g. for somebody without a phone.
-- p_round guards against a double tap reaching an already newer
-- round. When everybody has thrown, the players uncover their covered
-- throws one after the other ("uncover"); after the last one the
-- round is revealed. The host gets the dice of a covered throw made
-- for somebody else back once ("peek"), to show it to that player.
create or replace function public.schock_act(p_table uuid, p_action text, p_round int, p_token text default null, p_key text default null, p_keep jsonb default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_t public.schock_tables;
  v_r jsonb;
  v_turn jsonb;
  v_rules jsonb;
  v_player text;
  v_idx int;
  v_n int;
  v_limit int;
  v_throws int;
  v_dice int[];
  v_kept boolean[];
  v_new boolean[];
  v_ones int;
  v_sixes int;
  v_must boolean;
  v_end boolean := false;
  v_earlier jsonb;
  v_peek jsonb;
  i int;
begin
  select * into v_t from public.schock_tables where id = p_table for update;
  if v_t.id is null then
    return jsonb_build_object('error', 'gone');
  end if;
  if not public.schock_is_owner(p_table, p_key) then
    v_player := public.schock_player(p_table, p_token);
    if v_player is null then
      return jsonb_build_object('error', 'token');
    end if;
  end if;
  v_r := v_t.round;
  if v_r is null or p_round is distinct from v_t.round_no then
    return jsonb_build_object('error', 'stale');
  end if;
  if v_t.pause is not null then
    return jsonb_build_object('error', 'paused');
  end if;
  v_idx := (v_r ->> 'index')::int;
  v_n := jsonb_array_length(v_r -> 'turns');
  if p_action = 'uncover' then
    if v_idx < v_n or coalesce((v_r ->> 'revealed')::boolean, false) then
      return jsonb_build_object('error', 'uncover');
    end if;
    select (n - 1)::int, turn into i, v_turn from jsonb_array_elements(v_r -> 'turns') with ordinality as x(turn, n)
      where public.schock_covered(turn, (v_r ->> 'limit')::int) order by n limit 1;
    if v_player is not null and v_player is distinct from v_turn ->> 'playerId' then
      return jsonb_build_object('error', 'turn');
    end if;
    if v_turn is not null then
      v_r := jsonb_set(v_r, array['turns', i::text], v_turn || '{"shown": true}');
    end if;
    if not exists (select 1 from jsonb_array_elements(v_r -> 'turns') x where public.schock_covered(x, (v_r ->> 'limit')::int)) then
      v_r := jsonb_set(v_r, '{revealed}', 'true');
    end if;
    update public.schock_tables set round = v_r, version = version + 1, updated_at = now() where id = p_table;
    return public.schock_view(p_table, v_player) || case when v_player is null then '{}'::jsonb else jsonb_build_object('me', v_player) end;
  end if;
  if v_idx >= v_n then
    return jsonb_build_object('error', 'done');
  end if;
  v_turn := v_r -> 'turns' -> v_idx;
  if v_player is not null and v_player <> v_turn ->> 'playerId' then
    return jsonb_build_object('error', 'turn');
  end if;
  v_rules := v_r -> 'rules';
  v_limit := (v_r ->> 'limit')::int;
  v_throws := (v_turn ->> 'throws')::int;
  v_must := coalesce((v_turn ->> 'mustRoll')::boolean, false);
  v_dice := array(select d::int from jsonb_array_elements_text(v_turn -> 'dice') d);
  v_kept := array(select k::boolean from jsonb_array_elements_text(v_turn -> 'kept') k);

  if p_action = 'roll' then
    if v_throws >= v_limit then
      return jsonb_build_object('error', 'limit');
    end if;
    v_new := v_kept;
    for i in 1..3 loop
      -- p_keep says which dice lie aside for this throw; false takes a die
      -- back (all dice may be thrown again), missing = as before
      if v_throws = 0 then
        v_new[i] := false;
      elsif p_keep ->> (i - 1) is not null then
        v_new[i] := coalesce((p_keep ->> (i - 1))::boolean, false);
        if v_new[i] and not v_kept[i] and v_rules ->> 'keep' = 'ones' and v_dice[i] <> 1 then
          return jsonb_build_object('error', 'keep');
        end if;
      end if;
    end loop;
    if v_new[1] and v_new[2] and v_new[3] then
      return jsonb_build_object('error', 'all-kept');
    end if;
    -- the throw before stays readable for everybody, with the dice put aside
    v_earlier := coalesce(v_turn -> 'earlier', '[]'::jsonb);
    if v_throws > 0 then
      v_earlier := v_earlier || jsonb_build_array(jsonb_build_object('dice', to_jsonb(v_dice), 'kept', to_jsonb(v_new)));
    end if;
    for i in 1..3 loop
      if not v_new[i] then
        v_dice[i] := public.schock_die();
      end if;
    end loop;
    v_throws := v_throws + 1;
    v_turn := v_turn || jsonb_build_object('dice', to_jsonb(v_dice), 'kept', to_jsonb(v_new), 'throws', v_throws, 'served', not (v_new[1] or v_new[2] or v_new[3]), 'earlier', v_earlier);
    v_turn := v_turn - 'mustRoll';
    v_end := v_throws >= v_limit;
  elsif p_action = 'sixes' then
    if not coalesce((v_rules ->> 'turnSixes')::boolean, true) or v_must or v_throws = 0 or v_throws >= v_limit then
      return jsonb_build_object('error', 'sixes');
    end if;
    select count(*) into v_sixes from generate_series(1, 3) g where v_dice[g] = 6 and not v_kept[g];
    v_ones := case when v_sixes = 3 then 2 when v_sixes = 2 then 1 else 0 end;
    if v_ones = 0 then
      return jsonb_build_object('error', 'sixes');
    end if;
    for i in 1..3 loop
      if v_ones > 0 and v_dice[i] = 6 and not v_kept[i] then
        v_dice[i] := 1;
        v_kept[i] := true;
        v_ones := v_ones - 1;
      end if;
    end loop;
    v_turn := v_turn || jsonb_build_object('dice', to_jsonb(v_dice), 'kept', to_jsonb(v_kept), 'served', false, 'mustRoll', true);
  elsif p_action = 'belly' then
    -- Bauchstich: only the starter (or the host for them) before the
    -- first throw; one throw each
    if v_idx <> 0 or v_throws > 0 or coalesce((v_r ->> 'belly')::boolean, false) then
      return jsonb_build_object('error', 'belly');
    end if;
    v_r := v_r || '{"belly": true, "limit": 1, "called": true}'::jsonb;
  elsif p_action = 'finish' then
    if v_throws = 0 then
      return jsonb_build_object('error', 'first');
    end if;
    if v_must then
      return jsonb_build_object('error', 'must-roll');
    end if;
    v_end := true;
  else
    return jsonb_build_object('error', 'data');
  end if;

  if v_end then
    v_turn := (v_turn - 'mustRoll') || '{"done": true}';
    v_r := jsonb_set(v_r, '{index}', to_jsonb(v_idx + 1));
  end if;
  v_r := jsonb_set(v_r, array['turns', v_idx::text], v_turn);
  if v_end and coalesce((v_rules ->> 'hidden')::boolean, true) and public.schock_covered(v_turn, v_limit) and v_player is null then
    v_peek := jsonb_build_object('peek', jsonb_build_object('playerId', v_turn -> 'playerId', 'dice', v_turn -> 'dice'));
  end if;
  -- everybody has thrown and nothing lies under a cup: open at once
  if v_end and v_idx + 1 >= v_n and (
    not coalesce((v_r ->> 'uncover')::boolean, false) or not coalesce((v_rules ->> 'hidden')::boolean, true)
    or not exists (select 1 from jsonb_array_elements(v_r -> 'turns') x where public.schock_covered(x, v_limit))) then
    v_r := jsonb_set(v_r, '{revealed}', 'true');
  end if;
  update public.schock_tables set round = v_r, version = version + 1, updated_at = now() where id = p_table;
  return public.schock_view(p_table, v_player) || case when v_player is null then coalesce(v_peek, '{}'::jsonb) else jsonb_build_object('me', v_player) end;
end
$$;

-- ------------------------------------------------------------------
-- who may call what

revoke execute on function public.schock_hash(text), public.schock_secret(), public.schock_die(), public.schock_is_owner(uuid, text), public.schock_player(uuid, text), public.schock_view(uuid, text), public.schock_covered(jsonb, int), public.schock_seen(uuid),
  public.schock_publish(jsonb, uuid, text), public.schock_start_round(uuid, text, jsonb), public.schock_unpublish(uuid, text),
  public.schock_join(text, text, text), public.schock_state(uuid, text, text, int), public.schock_act(uuid, text, int, text, text, jsonb), public.schock_pause(uuid, boolean, text, text)
  from public, anon, authenticated;
grant execute on function public.schock_publish(jsonb, uuid, text), public.schock_start_round(uuid, text, jsonb), public.schock_unpublish(uuid, text),
  public.schock_join(text, text, text), public.schock_state(uuid, text, text, int), public.schock_act(uuid, text, int, text, text, jsonb), public.schock_pause(uuid, boolean, text, text)
  to anon, authenticated;

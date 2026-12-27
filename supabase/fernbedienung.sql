-- Phone as remote control of the presentation ("📱 Fernbedienung") for the Trainingsplaner.
-- Independent of the tip game, Schocken and short links: paste this whole file once into the
-- Supabase SQL Editor (the same project is fine) and press "Run". Running it again is safe.
--
-- The laptop opens a session and shows a QR code with a secret token. The phone sends commands
-- (next, previous, replay, black), the laptop fetches them. Only the slide number, the number of
-- slides and "black" go online, no titles, names or drills. Only hashes of the two secrets are
-- stored. Sessions end with the presentation, forgotten ones are deleted after 12 hours.
--
-- Nobody reads or writes the table directly: Row Level Security is on without any policy, and the
-- app only calls the functions below.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.remote_sessions (
  id uuid primary key default gen_random_uuid(),
  key_hash text not null,
  token_hash text not null unique,
  -- { index, count, black, drill } as last told by the laptop
  state jsonb not null default '{}'::jsonb,
  -- last commands of the phone: [{ n, a, at (seconds) }]
  commands jsonb not null default '[]'::jsonb,
  seq int not null default 0,
  host_seen_at timestamptz not null default now(),
  phone_seen_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.remote_sessions enable row level security;
revoke all on public.remote_sessions from public, anon, authenticated;

-- ------------------------------------------------------------------ helpers (not callable from the app)

create or replace function public.remote_hash(p text) returns text
language sql immutable set search_path = '' as $$
  select encode(extensions.digest(p, 'sha256'), 'hex')
$$;

create or replace function public.remote_secret() returns text
language sql volatile set search_path = '' as $$
  select translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/=', '-_')
$$;

-- Only the known fields, so nothing else can be stored here.
create or replace function public.remote_clean(p jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'index', case when jsonb_typeof(p->'index') = 'number' then least(greatest((p->>'index')::numeric, 0), 9999)::int else 0 end,
    'count', case when jsonb_typeof(p->'count') = 'number' then least(greatest((p->>'count')::numeric, 0), 9999)::int else 0 end,
    'black', coalesce(p->'black' = 'true'::jsonb, false),
    'drill', coalesce(p->'drill' = 'true'::jsonb, false))
$$;

-- ------------------------------------------------------------------ calls from the app

/** Laptop: opens a session and answers { id, key, token } (both secrets only this once). */
create or replace function public.remote_open() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_id uuid;
  v_key text := public.remote_secret();
  v_token text := public.remote_secret();
begin
  delete from public.remote_sessions where host_seen_at < now() - interval '12 hours';
  if (select count(*) from public.remote_sessions) >= 500 then
    return jsonb_build_object('error', 'full');
  end if;
  insert into public.remote_sessions (key_hash, token_hash) values (public.remote_hash(v_key), public.remote_hash(v_token)) returning id into v_id;
  return jsonb_build_object('id', v_id, 'key', v_key, 'token', v_token);
end
$$;

/**
 * Laptop: tells its state and fetches the commands after p_since. Answers { commands: [{ n, a }],
 * phone: seconds since the phone was last heard (null = never) }. Commands older than 10 seconds
 * are left out, so nothing jumps after a broken connection.
 */
create or replace function public.remote_poll(p_id uuid, p_key text, p_since int, p_state jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v public.remote_sessions;
  v_state jsonb := public.remote_clean(coalesce(p_state, '{}'::jsonb));
begin
  select * into v from public.remote_sessions where id = p_id and key_hash = public.remote_hash(coalesce(p_key, ''));
  if v.id is null then
    return jsonb_build_object('error', 'gone');
  end if;
  if v.state <> v_state or v.host_seen_at < now() - interval '3 seconds' then
    update public.remote_sessions set state = v_state, host_seen_at = now() where id = v.id;
  end if;
  return jsonb_build_object(
    'commands', coalesce((
      select jsonb_agg(jsonb_build_object('n', c->'n', 'a', c->'a') order by (c->>'n')::int)
      from jsonb_array_elements(v.commands) c
      where (c->>'n')::int > coalesce(p_since, 0) and (c->>'at')::numeric > extract(epoch from now()) - 10), '[]'::jsonb),
    'phone', extract(epoch from now() - v.phone_seen_at)::int);
end
$$;

/** Phone: what the laptop shows: { state, host: seconds since the laptop was last heard }. */
create or replace function public.remote_state(p_token text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v public.remote_sessions;
begin
  select * into v from public.remote_sessions where token_hash = public.remote_hash(coalesce(p_token, ''));
  if v.id is null then
    return jsonb_build_object('error', 'gone');
  end if;
  if v.phone_seen_at is null or v.phone_seen_at < now() - interval '3 seconds' then
    update public.remote_sessions set phone_seen_at = now() where id = v.id;
  end if;
  return jsonb_build_object('state', v.state, 'host', extract(epoch from now() - v.host_seen_at)::int);
end
$$;

/** Phone: one command for the laptop. */
create or replace function public.remote_send(p_token text, p_action text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  if p_action is null or p_action not in ('next', 'previous', 'replay', 'black') then
    return jsonb_build_object('error', 'data');
  end if;
  update public.remote_sessions s set
    seq = s.seq + 1,
    phone_seen_at = now(),
    commands = (
      select jsonb_agg(c order by (c->>'n')::int)
      from jsonb_array_elements(s.commands || jsonb_build_object('n', s.seq + 1, 'a', p_action, 'at', extract(epoch from now()))) c
      where (c->>'n')::int > s.seq - 29)
  where s.token_hash = public.remote_hash(coalesce(p_token, ''));
  if not found then
    return jsonb_build_object('error', 'gone');
  end if;
  return jsonb_build_object('ok', true);
end
$$;

/** Laptop: ends the session, the link is dead at once. */
create or replace function public.remote_end(p_id uuid, p_key text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from public.remote_sessions where id = p_id and key_hash = public.remote_hash(coalesce(p_key, ''));
  return jsonb_build_object('ok', found);
end
$$;

-- ------------------------------------------------------------------ who may call what

revoke execute on function public.remote_hash(text), public.remote_secret(), public.remote_clean(jsonb), public.remote_open(),
  public.remote_poll(uuid, text, int, jsonb), public.remote_state(text), public.remote_send(text, text), public.remote_end(uuid, text)
  from public, anon, authenticated;
grant execute on function public.remote_open(), public.remote_poll(uuid, text, int, jsonb), public.remote_state(text),
  public.remote_send(text, text), public.remote_end(uuid, text)
  to anon, authenticated;

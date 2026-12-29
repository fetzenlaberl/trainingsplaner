-- Short links for sharing ("🔗 Kurzlink (online)") for the Trainingsplaner.
-- Holds drills and, since 29.12.2026, whole training sessions (paste the file again for that).
-- Independent of the tip game and Schocken: paste this whole file once into the Supabase SQL Editor
-- (the same project is fine) and press "Run". Running it again is safe.
--
-- A trainer publishes a drill: the app uploads the same cleaned-up drill that goes into the long
-- link (no pictures, no player names unless asked) and gets a short link. The link carries a secret
-- read token, the app keeps a second secret (manage key) to update or withdraw the link. Only hashes
-- of both are stored. Links expire (default 90 days) and expired rows are deleted.
--
-- Nobody reads or writes the table directly: Row Level Security is on without any policy, and the
-- app only calls the functions below.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.share_links (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('drill', 'session')),
  title text not null default '',
  data jsonb not null,
  token_hash text not null unique,
  manage_hash text not null,
  views int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists share_links_expires on public.share_links (expires_at);

alter table public.share_links enable row level security;
revoke all on public.share_links from public, anon, authenticated;

-- ------------------------------------------------------------------ helpers (not callable from the app)

create or replace function public.share_hash(p text) returns text
language sql immutable set search_path = '' as $$
  select encode(extensions.digest(p, 'sha256'), 'hex')
$$;

create or replace function public.share_secret() returns text
language sql volatile set search_path = '' as $$
  select translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/=', '-_')
$$;

-- ------------------------------------------------------------------ calls from the app

/**
 * Publishes a drill ("drill") or a training session ("session", packed by the app) and answers { id, token, key, expires }: token = read token for the
 * link, key = manage key (both only this once). p_days = lifetime (1 to 400, default 90).
 */
create or replace function public.share_publish(p_kind text, p_title text, p_data jsonb, p_days int default 90) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_id uuid;
  v_token text := public.share_secret();
  v_key text := public.share_secret();
  v_expires timestamptz := now() + make_interval(days => greatest(1, least(coalesce(p_days, 90), 400)));
begin
  if p_kind is null or p_kind not in ('drill', 'session') then
    return jsonb_build_object('error', 'data');
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    return jsonb_build_object('error', 'data');
  end if;
  if octet_length(p_data::text) > 300000 then
    return jsonb_build_object('error', 'size');
  end if;
  delete from public.share_links where expires_at < now();
  if (select count(*) from public.share_links) >= 5000 then
    return jsonb_build_object('error', 'full');
  end if;
  insert into public.share_links (kind, title, data, token_hash, manage_hash, expires_at)
    values (p_kind, left(coalesce(p_title, ''), 200), p_data, public.share_hash(v_token), public.share_hash(v_key), v_expires)
    returning id into v_id;
  return jsonb_build_object('id', v_id, 'token', v_token, 'key', v_key, 'expires', v_expires);
end
$$;

/** What a link holds ({ kind, title, data, expires }); counts the opening. Unknown or expired: error "link". */
create or replace function public.share_read(p_token text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v public.share_links;
begin
  select * into v from public.share_links where token_hash = public.share_hash(coalesce(p_token, ''));
  if v.id is null or v.expires_at <= now() then
    return jsonb_build_object('error', 'link');
  end if;
  update public.share_links set views = views + 1 where id = v.id;
  return jsonb_build_object('kind', v.kind, 'title', v.title, 'data', v.data, 'expires', v.expires_at);
end
$$;

/** For the trainer: opening count and expiry of an own link. Unknown (e.g. withdrawn, expired): error "link". */
create or replace function public.share_info(p_id uuid, p_key text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v public.share_links;
begin
  select * into v from public.share_links where id = p_id and manage_hash = public.share_hash(coalesce(p_key, ''));
  if v.id is null or v.expires_at <= now() then
    return jsonb_build_object('error', 'link');
  end if;
  return jsonb_build_object('views', v.views, 'expires', v.expires_at, 'updated', v.updated_at);
end
$$;

/** Replaces the content (p_data) and/or the title and/or the expiry (p_days, counted from now) of an own link; the link stays the same. */
create or replace function public.share_update(p_id uuid, p_key text, p_title text default null, p_data jsonb default null, p_days int default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v public.share_links;
begin
  select * into v from public.share_links where id = p_id and manage_hash = public.share_hash(coalesce(p_key, ''));
  if v.id is null or v.expires_at <= now() then
    return jsonb_build_object('error', 'link');
  end if;
  if p_data is not null and (jsonb_typeof(p_data) <> 'object' or octet_length(p_data::text) > 300000) then
    return jsonb_build_object('error', case when jsonb_typeof(p_data) <> 'object' then 'data' else 'size' end);
  end if;
  update public.share_links set
    title = case when p_title is null then title else left(p_title, 200) end,
    data = coalesce(p_data, data),
    expires_at = case when p_days is null then expires_at else now() + make_interval(days => greatest(1, least(p_days, 400))) end,
    updated_at = now()
  where id = v.id returning expires_at into v.expires_at;
  return jsonb_build_object('ok', true, 'expires', v.expires_at);
end
$$;

/** Withdraws an own link: the content is deleted at once. */
create or replace function public.share_revoke(p_id uuid, p_key text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from public.share_links where id = p_id and manage_hash = public.share_hash(coalesce(p_key, ''));
  return jsonb_build_object('ok', found);
end
$$;

/** What this server version can do (the app shows "Kurzlink" only when "share" is true). */
create or replace function public.share_features() returns jsonb
language sql stable set search_path = '' as $$ select '{"share": true, "sessions": true}'::jsonb $$;

-- ------------------------------------------------------------------ who may call what

revoke execute on function public.share_hash(text), public.share_secret(),
  public.share_publish(text, text, jsonb, int), public.share_read(text), public.share_info(uuid, text),
  public.share_update(uuid, text, text, jsonb, int), public.share_revoke(uuid, text), public.share_features()
  from public, anon, authenticated;
grant execute on function public.share_publish(text, text, jsonb, int), public.share_read(text), public.share_info(uuid, text),
  public.share_update(uuid, text, text, jsonb, int), public.share_revoke(uuid, text), public.share_features()
  to anon, authenticated;

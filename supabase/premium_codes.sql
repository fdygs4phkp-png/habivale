-- Migration „premium_codes“ (Habivale, Dezember 2026)
-- Premium-Codes für Testfamilien: Betreiber erstellen Codes, Familien lösen sie im Erwachsenen-Konto ein.
-- Premium hängt am Konto (premium_grants.until). Eltern geben es wie bisher über die Familien-Nachrichten an die Kinder weiter.
-- Später (Stripe/Paddle) setzt die Zahlung nur premium_grants.until – die App muss nichts weiter wissen.

create table if not exists public.app_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.app_admins enable row level security;
-- keine Policies: nur über die Funktionen unten

create table if not exists public.premium_codes (
  code text primary key,
  note text not null default '',
  months int not null check (months between 1 and 24),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '60 days', -- so lange einlösbar
  redeemed_by uuid references auth.users(id) on delete set null,
  redeemed_at timestamptz,
  revoked_at timestamptz
);
alter table public.premium_codes enable row level security;

create table if not exists public.premium_grants (
  user_id uuid primary key references auth.users(id) on delete cascade,
  until timestamptz not null,
  code text,
  updated_at timestamptz not null default now()
);
alter table public.premium_grants enable row level security;
drop policy if exists "own grant" on public.premium_grants;
create policy "own grant" on public.premium_grants for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.ew_is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.app_admins where user_id = auth.uid());
$$;

create or replace function public.am_i_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.ew_is_admin();
$$;

create or replace function public.premium_status() returns timestamptz
language sql stable security definer set search_path = '' as $$
  select until from public.premium_grants where user_id = auth.uid();
$$;

create or replace function public.premium_redeem(p_code text) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  c public.premium_codes;
  cur timestamptz;
  res timestamptz;
  k text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then raise exception 'adult_only'; end if;
  select * into c from public.premium_codes where upper(regexp_replace(code, '[^A-Za-z0-9]', '', 'g')) = k for update;
  if not found then raise exception 'code_unknown'; end if;
  if c.revoked_at is not null then raise exception 'code_revoked'; end if;
  if c.redeemed_by is not null then
    if c.redeemed_by = auth.uid() then return (select until from public.premium_grants where user_id = auth.uid()); end if;
    raise exception 'code_used';
  end if;
  if c.expires_at < now() then raise exception 'code_expired'; end if;
  select until into cur from public.premium_grants where user_id = auth.uid();
  res := greatest(coalesce(cur, now()), now()) + make_interval(months => c.months);
  insert into public.premium_grants (user_id, until, code, updated_at) values (auth.uid(), res, c.code, now())
    on conflict (user_id) do update set until = excluded.until, code = excluded.code, updated_at = now();
  update public.premium_codes set redeemed_by = auth.uid(), redeemed_at = now() where code = c.code;
  return res;
end $$;

create or replace function public.admin_premium_code_create(p_note text, p_months int) returns text
language plpgsql security definer set search_path = '' as $$
declare
  abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- ohne 0/O, 1/I
  b bytea;
  s text;
  i int;
begin
  if not public.ew_is_admin() then raise exception 'not_admin'; end if;
  if p_months is null or p_months < 1 or p_months > 24 then raise exception 'bad_months'; end if;
  loop
    b := extensions.gen_random_bytes(8);
    s := '';
    for i in 0..7 loop s := s || substr(abc, (get_byte(b, i) % 32) + 1, 1); end loop;
    s := 'HV-' || substr(s, 1, 4) || '-' || substr(s, 5, 4);
    exit when not exists (select 1 from public.premium_codes where code = s);
  end loop;
  insert into public.premium_codes (code, note, months, created_by) values (s, left(coalesce(p_note, ''), 80), p_months, auth.uid());
  return s;
end $$;

create or replace function public.admin_premium_code_list()
returns table (code text, note text, months int, created_at timestamptz, expires_at timestamptz, redeemed_at timestamptz, redeemed_email text, until timestamptz, revoked_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.ew_is_admin() then raise exception 'not_admin'; end if;
  return query
    select c.code, c.note, c.months, c.created_at, c.expires_at, c.redeemed_at, u.email::text, g.until, c.revoked_at
    from public.premium_codes c
    left join auth.users u on u.id = c.redeemed_by
    left join public.premium_grants g on g.user_id = c.redeemed_by
    order by c.created_at desc;
end $$;

create or replace function public.admin_premium_code_revoke(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.ew_is_admin() then raise exception 'not_admin'; end if;
  update public.premium_codes set revoked_at = now() where code = p_code and redeemed_by is null and revoked_at is null;
  if not found then raise exception 'not_revocable'; end if;
end $$;

revoke all on function public.ew_is_admin() from public, anon;
revoke all on function public.am_i_admin() from public, anon;
revoke all on function public.premium_status() from public, anon;
revoke all on function public.premium_redeem(text) from public, anon;
revoke all on function public.admin_premium_code_create(text, int) from public, anon;
revoke all on function public.admin_premium_code_list() from public, anon;
revoke all on function public.admin_premium_code_revoke(text) from public, anon;
grant execute on function public.am_i_admin() to authenticated;
grant execute on function public.premium_status() to authenticated;
grant execute on function public.premium_redeem(text) to authenticated;
grant execute on function public.admin_premium_code_create(text, int) to authenticated;
grant execute on function public.admin_premium_code_list() to authenticated;
grant execute on function public.admin_premium_code_revoke(text) to authenticated;

-- Nachtrag (Migration premium_codes_tidy): ew_is_admin nur intern
revoke all on function public.ew_is_admin() from authenticated;

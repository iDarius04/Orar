-- Rulează acest script în Supabase: SQL Editor → New query → lipești → Run.
-- Poate fi rulat și a doua oară (nu strică nimic și nu șterge date).

-- Tabelul vechi (versiunile dinainte de calendarul pe semestru). Aplicația îl citește o singură dată, la migrare.
create table if not exists public.orar_state (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  state      jsonb       not null,
  ts         bigint      not null default 0,
  updated_at timestamptz not null default now()
);

-- Tabelul folosit acum de aplicație.
create table if not exists public.orar_data (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  state      jsonb       not null,
  ts         bigint      not null default 0,
  updated_at timestamptz not null default now()
);

-- Fiecare utilizator vede și modifică DOAR rândul lui.
alter table public.orar_state enable row level security;
alter table public.orar_data  enable row level security;

drop policy if exists "orar: citire proprie"   on public.orar_state;
drop policy if exists "orar: inserare proprie" on public.orar_state;
drop policy if exists "orar: update propriu"   on public.orar_state;
drop policy if exists "orar: ștergere proprie" on public.orar_state;
create policy "orar: citire proprie"   on public.orar_state for select using ((select auth.uid()) = user_id);
-- Tabelul vechi e doar de citit (aplicația îl citește o dată, la migrare): fără inserare și fără update.
create policy "orar: ștergere proprie" on public.orar_state for delete using ((select auth.uid()) = user_id);

drop policy if exists "orar_data: citire proprie"   on public.orar_data;
drop policy if exists "orar_data: inserare proprie" on public.orar_data;
drop policy if exists "orar_data: update propriu"   on public.orar_data;
drop policy if exists "orar_data: ștergere proprie" on public.orar_data;
create policy "orar_data: citire proprie"   on public.orar_data for select using ((select auth.uid()) = user_id);
create policy "orar_data: inserare proprie" on public.orar_data for insert with check ((select auth.uid()) = user_id);
create policy "orar_data: update propriu"   on public.orar_data for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "orar_data: ștergere proprie" on public.orar_data for delete using ((select auth.uid()) = user_id);

-- Limită de mărime pentru rândul cu date (aprox. 2 MB), ca un cont să nu poată umple baza de date.
alter table public.orar_data drop constraint if exists orar_data_state_size;
alter table public.orar_data add constraint orar_data_state_size check (octet_length(state::text) < 2000000) not valid;

-- Limita zilnică pentru calculul caloriilor cu AI (funcția estimate-macros, vezi docs/AI-MANCARE.md).
create table if not exists public.ai_usage (
  user_id uuid    not null references auth.users(id) on delete cascade,
  day     date    not null default current_date,
  n       integer not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;
-- Utilizatorul își poate vedea contorul, dar nu îl poate modifica direct (doar prin ai_take de mai jos).
drop policy if exists "ai_usage: citire proprie" on public.ai_usage;
create policy "ai_usage: citire proprie" on public.ai_usage for select using ((select auth.uid()) = user_id);

-- Consumă o cerere din limita de azi a utilizatorului conectat. Întoarce câte au mai rămas,
-- sau -1 dacă limita (60 pe zi) e atinsă. Schimbă 60 de mai jos ca să modifici limita.
create or replace function public.ai_take() returns integer
language plpgsql security definer set search_path = public as $$
declare
  lim constant integer := 60;
  uid uuid := auth.uid();
  c integer;
begin
  if uid is null then
    raise exception 'neautentificat';
  end if;
  insert into public.ai_usage as a (user_id, day, n) values (uid, current_date, 1)
  on conflict (user_id, day) do update set n = a.n + 1 where a.n < lim
  returning n into c;
  if c is null then
    return -1;
  end if;
  delete from public.ai_usage where user_id = uid and day < current_date - 30;
  return lim - c;
end;
$$;
revoke all on function public.ai_take() from public, anon;
grant execute on function public.ai_take() to authenticated;

-- ===== Inbox: ce trimite telefonul (vezi docs/INBOX.md) =====
-- Un rând = un text care așteaptă să fie verificat în aplicație. Nu atinge orar_data: aplicația îl salvează după ce confirmi.
create table if not exists public.inbox (
  id         uuid        primary key default gen_random_uuid(),
  user_id    uuid        not null references auth.users(id) on delete cascade,
  src        text        not null default '' check (char_length(src) <= 40),
  txt        text        not null check (char_length(txt) between 1 and 2000),
  created_at timestamptz not null default now(),
  done_at    timestamptz
);
create index if not exists inbox_user_created on public.inbox (user_id, created_at desc);
alter table public.inbox enable row level security;

-- Cheile telefonului. Se păstrează doar amprenta SHA-256; cheia întreagă se vede o singură dată, în aplicație.
create table if not exists public.inbox_keys (
  id         uuid        primary key default gen_random_uuid(),
  user_id    uuid        not null default auth.uid() references auth.users(id) on delete cascade,
  name       text        not null check (char_length(name) between 1 and 40),
  hash       text        not null unique check (hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  used_at    timestamptz
);
create index if not exists inbox_keys_user on public.inbox_keys (user_id);
alter table public.inbox_keys enable row level security;

-- Aplicația citește rândurile proprii, le marchează rezolvate (doar done_at) și le șterge. Nu adaugă: asta face funcția inbox.
revoke all on public.inbox, public.inbox_keys from public, anon, authenticated;
grant select, delete on public.inbox to authenticated;
grant update (done_at) on public.inbox to authenticated;
-- Amprenta se scrie, dar nu se mai poate citi.
grant select (id, user_id, name, created_at, used_at), insert (name, hash), delete on public.inbox_keys to authenticated;
grant all on public.inbox, public.inbox_keys to service_role;

drop policy if exists "inbox: citire proprie"   on public.inbox;
drop policy if exists "inbox: rezolvare proprie" on public.inbox;
drop policy if exists "inbox: ștergere proprie" on public.inbox;
create policy "inbox: citire proprie"   on public.inbox for select to authenticated using ((select auth.uid()) = user_id);
create policy "inbox: rezolvare proprie" on public.inbox for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "inbox: ștergere proprie" on public.inbox for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "inbox_keys: citire proprie"   on public.inbox_keys;
drop policy if exists "inbox_keys: inserare proprie" on public.inbox_keys;
drop policy if exists "inbox_keys: ștergere proprie" on public.inbox_keys;
create policy "inbox_keys: citire proprie"   on public.inbox_keys for select to authenticated using ((select auth.uid()) = user_id);
create policy "inbox_keys: inserare proprie" on public.inbox_keys for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "inbox_keys: ștergere proprie" on public.inbox_keys for delete to authenticated using ((select auth.uid()) = user_id);

-- Adaugă un text pentru posesorul cheii. O cheamă doar funcția inbox, cu rolul service_role.
-- Întoarce 'ok', 'key' (cheie necunoscută) sau 'full' (200 de texte neverificate ori 300 pe zi).
create or replace function public.inbox_add(p_hash text, p_txt text, p_src text default '') returns text
language plpgsql security invoker set search_path = '' as $$
declare
  k public.inbox_keys;
begin
  -- for update: cererile cu aceeași cheie merg pe rând, deci limitele nu pot fi depășite în paralel.
  select * into k from public.inbox_keys where hash = p_hash for update;
  if not found then
    return 'key';
  end if;
  delete from public.inbox where user_id = k.user_id and done_at < now() - interval '30 days';
  if (select count(*) from public.inbox where user_id = k.user_id and done_at is null) >= 200
    or (select count(*) from public.inbox where user_id = k.user_id and created_at > now() - interval '1 day') >= 300 then
    return 'full';
  end if;
  insert into public.inbox (user_id, src, txt)
  values (k.user_id, coalesce(nullif(left(p_src, 40), ''), k.name), left(p_txt, 2000));
  update public.inbox_keys set used_at = now() where id = k.id;
  return 'ok';
end;
$$;
revoke all on function public.inbox_add(text, text, text) from public, anon, authenticated;
grant execute on function public.inbox_add(text, text, text) to service_role;

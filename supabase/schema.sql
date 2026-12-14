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

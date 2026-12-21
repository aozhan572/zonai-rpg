-- ZONAI RPG online starter schema
-- Run this entire file in Supabase SQL Editor.
-- Public profiles intentionally contain nickname only, never real names or email addresses.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null unique check (char_length(nickname) between 3 and 20),
  hero_class text not null default 'Kahraman',
  level integer not null default 1 check (level >= 1),
  xp integer not null default 0 check (xp >= 0),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  chosen_nickname text;
begin
  chosen_nickname := trim(coalesce(new.raw_user_meta_data ->> 'nickname', ''));
  if char_length(chosen_nickname) < 3 or char_length(chosen_nickname) > 20 then
    chosen_nickname := 'Hero_' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;

  insert into public.profiles (id, nickname)
  values (new.id, chosen_nickname);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_zonai on auth.users;
create trigger on_auth_user_created_zonai
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create table if not exists public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  created_at timestamptz not null default now(),
  constraint no_self_friend_request check (sender_id <> receiver_id)
);

create unique index if not exists one_friend_request_pair
on public.friend_requests (least(sender_id, receiver_id), greatest(sender_id, receiver_id))
where status in ('pending','accepted');

alter table public.profiles enable row level security;
alter table public.friend_requests enable row level security;

drop policy if exists "Profiles are visible to signed-in players" on public.profiles;
create policy "Profiles are visible to signed-in players"
on public.profiles for select to authenticated using (true);

-- Players cannot directly edit XP or level from the browser.
-- Profile nickname editing can be added through a carefully validated server function later.

drop policy if exists "Players can read their own friend requests" on public.friend_requests;
create policy "Players can read their own friend requests"
on public.friend_requests for select to authenticated
using (auth.uid() = sender_id or auth.uid() = receiver_id);

drop policy if exists "Players can send friend requests" on public.friend_requests;
create policy "Players can send friend requests"
on public.friend_requests for insert to authenticated
with check (auth.uid() = sender_id and status = 'pending');

drop policy if exists "Receivers can respond to friend requests" on public.friend_requests;
create policy "Receivers can respond to friend requests"
on public.friend_requests for update to authenticated
using (auth.uid() = receiver_id and status = 'pending')
with check (auth.uid() = receiver_id and status in ('accepted','rejected'));

create or replace function public.protect_friend_request_fields()
returns trigger
language plpgsql
as $$
begin
  if new.sender_id <> old.sender_id or new.receiver_id <> old.receiver_id then
    raise exception 'Friend request participants cannot be changed';
  end if;
  if old.status <> 'pending' or new.status not in ('accepted','rejected') then
    raise exception 'Invalid friend request status change';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_friend_request_fields_trigger on public.friend_requests;
create trigger protect_friend_request_fields_trigger
before update on public.friend_requests
for each row execute function public.protect_friend_request_fields();

grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update on public.friend_requests to authenticated;

-- XP and level are read-only from the client in this starter.
-- Later, award them through a server-side Edge Function after validating completed tasks.

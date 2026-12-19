-- 1. 语音房间表
create table if not exists public.voice_rooms (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  host_id uuid references auth.users(id) on delete cascade,
  host_name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. 麦上成员表（实时同步谁在麦上、是否静音）
create table if not exists public.voice_room_members (
  room_id uuid references public.voice_rooms(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  username text not null,
  is_muted boolean not null default false,
  is_on_mic boolean not null default true,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

alter table public.voice_rooms enable row level security;
alter table public.voice_room_members enable row level security;

create policy "Public read voice rooms" on public.voice_rooms for select using (true);
create policy "Auth create voice room" on public.voice_rooms for insert with check (auth.uid() = host_id);
create policy "Host or admin update voice room" on public.voice_rooms for update using (
  auth.uid() = host_id or exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'mod'))
);

create policy "Public read voice members" on public.voice_room_members for select using (true);
create policy "Auth join voice" on public.voice_room_members for insert with check (auth.uid() = user_id);
create policy "Self or host/admin update member" on public.voice_room_members for update using (
  auth.uid() = user_id
  or exists (select 1 from public.voice_rooms r where r.id = room_id and r.host_id = auth.uid())
  or exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'mod'))
);
create policy "Self or host/admin delete member" on public.voice_room_members for delete using (
  auth.uid() = user_id
  or exists (select 1 from public.voice_rooms r where r.id = room_id and r.host_id = auth.uid())
  or exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'mod'))
);

-- 开启 Realtime 实时同步麦位变化
do $$
begin
  alter publication supabase_realtime add table public.voice_rooms;
  alter publication supabase_realtime add table public.voice_room_members;
exception when duplicate_object then
  null;
end $$;
-- 1. 创建 profiles 表（存角色与等级）
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text,
  role text not null default 'user' check (role in ('user', 'vip', 'mod', 'admin')),
  level integer not null default 1,
  exp integer not null default 0,
  updated_at timestamptz default now()
);

-- 2. 开启 RLS 安全锁
alter table public.profiles enable row level security;

-- 3. 所有人可查看（排行榜、留言板需要展示徽章）
create policy "Public read profiles" on public.profiles
  for select using (true);

-- 4. 用户只能改自己的 username，绝不能改 role / level / exp
create policy "Users can update own profile safely" on public.profiles
  for update using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select role from public.profiles where id = auth.uid())
    and level = (select level from public.profiles where id = auth.uid())
    and exp = (select exp from public.profiles where id = auth.uid())
  );

-- 5. 自动触发器：以后新注册用户时，自动在 profiles 里建一行记录
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username)
  values (new.id, coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 6. 给已经存在的老用户（包括你的 1234567）补建 profiles 行
insert into public.profiles (id, username)
select id, coalesce(raw_user_meta_data->>'username', split_part(email, '@', 1))
from auth.users
on conflict (id) do nothing;
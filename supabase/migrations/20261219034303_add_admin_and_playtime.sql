-- 1. 给留言板增加置顶字段（如果表名是 arcade_comments）
alter table public.arcade_comments
  add column if not exists is_pinned boolean not null default false;

-- 允许 admin 和 mod 删除任意留言
drop policy if exists "Admins can delete any comment" on public.arcade_comments;
create policy "Admins can delete any comment" on public.arcade_comments
  for delete using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('admin', 'mod')
    )
  );

-- 允许 admin 和 mod 置顶/取消置顶留言
drop policy if exists "Admins can update any comment" on public.arcade_comments;
create policy "Admins can update any comment" on public.arcade_comments
  for update using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('admin', 'mod')
    )
  );

-- 2. 记录每个玩家玩过哪些游戏 + 各自时长（秒）
create table if not exists public.user_game_playtime (
  user_id uuid references auth.users(id) on delete cascade,
  game_id text not null,
  game_name text not null,
  seconds integer not null default 0,
  updated_at timestamptz default now(),
  primary key (user_id, game_id)
);

alter table public.user_game_playtime enable row level security;

-- 所有人可查看（用于点开玩家信息弹窗看分类时长）
create policy "Public read playtime" on public.user_game_playtime
  for select using (true);

-- 玩家只能通过安全函数累加自己的时长，防止直接伪造
create or replace function public.add_playtime(
  p_game_id text,
  p_game_name text,
  p_seconds integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_total_seconds integer;
  v_new_level integer;
begin
  if v_uid is null or p_seconds <= 0 or p_seconds > 120 then
    return;
  end if;

  -- 累加该游戏的时长
  insert into public.user_game_playtime (user_id, game_id, game_name, seconds, updated_at)
  values (v_uid, p_game_id, p_game_name, p_seconds, now())
  on conflict (user_id, game_id)
  do update set
    seconds = public.user_game_playtime.seconds + excluded.seconds,
    game_name = excluded.game_name,
    updated_at = now();

  -- 计算平台总时长（秒）
  select coalesce(sum(seconds), 0) into v_total_seconds
  from public.user_game_playtime
  where user_id = v_uid;

  -- 极难达成等级公式（按总小时数）：
  -- Lv.1: 0h | Lv.2: 1h | Lv.3: 4h | Lv.4: 9h | Lv.5: 16h ... Lv.10: 81h | Lv.20: 361h
  -- 公式：Level = floor(sqrt(总小时数)) + 1
  v_new_level := floor(sqrt(v_total_seconds / 3600.0))::integer + 1;

  update public.profiles
  set exp = v_total_seconds,
      level = greatest(level, v_new_level),
      updated_at = now()
  where id = v_uid;
end;
$$;
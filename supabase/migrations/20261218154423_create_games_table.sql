create table if not exists public.games (
  id uuid default gen_random_uuid() primary key,
  game_key text unique not null,          -- 对应前端启动标识，如 'td', 'mario'
  title_zh text not null,
  title_ja text not null,
  category text not null,                 -- 'tower-defense' | 'battle' | 'multiplayer' | 'voice-room'
  cover_url text not null,                -- 封面图路径
  preview_video_url text,                 -- 推荐位动态视频路径
  is_featured boolean default false,      -- 是否为推荐位（每个分类只设一个为 true）
  sort_order integer default 0,
  created_at timestamptz default now()
);

-- 公开可读
alter table public.games enable row level security;
create policy "Allow public read games" on public.games
  for select using (true);

-- 插入你现有的两款游戏作为示例数据
insert into public.games (game_key, title_zh, title_ja, category, cover_url, preview_video_url, is_featured, sort_order)
values
  ('td', '⚡ 星陨战略塔防', '⚡ 星隕ストラテジーTD', 'tower-defense', './shardstorm-main/cover.jpg', './shardstorm-main/preview.mp4', true, 1),
  ('mario', '🔥 超级马里奥', '🔥 スーパーマリオ', 'battle', './mario/cover.jpg', './mario/preview.mp4', true, 2)
on conflict (game_key) do nothing;
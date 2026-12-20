insert into public.games (
  game_key,
  title_zh,
  title_ja,
  category,
  cover_url,
  preview_video_url,
  is_featured,
  sort_order
) values (
  '2048',
  '2048 数字合成',
  '2048 パズル',
  'battle',           -- 可改成你想要的分类（如 'featured' / 'all' / 'battle'）
  './2048/meta/apple-touch-icon.png', -- 先用自带图标当封面，之后可换大图
  null,               -- 暂无预览视频先填 null
  true,               -- 设为 true 会直接出现在「🔥 推荐」栏
  3                   -- 排序顺序，数字越小越靠前
);
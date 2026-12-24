create table if not exists public.feedback (
  id bigserial primary key,
  page text not null default 'phonetics',  -- 区分来源：'phonetics' | 'main' 等
  type text not null,                      -- 反馈类型：发音有误 / 界面建议 / 其他
  content text not null,                   -- 反馈内容
  created_at timestamptz default now()
);

alter table public.feedback enable row level security;

-- 允许任何人提交反馈（匿名写入）
create policy "allow insert feedback" on public.feedback
  for insert with check (true);
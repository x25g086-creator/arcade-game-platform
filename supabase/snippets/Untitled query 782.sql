-- 为 profiles 表增加真实绑定邮箱字段（不影响原有的虚拟登录邮箱）
alter table public.profiles
  add column if not exists bind_email text;

-- 确保用户只能更新自己的 bind_email
drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles
  for update
  using (auth.uid() = id)
  with check (auth.uid() = id);
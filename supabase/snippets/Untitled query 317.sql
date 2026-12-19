-- 1. 给 profiles 表增加昵称和上次改名时间字段
alter table public.profiles
  add column if not exists nickname text,
  add column if not exists nickname_updated_at timestamptz;

-- 2. 限制昵称长度（2~10 个字符，支持中文/日文/符号）
alter table public.profiles
  drop constraint if exists profiles_nickname_len_check;
alter table public.profiles
  add constraint profiles_nickname_len_check
  check (nickname is null or char_length(trim(nickname)) between 2 and 10);

-- 3. 带 7 天冷却限制的安全改名函数
create or replace function public.update_my_nickname(p_new_nickname text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clean text := trim(p_new_nickname);
  v_last timestamptz;
begin
  if v_uid is null then
    raise exception '请先登录后再修改昵称';
  end if;

  if char_length(v_clean) < 2 or char_length(v_clean) > 10 then
    raise exception '昵称长度需在 2～10 个字符之间';
  end if;

  select nickname_updated_at into v_last
  from public.profiles
  where id = v_uid;

  -- 7 天冷却限制（第一次设置昵称不受限）
  if v_last is not null and now() < v_last + interval '7 days' then
    raise exception '每 7 天只能修改一次昵称，请稍后再试';
  end if;

  update public.profiles
  set nickname = v_clean,
      nickname_updated_at = now(),
      updated_at = now()
  where id = v_uid;

  return v_clean;
end;
$$;
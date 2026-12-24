create or replace function public.get_feedback(admin_pass text, filter_page text default 'all')
returns setof public.feedback
language plpgsql
security definer
as $$
begin
  if admin_pass <> '这里填你想要的简单密码' then
    raise exception '密码错误';
  end if;

  if filter_page = 'all' then
    return query select * from public.feedback order by created_at desc limit 100;
  else
    return query select * from public.feedback where page = filter_page order by created_at desc limit 100;
  end if;
end;
$$;
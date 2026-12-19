-- 先删除旧视图再重建（避免 PostgreSQL 因列顺序/新增列报错）
drop view if exists public.arcade_leaderboard;

create view public.arcade_leaderboard as
select
  s.user_id,
  s.username,
  p.nickname,
  s.avatar,
  s.best_wave
from public.arcade_saves s
left join public.profiles p on p.id = s.user_id
where s.best_wave > 0
order by s.best_wave desc
limit 20;

-- 确保匿名/登录用户都有查询权限
grant select on public.arcade_leaderboard to anon, authenticated;
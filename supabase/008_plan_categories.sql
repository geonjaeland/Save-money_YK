-- =====================================================================
-- 008: 계획 분류 (대분류 → 세부항목) — 보험·생활비·저축·용돈·기타 …
--   007 다음에 실행하세요. 여러 번 실행해도 안전합니다.
-- =====================================================================
create table if not exists plan_categories (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  parent_id    uuid references plan_categories(id) on delete cascade,   -- null 이면 대분류
  name         text not null check (char_length(name) between 1 and 20),
  icon         text not null default '',
  color        text not null default '#8E8E93',
  sort_order   int  not null default 0,
  created_at   timestamptz not null default now()
);
create index if not exists plan_categories_household_idx on plan_categories (household_id);

alter table plan_categories enable row level security;
drop policy if exists "members manage plan categories" on plan_categories;
create policy "members manage plan categories" on plan_categories
  for all using (is_member(household_id)) with check (is_member(household_id));
grant select, insert, update, delete on plan_categories to authenticated;

alter table plans add column if not exists category_id uuid references plan_categories(id) on delete set null;

-- 이미 있는 가계부에 기본 대분류 넣기 (계획 분류가 하나도 없는 가계부만)
insert into plan_categories (household_id, name, icon, color, sort_order)
select h.id, d.name, d.icon, d.color, d.ord
from households h
cross join (values
  ('보험',   '🛡️', '#5B8DEF', 1),
  ('생활비', '🛒', '#F2A65A', 2),
  ('저축',   '🐷', '#7BC8A4', 3),
  ('용돈',   '💸', '#C39BD3', 4),
  ('기타',   '📦', '#A0A7B8', 5)
) as d(name, icon, color, ord)
where not exists (select 1 from plan_categories c where c.household_id = h.id);

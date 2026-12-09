-- =====================================================================
-- 007: 계획 — 가족 구성원별로 매달 내야 하는 돈 (항목 · 금액 · 입금 계좌 · 기간)
--   006 다음에 실행하세요. 여러 번 실행해도 안전합니다.
-- =====================================================================
create table if not exists plans (
  id             uuid primary key default gen_random_uuid(),
  household_id   uuid not null references households(id) on delete cascade,
  member_id      uuid references auth.users(id) on delete set null,      -- null 이면 공동
  name           text not null check (char_length(name) between 1 and 30),
  amount         bigint not null check (amount >= 0),
  bank           text check (bank is null or char_length(bank) <= 30),
  account_number text check (account_number is null or char_length(account_number) <= 40),
  holder         text check (holder is null or char_length(holder) <= 30),
  pay_day        int  check (pay_day is null or pay_day between 1 and 31),
  memo           text check (memo is null or char_length(memo) <= 200),
  start_month    date not null check (extract(day from start_month) = 1),
  end_month      date check (end_month is null or (extract(day from end_month) = 1 and end_month >= start_month)),
  sort_order     int  not null default 0,
  created_at     timestamptz not null default now()
);
create index if not exists plans_household_idx on plans (household_id);

alter table plans enable row level security;
drop policy if exists "members manage plans" on plans;
create policy "members manage plans" on plans
  for all using (is_member(household_id)) with check (is_member(household_id));
grant select, insert, update, delete on plans to authenticated;

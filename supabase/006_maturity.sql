-- =====================================================================
-- 006: 저축·투자 계좌 만기일
--   005 다음에 실행하세요. 여러 번 실행해도 안전합니다.
-- =====================================================================
alter table accounts add column if not exists maturity_date date;

-- 잔액 뷰에 만기일 추가 (열은 맨 뒤에만 추가할 수 있음)
create or replace view account_balances with (security_invoker = true) as
select
  a.id, a.household_id, a.name, a.type, a.owner_id, a.initial_balance, a.archived_at, a.created_at,
  (
    a.initial_balance
    + coalesce((select sum(case when t.type = 'income' then t.amount else -t.amount end)
                from transactions t where t.account_id = a.id), 0)
    + coalesce((select sum(t.amount) from transactions t
                where t.to_account_id = a.id and t.type = 'transfer'), 0)
  )::bigint as balance,
  a.group_id,
  a.note,
  a.maturity_date
from accounts a;

grant select on account_balances to authenticated;

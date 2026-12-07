-- =====================================================================
-- 002: 결제수단 숨김(보관) + 계좌별 잔액 뷰
-- 이미 schema.sql 을 실행한 프로젝트라면 이 파일만 SQL Editor 에서 Run 하세요.
-- (새로 시작한다면 schema.sql 다음에 이 파일도 실행하면 됩니다. 여러 번 실행해도 안전합니다.)
-- =====================================================================

-- 내역이 남아 있는 결제수단은 지우지 않고 숨김 처리합니다 (과거 기록 보존)
alter table accounts add column if not exists archived_at timestamptz;

-- 계좌별 현재 잔액
--   잔액 = 시작 잔액 + 수입 - 지출 - 보낸 이체 + 받은 이체
--   카드는 쓸수록 마이너스가 되고, 통장에서 카드로 이체(카드값 납부)하면 0 으로 돌아옵니다.
-- security_invoker = true : 뷰를 조회하는 사람의 권한(RLS)이 그대로 적용됨
create or replace view account_balances with (security_invoker = true) as
select
  a.id,
  a.household_id,
  a.name,
  a.type,
  a.owner_id,
  a.initial_balance,
  a.archived_at,
  a.created_at,
  (
    a.initial_balance
    + coalesce((
        select sum(case when t.type = 'income' then t.amount else -t.amount end)
        from transactions t
        where t.account_id = a.id
      ), 0)
    + coalesce((
        select sum(t.amount)
        from transactions t
        where t.to_account_id = a.id and t.type = 'transfer'
      ), 0)
  )::bigint as balance
from accounts a;

create index if not exists transactions_account_idx on transactions (account_id);
create index if not exists transactions_to_account_idx on transactions (to_account_id);

-- 잔액 뷰 사용 권한 (RLS 는 security_invoker 로 그대로 적용)
grant select on account_balances to authenticated;

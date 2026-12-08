-- =====================================================================
-- 005: 계좌 메모 (해지·만기·상환 메모 등)
--   004 다음에 실행하세요. 여러 번 실행해도 안전합니다.
-- =====================================================================
alter table accounts add column if not exists note text;
alter table accounts drop constraint if exists accounts_note_length;
alter table accounts add constraint accounts_note_length check (note is null or char_length(note) <= 200);

-- 잔액 뷰에 메모 추가 (열은 맨 뒤에만 추가할 수 있음)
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
  a.note
from accounts a;

grant select on account_balances to authenticated;

-- =====================================================================
-- 004: 자산 분류(대분류-소분류) · 카테고리 아이콘 · 월 반복 내역
--   schema.sql → 002 → 003 다음에 실행하세요. 여러 번 실행해도 안전합니다.
--   (이 파일을 실행한 뒤에는 002 를 다시 실행하지 마세요: 잔액 뷰에 열이 추가됩니다)
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 카테고리 아이콘 (대분류-소분류는 기존 categories.parent_id 사용)
-- ---------------------------------------------------------------------
alter table categories add column if not exists icon text not null default '';

-- ---------------------------------------------------------------------
-- 2. 자산 분류: 대분류(kind 고정: 현금/은행/카드/저축/투자/대출) → 소분류
-- ---------------------------------------------------------------------
create table if not exists asset_groups (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  parent_id    uuid references asset_groups(id) on delete cascade,   -- null 이면 대분류
  name         text not null check (char_length(name) between 1 and 20),
  kind         text not null check (kind in ('cash', 'bank', 'card', 'savings', 'investment', 'loan')),
  sort_order   int  not null default 0,
  created_at   timestamptz not null default now()
);
create index if not exists asset_groups_household_idx on asset_groups (household_id);

alter table accounts add column if not exists group_id uuid references asset_groups(id) on delete set null;
alter table accounts drop constraint if exists accounts_type_check;
alter table accounts add constraint accounts_type_check
  check (type in ('cash', 'bank', 'card', 'savings', 'investment', 'loan'));

-- 잔액 뷰에 분류(group_id) 추가 (열은 맨 뒤에만 추가할 수 있음)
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
  a.group_id
from accounts a;

-- ---------------------------------------------------------------------
-- 3. 월 반복 내역 (월세, 구독료, 적금 자동이체 …)
-- ---------------------------------------------------------------------
create table if not exists recurring_rules (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references households(id) on delete cascade,
  type          text not null check (type in ('income', 'expense', 'transfer')),
  amount        bigint not null check (amount > 0),
  account_id    uuid not null references accounts(id) on delete cascade,
  to_account_id uuid references accounts(id) on delete cascade,
  category_id   uuid references categories(id) on delete set null,
  memo          text,
  day_of_month  int  not null check (day_of_month between 1 and 31),   -- 31 이면 그 달 마지막 날
  start_month   date not null check (extract(day from start_month) = 1),
  end_month     date check (end_month is null or extract(day from end_month) = 1),
  last_month    date,                                                  -- 마지막으로 내역을 만든 달
  active        boolean not null default true,
  created_by    uuid not null default auth.uid() references auth.users(id),
  created_at    timestamptz not null default now(),
  constraint recurring_shape check (
    (type = 'transfer' and to_account_id is not null and to_account_id <> account_id)
    or (type <> 'transfer' and to_account_id is null)
  )
);
create index if not exists recurring_rules_household_idx on recurring_rules (household_id);

alter table transactions add column if not exists recurring_id uuid references recurring_rules(id) on delete set null;
create unique index if not exists transactions_recurring_once on transactions (recurring_id, date) where recurring_id is not null;

-- 날짜가 된 반복 내역을 실제 내역으로 만들기 (화면을 열 때 호출. 이미 만든 달은 건너뜀)
create or replace function apply_recurring(hid uuid) returns int
language plpgsql security definer set search_path = public as $$
declare
  r     record;
  m     date;
  d     date;
  today date := (now() at time zone 'Asia/Seoul')::date;
  cur   date := date_trunc('month', (now() at time zone 'Asia/Seoul'))::date;
  n     int := 0;
  k     int;
begin
  if not is_member(hid) then raise exception '가계부 구성원이 아니에요'; end if;

  for r in select * from recurring_rules where household_id = hid and active for update skip locked loop
    m := greatest(coalesce((r.last_month + interval '1 month')::date, r.start_month), r.start_month);
    while m <= cur and (r.end_month is null or m <= r.end_month) loop
      d := least(m + (r.day_of_month - 1), (m + interval '1 month' - interval '1 day')::date);
      exit when d > today;
      insert into transactions (household_id, date, type, amount, account_id, to_account_id, category_id, memo, created_by, recurring_id)
      values (hid, d, r.type, r.amount, r.account_id, r.to_account_id,
              case when r.type = 'transfer' then null else r.category_id end, r.memo, r.created_by, r.id)
      on conflict (recurring_id, date) where recurring_id is not null do nothing;
      get diagnostics k = row_count;
      n := n + k;
      update recurring_rules set last_month = m where id = r.id;
      m := (m + interval '1 month')::date;
    end loop;
  end loop;
  return n;
end $$;

-- ---------------------------------------------------------------------
-- 4. 새 가계부의 기본 분류 (지출 대-소분류 · 자산 대-소분류)
-- ---------------------------------------------------------------------
create or replace function seed_household_defaults(hid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  e   jsonb;
  pid uuid;
  sub text;
  i   int := 0;
  j   int;
begin
  -- 지출: [이름, 아이콘, 색, [소분류…]]
  for e in select * from jsonb_array_elements('[
    ["주거/통신","🏠","#8E8E93",["관리비","공과금","통신비","월세","전세대출금"]],
    ["보험","🛡️","#5856D6",[]],
    ["교통/차량","🚗","#007AFF",["대중교통","택시","주유","정비","렌트","주차"]],
    ["식비","🍚","#FF9500",["식료품","간식","외식","배달"]],
    ["생활용품","🧺","#5AC8FA",["가구","가전","주방","욕실","잡화"]],
    ["취미/여가","🎬","#FF2D55",["영화공연","음악도서","어플","여행","운동"]],
    ["패션/미용","👗","#AF52DE",["옷","화장품","헤어","세탁"]],
    ["달퐁이","🐱","#FFCC00",[]],
    ["부모님","👵","#A2845E",[]],
    ["경조사비","🎁","#34C759",["경조사비","회비","선물"]],
    ["건강","💊","#FF3B30",["병원","약국","영양제"]],
    ["교육","📚","#30B0C7",["학비","학원비","교재비","육아"]],
    ["용돈","💸","#00C7BE",[]]
  ]'::jsonb) loop
    i := i + 1;
    insert into categories (household_id, name, type, icon, color, sort_order)
      values (hid, e->>0, 'expense', e->>1, e->>2, i) returning id into pid;
    j := 0;
    for sub in select jsonb_array_elements_text(e->3) loop
      j := j + 1;
      insert into categories (household_id, name, type, icon, color, sort_order, parent_id)
        values (hid, sub, 'expense', '', e->>2, j, pid);
    end loop;
  end loop;

  -- 수입
  insert into categories (household_id, name, type, icon, color, sort_order) values
    (hid, '월급',     'income', '💰', '#34C759', 1),
    (hid, '상여',     'income', '🏅', '#30D158', 2),
    (hid, '부수입',   'income', '💵', '#00C7BE', 3),
    (hid, '금융소득', 'income', '🏦', '#007AFF', 4),
    (hid, '용돈',     'income', '🤑', '#FFCC00', 5),
    (hid, '기타 수입','income', '📥', '#8E8E93', 6);

  -- 자산: [이름, kind, [소분류…]]
  i := 0;
  for e in select * from jsonb_array_elements('[
    ["현금","cash",[]],
    ["은행","bank",["계좌","체크카드"]],
    ["카드","card",["신용카드"]],
    ["저축","savings",["적금","예금","청약"]],
    ["투자","investment",["주식","ISA","연금"]],
    ["대출","loan",["전세대출","신용대출"]]
  ]'::jsonb) loop
    i := i + 1;
    insert into asset_groups (household_id, name, kind, sort_order)
      values (hid, e->>0, e->>1, i) returning id into pid;
    j := 0;
    for sub in select jsonb_array_elements_text(e->2) loop
      j := j + 1;
      insert into asset_groups (household_id, name, kind, sort_order, parent_id) values (hid, sub, e->>1, j, pid);
    end loop;
  end loop;
end $$;

-- 가구 만들기: 새 기본 분류 사용
create or replace function create_household(p_name text, p_nickname text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  hid uuid;
begin
  if auth.uid() is null then
    raise exception '로그인이 필요합니다';
  end if;

  insert into households (name) values (p_name) returning id into hid;
  insert into household_members (household_id, user_id, nickname, role)
    values (hid, auth.uid(), p_nickname, 'owner');

  perform seed_household_defaults(hid);

  insert into accounts (household_id, name, type, group_id)
    select hid, '현금', 'cash', id from asset_groups where household_id = hid and kind = 'cash' and parent_id is null;
  insert into accounts (household_id, name, type, group_id)
    select hid, '생활비 통장', 'bank', id from asset_groups where household_id = hid and name = '계좌' and parent_id is not null;

  return hid;
end $$;

-- ---------------------------------------------------------------------
-- 5. 권한
-- ---------------------------------------------------------------------
alter table asset_groups    enable row level security;
alter table recurring_rules enable row level security;

drop policy if exists "members manage asset groups" on asset_groups;
create policy "members manage asset groups" on asset_groups
  for all using (is_member(household_id)) with check (is_member(household_id));
drop policy if exists "members manage recurring" on recurring_rules;
create policy "members manage recurring" on recurring_rules
  for all using (is_member(household_id)) with check (is_member(household_id));

grant select, insert, update, delete on asset_groups, recurring_rules to authenticated;
grant select on account_balances to authenticated;
revoke execute on function seed_household_defaults(uuid) from public, anon, authenticated;
grant execute on function apply_recurring(uuid) to authenticated;

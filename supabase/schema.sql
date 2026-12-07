-- =====================================================================
-- 가족 가계부 스키마 (Supabase / PostgreSQL)
-- Supabase 대시보드 > SQL Editor 에 통째로 붙여넣고 Run 하세요.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 테이블
-- ---------------------------------------------------------------------

-- 가구(가족 단위). 모든 데이터는 household_id 로 묶입니다.
create table households (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  invite_code text not null unique default substr(md5(random()::text), 1, 8),
  created_at  timestamptz not null default now()
);

-- 가구 구성원 (로그인한 사용자 ↔ 가구)
create table household_members (
  household_id uuid not null references households(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  nickname     text not null,                                   -- 예: 엄마, 아빠, 민수
  role         text not null default 'member' check (role in ('owner', 'member')),
  joined_at    timestamptz not null default now(),
  primary key (household_id, user_id)
);

-- 자산/결제수단
create table accounts (
  id              uuid primary key default gen_random_uuid(),
  household_id    uuid not null references households(id) on delete cascade,
  name            text not null,                                -- 예: 현금, 국민은행, 아빠 신한카드
  type            text not null check (type in ('cash', 'bank', 'card')),
  owner_id        uuid references auth.users(id) on delete set null, -- null 이면 공용
  initial_balance bigint not null default 0,
  created_at      timestamptz not null default now()
);

-- 카테고리
create table categories (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  name         text not null,
  type         text not null check (type in ('income', 'expense')),
  parent_id    uuid references categories(id) on delete set null,
  color        text not null default '#94a3b8',
  sort_order   int  not null default 0
);

-- 거래 내역 (핵심)
create table transactions (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references households(id) on delete cascade,
  date          date not null,
  type          text not null check (type in ('income', 'expense', 'transfer')),
  amount        bigint not null check (amount > 0),             -- 원 단위 정수
  account_id    uuid not null references accounts(id) on delete restrict,
  to_account_id uuid references accounts(id) on delete restrict,-- 이체일 때만
  category_id   uuid references categories(id) on delete set null,
  memo          text,
  created_by    uuid not null default auth.uid() references auth.users(id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- 이체는 받는 계좌가 있어야 하고, 수입/지출은 받는 계좌가 없어야 함
  constraint transfer_shape check (
    (type = 'transfer' and to_account_id is not null and to_account_id <> account_id)
    or (type <> 'transfer' and to_account_id is null)
  )
);
create index transactions_household_date_idx on transactions (household_id, date desc);

-- 월 예산 (month 는 그 달 1일로 저장: 2026-12-01)
create table budgets (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  month        date not null check (extract(day from month) = 1),
  category_id  uuid references categories(id) on delete cascade, -- null 이면 전체 예산
  amount       bigint not null check (amount >= 0),
  unique (household_id, month, category_id)
);

-- updated_at 자동 갱신
create function touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger transactions_touch before update on transactions
  for each row execute function touch_updated_at();

-- ---------------------------------------------------------------------
-- 2. 권한 (Row Level Security) : 같은 가구 구성원만 데이터에 접근
-- ---------------------------------------------------------------------

-- security definer 로 만들어 household_members 정책의 재귀 문제를 피함
create function is_member(hid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from household_members
    where household_id = hid and user_id = auth.uid()
  );
$$;

alter table households        enable row level security;
alter table household_members enable row level security;
alter table accounts          enable row level security;
alter table categories        enable row level security;
alter table transactions      enable row level security;
alter table budgets           enable row level security;

-- 가구: 구성원만 조회, 소유자만 이름 변경 (생성은 아래 RPC 로만)
create policy "members read household" on households
  for select using (is_member(id));
create policy "owner updates household" on households
  for update using (
    exists (select 1 from household_members
            where household_id = id and user_id = auth.uid() and role = 'owner')
  );

-- 구성원: 같은 가구끼리 조회, 본인 닉네임 수정, 본인 탈퇴 (가입은 RPC 로만)
create policy "members read members" on household_members
  for select using (is_member(household_id));
create policy "member updates self" on household_members
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "member leaves" on household_members
  for delete using (user_id = auth.uid());

-- 나머지 테이블: 같은 가구 구성원이면 읽기/쓰기 모두 가능
create policy "members manage accounts" on accounts
  for all using (is_member(household_id)) with check (is_member(household_id));
create policy "members manage categories" on categories
  for all using (is_member(household_id)) with check (is_member(household_id));
create policy "members manage transactions" on transactions
  for all using (is_member(household_id)) with check (is_member(household_id));
create policy "members manage budgets" on budgets
  for all using (is_member(household_id)) with check (is_member(household_id));

-- ---------------------------------------------------------------------
-- 3. RPC 함수 : 가구 만들기 / 초대코드로 참여하기
-- ---------------------------------------------------------------------

create function create_household(p_name text, p_nickname text) returns uuid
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

  -- 기본 결제수단
  insert into accounts (household_id, name, type) values
    (hid, '현금', 'cash'),
    (hid, '생활비 통장', 'bank');

  -- 기본 카테고리
  insert into categories (household_id, name, type, color, sort_order) values
    (hid, '식비',       'expense', '#f97316', 1),
    (hid, '카페·간식',  'expense', '#a16207', 2),
    (hid, '생활용품',   'expense', '#0ea5e9', 3),
    (hid, '교통',       'expense', '#6366f1', 4),
    (hid, '주거·통신',  'expense', '#64748b', 5),
    (hid, '의료·건강',  'expense', '#ef4444', 6),
    (hid, '교육',       'expense', '#8b5cf6', 7),
    (hid, '문화·여가',  'expense', '#ec4899', 8),
    (hid, '경조사',     'expense', '#14b8a6', 9),
    (hid, '기타 지출',  'expense', '#94a3b8', 10),
    (hid, '월급',       'income',  '#16a34a', 1),
    (hid, '부수입',     'income',  '#22c55e', 2),
    (hid, '용돈',       'income',  '#84cc16', 3),
    (hid, '기타 수입',  'income',  '#94a3b8', 4);

  return hid;
end $$;

create function join_household(p_code text, p_nickname text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  hid uuid;
begin
  if auth.uid() is null then
    raise exception '로그인이 필요합니다';
  end if;

  select id into hid from households where invite_code = lower(trim(p_code));
  if hid is null then
    raise exception '초대 코드가 올바르지 않습니다';
  end if;

  insert into household_members (household_id, user_id, nickname)
    values (hid, auth.uid(), p_nickname)
    on conflict (household_id, user_id) do nothing;

  return hid;
end $$;

-- ---------------------------------------------------------------------
-- 4. (선택) 실시간 반영 : 가족이 입력하면 내 화면에도 바로 뜨게
-- ---------------------------------------------------------------------
alter publication supabase_realtime add table transactions;

-- ---------------------------------------------------------------------
-- 5. 앱(로그인한 사용자)에 표 사용 권한 부여
--   새 Supabase 프로젝트는 SQL Editor 로 만든 표에 권한을 자동으로 주지 않는 경우가 있어 명시합니다.
--   실제로 볼 수 있는 행은 위의 RLS 정책이 제한합니다.
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

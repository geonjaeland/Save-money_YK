-- =====================================================================
-- 003: 가족 전용 가입 제한
--   등록한 이메일만 회원가입할 수 있습니다. (DB 에서 막으므로 API 를 직접 불러도 우회 불가)
--   schema.sql → 002_accounts.sql 다음에 SQL Editor 에서 Run 하세요. 여러 번 실행해도 안전합니다.
--
--   ★ 아래 맨 끝의 insert 문에 가족 이메일을 넣고 실행하세요.
--   나중에 가족을 추가/삭제할 때도 SQL Editor 에서:
--     insert into allowed_emails (email) values ('new@example.com') on conflict do nothing;
--     delete from allowed_emails where email = 'old@example.com';
-- =====================================================================

-- 가입을 허용할 이메일 목록
create table if not exists allowed_emails (
  email      text primary key check (email = lower(email)),
  created_at timestamptz not null default now()
);

-- RLS 를 켜고 정책은 만들지 않음 → 앱(API)에서는 이 목록을 읽거나 바꿀 수 없고 SQL Editor 에서만 관리
alter table allowed_emails enable row level security;

-- 새 사용자가 만들어지기 직전에 이메일을 검사
create or replace function enforce_allowed_email() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.email is null or not exists (
    select 1 from public.allowed_emails where email = lower(new.email)
  ) then
    raise exception 'signup_not_allowed: 가족으로 등록된 이메일만 가입할 수 있습니다';
  end if;
  return new;
end $$;

drop trigger if exists enforce_allowed_email on auth.users;
create trigger enforce_allowed_email
  before insert on auth.users
  for each row execute function enforce_allowed_email();

-- 이메일 변경으로 우회하는 것도 막기
drop trigger if exists enforce_allowed_email_update on auth.users;
create trigger enforce_allowed_email_update
  before update of email on auth.users
  for each row
  when (new.email is distinct from old.email)
  execute function enforce_allowed_email();

-- ★ 가족 이메일을 여기에 적으세요 (소문자로 저장됩니다)
insert into allowed_emails (email) values
  (lower('me@example.com')),
  (lower('family@example.com'))
on conflict do nothing;

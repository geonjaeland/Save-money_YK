# Save money_YK (Next.js + Supabase)

가족이 함께 쓰는 가계부입니다.

## 폴더 구조

```
Save money_YK/
├─ supabase/schema.sql          # DB 테이블 + 권한(RLS) + 가구 생성/참여 함수
├─ supabase/002_accounts.sql    # 결제수단 숨김 + 계좌별 잔액 뷰
├─ supabase/003_family_only.sql # 가족 이메일만 가입 허용
├─ proxy.ts                     # 로그인 세션 갱신, 비로그인 시 /login 으로 이동
├─ lib/
│  ├─ supabase/client.ts        # 브라우저용 Supabase 클라이언트
│  ├─ supabase/server.ts        # 서버용 Supabase 클라이언트
│  ├─ household.ts              # 현재 사용자의 가구/구성원 불러오기
│  └─ format.ts                 # 금액·날짜 포맷
└─ app/
   ├─ layout.tsx, globals.css, nav.tsx
   ├─ realtime.tsx              # 가족이 입력하면 화면 자동 새로고침
   ├─ login/page.tsx            # 구글 자동 로그인 + 이메일 로그인/회원가입
   ├─ auth/callback/route.ts    # 구글 로그인 후 세션 만들기
   ├─ onboarding/page.tsx       # 새 가계부 만들기 / 초대 코드로 참여
   ├─ page.tsx                  # 홈: 월 요약 + 날짜별 내역 (누가 썼는지 표시)
   ├─ new/                      # 내역 추가 (지출/수입/이체)
   │  ├─ page.tsx
   │  ├─ transaction-form.tsx   # 추가·수정 공용 폼
   │  └─ actions.ts             # 저장(추가/수정), 삭제
   ├─ tx/[id]/page.tsx          # 내역 수정/삭제 (홈에서 내역을 누르면 열림)
   ├─ stats/                    # 통계: 카테고리 도넛, 사람별 지출
   │  └─ page.tsx
   ├─ accounts/                 # 결제수단: 잔액, 금액 이동, 추가, 이름 변경, 삭제/숨김
   │  ├─ page.tsx
   │  ├─ transfer-form.tsx
   │  ├─ add-account-form.tsx
   │  ├─ account-buttons.tsx
   │  └─ actions.ts
   └─ settings/                 # 설정: 가계부·내 이름, 초대 코드, 구성원, 카테고리, 로그아웃
      ├─ page.tsx
      ├─ settings-forms.tsx
      └─ actions.ts
```

## 실행 방법

1. https://supabase.com 에서 새 프로젝트를 만듭니다.
2. 대시보드 **SQL Editor** 에서 아래 순서로 붙여넣고 **Run** 합니다.
   1. `supabase/schema.sql`
   2. `supabase/002_accounts.sql`
   3. `supabase/003_family_only.sql` — **맨 아래 이메일을 가족 이메일로 바꾼 뒤** 실행 (가족만 가입 가능)
3. **Project Settings > API Keys** 에서 Project URL 과 publishable key(또는 예전 anon key)를 복사합니다.
4. `.env.example` 을 `.env.local` 로 복사하고 값을 채웁니다.
5. 실행:
   ```bash
   npm install
   npm run dev
   ```
6. http://localhost:3000 에서 회원가입 → 가계부 만들기 → **설정** 화면의 **초대 코드**를 가족에게 알려주면,
   가족은 회원가입 후 "참여하기"에 그 코드를 입력하면 됩니다.

> Supabase **Authentication > Sign In / Providers > Email** 의 **"Confirm email" 은 켜 두세요.**
> 꺼 두면 가족 이메일 주소를 아는 다른 사람이 먼저 그 주소로 가입해 버릴 수 있습니다.

## 보안 (누가 무엇을 볼 수 있나)

이 저장소는 공개되어 있어도 **가계부 데이터는 공개되지 않습니다.** 코드에는 비밀값이 없고, 데이터는 Supabase 서버에서 막습니다.

1. **로그인 필수** — `proxy.ts` 가 로그인하지 않은 접속을 모두 `/login` 으로 보냅니다.
2. **가족만 가입** — `003_family_only.sql` 이 `allowed_emails` 에 없는 이메일의 가입을 DB 에서 거부합니다.
   (API 를 직접 불러도 우회되지 않고, 이 목록 자체도 앱에서는 읽을 수 없습니다.)
3. **우리 가구 데이터만** — 모든 테이블에 RLS 가 걸려 있어 같은 가구 구성원만 읽고 쓸 수 있습니다.

- `.env.local` 의 publishable key 는 브라우저에 공개되는 용도의 키라 노출돼도 괜찮습니다.
  **secret / service_role 키는 이 앱에 쓰지 않으며, 절대 저장소나 Vercel 환경변수에 넣지 마세요.**
- 가족 추가: SQL Editor 에서 `insert into allowed_emails (email) values ('new@example.com') on conflict do nothing;`

## 화면

| 탭 | 할 수 있는 일 |
| --- | --- |
| 내역 | 월별 수입·지출·합계, 날짜별 내역. 내역을 누르면 수정/삭제 |
| 통계 | 카테고리별 지출 도넛과 비율, 사람별 지출 |
| 결제수단 | 계좌별 잔액, 카드 결제 예정 금액, 순자산, 금액 이동, 추가·이름 변경·삭제(숨김)·되살리기 |
| 설정 | 가계부 이름(만든 사람만), 내 이름, 초대 코드 복사, 구성원, 카테고리 추가·이름·색·삭제, 로그아웃 |

## 결제수단과 잔액 규칙

- 잔액 = 시작 잔액 + 수입 − 지출 − 보낸 이체 + 받은 이체
- 카드는 쓸수록 마이너스(결제 예정 금액)가 되고, 통장 → 카드로 이동하면(카드값 납부) 줄어듭니다.
- 삭제할 때 그 결제수단으로 기록한 내역이 없으면 완전히 지우고, 내역이 있으면 기록을 지키기 위해
  목록에서만 숨깁니다. 숨긴 결제수단은 결제수단 화면 맨 아래에서 되살릴 수 있어요.

## 실시간 반영

`schema.sql` 맨 아래의 `alter publication supabase_realtime add table transactions;` 덕분에
가족이 내역을 입력·수정·삭제하면 홈/통계 화면이 자동으로 새로고침됩니다.

## 배포

GitHub 에 올린 뒤 Vercel 에서 Import 하고, 환경변수 두 개만 넣으면 됩니다.
그다음 Supabase **Authentication > URL Configuration** 의 Site URL 을 배포 주소로 바꿔 주세요.

## 다음에 붙일 수 있는 기능

- PWA: 홈 화면에 앱처럼 설치
- 반복 내역 (월세, 구독료 자동 입력)

## 구글 자동 로그인

Supabase 에 구글 로그인을 켜 두면 `/login` 이 자동으로 구글로 넘어갑니다.
브라우저에 구글 계정이 로그인돼 있고 한 번 허용했다면 클릭 없이 바로 들어옵니다.
(로그아웃 직후에는 자동으로 넘기지 않습니다. 구글이 꺼져 있으면 이메일 로그인 화면이 나옵니다.)

1. **Google Cloud Console** → APIs & Services → **OAuth 동의 화면** 설정 후 → **사용자 인증 정보 → OAuth 클라이언트 ID**
   - 애플리케이션 유형: **웹 애플리케이션**
   - 승인된 리디렉션 URI: `https://<프로젝트ID>.supabase.co/auth/v1/callback`
2. **Supabase** → Authentication → **Sign In / Providers → Google** 켜고 클라이언트 ID·보안 비밀 붙여넣기
3. **Supabase** → Authentication → **URL Configuration**
   - Site URL: 배포 주소 (예: `https://save-money-yk.vercel.app`)
   - Redirect URLs: `https://save-money-yk.vercel.app/auth/callback`, `http://localhost:3000/auth/callback`
4. 구글 계정 이메일을 `allowed_emails` 에 넣기 (가입 제한 때문에, 목록에 없는 구글 계정은 거부됩니다)

> 이 저장소는 공개라서 가족 이메일을 코드에 적지 않습니다. 허용 이메일은 Supabase DB 에만 둡니다.

## 구글 드라이브 백업

백업 화면의 **백업하기 → 구글 드라이브에 올리기** 는 구글 로그인 설정을 그대로 씁니다. 추가로 한 번만:

1. **Google Cloud Console** (구글 로그인에 쓰는 프로젝트) → APIs & Services → Library → **Google Drive API** → 사용
2. OAuth 동의 화면 → **데이터 액세스(범위)** 에 `https://www.googleapis.com/auth/drive.file` 추가 (이 앱이 만든 파일만 다루는 권한)

파일은 각자 드라이브의 `가계부 백업` 폴더에 쌓입니다. 구글 토큰은 DB 에 저장하지 않고 50분짜리 쿠키에만 둡니다.

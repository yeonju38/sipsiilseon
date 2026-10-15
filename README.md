# 십시일선

지인들이 소액씩 보태서, 생일에 진짜 갖고 싶던 선물 하나를 받는 생일 펀딩 앱 (데모 포트폴리오).
모든 결제는 테스트 결제입니다.

## 화면
| 주소 | 화면 |
| --- | --- |
| `/` | 시작 (주최자 / 참여자 고르기, 참여자는 링크·코드 입력) |
| `/login` | 주최자 로그인·가입 (아이디+비밀번호) |
| `/new` | 펀딩 개설 (AI 선물 추천 챗봇) |
| `/mypage` | 내 펀딩 목록, 포인트 |
| `/mypage/{id}` | 마이페이지 (참여자별 금액, 조기 마감, 상품 담기·한 번에 결제·배송지 1회 입력) |
| `/f/{공유ID}` | 참여 화면 → 테스트 결제 → 메시지 → 인증서 디자인 선택 → 인증서 |
| `/c/{인증서코드}` | 주주 인증서 다시 보기 (링크만 있으면 열림) |
| `/admin` | 관리자 (통계 · 주문 상태·송장번호) |

## 처음 실행하기

### 1. Supabase 준비
1. [supabase.com](https://supabase.com)에서 새 프로젝트를 만듭니다.
2. **SQL Editor**에 `supabase/schema.sql` 내용을 통째로 붙여넣고 실행합니다.
   테이블, 함수, 이미지 저장소, 샘플 상품 38개가 한 번에 만들어집니다.
3. **Authentication > Sign In / Providers > Email**에서 데모용으로 **Confirm email**을 끕니다.
   (켜 두면 가입 후 메일 인증을 해야 로그인됩니다.)
4. **Project Settings > API**에서 Project URL, anon 키, service_role 키를 복사합니다.

### 2. 환경변수
`.env.example`을 복사해 `.env.local`을 만들고 값을 채웁니다.

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...      # 서버 전용. 절대 공개하지 말 것
ADMIN_PASSWORD=...                 # 관리자 페이지 비밀번호
GEMINI_API_KEY=...                 # Google AI Studio 무료 키. 비워두면 인증서는 기본 문구, 챗봇은 규칙 기반 추천
GEMINI_MODEL=gemini-3.5-flash
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

### 3. 실행
```
npm install
npm test        # 규칙 테스트
npm run dev     # http://localhost:3000
```

### 4. Vercel 배포
1. 이 폴더를 GitHub 저장소에 올립니다. (`.env.local`은 올라가지 않습니다)
2. [vercel.com](https://vercel.com)에서 저장소를 Import 합니다.
3. **Environment Variables**에 위 환경변수를 모두 넣습니다.
   `NEXT_PUBLIC_SITE_URL`은 배포된 주소(예: `https://sipsiilseon.vercel.app`)로 바꿉니다.
4. Deploy 후 Supabase **Authentication > URL Configuration**의 Site URL도 배포 주소로 바꿉니다.

## 시연 순서 (예시)
1. 주최자로 가입 → 펀딩 개설 → 공유 링크 복사
2. 휴대폰이나 다른 브라우저에서 링크 열기 → 금액 버튼 → 테스트 결제 (첫 화면의 게이지가 바로 오름)
3. 메시지 남기기 → 인증서 디자인 고르기 → 이미지 저장
4. 주최자 마이페이지에서 참여자별 금액 확인 → 선물 확정하기 → 상품 담기(장바구니) → 한 번에 결제 + 배송지 입력
5. `/admin`에서 주문 상태를 배송중으로 바꾸고 송장번호 입력 → 주최자 화면에 반영

## 구조
- 금액 비공개는 화면이 아니라 서버에서 지킵니다. DB는 RLS로 막혀 있고, 참여자용 API는 `toPublicView`로 개별 금액을 뺀 데이터만 내려줍니다.
- 마감, 참여, 주문의 포인트 계산은 DB 함수에서 한 번에 처리해 중간에 값이 어긋나지 않게 합니다.
- 규칙은 `lib/rules.ts`에 모으고 `tests/rules.test.ts`로 검사합니다.

자세한 규칙과 결정 사항은 `CLAUDE.md`를 보세요.

## 공유 미리보기 카드
- `/f/{공유ID}` 링크를 카카오톡 등에 붙이면 `app/f/[shareId]/opengraph-image.tsx`가 만든 이미지(1200x630)가 보입니다. 금액 없이 달성률·참여자 수·D-day만 들어갑니다.
- 배포 후 `.env`의 `NEXT_PUBLIC_SITE_URL`을 Vercel 주소로 바꿔야 미리보기 이미지 주소가 맞게 나옵니다.
- 카카오톡은 미리보기를 캐시합니다. 바뀐 내용이 안 보이면 카카오 개발자 사이트의 "공유 디버거"에서 캐시를 지우세요.

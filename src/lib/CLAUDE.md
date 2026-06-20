# lib 가이드

## 파일 목록

| 파일 | 역할 |
|------|------|
| `workflow.ts` | 상태 전이 규칙, 상태 레이블·색상 (단일 진실 공급원) |
| `prisma.ts` | Prisma 클라이언트 싱글턴 |
| `auth.ts` | NextAuth 설정, 관리자 계정 목록, SMTP 앱 비밀번호 조회 |
| `email.ts` | 사용중 전이 시 신청자 안내 메일 발송 |

---

## workflow.ts

상태 전이 규칙의 **유일한 출처**다. 어디서든 상태 검증이 필요하면 이 파일을 import한다.

```
PENDING   → IN_USE, REJECTED
IN_USE    → COMPLETED, PENDING  (PENDING은 "취소"를 의미)
COMPLETED → IN_USE              ("완료 취소")
REJECTED  → (없음)
```

```ts
import { canTransition, TRANSITIONS, STATUS_LABELS, STATUS_COLORS } from '@/lib/workflow'

canTransition('PENDING', 'IN_USE')  // true
canTransition('PENDING', 'COMPLETED') // false
```

상태 배지 색상 (`STATUS_COLORS`):
- `PENDING` → `bg-gray-800 text-white` (검정)
- `IN_USE` → `bg-blue-600 text-white` (파랑)
- `COMPLETED` → `bg-green-600 text-white` (초록)
- `REJECTED` → `bg-red-600 text-white` (빨강)

워크플로우를 수정할 때는 이 파일만 수정하면 된다. API(`/status` 라우트)와 UI(`StatusBadge`, `StatusActions`) 모두 여기서 읽어간다.

---

## prisma.ts

개발 환경에서 Hot Reload 시 Prisma 연결이 중복 생성되는 것을 막기 위해 `globalThis`에 인스턴스를 캐싱한다.

```ts
import { prisma } from '@/lib/prisma'
```

- `@prisma/adapter-pg`를 사용한다. `DATABASE_URL` 환경변수가 없으면 `localhost:5432` 기본값으로 연결한다.
- 프로덕션에서는 `globalThis` 캐싱을 하지 않는다 (`NODE_ENV !== 'production'` 조건).
- Prisma 클라이언트를 직접 `new PrismaClient()`로 생성하지 말 것.

---

## auth.ts

### 관리자 계정

관리자 계정은 코드에 하드코딩되어 있다. 계정 추가·삭제는 `ADMIN_ACCOUNTS` 배열을 직접 수정한다.

```ts
const ADMIN_ACCOUNTS = [
  { email: 'ji.park@xiilab.com',     name: '박종인', smtpAppPass: process.env.SMTP_APP_PASS_JI_PARK },
  { email: 'jungwan.kim@xiilab.com', name: '김정완', smtpAppPass: process.env.SMTP_APP_PASS_JUNGWAN_KIM },
  { email: 'hj.song@xiilab.com',     name: '송한준', smtpAppPass: process.env.SMTP_APP_PASS_HJ_SONG },
]
```

공유 비밀번호(`xiirocks!`)를 bcrypt hash로 저장한다. 모든 관리자가 동일한 비밀번호를 사용한다.

관리자 추가 시 해야 할 것:
1. `ADMIN_ACCOUNTS`에 항목 추가
2. `.env.docker`에 `SMTP_APP_PASS_이름=...` 추가
3. `SMTP_APP_PASS_이름` 변수 명을 `auth.ts`의 `smtpAppPass` 필드에 매핑

### SMTP 앱 비밀번호 조회

```ts
import { getAdminSmtpAppPass } from '@/lib/auth'

const appPass = getAdminSmtpAppPass('jungwan.kim@xiilab.com') // 해당 관리자의 Gmail 앱 비밀번호
```

`/status` 라우트에서 `processorEmail`을 기준으로 발신자 앱 비밀번호를 조회한다. 없으면 메일을 발송하지 않는다.

### NextAuth 세션 전략

`strategy: 'jwt'` — 서버 메모리나 DB에 세션을 저장하지 않는다. 다중 인스턴스(HA) 환경에서도 세션이 공유된다.

---

## email.ts

`PENDING → IN_USE` 상태 전이 시 신청자에게 안내 메일을 발송한다.

```ts
import { sendInUseNotification } from '@/lib/email'

// 발송 실패해도 상태 변경은 롤백되지 않는다
sendInUseNotification(request, adminEmail, adminName, appPass).catch(console.error)
```

### 주의사항

- 발신자: 처리한 관리자의 Gmail 계정 (`adminEmail`)
- 수신자: `requesterAccount` — `@`가 없으면 `@xiilab.com` 자동 추가
- Gmail SMTP(`smtp.gmail.com:587`) 사용. 앱 비밀번호의 공백은 자동 제거 후 사용.
- 앱 비밀번호가 비어있으면 `console.warn`만 남기고 건너뛴다.
- 메일 본문에 VPN 접속 정보(`VPN_*` 환경변수)가 포함된다. 변수가 없는 항목은 섹션 자체가 표시되지 않는다.
- Port Forwarding 신청의 경우 내부/외부 IP·PORT 정보가 메일에 포함된다.

### VPN 접속 정보 환경변수

`.env.docker`에서 관리:

```
VPN_DOWNLOAD_URL=  # FortiClient 다운로드 URL
VPN_NAME=          # VPN 이름
VPN_PASSWORD=      # 접속 패스워드
VPN_CONNECTION_NAME= # 연결 이름
VPN_GATEWAY=       # 원격 게이트웨이 IP
VPN_PORT=          # 포트번호
```

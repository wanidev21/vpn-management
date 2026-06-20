# Prisma 스키마 가이드

## 모델 구조

```
VpnRequest (방화벽 설정 요청)
├── Comment[]       (활동 기록 / 댓글)
└── ChangeHistory[] (변경 이력 자동 감사)
```

---

## VpnRequest

핵심 엔티티. 모든 비즈니스 로직의 중심.

| 필드 | 타입 | 설명 |
|------|------|------|
| `id` | Int (PK) | 자동 증가 |
| `status` | Status enum | 워크플로우 상태 |
| `requestType` | RequestType enum | 요청 구분 |
| `requesterName` | String | 신청자 이름 |
| `requesterAccount` | String | 신청자 이메일 (예: `hong@xiilab.com`) |
| `usagePeriodStart` | DateTime | 사용 시작일 |
| `usagePeriodEnd` | DateTime | 사용 종료일 |
| `usagePurpose` | String | 사용 용도 |
| `internalIp` | String? | 내부 IP (PORT_FORWARDING 전용) |
| `internalPort` | String? | 내부 PORT (PORT_FORWARDING 전용) |
| `externalIp` | String? | 외부 IP (관리자가 처리 시 입력) |
| `externalPort` | String? | 외부 PORT (관리자가 처리 시 입력) |
| `requestDetail` | String? | 추가 요청 사항 (임직원 입력) |
| `processorName` | String? | 처리자 이름 |
| `processedAt` | DateTime? | 처리 일시 |
| `createdAt` | DateTime | 생성 일시 (자동) |
| `updatedAt` | DateTime | 수정 일시 (자동) |

**필드별 작성 책임:**
- 임직원 작성: `requestType`, `requesterName`, `requesterAccount`, `usagePeriodStart`, `usagePeriodEnd`, `usagePurpose`, `requestDetail`, `internalIp`, `internalPort`
- 관리자 전용: `externalIp`, `externalPort`, `processorName`, `processedAt`, `status`

---

## Status Enum

```
PENDING   대기   (검정) — 초기 상태
IN_USE    사용중 (파랑)
COMPLETED 완료   (초록)
REJECTED  반려   (빨강) — 최종 상태, 전이 불가
```

전이 규칙은 `src/lib/workflow.ts`가 단일 출처다. 스키마를 직접 보고 전이 로직을 작성하지 말 것.

---

## RequestType Enum

```
VPN_ACCOUNT     VPN 계정 생성
PORT_FORWARDING Port Forwarding
```

타입에 따라 필수 필드가 달라진다:
- `VPN_ACCOUNT`: 기본 필드만 필수
- `PORT_FORWARDING`: `internalIp`, `internalPort` 추가 필수

---

## Comment

신청 건에 대한 관리자 댓글(활동 기록). 수정·삭제 기능 없음.

| 필드 | 타입 |
|------|------|
| `id` | Int (PK) |
| `requestId` | Int (FK → VpnRequest) |
| `authorName` | String |
| `content` | String |
| `createdAt` | DateTime |

`GET /api/requests/[id]` 응답에 `orderBy: createdAt asc`로 포함된다.

---

## ChangeHistory

모든 필드 변경을 자동으로 기록하는 감사 테이블. 직접 생성하지 않는다.

| 필드 | 타입 |
|------|------|
| `id` | Int (PK) |
| `requestId` | Int (FK → VpnRequest) |
| `userName` | String |
| `field` | String |
| `oldValue` | String? |
| `newValue` | String? |
| `createdAt` | DateTime |

기록 시점:
- `PATCH /api/requests/[id]` — 변경된 모든 필드 (값이 달라진 경우만)
- `POST /api/requests/[id]/status` — `status` 필드 전이 기록

삭제 시 cascade가 없으므로 `VpnRequest` 삭제 전에 `changeHistory.deleteMany`를 먼저 실행해야 한다.

---

## Migration 절차

### Docker 환경 (운영)

Migration은 `migrate` 서비스가 컨테이너 시작 시 자동으로 수행한다:

```bash
bash restart.sh  # 전체 재빌드 + migration 자동 실행
```

수동 실행이 필요한 경우:
```bash
docker compose run --rm migrate
```

### 로컬 개발 환경

```bash
npx prisma migrate dev --name 변경_설명
```

### 스키마 변경 후 필수 작업

1. `prisma migrate dev` (로컬) 또는 `restart.sh` (운영)
2. `npx prisma generate` — Prisma 클라이언트 재생성 (Dockerfile에서 자동 처리)
3. `npm run build` — 타입 오류 확인

---

## 라이브 서비스 스키마 변경 원칙

1. **반드시 nullable(`?`)로 추가** — 기존 레코드에 null이 들어가도 무관하도록
2. **컬럼 삭제·이름 변경 금지** — 앱 코드를 먼저 수정해 해당 필드를 사용하지 않게 만든 뒤 다음 배포에서 제거
3. **enum 값 추가** — 기존 코드가 신규 enum 값을 모르더라도 무시하도록 방어 처리가 있는지 확인 후 추가
4. **Migration 실행 전 DB 백업 권장**

---

## 미구현 필드 (계획)

`vpnAccountName String?` — VPN 계정 생성 시 발급된 계정명. CLAUDE.md 스펙에는 명시되어 있으나 현재 스키마에 없음. 추가 시 위 라이브 서비스 원칙에 따라 nullable로 추가할 것.

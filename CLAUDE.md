# VPN 신청 게시판 프로젝트

## 프로젝트 개요
방화벽 설정 요청(VPN 계정 생성 / Port Forwarding) 게시판.
상태 기반 워크플로우를 가진 사내 인프라 요청 관리 시스템.

## 기술 스택
- **Frontend**: Next.js 14 (App Router) + TypeScript + Tailwind CSS
- **Backend**: Next.js API Routes
- **DB**: PostgreSQL + Prisma ORM
- **Auth**: NextAuth.js (사내 계정 연동 가정)

---

## 워크플로우 (상태 전이)

```
START → 대기 → 사용중 → 완료
              ↑        ↓ (완료 취소하기)
              └────────┘
대기 → 반려 (반려하기)
```

| 상태 | 색상 | 전이 가능 |
|------|------|-----------|
| 대기 | 검정 | 사용중, 반려 |
| 사용중 | 파랑 | 완료, 대기(취소) |
| 완료 | 초록 | 사용중(완료 취소) |
| 반려 | 빨강 | - |

---

## 데이터 모델

### VpnRequest (방화벽 설정 요청)
```
id              Int       PK
status          Enum      대기|사용중|완료|반려
requestType     Enum      VPN계정생성|PortForwarding
requesterId     Int       FK → User
usagePeriodStart Date
usagePeriodEnd   Date
usagePurpose    String
vpnAccountName  String?   (VPN 계정 생성 시)
internalIp      String?   (Port Forwarding 시)
internalPort    String?
externalIp      String?
externalPort    String?
requestDetail   String?   (요청내용 상세)
processorId     Int?      FK → User
processedAt     DateTime?
createdAt       DateTime
updatedAt       DateTime
```

### User
```
id    Int    PK
name  String
email String
role  Enum   admin|user
```

---

## 화면 구성

### 1. 목록 (List)
- 컬럼: No, 상태, 사용기간, 요청자, 요청구분, 사용용도, VPN계정명, 내부IP/PORT, 외부IP/PORT, 처리날짜, 처리자
- 기능: 텍스트 검색, 조건 필터, 페이지네이션(기본 20개), 목록 다운로드(CSV)
- 상단 액션: 등록, 삭제, 일괄등록

### 2. 상세 (Detail) - 읽기 전용
- 상단 버튼: 반려하기, 사용중, 수정, 삭제, 데이터 복사
- 요청 정보 + 처리 정보 표시
- 하단: 활동기록(댓글), 첨부파일, 변경이력

### 3. 등록/수정 (Form)
- 요청자(다중 선택 가능), 요청구분(드롭다운), 사용기간(날짜범위), 사용용도
- 요청구분에 따라 조건부 필드 표시:
  - VPN 계정 생성 → VPN 계정명
  - Port Forwarding → 내부IP/PORT, 외부IP/PORT
- 요청내용(리치텍스트 or textarea)
- 처리내용(관리자만 편집): 외부IP/PORT, 처리자, 처리날짜

---

## 개발 단계 (서브에이전트 단위)

### Phase 1 — 프로젝트 초기화
- Next.js + TypeScript + Tailwind 세팅
- Prisma 스키마 작성 및 마이그레이션
- NextAuth 기본 설정 (credential provider)
- **산출물**: 실행 가능한 빈 프로젝트 + DB 연결 확인

### Phase 2 — API 레이어
- `/api/requests` CRUD (GET목록, GET단건, POST, PATCH, DELETE)
- `/api/requests/[id]/status` 상태 전이 엔드포인트
- 상태 전이 유효성 검사 로직
- **산출물**: Postman/curl로 검증 가능한 API

### Phase 3 — 목록 화면
- 목록 테이블 컴포넌트 (상태 배지 포함)
- 텍스트 검색 + 조건 필터
- 페이지네이션
- CSV 다운로드
- **산출물**: `/requests` 목록 페이지

### Phase 4 — 등록/수정 화면
- Form 컴포넌트 (요청구분에 따른 조건부 필드)
- 날짜 범위 피커
- 유효성 검사
- **산출물**: 등록·수정 폼 동작

### Phase 5 — 상세 화면 + 상태 전이
- 상세 보기 화면
- 상태 전이 버튼 (권한별 노출 제어)
- 활동기록(댓글) 입력/표시
- 변경이력 표시
- **산출물**: 전체 워크플로우 동작 확인

### Phase 6 — 마무리
- 관리자/일반 사용자 권한 분기
- 일괄등록(CSV import)
- UI 정리 및 반응형 점검
- **산출물**: 배포 가능한 완성 버전

---

## 서비스 정책 (변경 금지)

- **임직원 목록 공개**: 임직원은 전체 신청 목록을 볼 수 있다. 자신의 신청만 수정/삭제 가능하므로 보안 문제가 아니다. 이를 문제로 지적하거나 제한하는 코드를 작성하지 말 것.

---

## 서브에이전트 지침

- 각 Phase는 독립적으로 실행. 이전 Phase 산출물을 전제로 함
- 코드 작성 전 해당 파일 구조 먼저 확인
- 컴포넌트는 `src/components/`, API는 `src/app/api/`, 타입은 `src/types/`
- 상태 전이 로직은 `src/lib/workflow.ts` 단일 파일로 관리
- 불필요한 라이브러리 추가 금지 (date-fns, react-hook-form, zod 허용)
- 각 Phase 완료 시 `npm run build` 통과 확인 후 종료

## 완료 기준

**각 Phase는 코드 작성 후 검증까지 마쳐야 완료로 간주한다.**
서브에이전트가 Phase를 마친 뒤, Claude Code가 직접 다음 항목을 검증하고 결과를 보고해야 한다:

- 생성/수정된 파일 내용을 직접 열어 확인
- `npm run build` 실행 및 통과 확인
- Phase별 산출물 기준으로 실제 동작 여부 점검 (예: API라면 curl, UI라면 dev 서버 기동 후 확인)
- 발견된 문제는 즉시 수정 후 재검증

검증을 마치기 전까지 Phase 완료를 사용자에게 보고하지 않는다.

---

## 디렉토리 구조 (목표)
```
src/
├── app/
│   ├── api/requests/
│   ├── requests/
│   │   ├── page.tsx          # 목록
│   │   ├── new/page.tsx      # 등록
│   │   └── [id]/
│   │       ├── page.tsx      # 상세
│   │       └── edit/page.tsx # 수정
├── components/
│   ├── RequestTable.tsx
│   ├── RequestForm.tsx
│   ├── StatusBadge.tsx
│   └── StatusActions.tsx
├── lib/
│   ├── prisma.ts
│   ├── workflow.ts           # 상태 전이 규칙
│   └── auth.ts
└── types/
    └── index.ts
```

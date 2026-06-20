# 임직원용 컴포넌트 가이드

## 컴포넌트 목록

| 컴포넌트 | 역할 |
|----------|------|
| `ApplyModal` | 신규 신청 작성 모달 |
| `EditModal` | 기존 신청 수정 모달 (본인 + PENDING 상태만 가능) |
| `DetailModal` | 신청 상세 보기 모달 (읽기 전용, 수정/삭제 버튼 조건부 표시) |

세 컴포넌트는 `/apply/list/page.tsx`에서 `ModalState` 유니온 타입으로 관리된다.

## 공통 Props 패턴

```ts
// ApplyModal
{ identity: { name: string; email: string }, onClose: () => void, onSuccess: () => void }

// EditModal
{ request: VpnRequest, identity: { name: string; email: string }, onClose: () => void, onSuccess: () => void }

// DetailModal
{ request: VpnRequest, identity?: { name: string; email: string } | null, onClose: () => void, onEdit?: () => void, onDelete?: () => void }
```

`onSuccess`는 모달 닫기 + 목록 새로고침을 부모에서 처리한다. 모달 자체는 닫는 책임이 없다.

## 임직원 신원 (identity)

`sessionStorage`에 `employeeIdentity` 키로 저장된다. 서버 세션 없이 이름 + 이메일만 사용한다.

```ts
interface EmployeeIdentity { name: string; email: string }
```

- `requesterName` → `identity.name`
- `requesterAccount` → `identity.email` (전체 이메일, 예: `gildong.hong@xiilab.com`)
- 도메인 @xiilab.com만 허용 (`/apply/enter` 페이지에서 검증)

## 소유권 판단 로직

본인 신청 여부는 이메일 @ 앞 부분만 비교한다. 대소문자 무시.

```ts
const myAccount = identity.email.split('@')[0].trim().toLowerCase()
const reqAccount = (req.requesterAccount ?? '').split('@')[0].trim().toLowerCase()
const mine = myAccount !== '' && myAccount === reqAccount
```

수정·삭제 버튼은 `mine && isPending` (`status === 'PENDING'`)일 때만 표시된다.

## 스타일 상수

세 컴포넌트가 공유하는 Tailwind 클래스를 지역 상수로 정의한다:

```ts
const LABEL_CLASS = 'block text-sm font-medium text-gray-700 mb-1'
const INPUT_CLASS = 'border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-900 bg-white w-full focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand'
const ERROR_CLASS = 'mt-1 text-xs text-red-600'
const READONLY_CLASS = 'border border-gray-200 rounded-md px-3 py-2 text-sm w-full bg-gray-50 text-gray-600'
```

읽기 전용 필드는 `<p>` 태그에 `READONLY_CLASS`를 적용한다. `<input readOnly>`를 사용하지 않는다.

## 모달 레이아웃 구조

```
fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4
└── bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto
    ├── 헤더 (px-6 py-4 border-b): 제목 + ✕ 버튼
    ├── 본문 (px-6 py-5 space-y-5): 폼 필드들
    └── 푸터 (px-6 py-4 border-t): 액션 버튼들
```

DetailModal은 `<form>` 없이 `<div>` 구조. ApplyModal·EditModal은 `<form onSubmit>` 사용.

## 폼 필드 구성 (ApplyModal / EditModal)

| 필드 | 필수 | 조건 |
|------|------|------|
| 요청자 이름 | - | 읽기 전용 (identity에서) |
| 요청자 계정 | - | 읽기 전용 (identity에서) |
| 요청 구분 | ✅ | `VPN_ACCOUNT` \| `PORT_FORWARDING` |
| 사용 시작일 | ✅ | date input |
| 사용 종료일 | ✅ | date input, 시작일 이후여야 함 |
| 사용 용도 | ✅ | textarea |
| 요청 내용 | - | textarea, optional |
| 내부 IP | PORT_FORWARDING 시 ✅ | 조건부 표시 |
| 내부 PORT | PORT_FORWARDING 시 ✅ | 조건부 표시 |

빠른 기간 선택 버튼(`+2일`, `+3일`, `+1주`, `+2주`)은 시작일이 입력된 경우에만 활성화된다.

## API 전송 규칙

- `requestDetail`은 `trim()` 후 빈 문자열이면 `null`로 전송.
- `internalIp`, `internalPort`는 `PORT_FORWARDING`이 아닌 경우 `null`로 명시 전송.
- `externalIp`, `externalPort`는 임직원이 직접 입력하지 않으며 항상 `null`로 전송.
- EditModal은 `updatedBy: identity.name`을 함께 전송해 변경이력 작성자를 기록한다.

```ts
// ApplyModal 전송 예시
{ requestType, requesterName, requesterAccount, usagePeriodStart, usagePeriodEnd,
  usagePurpose, requestDetail: trim || null,
  internalIp: PORT_FORWARDING ? value : null, internalPort: PORT_FORWARDING ? value : null,
  externalIp: null, externalPort: null }

// EditModal 전송 예시 (추가)
{ ...위와 동일, updatedBy: identity.name }
```

## 유효성 검사

클라이언트 검사는 `validate()` 함수에서 처리하고, `FieldErrors` 타입으로 각 필드 아래에 인라인 표시한다. 서버도 독립적으로 검사하므로 submit 에러는 `submitError` 상태로 폼 상단에 표시한다.

## 새 모달 필드 추가 시 체크리스트

1. `FormValues` 인터페이스에 필드 추가
2. `useState` 초기값에 추가 (EditModal은 기존 데이터로 초기화)
3. 필수 필드면 `validate()` 함수에 검증 로직 추가
4. 폼 JSX에 입력 컴포넌트 추가
5. submit 핸들러의 `body` 객체에 포함 (null 처리 규칙 확인)
6. DB 스키마에 필드가 없다면 먼저 migration 진행 후 작업

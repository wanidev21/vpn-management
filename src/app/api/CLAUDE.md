# API 레이어 가이드

## 엔드포인트 구조

```
POST   /api/requests              신청 생성
GET    /api/requests              목록 조회 (페이지네이션 + 필터)
GET    /api/requests/[id]         단건 조회 (comments, changeHistories 포함)
PATCH  /api/requests/[id]         필드 수정 + 변경이력 자동 기록
DELETE /api/requests/[id]         삭제 (cascade)
POST   /api/requests/[id]/status  상태 전이 (워크플로우 전용)
POST   /api/requests/bulk         일괄 등록
POST   /api/comments              댓글 작성
GET    /api/reports/monthly       월별 통계 (관리자 전용)
```

## 인증 모델

세션 유무로 권한이 나뉜다. `getServerSession(authOptions)` 반환값이 `null`이면 임직원, 값이 있으면 관리자.

| 행위 | 임직원 (no session) | 관리자 (session) |
|------|---------------------|-----------------|
| 목록 조회 | ✅ | ✅ |
| 신청 생성 | ✅ | ✅ |
| 필드 수정 | PENDING 상태만, 관리자 전용 필드 차단 | 모든 상태, 모든 필드 |
| 삭제 | PENDING 상태만 | 모든 상태 |
| 상태 전이 | ❌ | ✅ |
| 월별 통계 | ❌ | ✅ |

관리자 전용 필드: `processorName`, `processedAt`, `externalIp`, `externalPort`

## 응답 형식 규칙

성공 시 데이터를 직접 반환한다. 에러 시 `{ error: string }` 형태로 반환한다.

```ts
// 성공
return NextResponse.json(data)              // 200
return NextResponse.json(data, { status: 201 }) // 생성

// 에러
return NextResponse.json({ error: '...' }, { status: 400 }) // 잘못된 요청
return NextResponse.json({ error: '...' }, { status: 403 }) // 권한 없음
return NextResponse.json({ error: '...' }, { status: 404 }) // 찾을 수 없음
return NextResponse.json({ error: '...' }, { status: 500 }) // 서버 오류
```

모든 라우트는 try/catch로 감싸고 catch 블록에서 `console.error('[ROUTE prefix]', error)` 후 500을 반환한다.

## 목록 조회 (`GET /api/requests`)

쿼리 파라미터:

| 파라미터 | 타입 | 기본값 | 설명 |
|----------|------|--------|------|
| `page` | number | 1 | 페이지 번호 |
| `limit` | number | 20 | 페이지당 건수 |
| `status` | Status enum | - | 상태 필터 |
| `requestType` | RequestType enum | - | 요청구분 필터 |
| `search` | string | - | requesterName, requesterAccount, usagePurpose 대상 ilike 검색 |

정렬: `usagePeriodStart DESC, id DESC` — 사용기간 기준 내림차순, 동일 날짜는 id 역순으로 안정 정렬.

응답:
```json
{ "data": [...], "total": 0, "page": 1, "limit": 20, "totalPages": 0 }
```

## 상태 전이 (`POST /api/requests/[id]/status`)

상태 변경은 반드시 이 엔드포인트를 사용한다. PATCH로 `status` 필드를 직접 수정하면 안 된다.

요청 바디:
```json
{
  "status": "IN_USE",
  "processorName": "김정완",
  "processorEmail": "jungwan.kim@xiilab.com",
  "externalIp": "222.107.133.18",
  "externalPort": "38099"
}
```

- 허용된 전이는 `src/lib/workflow.ts`의 `TRANSITIONS` 맵이 유일한 기준이다.
- `PENDING → IN_USE` 시에만 `processedAt = now()`, `processorName` 기록.
- `IN_USE → PENDING` (취소) 시 `processedAt`, `processorName` null 초기화.
- `IN_USE` 전이 시 신청자에게 이메일 자동 발송. 발송 실패해도 상태 변경은 롤백하지 않는다 (`.catch()`로 처리).
- `processorEmail`이 있을 때만 메일을 발송한다. 없으면 조용히 건너뛴다.
- 모든 상태 전이는 `changeHistory`에 기록된다 (`$transaction` 내부에서 처리).

## PATCH `/api/requests/[id]`

- `allowedFields` 목록에 없는 키는 조용히 무시된다.
- 값이 실제로 변경된 필드만 `changeHistory`에 기록된다.
- `updatedBy` 키는 이력 기록자 이름으로 사용된다. 없으면 `requesterName` 사용.
- 날짜 필드(`usagePeriodStart`, `usagePeriodEnd`, `processedAt`)는 `new Date()` 변환 후 저장.
- 업데이트할 필드가 하나도 없으면 400 반환.
- 변경이력 저장과 본문 업데이트는 `$transaction`으로 묶는다.

## DELETE `/api/requests/[id]`

cascade 삭제를 수동으로 처리한다 (Prisma 스키마에 cascade 설정 없음):

```ts
await prisma.$transaction([
  prisma.comment.deleteMany({ where: { requestId: id } }),
  prisma.changeHistory.deleteMany({ where: { requestId: id } }),
  prisma.vpnRequest.delete({ where: { id } }),
])
```

순서를 바꾸면 FK 제약 오류가 발생한다.

## 일괄 등록 (`POST /api/requests/bulk`)

요청:
```json
{ "requests": [ {...}, {...} ] }
```

응답:
```json
{ "created": 5, "errors": [{ "index": 2, "message": "행 3: ..." }] }
```

- 유효한 행만 `createMany`로 일괄 삽입. 오류 행은 건너뛰고 `errors` 배열에 누적.
- 상태값은 한글(`대기`, `사용중`, `완료`, `반려`)과 영문 enum 모두 허용.
- `IN_USE` 또는 `COMPLETED` 상태인데 `processedAt`이 없으면 자동으로 `now()` 설정.
- 일괄 등록된 레코드는 모두 동일한 `createdAt`(삽입 시각)을 가진다. 정렬 기준이 `usagePeriodStart`인 이유가 여기에 있다.

## 댓글 (`POST /api/comments`)

댓글 조회는 별도 엔드포인트 없이 `GET /api/requests/[id]` 응답에 `comments` 배열로 포함된다.

## 월별 통계 (`GET /api/reports/monthly`)

- 관리자 세션 필수. 없으면 401.
- `year`, `month` 쿼리 파라미터로 조회. 없으면 현재 연월.
- `usagePeriodStart` 기준으로 해당 월 데이터를 집계한다.

## 새 API 추가 시 체크리스트

1. 인증이 필요한가? → `getServerSession(authOptions)` 추가
2. 임직원/관리자 권한이 다른가? → session null 분기 처리
3. 상태 변경을 포함하는가? → `/status` 엔드포인트 사용, PATCH 사용 금지
4. 데이터 변경이 있는가? → `changeHistory` 기록 여부 검토
5. 관련 데이터 삭제가 있는가? → `$transaction` + 자식 테이블 먼저 삭제

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { Status, RequestType } from '@prisma/client'

const STATUS_LABEL_MAP: Record<string, Status> = {
  '대기': Status.PENDING,
  '사용중': Status.IN_USE,
  '완료': Status.COMPLETED,
  '반려': Status.REJECTED,
}

interface BulkRequestItem {
  requestType: string
  requesterName: string
  requesterAccount: string
  usagePeriodStart: string
  usagePeriodEnd: string
  usagePurpose: string
  internalIp?: string
  internalPort?: string
  externalIp?: string
  externalPort?: string
  requestDetail?: string
  status?: string
  processorName?: string
  processedAt?: string
}

interface BulkRequestBody {
  requests: BulkRequestItem[]
}

interface ValidatedRow {
  status: Status
  requestType: RequestType
  requesterName: string
  requesterAccount: string
  usagePeriodStart: Date
  usagePeriodEnd: Date
  usagePurpose: string
  internalIp: string | null
  internalPort: string | null
  externalIp: string | null
  externalPort: string | null
  requestDetail: string | null
  processorName: string | null
  processedAt: Date | null
}

function validateRow(
  item: BulkRequestItem,
  index: number,
): { valid: true; data: ValidatedRow } | { valid: false; message: string } {
  if (!item.requestType || !Object.values(RequestType).includes(item.requestType as RequestType)) {
    return {
      valid: false,
      message: `행 ${index + 1}: requestType이 유효하지 않습니다. (VPN_ACCOUNT 또는 PORT_FORWARDING)`,
    }
  }

  if (!item.requesterName || String(item.requesterName).trim() === '') {
    return { valid: false, message: `행 ${index + 1}: requesterName이 없습니다.` }
  }

  if (!item.requesterAccount || String(item.requesterAccount).trim() === '') {
    return { valid: false, message: `행 ${index + 1}: requesterAccount가 없습니다.` }
  }

  if (!item.usagePeriodStart) {
    return { valid: false, message: `행 ${index + 1}: usagePeriodStart가 없습니다.` }
  }
  if (!item.usagePeriodEnd) {
    return { valid: false, message: `행 ${index + 1}: usagePeriodEnd가 없습니다.` }
  }

  const startDate = new Date(item.usagePeriodStart)
  const endDate = new Date(item.usagePeriodEnd)

  if (isNaN(startDate.getTime())) {
    return { valid: false, message: `행 ${index + 1}: usagePeriodStart 날짜 형식이 올바르지 않습니다.` }
  }
  if (isNaN(endDate.getTime())) {
    return { valid: false, message: `행 ${index + 1}: usagePeriodEnd 날짜 형식이 올바르지 않습니다.` }
  }
  if (endDate < startDate) {
    return { valid: false, message: `행 ${index + 1}: 종료일은 시작일 이후여야 합니다.` }
  }

  if (!item.usagePurpose || String(item.usagePurpose).trim() === '') {
    return { valid: false, message: `행 ${index + 1}: usagePurpose가 없습니다.` }
  }

  const rType = item.requestType as RequestType
  if (rType === RequestType.PORT_FORWARDING) {
    if (!item.internalIp || String(item.internalIp).trim() === '') {
      return { valid: false, message: `행 ${index + 1}: Port Forwarding 시 internalIp는 필수입니다.` }
    }
    if (!item.internalPort || String(item.internalPort).trim() === '') {
      return { valid: false, message: `행 ${index + 1}: Port Forwarding 시 internalPort는 필수입니다.` }
    }
  }

  // 상태: 한글 레이블 또는 영문 값 모두 허용, 없으면 PENDING
  let resolvedStatus: Status = Status.PENDING
  if (item.status) {
    const s = String(item.status).trim()
    resolvedStatus = STATUS_LABEL_MAP[s] ?? (Object.values(Status).includes(s as Status) ? (s as Status) : Status.PENDING)
  }

  // 처리날짜
  let resolvedProcessedAt: Date | null = null
  if (item.processedAt) {
    const d = new Date(item.processedAt)
    if (!isNaN(d.getTime())) resolvedProcessedAt = d
  }

  // 처리자가 없고 처리 상태인 경우 처리날짜 자동 설정
  const needsProcessed = resolvedStatus === Status.IN_USE || resolvedStatus === Status.COMPLETED
  if (needsProcessed && !resolvedProcessedAt) {
    resolvedProcessedAt = new Date()
  }

  return {
    valid: true,
    data: {
      status: resolvedStatus,
      requestType: rType,
      requesterName: String(item.requesterName).trim(),
      requesterAccount: String(item.requesterAccount).trim(),
      usagePeriodStart: startDate,
      usagePeriodEnd: endDate,
      usagePurpose: String(item.usagePurpose).trim(),
      internalIp: item.internalIp ? String(item.internalIp).trim() : null,
      internalPort: item.internalPort ? String(item.internalPort).trim() : null,
      externalIp: item.externalIp ? String(item.externalIp).trim() : null,
      externalPort: item.externalPort ? String(item.externalPort).trim() : null,
      requestDetail: item.requestDetail ? String(item.requestDetail).trim() : null,
      processorName: item.processorName ? String(item.processorName).trim() : null,
      processedAt: resolvedProcessedAt,
    },
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json()

    if (typeof body !== 'object' || body === null || !Array.isArray((body as BulkRequestBody).requests)) {
      return NextResponse.json(
        { error: '요청 본문이 올바르지 않습니다. { requests: [] } 형식이어야 합니다.' },
        { status: 400 },
      )
    }

    const { requests } = body as BulkRequestBody

    if (requests.length === 0) {
      return NextResponse.json({ created: 0, errors: [] })
    }

    const validRows: ValidatedRow[] = []
    const errors: { index: number; message: string }[] = []

    for (let i = 0; i < requests.length; i++) {
      const result = validateRow(requests[i], i)
      if (result.valid) {
        validRows.push(result.data)
      } else {
        errors.push({ index: i, message: result.message })
      }
    }

    let created = 0
    if (validRows.length > 0) {
      const result = await prisma.vpnRequest.createMany({
        data: validRows,
        skipDuplicates: false,
      })
      created = result.count
    }

    return NextResponse.json({ created, errors })
  } catch (error) {
    console.error('[POST /api/requests/bulk]', error)
    return NextResponse.json({ error: '서버 오류가 발생했습니다.' }, { status: 500 })
  }
}

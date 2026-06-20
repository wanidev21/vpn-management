import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { sendSlackNewRequestNotification } from '@/lib/slack'
import { Status, RequestType, Prisma } from '@prisma/client'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)

    const page = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10) || 1)
    const limit = Math.min(200, Math.max(1, parseInt(searchParams.get('limit') ?? '20', 10) || 20))
    const status = searchParams.get('status')
    const requestType = searchParams.get('requestType')
    const search = searchParams.get('search')
    const expiryFilter = searchParams.get('expiryFilter') // 'expired' | 'expiring'

    const where: Prisma.VpnRequestWhereInput = {}

    if (expiryFilter === 'expired' || expiryFilter === 'expiring' || expiryFilter === 'delayed') {
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      if (expiryFilter === 'expired') {
        where.status = Status.IN_USE
        where.usagePeriodEnd = { lt: today }
      } else if (expiryFilter === 'expiring') {
        const threeDaysLater = new Date(today)
        threeDaysLater.setDate(threeDaysLater.getDate() + 3)
        where.status = Status.IN_USE
        where.usagePeriodEnd = { gte: today, lte: threeDaysLater }
      } else {
        where.status = Status.PENDING
        where.usagePeriodStart = { lt: today }
      }
    } else {
      if (status && Object.values(Status).includes(status as Status)) {
        where.status = status as Status
      }
    }

    if (requestType && Object.values(RequestType).includes(requestType as RequestType)) {
      where.requestType = requestType as RequestType
    }

    if (search && search.trim() !== '') {
      const trimmed = search.trim()
      where.OR = [
        { requesterName: { contains: trimmed, mode: 'insensitive' } },
        { requesterAccount: { contains: trimmed, mode: 'insensitive' } },
        { usagePurpose: { contains: trimmed, mode: 'insensitive' } },
      ]
    }

    const skip = (page - 1) * limit

    const [total, data] = await Promise.all([
      prisma.vpnRequest.count({ where }),
      prisma.vpnRequest.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ usagePeriodStart: 'desc' }, { id: 'desc' }],
      }),
    ])

    const totalPages = Math.ceil(total / limit)

    return NextResponse.json({ data, total, page, limit, totalPages })
  } catch (error) {
    console.error('[GET /api/requests]', error)
    return NextResponse.json({ error: '서버 오류가 발생했습니다.' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json()

    if (typeof body !== 'object' || body === null) {
      return NextResponse.json({ error: '요청 본문이 올바르지 않습니다.' }, { status: 400 })
    }

    const {
      requestType,
      requesterName,
      requesterAccount,
      usagePeriodStart,
      usagePeriodEnd,
      usagePurpose,
      internalIp,
      internalPort,
      externalIp,
      externalPort,
      requestDetail,
    } = body as Record<string, unknown>

    if (!requestType || !requesterName || !requesterAccount || !usagePeriodStart || !usagePeriodEnd || !usagePurpose) {
      return NextResponse.json(
        { error: 'requestType, requesterName, requesterAccount, usagePeriodStart, usagePeriodEnd, usagePurpose 는 필수입니다.' },
        { status: 400 },
      )
    }

    if (!Object.values(RequestType).includes(requestType as RequestType)) {
      return NextResponse.json({ error: '유효하지 않은 requestType입니다.' }, { status: 400 })
    }

    if (typeof requesterName !== 'string' || requesterName.trim() === '') {
      return NextResponse.json({ error: 'requesterName은 필수 문자열입니다.' }, { status: 400 })
    }

    if (typeof requesterAccount !== 'string' || requesterAccount.trim() === '') {
      return NextResponse.json({ error: 'requesterAccount는 필수 문자열입니다.' }, { status: 400 })
    }

    const startDate = new Date(usagePeriodStart as string)
    const endDate = new Date(usagePeriodEnd as string)

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return NextResponse.json({ error: '날짜 형식이 올바르지 않습니다.' }, { status: 400 })
    }

    if (endDate < startDate) {
      return NextResponse.json({ error: '종료일은 시작일 이후여야 합니다.' }, { status: 400 })
    }

    if (requestType === RequestType.PORT_FORWARDING) {
      if (!internalIp || typeof internalIp !== 'string' || internalIp.trim() === '') {
        return NextResponse.json({ error: 'Port Forwarding 시 internalIp는 필수입니다.' }, { status: 400 })
      }
      if (!internalPort || typeof internalPort !== 'string' || internalPort.trim() === '') {
        return NextResponse.json({ error: 'Port Forwarding 시 internalPort는 필수입니다.' }, { status: 400 })
      }
    }

    const newRequest = await prisma.vpnRequest.create({
      data: {
        status: Status.PENDING,
        requestType: requestType as RequestType,
        requesterName: (requesterName as string).trim(),
        requesterAccount: (requesterAccount as string).trim(),
        usagePeriodStart: startDate,
        usagePeriodEnd: endDate,
        usagePurpose: usagePurpose as string,
        internalIp: requestType === RequestType.PORT_FORWARDING && internalIp ? (internalIp as string) : null,
        internalPort: internalPort ? (internalPort as string) : null,
        externalIp: externalIp ? (externalIp as string) : null,
        externalPort: externalPort ? (externalPort as string) : null,
        requestDetail: requestDetail ? (requestDetail as string) : null,
      },
    })

    sendSlackNewRequestNotification(newRequest).catch((err) =>
      console.error('[slack] 신규 신청 알림 발송 실패:', err),
    )

    return NextResponse.json(newRequest, { status: 201 })
  } catch (error) {
    console.error('[POST /api/requests]', error)
    return NextResponse.json({ error: '서버 오류가 발생했습니다.' }, { status: 500 })
  }
}

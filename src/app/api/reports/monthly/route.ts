import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { Status, RequestType } from '@prisma/client'

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session) {
    return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 })
  }

  try {
    const { searchParams } = new URL(request.url)

    const now = new Date()
    const year = parseInt(searchParams.get('year') ?? String(now.getFullYear()), 10)
    const month = parseInt(searchParams.get('month') ?? String(now.getMonth() + 1), 10)

    if (isNaN(year) || isNaN(month) || month < 1 || month > 12) {
      return NextResponse.json({ error: '유효하지 않은 연도 또는 월입니다.' }, { status: 400 })
    }

    const start = new Date(year, month - 1, 1)
    const end = new Date(year, month, 1)

    const requests = await prisma.vpnRequest.findMany({
      where: { usagePeriodStart: { gte: start, lt: end } },
      orderBy: { usagePeriodStart: 'asc' },
    })

    const byStatus = Object.fromEntries(
      Object.values(Status).map((s) => [s, requests.filter((r) => r.status === s).length]),
    )

    const byType = Object.fromEntries(
      Object.values(RequestType).map((t) => [t, requests.filter((r) => r.requestType === t).length]),
    )

    return NextResponse.json({
      year,
      month,
      summary: { total: requests.length, byStatus, byType },
      requests,
    })
  } catch (error) {
    console.error('[GET /api/reports/monthly]', error)
    return NextResponse.json({ error: '서버 오류가 발생했습니다.' }, { status: 500 })
  }
}

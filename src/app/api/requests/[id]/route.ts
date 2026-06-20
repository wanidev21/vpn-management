import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { RequestType } from '@prisma/client'

interface RouteContext {
  params: { id: string }
}

export async function GET(_request: NextRequest, { params }: RouteContext) {
  try {
    const id = parseInt(params.id, 10)
    if (isNaN(id)) {
      return NextResponse.json({ error: '유효하지 않은 ID입니다.' }, { status: 400 })
    }

    const vpnRequest = await prisma.vpnRequest.findUnique({
      where: { id },
      include: {
        comments: {
          orderBy: { createdAt: 'asc' },
        },
        changeHistories: {
          orderBy: { createdAt: 'desc' },
        },
      },
    })

    if (!vpnRequest) {
      return NextResponse.json({ error: '요청을 찾을 수 없습니다.' }, { status: 404 })
    }

    return NextResponse.json(vpnRequest)
  } catch (error) {
    console.error('[GET /api/requests/[id]]', error)
    return NextResponse.json({ error: '서버 오류가 발생했습니다.' }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  try {
    const id = parseInt(params.id, 10)
    if (isNaN(id)) {
      return NextResponse.json({ error: '유효하지 않은 ID입니다.' }, { status: 400 })
    }

    const body: unknown = await request.json()
    if (typeof body !== 'object' || body === null) {
      return NextResponse.json({ error: '요청 본문이 올바르지 않습니다.' }, { status: 400 })
    }

    const existing = await prisma.vpnRequest.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: '요청을 찾을 수 없습니다.' }, { status: 404 })
    }

    const session = await getServerSession(authOptions)

    // 비로그인(임직원): 대기 상태인 신청만 수정 가능
    if (!session && existing.status !== 'PENDING') {
      return NextResponse.json(
        { error: '대기 상태인 신청만 수정할 수 있습니다.' },
        { status: 403 },
      )
    }

    const updates = body as Record<string, unknown>

    // 비로그인(임직원): 관리자 전용 필드 수정 차단
    if (!session) {
      const adminOnlyFields = ['processorName', 'processedAt', 'externalIp', 'externalPort']
      for (const f of adminOnlyFields) delete updates[f]
    }

    const allowedFields = [
      'requestType',
      'requesterName',
      'requesterAccount',
      'usagePeriodStart',
      'usagePeriodEnd',
      'usagePurpose',
      'internalIp',
      'internalPort',
      'externalIp',
      'externalPort',
      'requestDetail',
      'processorName',
      'processedAt',
    ] as const

    type AllowedField = (typeof allowedFields)[number]

    const updateData: Partial<Record<AllowedField, unknown>> = {}
    const historyEntries: { field: string; oldValue: string | null; newValue: string | null }[] = []

    for (const field of allowedFields) {
      if (!(field in updates)) continue

      const rawNew = updates[field]
      const rawOld = existing[field as keyof typeof existing]

      if (field === 'usagePeriodStart' || field === 'usagePeriodEnd' || field === 'processedAt') {
        if (rawNew === null || rawNew === undefined) {
          updateData[field] = null
        } else {
          const d = new Date(rawNew as string)
          if (isNaN(d.getTime())) {
            return NextResponse.json({ error: `${field} 날짜 형식이 올바르지 않습니다.` }, { status: 400 })
          }
          updateData[field] = d
        }
      } else if (field === 'requestType') {
        if (!Object.values(RequestType).includes(rawNew as RequestType)) {
          return NextResponse.json({ error: '유효하지 않은 requestType입니다.' }, { status: 400 })
        }
        updateData[field] = rawNew
      } else {
        updateData[field] = rawNew ?? null
      }

      const oldStr = rawOld !== null && rawOld !== undefined ? String(rawOld) : null
      const newStr = updateData[field] !== null && updateData[field] !== undefined
        ? String(updateData[field])
        : null

      if (oldStr !== newStr) {
        historyEntries.push({ field, oldValue: oldStr, newValue: newStr })
      }
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: '수정할 필드가 없습니다.' }, { status: 400 })
    }

    const historyUserName =
      typeof updates['updatedBy'] === 'string'
        ? (updates['updatedBy'] as string)
        : existing.requesterName

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.vpnRequest.update({
        where: { id },
        data: updateData as Parameters<typeof tx.vpnRequest.update>[0]['data'],
      })

      if (historyEntries.length > 0) {
        await tx.changeHistory.createMany({
          data: historyEntries.map((entry) => ({
            requestId: id,
            userName: historyUserName,
            field: entry.field,
            oldValue: entry.oldValue,
            newValue: entry.newValue,
          })),
        })
      }

      return result
    })

    return NextResponse.json(updated)
  } catch (error) {
    console.error('[PATCH /api/requests/[id]]', error)
    return NextResponse.json({ error: '서버 오류가 발생했습니다.' }, { status: 500 })
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteContext) {
  try {
    const id = parseInt(params.id, 10)
    if (isNaN(id)) {
      return NextResponse.json({ error: '유효하지 않은 ID입니다.' }, { status: 400 })
    }

    const existing = await prisma.vpnRequest.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: '요청을 찾을 수 없습니다.' }, { status: 404 })
    }

    // 관리자 세션이 없는 신청자는 대기 상태만 삭제 가능
    const session = await getServerSession(authOptions)
    if (!session && existing.status !== 'PENDING') {
      return NextResponse.json(
        { error: '대기 상태인 신청만 삭제할 수 있습니다.' },
        { status: 403 },
      )
    }

    await prisma.$transaction([
      prisma.comment.deleteMany({ where: { requestId: id } }),
      prisma.changeHistory.deleteMany({ where: { requestId: id } }),
      prisma.vpnRequest.delete({ where: { id } }),
    ])

    return NextResponse.json({ message: '삭제되었습니다.' })
  } catch (error) {
    console.error('[DELETE /api/requests/[id]]', error)
    return NextResponse.json({ error: '서버 오류가 발생했습니다.' }, { status: 500 })
  }
}

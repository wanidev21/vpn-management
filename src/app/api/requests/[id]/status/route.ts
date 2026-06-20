import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { Status } from '@prisma/client'
import { canTransition } from '@/lib/workflow'
import { sendInUseNotification } from '@/lib/email'
import { getAdminSmtpAppPass } from '@/lib/auth'

interface RouteContext {
  params: { id: string }
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  try {
    const id = parseInt(params.id, 10)
    if (isNaN(id)) {
      return NextResponse.json({ error: '유효하지 않은 ID입니다.' }, { status: 400 })
    }

    const body: unknown = await request.json()
    if (typeof body !== 'object' || body === null) {
      return NextResponse.json({ error: '요청 본문이 올바르지 않습니다.' }, { status: 400 })
    }

    const { status: newStatus, processorName, processorEmail, externalIp, externalPort } = body as Record<string, unknown>

    if (!newStatus || !Object.values(Status).includes(newStatus as Status)) {
      return NextResponse.json({ error: '유효하지 않은 status입니다.' }, { status: 400 })
    }

    const existing = await prisma.vpnRequest.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: '요청을 찾을 수 없습니다.' }, { status: 404 })
    }

    const targetStatus = newStatus as Status
    const currentStatus = existing.status

    if (!canTransition(currentStatus, targetStatus)) {
      return NextResponse.json(
        { error: `${currentStatus} → ${targetStatus} 상태 전이는 허용되지 않습니다.` },
        { status: 400 },
      )
    }

    const resolvedProcessorName =
      typeof processorName === 'string' && processorName.trim() !== ''
        ? processorName.trim()
        : (existing.processorName ?? existing.requesterName)

    // 처리자/처리날짜는 대기→사용중 승인 시에만 기록. 완료 전이나 완료 취소는 기존 값 유지.
    const shouldSetProcessed =
      targetStatus === Status.IN_USE && currentStatus === Status.PENDING

    const shouldClearProcessed = targetStatus === Status.PENDING

    const resolvedExternalIp =
      typeof externalIp === 'string' && externalIp.trim() !== '' ? externalIp.trim() : undefined

    const resolvedExternalPort =
      typeof externalPort === 'string' && externalPort.trim() !== '' ? externalPort.trim() : undefined

    const updateData: Parameters<typeof prisma.vpnRequest.update>[0]['data'] = {
      status: targetStatus,
      ...(shouldSetProcessed && {
        processedAt: new Date(),
        processorName: resolvedProcessorName,
      }),
      ...(shouldClearProcessed && {
        processedAt: null,
        processorName: null,
      }),
      ...(resolvedExternalIp !== undefined && { externalIp: resolvedExternalIp }),
      ...(resolvedExternalPort !== undefined && { externalPort: resolvedExternalPort }),
    }

    const historyUserName = resolvedProcessorName

    const updated = await prisma.$transaction(async (tx) => {
      const { count } = await tx.vpnRequest.updateMany({
        where: { id, status: currentStatus },
        data: updateData,
      })

      if (count === 0) {
        throw new Error('CONFLICT')
      }

      const result = await tx.vpnRequest.findUniqueOrThrow({ where: { id } })

      await tx.changeHistory.create({
        data: {
          requestId: id,
          userName: historyUserName,
          field: 'status',
          oldValue: String(currentStatus),
          newValue: String(targetStatus),
        },
      })

      return result
    }).catch((err: unknown) => {
      if (err instanceof Error && err.message === 'CONFLICT') return null
      throw err
    })

    if (!updated) {
      return NextResponse.json(
        { error: '상태가 이미 변경되었습니다. 페이지를 새로고침 후 다시 시도해주세요.' },
        { status: 409 },
      )
    }

    // 사용중 전이 시 신청자에게 안내 메일 발송 (실패해도 상태 변경은 유지)
    if (targetStatus === Status.IN_USE) {
      const adminEmail =
        typeof processorEmail === 'string' && processorEmail.trim() !== ''
          ? processorEmail.trim()
          : undefined

      if (adminEmail) {
        const appPass = getAdminSmtpAppPass(adminEmail) ?? ''
        sendInUseNotification(updated, adminEmail, resolvedProcessorName, appPass).catch((err: unknown) => {
          const msg = err instanceof Error ? err.message : String(err)
          console.error(`[email] 안내 메일 발송 실패 (to: ${updated.requesterAccount}, from: ${adminEmail}): ${msg}`)
        })
      }
    }

    return NextResponse.json(updated)
  } catch (error) {
    console.error('[POST /api/requests/[id]/status]', error)
    return NextResponse.json({ error: '서버 오류가 발생했습니다.' }, { status: 500 })
  }
}

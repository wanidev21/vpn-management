import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json()
    if (typeof body !== 'object' || body === null) {
      return NextResponse.json({ error: '요청 본문이 올바르지 않습니다.' }, { status: 400 })
    }

    const { requestId, authorName, content } = body as Record<string, unknown>

    if (typeof requestId !== 'number' || !Number.isInteger(requestId) || requestId <= 0) {
      return NextResponse.json({ error: 'requestId는 양의 정수여야 합니다.' }, { status: 400 })
    }

    if (typeof authorName !== 'string' || authorName.trim() === '') {
      return NextResponse.json({ error: '작성자 이름을 입력해주세요.' }, { status: 400 })
    }

    if (typeof content !== 'string' || content.trim() === '') {
      return NextResponse.json({ error: '댓글 내용을 입력해주세요.' }, { status: 400 })
    }

    const vpnRequest = await prisma.vpnRequest.findUnique({ where: { id: requestId } })
    if (!vpnRequest) {
      return NextResponse.json({ error: '해당 요청을 찾을 수 없습니다.' }, { status: 404 })
    }

    const comment = await prisma.comment.create({
      data: {
        requestId,
        authorName: authorName.trim(),
        content: content.trim(),
      },
    })

    return NextResponse.json(comment, { status: 201 })
  } catch (error) {
    console.error('[POST /api/comments]', error)
    return NextResponse.json({ error: '서버 오류가 발생했습니다.' }, { status: 500 })
  }
}

import { RequestType } from '@prisma/client'
import { format } from 'date-fns'

interface NewRequestInfo {
  id: number
  requesterName: string
  requesterAccount: string
  requestType: RequestType
  usagePeriodStart: Date | string
  usagePeriodEnd: Date | string
  usagePurpose: string
}

function fmtDate(d: Date | string): string {
  try {
    return format(new Date(d), 'yyyy-MM-dd')
  } catch {
    return String(d)
  }
}

export async function sendSlackNewRequestNotification(req: NewRequestInfo): Promise<void> {
  const webhookUrl = process.env.SLACK_WEBHOOK_URL
  if (!webhookUrl) {
    console.warn('[slack] SLACK_WEBHOOK_URL 이 설정되지 않아 알림을 건너뜁니다.')
    return
  }

  const typeLabel = req.requestType === RequestType.VPN_ACCOUNT ? 'VPN 계정 생성' : 'Port Forwarding'
  const appUrl = process.env.NEXTAUTH_URL ?? 'http://localhost:3000'

  const payload = {
    text: `🔔 새 방화벽 설정 요청이 접수되었습니다.`,
    blocks: [
      {
        type: 'header',
        text: {
          type: 'plain_text',
          text: '🔔 새 방화벽 설정 요청 접수',
          emoji: true,
        },
      },
      {
        type: 'section',
        fields: [
          { type: 'mrkdwn', text: `*요청 번호*\n#${req.id}` },
          { type: 'mrkdwn', text: `*요청 구분*\n${typeLabel}` },
          { type: 'mrkdwn', text: `*신청자*\n${req.requesterName} (${req.requesterAccount})` },
          { type: 'mrkdwn', text: `*사용 기간*\n${fmtDate(req.usagePeriodStart)} ~ ${fmtDate(req.usagePeriodEnd)}` },
          { type: 'mrkdwn', text: `*사용 용도*\n${req.usagePurpose}` },
        ],
      },
      {
        type: 'actions',
        elements: [
          {
            type: 'button',
            text: { type: 'plain_text', text: '신청 상세 보기', emoji: true },
            url: `${appUrl}/admin/requests/${req.id}`,
            style: 'primary',
          },
        ],
      },
    ],
  }

  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })

  if (!res.ok) {
    throw new Error(`Slack webhook 호출 실패: ${res.status} ${res.statusText}`)
  }
}

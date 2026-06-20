import nodemailer from 'nodemailer'
import type { Transporter } from 'nodemailer'
import { RequestType } from '@prisma/client'
import { format } from 'date-fns'

const transporterCache = new Map<string, Transporter>()

interface VpnRequestInfo {
  id: number
  requesterName: string
  requesterAccount: string
  requestType: RequestType
  usagePeriodStart: Date | string
  usagePeriodEnd: Date | string
  usagePurpose: string
  internalIp?: string | null
  internalPort?: string | null
  externalIp?: string | null
  externalPort?: string | null
  requestDetail?: string | null
}

function fmtDate(d: Date | string): string {
  try {
    return format(new Date(d), 'yyyy-MM-dd')
  } catch {
    return String(d)
  }
}

interface VpnConnectInfo {
  downloadUrl?: string
  vpnName?: string
  password?: string
  connectionName?: string
  gateway?: string
  port?: string
}

function getVpnConnectInfo(): VpnConnectInfo {
  return {
    downloadUrl:    process.env.VPN_DOWNLOAD_URL,
    vpnName:        process.env.VPN_NAME,
    password:       process.env.VPN_PASSWORD,
    connectionName: process.env.VPN_CONNECTION_NAME,
    gateway:        process.env.VPN_GATEWAY,
    port:           process.env.VPN_PORT,
  }
}

function buildHtml(req: VpnRequestInfo, adminName: string): string {
  const typeLabel = req.requestType === 'VPN_ACCOUNT' ? 'VPN 계정 생성' : 'Port Forwarding'
  const vpn = getVpnConnectInfo()

  const portRows =
    req.requestType === 'PORT_FORWARDING'
      ? `
      <tr><td style="padding:6px 12px;color:#6b7280;width:130px">내부 IP / PORT</td><td style="padding:6px 12px">${req.internalIp ?? '-'} / ${req.internalPort ?? '-'}</td></tr>
      <tr><td style="padding:6px 12px;color:#6b7280">외부 IP / PORT</td><td style="padding:6px 12px">${req.externalIp ?? '-'} / ${req.externalPort ?? '-'}</td></tr>`
      : ''

  const hasVpnInfo =
    req.requestType === 'VPN_ACCOUNT' &&
    (vpn.vpnName || vpn.gateway || vpn.port || vpn.connectionName || vpn.password || vpn.downloadUrl)

  const vpnInfoSection = hasVpnInfo ? `
      <div style="margin-top:28px">
        <h2 style="margin:0 0 12px;font-size:14px;font-weight:600;color:#111827">VPN 접속 정보</h2>
        <table style="width:100%;border-collapse:collapse;font-size:14px;border:1px solid #e5e7eb;border-radius:6px;overflow:hidden">
          <tbody>
            ${vpn.vpnName ? `<tr style="background:#f9fafb"><td style="padding:6px 12px;color:#6b7280;width:130px">VPN 이름</td><td style="padding:6px 12px">${vpn.vpnName}</td></tr>` : ''}
            ${vpn.connectionName ? `<tr><td style="padding:6px 12px;color:#6b7280">연결 이름</td><td style="padding:6px 12px">${vpn.connectionName}</td></tr>` : ''}
            ${vpn.gateway ? `<tr style="background:#f9fafb"><td style="padding:6px 12px;color:#6b7280">원격 게이트웨이</td><td style="padding:6px 12px">${vpn.gateway}</td></tr>` : ''}
            ${vpn.port ? `<tr><td style="padding:6px 12px;color:#6b7280">포트</td><td style="padding:6px 12px">${vpn.port}</td></tr>` : ''}
            ${vpn.password ? `<tr style="background:#f9fafb"><td style="padding:6px 12px;color:#6b7280">접속 패스워드</td><td style="padding:6px 12px;font-weight:600">${vpn.password}</td></tr>` : ''}
          </tbody>
        </table>
        ${vpn.downloadUrl ? `
        <div style="margin-top:12px;padding:12px 16px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;font-size:13px">
          <span style="color:#374151">VPN 프로그램 다운로드: </span>
          <a href="${vpn.downloadUrl}" style="color:#1d4ed8;text-decoration:underline;word-break:break-all">${vpn.downloadUrl}</a>
        </div>` : ''}
      </div>` : ''

  return `<!DOCTYPE html>
<html lang="ko">
<head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:'Apple SD Gothic Neo',Arial,sans-serif">
  <div style="max-width:600px;margin:32px auto;background:#ffffff;border-radius:8px;overflow:hidden;border:1px solid #e5e7eb">
    <div style="background:#1d4ed8;padding:24px 32px">
      <h1 style="margin:0;font-size:18px;color:#ffffff;font-weight:600">방화벽 설정 요청이 처리되었습니다</h1>
    </div>
    <div style="padding:28px 32px">
      <p style="margin:0 0 16px;color:#111827;font-size:14px">
        안녕하세요, <strong>${req.requesterName}</strong>님.
      </p>
      <p style="margin:0 0 24px;color:#374151;font-size:14px;line-height:1.6">
        귀하의 방화벽 설정 요청(#${req.id})이 <strong style="color:#1d4ed8">사용중</strong> 상태로 처리되었습니다.
      </p>

      <table style="width:100%;border-collapse:collapse;font-size:14px;border:1px solid #e5e7eb;border-radius:6px;overflow:hidden">
        <tbody>
          <tr style="background:#f9fafb">
            <td style="padding:6px 12px;color:#6b7280;width:130px">요청 번호</td>
            <td style="padding:6px 12px;font-weight:600">#${req.id}</td>
          </tr>
          <tr>
            <td style="padding:6px 12px;color:#6b7280">요청 구분</td>
            <td style="padding:6px 12px">${typeLabel}</td>
          </tr>
          <tr style="background:#f9fafb">
            <td style="padding:6px 12px;color:#6b7280">사용 기간</td>
            <td style="padding:6px 12px">${fmtDate(req.usagePeriodStart)} ~ ${fmtDate(req.usagePeriodEnd)}</td>
          </tr>
          <tr>
            <td style="padding:6px 12px;color:#6b7280">사용 용도</td>
            <td style="padding:6px 12px">${req.usagePurpose}</td>
          </tr>
          ${portRows}
        </tbody>
      </table>

      ${req.requestDetail ? `<div style="margin-top:20px;padding:12px 16px;background:#f9fafb;border-left:3px solid #1d4ed8;border-radius:4px;font-size:13px;color:#374151;white-space:pre-wrap">${req.requestDetail}</div>` : ''}

      ${vpnInfoSection}

      <p style="margin:24px 0 0;color:#6b7280;font-size:13px">
        문의 사항이 있으시면 처리 담당자 <strong>${adminName}</strong>에게 연락해 주세요.
      </p>
    </div>
    <div style="padding:16px 32px;background:#f9fafb;border-top:1px solid #e5e7eb">
      <p style="margin:0;font-size:12px;color:#9ca3af">이 메일은 자동 발송된 메일입니다.</p>
    </div>
  </div>
</body>
</html>`
}

export async function sendInUseNotification(
  req: VpnRequestInfo,
  adminEmail: string,
  adminName: string,
  adminAppPass: string,
): Promise<void> {
  const cleanPass = adminAppPass.replace(/\s/g, '')
  if (!cleanPass) {
    console.warn(`[email] ${adminEmail} 의 앱 비밀번호가 설정되지 않아 메일 발송을 건너뜁니다.`)
    return
  }

  const cacheKey = `${adminEmail}:${cleanPass}`
  let transporter = transporterCache.get(cacheKey)
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 587,
      secure: false,
      auth: { user: adminEmail, pass: cleanPass },
    })
    transporterCache.set(cacheKey, transporter)
  }

  // requesterAccount가 이메일 형식이 아니면 @xiilab.com 도메인 추가
  const toAddress = req.requesterAccount.includes('@')
    ? req.requesterAccount
    : `${req.requesterAccount}@xiilab.com`

  await transporter.sendMail({
    from: `"${adminName}" <${adminEmail}>`,
    to: toAddress,
    subject: `[방화벽 설정] 요청 #${req.id} 사용중 처리 안내`,
    html: buildHtml(req, adminName),
  })
}

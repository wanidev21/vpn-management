'use client'

import type { VpnRequest } from '@/types'
import { STATUS_LABELS, STATUS_COLORS } from '@/lib/workflow'
import type { Status } from '@prisma/client'

interface DetailModalProps {
  request: VpnRequest
  onClose: () => void
  identity?: { name: string; email: string } | null
  onEdit?: () => void
  onDelete?: () => void
}

const REQUEST_TYPE_LABELS: Record<string, string> = {
  VPN_ACCOUNT: 'VPN 계정 생성',
  PORT_FORWARDING: 'Port Forwarding',
}

function formatDate(value: Date | string | null | undefined): string {
  if (!value) return '-'
  const d = new Date(value)
  if (isNaN(d.getTime())) return '-'
  return d.toLocaleDateString('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit' })
}

function Row({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="grid grid-cols-3 gap-2 py-2 border-b border-gray-100 last:border-0">
      <dt className="text-sm font-medium text-gray-500">{label}</dt>
      <dd className="col-span-2 text-sm text-gray-900">{value || '-'}</dd>
    </div>
  )
}

export default function DetailModal({ request, onClose, identity, onEdit, onDelete }: DetailModalProps) {
  const status = request.status as Status
  const statusLabel = STATUS_LABELS[status] ?? request.status
  const statusColor = STATUS_COLORS[status] ?? 'bg-gray-200 text-gray-700'

  const isOwner = !!identity && (() => {
    const myAccount = identity.email.split('@')[0].trim().toLowerCase()
    const reqAccount = (request.requesterAccount ?? '').split('@')[0].trim().toLowerCase()
    return myAccount !== '' && myAccount === reqAccount
  })()
  const isPending = status === 'PENDING'

  return (
    <div className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="modal-panel bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">
            신청 상세{' '}
            <span className="text-gray-400 font-normal">(#{request.id})</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors text-xl leading-none"
          >
            ✕
          </button>
        </div>

        <div className="px-6 py-5">
          {/* 상태 배지 */}
          <div className="mb-5">
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${statusColor}`}
            >
              {statusLabel}
            </span>
          </div>

          {/* 요청 정보 */}
          <section className="mb-4 bg-gray-50 rounded-lg p-3">
            <h3 className="text-sm font-semibold text-gray-700 mb-2 pb-1 border-b border-gray-200">
              요청 정보
            </h3>
            <dl>
              <Row label="요청 구분" value={REQUEST_TYPE_LABELS[request.requestType] ?? request.requestType} />
              <Row label="요청자 이름" value={request.requesterName} />
              <Row label="요청자 계정" value={request.requesterAccount} />
              <Row label="사용 시작일" value={formatDate(request.usagePeriodStart)} />
              <Row label="사용 종료일" value={formatDate(request.usagePeriodEnd)} />
              <Row label="사용 용도" value={request.usagePurpose} />
            </dl>
          </section>

          {/* Port Forwarding 전용 */}
          {request.requestType === 'PORT_FORWARDING' && (
            <section className="mb-4 bg-gray-50 rounded-lg p-3">
              <h3 className="text-sm font-semibold text-gray-700 mb-2 pb-1 border-b border-gray-200">
                Port Forwarding 정보
              </h3>
              <dl>
                <Row label="내부 IP" value={request.internalIp} />
                <Row label="내부 PORT" value={request.internalPort} />
                <Row label="외부 IP" value={request.externalIp} />
                <Row label="외부 PORT" value={request.externalPort} />
              </dl>
            </section>
          )}

          {/* 처리 정보 */}
          <section className="bg-gray-50 rounded-lg p-3">
            <h3 className="text-sm font-semibold text-gray-700 mb-2 pb-1 border-b border-gray-200">
              처리 정보
            </h3>
            <dl>
              <Row label="처리자" value={request.processorName} />
              <Row label="처리일자" value={formatDate(request.processedAt)} />
              <Row label="요청 상세" value={request.requestDetail} />
            </dl>
          </section>

          {/* 등록일 */}
          <p className="mt-5 text-xs text-gray-400 text-right">
            등록일: {formatDate(request.createdAt)}
          </p>
        </div>

        <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isOwner && isPending && onEdit && (
              <button
                type="button"
                onClick={onEdit}
                className="px-4 py-2 text-sm font-medium rounded-md border border-blue-300 text-blue-600 hover:bg-blue-50 transition-colors"
              >
                수정
              </button>
            )}
            {isOwner && isPending && onDelete && (
              <button
                type="button"
                onClick={onDelete}
                className="px-4 py-2 text-sm font-medium rounded-md border border-red-300 text-red-600 hover:bg-red-50 transition-colors"
              >
                삭제
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-sm font-medium rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100 transition-colors"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  )
}

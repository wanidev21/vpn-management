'use client'

import { useState } from 'react'
import { Status } from '@prisma/client'

interface StatusActionsProps {
  requestId: number
  currentStatus: Status
  onSuccess: () => void
  adminName?: string
  adminEmail?: string
  requestType?: string
  externalIp?: string | null
  externalPort?: string | null
}

interface ActionButton {
  label: string
  targetStatus: Status
  variant: 'blue' | 'green' | 'red' | 'gray'
}

function getButtons(status: Status): ActionButton[] {
  switch (status) {
    case 'PENDING':
      return [
        { label: '사용중으로 변경', targetStatus: 'IN_USE', variant: 'blue' },
        { label: '반려', targetStatus: 'REJECTED', variant: 'red' },
      ]
    case 'IN_USE':
      return [
        { label: '완료', targetStatus: 'COMPLETED', variant: 'green' },
        { label: '대기로 되돌리기', targetStatus: 'PENDING', variant: 'gray' },
      ]
    case 'COMPLETED':
      return [
        { label: '완료 취소 (사용중으로)', targetStatus: 'IN_USE', variant: 'blue' },
      ]
    case 'REJECTED':
    default:
      return []
  }
}

const VARIANT_CLASS: Record<string, string> = {
  blue:  'bg-blue-600 text-white hover:bg-blue-700',
  green: 'bg-green-600 text-white hover:bg-green-700',
  red:   'border border-red-500 text-red-600 hover:bg-red-50',
  gray:  'border border-gray-400 text-gray-700 hover:bg-gray-100',
}

const DISABLED_CLASS = 'opacity-50 cursor-not-allowed'

export default function StatusActions({
  requestId,
  currentStatus,
  onSuccess,
  adminName,
  adminEmail,
  requestType,
  externalIp,
  externalPort,
}: StatusActionsProps) {
  const [loading, setLoading] = useState(false)

  const buttons = getButtons(currentStatus)

  if (buttons.length === 0) return null

  // Port Forwarding → IN_USE requires external IP and PORT to be filled in first
  const portForwardingBlocked =
    currentStatus === 'PENDING' &&
    requestType === 'PORT_FORWARDING' &&
    (!externalIp?.trim() || !externalPort?.trim())

  async function doTransition(targetStatus: Status) {
    setLoading(true)
    try {
      const body: Record<string, string | undefined> = {
        status: targetStatus,
        processorName: adminName,
        processorEmail: adminEmail,
      }
      const res = await fetch(`/api/requests/${requestId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      if (!res.ok) {
        const resBody = (await res.json()) as { error?: string }
        throw new Error(resBody.error ?? '상태 변경에 실패했습니다.')
      }

      onSuccess()
    } catch (err) {
      alert(err instanceof Error ? err.message : '상태 변경 중 오류가 발생했습니다.')
    } finally {
      setLoading(false)
    }
  }

  function handleButtonClick(targetStatus: Status) {
    if (targetStatus === 'IN_USE' && portForwardingBlocked) {
      alert('외부 IP와 외부 PORT를 먼저 입력해 주세요. (수정 화면에서 입력 가능합니다)')
      return
    }
    void doTransition(targetStatus)
  }

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {buttons.map((btn) => {
        const isBlocked = btn.targetStatus === 'IN_USE' && portForwardingBlocked
        return (
          <button
            key={btn.targetStatus}
            onClick={() => handleButtonClick(btn.targetStatus)}
            disabled={loading}
            title={isBlocked ? '외부 IP와 외부 PORT를 먼저 입력해 주세요' : undefined}
            className={`inline-flex items-center px-4 py-2 text-sm font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT_CLASS[btn.variant]} ${isBlocked ? DISABLED_CLASS : ''}`}
          >
            {loading ? '처리 중...' : btn.label}
          </button>
        )
      })}
    </div>
  )
}

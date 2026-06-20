'use client'

import { useRouter } from 'next/navigation'
import { format } from 'date-fns'
import { VpnRequest } from '@prisma/client'
import StatusBadge from './StatusBadge'

export type VpnRequestRow = VpnRequest

const REQUEST_TYPE_LABELS: Record<string, string> = {
  VPN_ACCOUNT: 'VPN계정생성',
  PORT_FORWARDING: 'Port Forwarding',
}

function formatDate(date: Date | string | null | undefined): string {
  if (!date) return '-'
  try {
    return format(new Date(date), 'yyyy-MM-dd')
  } catch {
    return '-'
  }
}

function formatDateTime(date: Date | string | null | undefined): string {
  if (!date) return '-'
  try {
    return format(new Date(date), 'yyyy-MM-dd HH:mm')
  } catch {
    return '-'
  }
}

interface RequestTableProps {
  requests: VpnRequestRow[]
  selectedIds: number[]
  onSelectChange: (ids: number[]) => void
  basePath?: string
  lockedStatus?: string | null
  total?: number
  page?: number
  limit?: number
  showCreatedAt?: boolean
}

export default function RequestTable({
  requests,
  selectedIds,
  onSelectChange,
  basePath = '/requests',
  lockedStatus,
  total = 0,
  page = 1,
  limit = 20,
  showCreatedAt = false,
}: RequestTableProps) {
  const router = useRouter()

  // When a status is locked, only those rows are eligible for selection
  const eligibleOnPage = lockedStatus
    ? requests.filter((r) => r.status === lockedStatus)
    : requests

  const allSelected =
    eligibleOnPage.length > 0 && eligibleOnPage.every((r) => selectedIds.includes(r.id))
  const someSelected = requests.some((r) => selectedIds.includes(r.id))

  function handleSelectAll(checked: boolean) {
    if (checked) {
      // If no status is locked yet, lock to the first row's status
      const effectiveStatus = lockedStatus ?? requests[0]?.status ?? null
      const eligibleIds = effectiveStatus
        ? requests.filter((r) => r.status === effectiveStatus).map((r) => r.id)
        : requests.map((r) => r.id)
      const merged = [...selectedIds]
      for (const id of eligibleIds) {
        if (!merged.includes(id)) merged.push(id)
      }
      onSelectChange(merged)
    } else {
      const pageIds = requests.map((r) => r.id)
      onSelectChange(selectedIds.filter((id) => !pageIds.includes(id)))
    }
  }

  function handleSelectOne(id: number, checked: boolean) {
    if (checked) {
      onSelectChange([...selectedIds, id])
    } else {
      onSelectChange(selectedIds.filter((sid) => sid !== id))
    }
  }

  if (requests.length === 0) {
    return (
      <div className="w-full border border-gray-200 rounded-md">
        <div className="py-16 text-center">
          <svg className="mx-auto w-10 h-10 text-gray-300 mb-2" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
          </svg>
          <p className="text-sm text-gray-500">데이터가 없습니다</p>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full overflow-x-auto border border-gray-200 rounded-md">
      <table className="w-full divide-y divide-gray-200 text-sm">
        <thead className="bg-gray-50">
          <tr>
            <th className="w-8 px-2 py-2.5 text-center">
              <input
                type="checkbox"
                checked={allSelected}
                ref={(el) => {
                  if (el) el.indeterminate = someSelected && !allSelected
                }}
                onChange={(e) => handleSelectAll(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300 text-blue-600"
              />
            </th>
            <th className="w-10 px-2 py-2.5 text-left font-medium text-gray-700 whitespace-nowrap">No</th>
            <th className="w-16 px-2 py-2.5 text-left font-medium text-gray-700 whitespace-nowrap">상태</th>
            {showCreatedAt && (
              <th className="w-36 px-2 py-2.5 text-left font-medium text-gray-700 whitespace-nowrap">신청일시</th>
            )}
            <th className="w-44 px-2 py-2.5 text-left font-medium text-gray-700 whitespace-nowrap">사용기간</th>
            <th className="w-20 px-2 py-2.5 text-left font-medium text-gray-700 whitespace-nowrap">요청자</th>
            <th className="w-28 px-2 py-2.5 text-left font-medium text-gray-700 whitespace-nowrap">계정</th>
            <th className="w-24 px-2 py-2.5 text-left font-medium text-gray-700 whitespace-nowrap">요청 구분</th>
            <th className="px-2 py-2.5 text-left font-medium text-gray-700 whitespace-nowrap">사용 용도</th>
            <th className="w-32 px-2 py-2.5 text-left font-medium text-gray-700 whitespace-nowrap">내부IP/PORT</th>
            <th className="w-32 px-2 py-2.5 text-left font-medium text-gray-700 whitespace-nowrap">외부IP/PORT</th>
            <th className="w-20 px-2 py-2.5 text-left font-medium text-gray-700 whitespace-nowrap">처리날짜</th>
            <th className="w-20 px-2 py-2.5 text-left font-medium text-gray-700 whitespace-nowrap">처리자</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 bg-white">
          {requests.map((req, idx) => {
            const isDisabled = !!lockedStatus && req.status !== lockedStatus
            const today = new Date(); today.setHours(0, 0, 0, 0)
            const end = new Date(req.usagePeriodEnd); end.setHours(0, 0, 0, 0)
            const diffDays = Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
            const zebraBase = idx % 2 === 1 ? 'bg-gray-50' : 'bg-white'
            const rowBg = req.status === 'IN_USE' && diffDays < 0
              ? 'bg-red-50 hover:bg-red-100'
              : req.status === 'IN_USE' && diffDays <= 3
                ? 'bg-amber-50 hover:bg-amber-100'
                : `${zebraBase} hover:bg-gray-100`
            return (
              <tr
                key={req.id}
                className={`cursor-pointer transition-colors ${rowBg}`}
                onClick={() => router.push(`${basePath}/${req.id}`)}
              >
                <td
                  className="px-2 py-2.5 text-center"
                  onClick={(e) => e.stopPropagation()}
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(req.id)}
                    disabled={isDisabled}
                    onChange={(e) => handleSelectOne(req.id, e.target.checked)}
                    className={`h-4 w-4 rounded border-gray-300 text-blue-600 ${isDisabled ? 'opacity-30 cursor-not-allowed' : ''}`}
                  />
                </td>
                <td className="px-2 py-2.5 text-gray-900 whitespace-nowrap">{total - ((page - 1) * limit + idx)}</td>
                <td className="px-2 py-2.5 whitespace-nowrap">
                  <StatusBadge status={req.status} />
                </td>
                {showCreatedAt && (
                  <td className="px-2 py-2.5 text-gray-700 whitespace-nowrap text-xs">
                    {formatDateTime(req.createdAt)}
                  </td>
                )}
                <td className="px-2 py-2.5 text-gray-700 text-xs whitespace-nowrap">
                  {formatDate(req.usagePeriodStart)} ~ {formatDate(req.usagePeriodEnd)}
                </td>
                <td className="px-2 py-2.5 text-gray-700 whitespace-nowrap">{req.requesterName}</td>
                <td className="px-2 py-2.5 text-gray-700 max-w-[112px] truncate" title={req.requesterAccount}>
                  {req.requesterAccount.includes('@')
                    ? req.requesterAccount.split('@')[0]
                    : req.requesterAccount}
                </td>
                <td className="px-2 py-2.5 text-gray-700 whitespace-nowrap text-xs">
                  {REQUEST_TYPE_LABELS[req.requestType] ?? req.requestType}
                </td>
                <td className="px-2 py-2.5 text-gray-700 max-w-[160px] truncate" title={req.usagePurpose ?? ''}>
                  {req.usagePurpose}
                </td>
                <td className="px-2 py-2.5 text-gray-700 whitespace-nowrap text-xs">
                  {req.internalIp && req.internalPort
                    ? `${req.internalIp}:${req.internalPort}`
                    : req.internalIp ?? '-'}
                </td>
                <td className="px-2 py-2.5 text-gray-700 whitespace-nowrap text-xs">
                  {req.externalIp && req.externalPort
                    ? `${req.externalIp}:${req.externalPort}`
                    : req.externalIp ?? '-'}
                </td>
                <td className="px-2 py-2.5 text-gray-700 whitespace-nowrap text-xs">
                  {formatDate(req.processedAt)}
                </td>
                <td className="px-2 py-2.5 text-gray-700 whitespace-nowrap text-xs">
                  {req.processorName ?? '-'}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

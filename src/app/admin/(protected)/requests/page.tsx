'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { useSession } from 'next-auth/react'
import Image from 'next/image'
import RequestTable, { VpnRequestRow } from '@/components/RequestTable'
import Pagination from '@/components/Pagination'
import BulkUploadModal from '@/components/BulkUploadModal'

interface PaginatedResponse {
  data: VpnRequestRow[]
  total: number
  page: number
  limit: number
  totalPages: number
}

const STATUS_OPTIONS = [
  { value: '', label: '전체' },
  { value: 'PENDING', label: '대기' },
  { value: 'IN_USE', label: '사용중' },
  { value: 'COMPLETED', label: '완료' },
  { value: 'REJECTED', label: '반려' },
]

const REQUEST_TYPE_OPTIONS = [
  { value: '', label: '전체' },
  { value: 'VPN_ACCOUNT', label: 'VPN계정생성' },
  { value: 'PORT_FORWARDING', label: 'Port Forwarding' },
]

const CSV_HEADERS = [
  'No',
  '상태',
  '사용기간시작',
  '사용기간종료',
  '요청자',
  '계정',
  '요청 구분',
  '사용 용도',
  '내부IP',
  '내부PORT',
  '외부IP',
  '외부PORT',
  '처리날짜',
  '처리자',
]

const STATUS_LABELS: Record<string, string> = {
  PENDING: '대기',
  IN_USE: '사용중',
  COMPLETED: '완료',
  REJECTED: '반려',
}

const REQUEST_TYPE_LABELS: Record<string, string> = {
  VPN_ACCOUNT: 'VPN계정생성',
  PORT_FORWARDING: 'Port Forwarding',
}

function formatDateStr(value: string | Date | null | undefined): string {
  if (!value) return ''
  try {
    return new Date(value).toISOString().slice(0, 10)
  } catch {
    return ''
  }
}

function escapeCsv(value: string | null | undefined): string {
  const str = value ?? ''
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

function rowToCsvLine(row: VpnRequestRow, no: number): string {
  const cells = [
    String(no),
    STATUS_LABELS[row.status] ?? row.status,
    formatDateStr(row.usagePeriodStart),
    formatDateStr(row.usagePeriodEnd),
    row.requesterName,
    row.requesterAccount,
    REQUEST_TYPE_LABELS[row.requestType] ?? row.requestType,
    row.usagePurpose,
    row.internalIp ?? '',
    row.internalPort ?? '',
    row.externalIp ?? '',
    row.externalPort ?? '',
    formatDateStr(row.processedAt),
    row.processorName ?? '',
  ]
  return cells.map(escapeCsv).join(',')
}

export default function AdminRequestsPage() {
  const { data: session } = useSession()

  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)
  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [requestTypeFilter, setRequestTypeFilter] = useState('')
  const [expiryFilter, setExpiryFilter] = useState<'' | 'expired' | 'expiring' | 'delayed'>('')
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [lockedStatus, setLockedStatus] = useState<string | null>(null)

  const [requests, setRequests] = useState<VpnRequestRow[]>([])
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [expiredCount, setExpiredCount] = useState(0)
  const [expiringCount, setExpiringCount] = useState(0)
  const [delayedCount, setDelayedCount] = useState(0)

  const [showBulkModal, setShowBulkModal] = useState(false)

  // Bulk status change progress
  const [bulkProcessing, setBulkProcessing] = useState(false)
  const [bulkProgress, setBulkProgress] = useState<{ done: number; total: number } | null>(null)

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Debounce search input
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      setSearch(searchInput)
      setPage(1)
    }, 300)
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [searchInput])

  const buildQueryString = useCallback(
    (overrides: { page?: number; limit?: number } = {}) => {
      const params = new URLSearchParams()
      params.set('page', String(overrides.page ?? page))
      params.set('limit', String(overrides.limit ?? limit))
      if (search) params.set('search', search)
      if (expiryFilter) {
        params.set('expiryFilter', expiryFilter)
      } else if (statusFilter) {
        params.set('status', statusFilter)
      }
      if (requestTypeFilter) params.set('requestType', requestTypeFilter)
      return params.toString()
    },
    [page, limit, search, statusFilter, requestTypeFilter, expiryFilter],
  )

  const fetchExpiryCounts = useCallback(async () => {
    try {
      const [expRes, expingRes, delayRes] = await Promise.all([
        fetch('/api/requests?expiryFilter=expired&limit=1'),
        fetch('/api/requests?expiryFilter=expiring&limit=1'),
        fetch('/api/requests?expiryFilter=delayed&limit=1'),
      ])
      if (expRes.ok) setExpiredCount(((await expRes.json()) as { total: number }).total)
      if (expingRes.ok) setExpiringCount(((await expingRes.json()) as { total: number }).total)
      if (delayRes.ok) setDelayedCount(((await delayRes.json()) as { total: number }).total)
    } catch {
      // silent
    }
  }, [])

  const fetchRequests = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const qs = buildQueryString()
      const res = await fetch(`/api/requests?${qs}`)
      if (!res.ok) {
        const body = (await res.json()) as { error?: string }
        throw new Error(body.error ?? '데이터를 불러오지 못했습니다.')
      }
      const json: PaginatedResponse = await res.json()
      setRequests(json.data)
      setTotalPages(json.totalPages)
      setTotal(json.total)
    } catch (err) {
      setError(err instanceof Error ? err.message : '데이터를 불러오지 못했습니다.')
    } finally {
      setLoading(false)
    }
  }, [buildQueryString])

  useEffect(() => {
    void fetchRequests()
  }, [fetchRequests])

  useEffect(() => {
    void fetchExpiryCounts()
  }, [fetchExpiryCounts])

  function handleStatusChange(value: string) {
    setStatusFilter(value)
    setExpiryFilter('')
    setPage(1)
  }

  function handleRequestTypeChange(value: string) {
    setRequestTypeFilter(value)
    setPage(1)
  }

  // Enforce same-status selection: lock to the first selected row's status
  function handleSelectionChange(newIds: number[]) {
    if (newIds.length === 0) {
      setLockedStatus(null)
      setSelectedIds([])
      return
    }

    if (lockedStatus === null) {
      // First item(s) being added — determine status from current page data
      const firstNewId = newIds.find((id) => !selectedIds.includes(id)) ?? newIds[0]
      const row = requests.find((r) => r.id === firstNewId)
      const newStatus = row?.status ?? null

      if (newStatus) {
        // Filter out any IDs that don't match (e.g. from "select all" on mixed page)
        const filtered = newIds.filter((id) => {
          const r = requests.find((req) => req.id === id)
          return !r || r.status === newStatus
        })
        setLockedStatus(newStatus)
        setSelectedIds(filtered)
      } else {
        setSelectedIds(newIds)
      }
      return
    }

    setSelectedIds(newIds)
  }


  // Sequentially transition all selected rows to targetStatus
  async function handleBulkTransition(targetStatus: string, confirmMsg: string) {
    if (selectedIds.length === 0) return

    // PORT_FORWARDING requires external IP/PORT — must be handled individually
    let idsToProcess = [...selectedIds]
    let portForwardingCount = 0
    if (targetStatus === 'IN_USE') {
      const pfIds = selectedIds.filter(id => requests.find(r => r.id === id)?.requestType === 'PORT_FORWARDING')
      portForwardingCount = pfIds.length
      idsToProcess = selectedIds.filter(id => requests.find(r => r.id === id)?.requestType !== 'PORT_FORWARDING')
      if (idsToProcess.length === 0) {
        alert(`Port Forwarding 건은 외부 IP/PORT 입력이 필요하므로 상세 페이지에서 개별 처리해주세요.`)
        return
      }
    }

    const finalMsg = portForwardingCount > 0
      ? `${confirmMsg}\n\n※ Port Forwarding ${portForwardingCount}건은 외부 IP/PORT 입력이 필요하여 제외됩니다. 상세 페이지에서 개별 처리해주세요.`
      : confirmMsg

    if (!confirm(finalMsg)) return

    setBulkProcessing(true)
    setBulkProgress({ done: 0, total: idsToProcess.length })

    const errors: string[] = []
    const processCount = idsToProcess.length

    for (let i = 0; i < idsToProcess.length; i++) {
      const id = idsToProcess[i]
      try {
        const res = await fetch(`/api/requests/${id}/status`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: targetStatus,
            processorName: session?.user?.name ?? '',
            processorEmail: session?.user?.email ?? '',
          }),
        })
        if (!res.ok) {
          const body = (await res.json()) as { error?: string }
          errors.push(`#${id}: ${body.error ?? '실패'}`)
        }
      } catch {
        errors.push(`#${id}: 네트워크 오류`)
      }
      setBulkProgress({ done: i + 1, total: idsToProcess.length })
    }

    setBulkProcessing(false)
    setBulkProgress(null)
    setSelectedIds([])
    setLockedStatus(null)
    await fetchRequests()
    void fetchExpiryCounts()

    if (errors.length > 0 || portForwardingCount > 0) {
      const parts: string[] = []
      if (processCount - errors.length > 0) parts.push(`${processCount - errors.length}건 성공`)
      if (errors.length > 0) parts.push(`${errors.length}건 실패`)
      if (portForwardingCount > 0) parts.push(`Port Forwarding ${portForwardingCount}건 미처리 (개별 처리 필요)`)
      alert(`처리 완료 — ${parts.join(', ')}${errors.length > 0 ? '\n\n' + errors.join('\n') : ''}`)
    }
  }

  // Sequentially delete all selected COMPLETED rows
  async function handleBulkDelete() {
    if (selectedIds.length === 0) return
    if (!confirm(`완료된 ${selectedIds.length}건을 삭제하시겠습니까?`)) return

    setBulkProcessing(true)
    setBulkProgress({ done: 0, total: selectedIds.length })

    const errors: string[] = []
    const total = selectedIds.length

    for (let i = 0; i < selectedIds.length; i++) {
      const id = selectedIds[i]
      try {
        const res = await fetch(`/api/requests/${id}`, { method: 'DELETE' })
        if (!res.ok) {
          const body = (await res.json()) as { error?: string }
          errors.push(`#${id}: ${body.error ?? '실패'}`)
        }
      } catch {
        errors.push(`#${id}: 네트워크 오류`)
      }
      setBulkProgress({ done: i + 1, total: selectedIds.length })
    }

    setBulkProcessing(false)
    setBulkProgress(null)
    setSelectedIds([])
    setLockedStatus(null)
    await fetchRequests()
    void fetchExpiryCounts()

    if (errors.length > 0) {
      alert(`처리 완료 — ${total - errors.length}건 성공, ${errors.length}건 실패\n\n${errors.join('\n')}`)
    }
  }

  async function handleCsvDownload() {
    try {
      const qs = buildQueryString({ page: 1, limit: 9999 })
      const res = await fetch(`/api/requests?${qs}`)
      if (!res.ok) {
        const body = (await res.json()) as { error?: string }
        throw new Error(body.error ?? '데이터를 불러오지 못했습니다.')
      }
      const json: PaginatedResponse = await res.json()

      const csvTotal = json.total
      const lines = [
        CSV_HEADERS.join(','),
        ...json.data.map((row, idx) => rowToCsvLine(row, csvTotal - idx)),
      ]
      const csvContent = '﻿' + lines.join('\r\n')
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `vpn_requests_${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'CSV 다운로드 중 오류가 발생했습니다.')
    }
  }

  const n = selectedIds.length

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-screen-xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-4">
            <Image src="/logo.jpg" alt="XIIlab 로고" width={120} height={36} className="object-contain flex-shrink-0" />
            <h1 className="text-2xl font-bold text-gray-900">관리자 - VPN 신청 목록</h1>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* 등록 그룹 */}
            <button
              onClick={() => setShowBulkModal(true)}
              className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-md bg-brand text-white hover:bg-brand-hover transition-colors"
            >
              일괄등록
            </button>

            {/* 구분선 */}
            <span className="w-px h-6 bg-gray-300" />

            {/* 대기 선택 → 사용중 변경 + 반려 */}
            {lockedStatus === 'PENDING' && n > 0 && (
              <>
                <button
                  onClick={() => void handleBulkTransition(
                    'IN_USE',
                    `선택한 ${n}건을 사용중으로 변경하시겠습니까?\n각 신청자에게 이메일이 순차적으로 발송됩니다.`,
                  )}
                  disabled={bulkProcessing}
                  className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {bulkProcessing && bulkProgress
                    ? `처리 중... ${bulkProgress.done}/${bulkProgress.total}`
                    : `사용중으로 변경 (${n})`}
                </button>
                <button
                  onClick={() => void handleBulkTransition(
                    'REJECTED',
                    `선택한 ${n}건을 반려 처리하시겠습니까?`,
                  )}
                  disabled={bulkProcessing}
                  className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-md border border-red-400 text-red-600 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {bulkProcessing && bulkProgress
                    ? `처리 중... ${bulkProgress.done}/${bulkProgress.total}`
                    : `반려 (${n})`}
                </button>
              </>
            )}

            {/* 사용중 선택 → 완료 */}
            {lockedStatus === 'IN_USE' && n > 0 && (
              <button
                onClick={() => void handleBulkTransition(
                  'COMPLETED',
                  `선택한 ${n}건을 완료 처리하시겠습니까?`,
                )}
                disabled={bulkProcessing}
                className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-md bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {bulkProcessing && bulkProgress
                  ? `처리 중... ${bulkProgress.done}/${bulkProgress.total}`
                  : `완료 (${n})`}
              </button>
            )}

            {/* 완료 선택 → 삭제 */}
            {lockedStatus === 'COMPLETED' && n > 0 && (
              <button
                onClick={() => void handleBulkDelete()}
                disabled={bulkProcessing}
                className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-md border border-red-400 text-red-600 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {bulkProcessing && bulkProgress
                  ? `처리 중... ${bulkProgress.done}/${bulkProgress.total}`
                  : `삭제 (${n})`}
              </button>
            )}

            {/* 구분선 */}
            <span className="w-px h-6 bg-gray-300" />

            {/* 데이터 내보내기 */}
            <button
              onClick={() => void handleCsvDownload()}
              className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100 transition-colors"
            >
              CSV 다운로드
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="mb-4 bg-white rounded-lg border border-gray-200 p-4">
        <div className="flex flex-wrap gap-3 items-center">
          <input
            type="text"
            placeholder="검색 (요청자, 계정, 사용 용도)"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-72 px-3 py-2 text-sm text-gray-900 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand"
          />
          <select
            value={statusFilter}
            onChange={(e) => handleStatusChange(e.target.value)}
            disabled={!!expiryFilter}
            className={`px-3 py-2 text-sm text-gray-900 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand ${expiryFilter ? 'opacity-40 cursor-not-allowed' : ''}`}
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <select
            value={requestTypeFilter}
            onChange={(e) => handleRequestTypeChange(e.target.value)}
            className="px-3 py-2 text-sm text-gray-900 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand"
          >
            {REQUEST_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <select
            value={limit}
            onChange={(e) => { setLimit(Number(e.target.value)); setPage(1) }}
            className="px-3 py-2 text-sm text-gray-900 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand"
          >
            <option value={20}>20개씩</option>
            <option value={50}>50개씩</option>
          </select>
          {(statusFilter || requestTypeFilter || search || expiryFilter) && (
            <button
              onClick={() => { setStatusFilter(''); setRequestTypeFilter(''); setSearchInput(''); setSearch(''); setExpiryFilter(''); setPage(1) }}
              className="px-3 py-2 text-sm text-gray-600 bg-white border border-gray-300 rounded-md hover:bg-gray-100 transition-colors"
            >
              필터 초기화
            </button>
          )}
          <span className="text-sm text-gray-500 ml-auto">
            총 <strong>{total}</strong>건
          </span>
        </div>

        {/* Expiry quick filters */}
        <div className="flex gap-2 items-center pt-3 border-t border-gray-100">
          <span className="text-xs text-gray-400">빠른 필터</span>
          <button
            onClick={() => { setExpiryFilter(expiryFilter === 'expired' ? '' : 'expired'); setStatusFilter(''); setPage(1) }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full border transition-colors ${
              expiryFilter === 'expired'
                ? 'bg-red-100 border-red-400 text-red-700'
                : 'bg-white border-gray-300 text-gray-600 hover:bg-red-50 hover:border-red-300'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-red-500 inline-block flex-shrink-0" />
            만료 {expiredCount}건
          </button>
          <button
            onClick={() => { setExpiryFilter(expiryFilter === 'expiring' ? '' : 'expiring'); setStatusFilter(''); setPage(1) }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full border transition-colors ${
              expiryFilter === 'expiring'
                ? 'bg-amber-100 border-amber-400 text-amber-700'
                : 'bg-white border-gray-300 text-gray-600 hover:bg-amber-50 hover:border-amber-300'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-amber-500 inline-block flex-shrink-0" />
            3일 이내 {expiringCount}건
          </button>
          <button
            onClick={() => { setExpiryFilter(expiryFilter === 'delayed' ? '' : 'delayed'); setStatusFilter(''); setPage(1) }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full border transition-colors ${
              expiryFilter === 'delayed'
                ? 'bg-purple-100 border-purple-400 text-purple-700'
                : 'bg-white border-gray-300 text-gray-600 hover:bg-purple-50 hover:border-purple-300'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-purple-500 inline-block flex-shrink-0" />
            처리 지연 {delayedCount}건
          </button>
        </div>
        </div>

        {/* Table area */}
        {loading ? (
          <div className="w-full border border-gray-200 rounded-md">
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <svg className="animate-spin h-8 w-8 text-brand" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              <p className="text-sm text-gray-400">불러오는 중...</p>
            </div>
          </div>
        ) : error ? (
          <div className="w-full border border-red-200 rounded-md bg-red-50">
            <div className="py-16 text-center text-red-600 text-sm">{error}</div>
          </div>
        ) : (
          <RequestTable
            requests={requests}
            selectedIds={selectedIds}
            onSelectChange={handleSelectionChange}
            basePath="/admin/requests"
            lockedStatus={lockedStatus}
            total={total}
            page={page}
            limit={limit}
            showCreatedAt
          />
        )}

        {/* Pagination */}
        {!loading && !error && (
          <Pagination
            page={page}
            totalPages={totalPages}
            onChange={(p) => setPage(p)}
          />
        )}
      </div>

      {/* Bulk upload modal */}
      {showBulkModal && (
        <BulkUploadModal
          onClose={() => setShowBulkModal(false)}
          onSuccess={() => {
            setShowBulkModal(false)
            void fetchRequests()
          }}
        />
      )}
    </div>
  )
}

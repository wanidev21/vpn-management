'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import type { VpnRequest } from '@/types'
import { STATUS_LABELS, STATUS_COLORS } from '@/lib/workflow'
import type { Status } from '@prisma/client'
import ApplyModal from '@/components/employee/ApplyModal'
import EditModal from '@/components/employee/EditModal'
import DetailModal from '@/components/employee/DetailModal'
import Pagination from '@/components/Pagination'

interface EmployeeIdentity {
  name: string
  email: string
}

type ModalState =
  | { type: 'none' }
  | { type: 'apply' }
  | { type: 'edit'; request: VpnRequest }
  | { type: 'detail'; request: VpnRequest }

const REQUEST_TYPE_LABELS: Record<string, string> = {
  VPN_ACCOUNT: 'VPN 계정 생성',
  PORT_FORWARDING: 'Port Forwarding',
}

function formatDate(value: Date | string | null | undefined): string {
  if (!value) return '-'
  const d = new Date(value)
  if (isNaN(d.getTime())) return '-'
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}.${m}.${day}`
}

function formatDateTime(value: Date | string | null | undefined): string {
  if (!value) return '-'
  const d = new Date(value)
  if (isNaN(d.getTime())) return '-'
  const y = d.getFullYear()
  const mo = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const h = String(d.getHours()).padStart(2, '0')
  const min = String(d.getMinutes()).padStart(2, '0')
  return `${y}.${mo}.${day} ${h}:${min}`
}

export default function ApplyListPage() {
  const router = useRouter()
  const [identity, setIdentity] = useState<EmployeeIdentity | null>(null)
  const [requests, setRequests] = useState<VpnRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [modal, setModal] = useState<ModalState>({ type: 'none' })
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [searchText, setSearchText] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState<20 | 50>(20)
  const [total, setTotal] = useState(0)

  useEffect(() => {
    const raw = sessionStorage.getItem('employeeIdentity')
    if (!raw) {
      router.replace('/apply/enter')
      return
    }
    try {
      const parsed = JSON.parse(raw) as unknown
      if (
        typeof parsed === 'object' &&
        parsed !== null &&
        'name' in parsed &&
        'email' in parsed &&
        typeof (parsed as Record<string, unknown>).name === 'string' &&
        typeof (parsed as Record<string, unknown>).email === 'string'
      ) {
        setIdentity({ name: (parsed as EmployeeIdentity).name, email: (parsed as EmployeeIdentity).email })
      } else {
        router.replace('/apply/enter')
      }
    } catch {
      router.replace('/apply/enter')
    }
  }, [router])

  const fetchRequests = useCallback(async (p: number, l: number, status: string, search: string) => {
    setLoading(true)
    setFetchError(null)
    try {
      const params = new URLSearchParams({ page: String(p), limit: String(l) })
      if (status !== 'ALL') params.set('status', status)
      if (search.trim()) params.set('search', search.trim())
      const res = await fetch(`/api/requests?${params.toString()}`)
      if (!res.ok) throw new Error('목록을 불러오지 못했습니다.')
      const json = (await res.json()) as { data: VpnRequest[]; total: number }
      setRequests(json.data)
      setTotal(json.total)
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : '목록을 불러오지 못했습니다.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (identity) void fetchRequests(page, limit, statusFilter, searchText)
  }, [identity, fetchRequests, page, limit, statusFilter, searchText])

  function handleLogout() {
    sessionStorage.removeItem('employeeIdentity')
    router.replace('/')
  }

  // 검색/필터는 서버에서 처리하므로 클라이언트 필터링 불필요
  const filteredRequests = requests

  function isMyRequest(req: VpnRequest): boolean {
    if (!identity) return false
    const myAccount = identity.email.split('@')[0].trim().toLowerCase()
    const reqAccount = (req.requesterAccount ?? '').split('@')[0].trim().toLowerCase()
    return myAccount !== '' && reqAccount === myAccount
  }

  async function handleDelete(id: number) {
    setDeleting(true)
    try {
      const res = await fetch(`/api/requests/${id}`, { method: 'DELETE' })
      if (!res.ok) {
        const data = (await res.json()) as { error?: string }
        throw new Error(data.error ?? '삭제 중 오류가 발생했습니다.')
      }
      setDeleteConfirmId(null)
      await fetchRequests(page, limit, statusFilter, searchText)
    } catch (err) {
      alert(err instanceof Error ? err.message : '삭제 중 오류가 발생했습니다.')
    } finally {
      setDeleting(false)
    }
  }

  if (!identity) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-sm text-gray-500">인증 확인 중...</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 헤더 */}
      <div className="bg-white border-b border-gray-200">
        <div className="w-full px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Image src="/logo.png" alt="XIIlab 로고" width={200} height={60} className="object-contain flex-shrink-0" />
            <div>
              <h1 className="text-xl font-bold text-gray-900">방화벽 설정 신청 목록</h1>
              <p className="text-sm text-gray-500 mt-0.5">
                안녕하세요, <span className="font-medium text-gray-700">{identity.name}</span>{' '}
                <span className="text-gray-400">({identity.email})</span>님
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setModal({ type: 'apply' })}
              className="px-4 py-2 text-sm font-medium rounded-md bg-brand text-white hover:bg-brand-hover transition-colors"
            >
              + 신청하기
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-4 py-2 text-sm font-medium rounded-md border border-gray-300 text-gray-600 hover:bg-gray-100 transition-colors"
            >
              로그아웃
            </button>
          </div>
        </div>
      </div>

      {/* 안내 멘트 */}
      <div className="bg-amber-50 border-b border-amber-200 px-6 py-2.5">
        <p className="text-sm text-amber-700">
          ⚠ 평일 17:00 이후 접수된 신청은 상황에 따라 익일 처리될 수 있습니다.
        </p>
      </div>

      {/* 본문 */}
      <div className="w-full px-6 py-6">
        {fetchError && (
          <div className="mb-4 rounded-md bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {fetchError}
          </div>
        )}

        {/* 검색 바 */}
        <div className="mb-4 bg-white rounded-lg border border-gray-200 p-3">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={searchText}
            onChange={(e) => { setSearchText(e.target.value); setPage(1) }}
            placeholder="요청자, 계정, 사용 용도, IP 등 검색..."
            className="flex-1 border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand"
          />
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}
            className="border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand"
          >
            <option value="ALL">전체 상태</option>
            <option value="PENDING">대기</option>
            <option value="IN_USE">사용중</option>
            <option value="COMPLETED">완료</option>
            <option value="REJECTED">반려</option>
          </select>
          <select
            value={limit}
            onChange={(e) => { setLimit(Number(e.target.value) as 20 | 50); setPage(1) }}
            className="border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand"
          >
            <option value={20}>20개씩</option>
            <option value={50}>50개씩</option>
          </select>
          {(searchText || statusFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => { setSearchText(''); setStatusFilter('ALL'); setPage(1) }}
              className="px-3 py-2 text-sm text-gray-500 border border-gray-300 rounded-md hover:bg-gray-100 transition-colors"
            >
              초기화
            </button>
          )}
        </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <svg className="animate-spin h-8 w-8 text-brand" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            <p className="text-sm text-gray-400">불러오는 중...</p>
          </div>
        ) : (
          <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="text-left px-2 py-2.5 font-medium text-gray-600 whitespace-nowrap">No</th>
                    <th className="text-left px-2 py-2.5 font-medium text-gray-600 whitespace-nowrap">상태</th>
                    <th className="text-left px-2 py-2.5 font-medium text-gray-600 whitespace-nowrap">사용기간</th>
                    <th className="text-left px-2 py-2.5 font-medium text-gray-600 whitespace-nowrap">요청자</th>
                    <th className="text-left px-2 py-2.5 font-medium text-gray-600 whitespace-nowrap">계정</th>
                    <th className="text-left px-2 py-2.5 font-medium text-gray-600 whitespace-nowrap">요청 구분</th>
                    <th className="text-left px-2 py-2.5 font-medium text-gray-600 whitespace-nowrap">사용 용도</th>
                    <th className="text-left px-2 py-2.5 font-medium text-gray-600 whitespace-nowrap">내부IP/PORT</th>
                    <th className="text-left px-2 py-2.5 font-medium text-gray-600 whitespace-nowrap">외부IP/PORT</th>
                    <th className="text-left px-2 py-2.5 font-medium text-gray-600 whitespace-nowrap">신청일시</th>
                    <th className="text-left px-2 py-2.5 font-medium text-gray-600 whitespace-nowrap">처리날짜</th>
                    <th className="text-left px-2 py-2.5 font-medium text-gray-600 whitespace-nowrap">처리자</th>
                    <th className="text-left px-2 py-2.5 font-medium text-gray-600 whitespace-nowrap">액션</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredRequests.length === 0 ? (
                    <tr>
                      <td colSpan={13} className="px-2 py-12 text-center">
                        <div className="flex flex-col items-center gap-2">
                          <svg className="w-10 h-10 text-gray-200" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
                          </svg>
                          <p className="text-sm font-medium text-gray-400">
                            {requests.length === 0 ? '신청 내역이 없습니다.' : '검색 결과가 없습니다.'}
                          </p>
                          {requests.length === 0 && (
                            <p className="text-xs text-gray-300">+ 신청하기 버튼으로 새 신청을 등록하세요.</p>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredRequests.map((req, idx) => {
                      const mine = isMyRequest(req)
                      const isPending = req.status === 'PENDING'
                      const statusLabel = STATUS_LABELS[req.status as Status] ?? req.status
                      const statusColor = STATUS_COLORS[req.status as Status] ?? 'bg-gray-200 text-gray-700'
                      const rowBg = mine
                        ? 'bg-brand-light hover:bg-orange-100'
                        : idx % 2 === 1
                          ? 'bg-gray-50 hover:bg-gray-100'
                          : 'bg-white hover:bg-gray-50'

                      return (
                        <tr
                          key={req.id}
                          className={`cursor-pointer transition-colors ${rowBg}`}
                          onClick={() => setModal({ type: 'detail', request: req })}
                        >
                          <td className="px-2 py-2.5 text-gray-500">{total - ((page - 1) * limit + idx)}</td>
                          <td className="px-2 py-2.5">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ${statusColor}`}
                            >
                              {statusLabel}
                            </span>
                          </td>
                          <td className="px-2 py-2.5 whitespace-nowrap text-gray-700">
                            {formatDate(req.usagePeriodStart)} ~ {formatDate(req.usagePeriodEnd)}
                          </td>
                          <td className="px-2 py-2.5 whitespace-nowrap text-gray-700">{req.requesterName}</td>
                          <td className="px-2 py-2.5 text-gray-700 max-w-[7rem] truncate" title={req.requesterAccount ?? ''}>
                            {req.requesterAccount?.includes('@') ? req.requesterAccount.split('@')[0] : req.requesterAccount}
                          </td>
                          <td className="px-2 py-2.5 whitespace-nowrap text-gray-700">
                            {REQUEST_TYPE_LABELS[req.requestType] ?? req.requestType}
                          </td>
                          <td className="px-2 py-2.5 text-gray-700 max-w-[8rem] truncate" title={req.usagePurpose ?? ''}>
                            {req.usagePurpose || '-'}
                          </td>
                          <td className="px-2 py-2.5 whitespace-nowrap text-gray-700">
                            {req.internalIp && req.internalPort
                              ? `${req.internalIp}:${req.internalPort}`
                              : req.internalIp || '-'}
                          </td>
                          <td className="px-2 py-2.5 whitespace-nowrap text-gray-700">
                            {req.externalIp && req.externalPort
                              ? `${req.externalIp}:${req.externalPort}`
                              : req.externalIp || '-'}
                          </td>
                          <td className="px-2 py-2.5 whitespace-nowrap text-gray-700">
                            {formatDateTime(req.createdAt)}
                          </td>
                          <td className="px-2 py-2.5 whitespace-nowrap text-gray-700">
                            {formatDate(req.processedAt)}
                          </td>
                          <td className="px-2 py-2.5 whitespace-nowrap text-gray-700">{req.processorName || '-'}</td>
                          <td
                            className="px-2 py-2.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center gap-2">
                              {mine && isPending && (
                                <button
                                  type="button"
                                  onClick={() => setModal({ type: 'edit', request: req })}
                                  className="px-2.5 py-1 text-xs font-medium rounded border border-blue-300 text-blue-600 hover:bg-blue-50 transition-colors"
                                >
                                  수정
                                </button>
                              )}
                              {mine && isPending && (
                                <button
                                  type="button"
                                  onClick={() => setDeleteConfirmId(req.id)}
                                  className="px-2.5 py-1 text-xs font-medium rounded border border-red-300 text-red-600 hover:bg-red-50 transition-colors"
                                >
                                  삭제
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 페이지네이션 */}
        {!loading && total > 0 && (
          <>
            <p className="mt-3 text-right text-xs text-gray-500">총 {total}건</p>
            <Pagination page={page} totalPages={Math.ceil(total / limit)} onChange={setPage} />
          </>
        )}
      </div>

      {/* 모달 */}
      {modal.type === 'apply' && (
        <ApplyModal
          identity={identity}
          onClose={() => setModal({ type: 'none' })}
          onSuccess={() => {
            setModal({ type: 'none' })
            void fetchRequests(page, limit, statusFilter, searchText)
          }}
        />
      )}

      {modal.type === 'edit' && (
        <EditModal
          request={modal.request}
          identity={identity}
          onClose={() => setModal({ type: 'none' })}
          onSuccess={() => {
            setModal({ type: 'none' })
            void fetchRequests(page, limit, statusFilter, searchText)
          }}
        />
      )}

      {modal.type === 'detail' && (
        <DetailModal
          request={modal.request}
          identity={identity}
          onClose={() => setModal({ type: 'none' })}
          onEdit={() => setModal({ type: 'edit', request: modal.request })}
          onDelete={() => {
            setDeleteConfirmId(modal.request.id)
            setModal({ type: 'none' })
          }}
        />
      )}

      {/* 삭제 확인 다이얼로그 */}
      {deleteConfirmId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm p-6">
            <h3 className="text-base font-semibold text-gray-900 mb-2">신청 삭제</h3>
            <p className="text-sm text-gray-600 mb-6">
              이 신청을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                disabled={deleting}
                className="px-4 py-2 text-sm font-medium rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100 disabled:opacity-50 transition-colors"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => void handleDelete(deleteConfirmId)}
                disabled={deleting}
                className="px-4 py-2 text-sm font-medium rounded-md bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 transition-colors"
              >
                {deleting ? '삭제 중...' : '삭제'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

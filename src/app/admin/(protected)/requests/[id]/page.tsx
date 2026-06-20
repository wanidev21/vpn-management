'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { format } from 'date-fns'
import { Status, RequestType } from '@prisma/client'
import StatusBadge from '@/components/StatusBadge'
import StatusActions from '@/components/StatusActions'

// ─── Types ────────────────────────────────────────────────────────────────────

interface CommentItem {
  id: number
  content: string
  createdAt: string
  authorName: string
}

interface ChangeHistoryItem {
  id: number
  field: string
  oldValue: string | null
  newValue: string | null
  createdAt: string
  userName: string
}

interface VpnRequestDetail {
  id: number
  status: Status
  requestType: RequestType
  requesterName: string
  requesterAccount: string
  usagePeriodStart: string
  usagePeriodEnd: string
  usagePurpose: string
  internalIp: string | null
  internalPort: string | null
  externalIp: string | null
  externalPort: string | null
  requestDetail: string | null
  processorName: string | null
  processedAt: string | null
  createdAt: string
  updatedAt: string
  comments: CommentItem[]
  changeHistories: ChangeHistoryItem[]
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtDate(value: string | null | undefined): string {
  if (!value) return '-'
  try {
    return format(new Date(value), 'yyyy-MM-dd')
  } catch {
    return '-'
  }
}

function fmtDateTime(value: string | null | undefined): string {
  if (!value) return '-'
  try {
    return format(new Date(value), 'yyyy-MM-dd HH:mm')
  } catch {
    return '-'
  }
}

const REQUEST_TYPE_LABELS: Record<RequestType, string> = {
  VPN_ACCOUNT: 'VPN 계정 생성',
  PORT_FORWARDING: 'Port Forwarding',
}

const FIELD_LABELS: Record<string, string> = {
  status: '상태',
  requestType: '요청 구분',
  requesterName: '요청자 이름',
  requesterAccount: '요청자 계정',
  usagePeriodStart: '사용기간 시작',
  usagePeriodEnd: '사용기간 종료',
  usagePurpose: '사용 용도',
  internalIp: '내부 IP',
  internalPort: '내부 PORT',
  externalIp: '외부 IP',
  externalPort: '외부 PORT',
  requestDetail: '요청내용',
  processorName: '처리자',
  processedAt: '처리날짜',
}

const RAW_VALUE_LABELS: Record<string, string> = {
  PENDING: '대기',
  IN_USE: '사용중',
  COMPLETED: '완료',
  REJECTED: '반려',
  VPN_ACCOUNT: 'VPN 계정 생성',
  PORT_FORWARDING: 'Port Forwarding',
}

function humanizeValue(field: string, raw: string | null): string {
  if (raw === null || raw === '') return '(없음)'
  if (RAW_VALUE_LABELS[raw]) return RAW_VALUE_LABELS[raw]
  if (field === 'usagePeriodStart' || field === 'usagePeriodEnd' || field === 'processedAt') {
    return fmtDateTime(raw)
  }
  return raw
}

function buildHistorySentence(h: ChangeHistoryItem): string {
  const fieldLabel = FIELD_LABELS[h.field] ?? h.field
  const oldLabel = humanizeValue(h.field, h.oldValue)
  const newLabel = humanizeValue(h.field, h.newValue)

  if (h.oldValue === null || h.oldValue === '') {
    return `${fieldLabel}를 "${newLabel}"로 설정했습니다.`
  }
  if (h.newValue === null || h.newValue === '') {
    return `${fieldLabel}를 초기화했습니다.`
  }
  return `${fieldLabel}를 "${oldLabel}"에서 "${newLabel}"으로 변경했습니다.`
}

// ─── Section card wrapper ─────────────────────────────────────────────────────

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-6 mb-6">
      <h2 className="text-base font-semibold text-gray-800 mb-4">{title}</h2>
      {children}
    </div>
  )
}

// ─── Label-value pair ─────────────────────────────────────────────────────────

function LabelValue({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium text-gray-500 uppercase tracking-wide">{label}</dt>
      <dd className="mt-1 text-sm text-gray-900">{value ?? '-'}</dd>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

interface Props {
  params: { id: string }
}

export default function AdminRequestDetailPage({ params }: Props) {
  const router = useRouter()
  const { data: session } = useSession()
  const requestId = parseInt(params.id, 10)

  const adminName = session?.user?.name ?? session?.user?.email ?? ''
  const adminEmail = session?.user?.email ?? ''

  const [data, setData] = useState<VpnRequestDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [commentText, setCommentText] = useState('')
  const [commentAuthor, setCommentAuthor] = useState('')
  const [commentSubmitting, setCommentSubmitting] = useState(false)

  // Pre-fill comment author from session
  useEffect(() => {
    if (adminName && !commentAuthor) {
      setCommentAuthor(adminName)
    }
  }, [adminName, commentAuthor])

  const fetchDetail = useCallback(async () => {
    if (isNaN(requestId)) {
      setError('유효하지 않은 ID입니다.')
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/requests/${requestId}`)
      if (res.status === 404) {
        setError('요청을 찾을 수 없습니다.')
        return
      }
      if (!res.ok) {
        const body = (await res.json()) as { error?: string }
        throw new Error(body.error ?? '데이터를 불러오지 못했습니다.')
      }
      const json: VpnRequestDetail = await res.json()
      setData(json)
    } catch (err) {
      setError(err instanceof Error ? err.message : '데이터를 불러오지 못했습니다.')
    } finally {
      setLoading(false)
    }
  }, [requestId])

  useEffect(() => {
    void fetchDetail()
  }, [fetchDetail])

  async function handleDelete() {
    if (!data) return
    const confirmed = confirm('이 요청을 삭제하시겠습니까?')
    if (!confirmed) return
    try {
      const res = await fetch(`/api/requests/${requestId}`, { method: 'DELETE' })
      if (!res.ok) {
        const body = (await res.json()) as { error?: string }
        throw new Error(body.error ?? '삭제에 실패했습니다.')
      }
      router.push('/admin/requests')
    } catch (err) {
      alert(err instanceof Error ? err.message : '삭제 중 오류가 발생했습니다.')
    }
  }

  async function handleCommentSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!commentText.trim() || !commentAuthor.trim()) return
    setCommentSubmitting(true)
    try {
      const res = await fetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestId,
          authorName: commentAuthor.trim(),
          content: commentText.trim(),
        }),
      })
      if (!res.ok) {
        const body = (await res.json()) as { error?: string }
        throw new Error(body.error ?? '댓글 등록에 실패했습니다.')
      }
      setCommentText('')
      await fetchDetail()
    } catch (err) {
      alert(err instanceof Error ? err.message : '댓글 등록 중 오류가 발생했습니다.')
    } finally {
      setCommentSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-500 text-sm">로딩 중...</p>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center gap-4">
        <p className="text-red-600 text-sm">{error ?? '알 수 없는 오류가 발생했습니다.'}</p>
        <button
          onClick={() => router.push('/admin/requests')}
          className="px-4 py-2 text-sm rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100"
        >
          목록으로
        </button>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 py-8">

        {/* Top action bar */}
        <div className="mb-6 flex flex-wrap items-center gap-2">
          <button
            onClick={() => router.push('/admin/requests')}
            className="px-4 py-2 text-sm font-medium rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100 transition-colors"
          >
            목록
          </button>

          {data.status === 'PENDING' && (
            <button
              onClick={() => router.push(`/admin/requests/${requestId}/edit`)}
              className="px-4 py-2 text-sm font-medium rounded-md border border-blue-500 text-blue-600 hover:bg-blue-50 transition-colors"
            >
              수정
            </button>
          )}

          <button
            onClick={() => void handleDelete()}
            className="px-4 py-2 text-sm font-medium rounded-md border border-red-500 text-red-600 hover:bg-red-50 transition-colors"
          >
            삭제
          </button>

          <StatusActions
            requestId={requestId}
            currentStatus={data.status}
            requestType={data.requestType}
            adminName={adminName}
            adminEmail={adminEmail}
            externalIp={data.externalIp}
            externalPort={data.externalPort}
            onSuccess={() => void fetchDetail()}
          />
        </div>

        {/* 요청 정보 */}
        <SectionCard title="요청 정보">
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-5">
            <LabelValue
              label="상태"
              value={<StatusBadge status={data.status} />}
            />
            <LabelValue
              label="요청 구분"
              value={REQUEST_TYPE_LABELS[data.requestType]}
            />
            <LabelValue
              label="요청자"
              value={`${data.requesterName} (${data.requesterAccount})`}
            />
            <LabelValue
              label="사용기간 시작"
              value={fmtDate(data.usagePeriodStart)}
            />
            <LabelValue
              label="사용기간 종료"
              value={fmtDate(data.usagePeriodEnd)}
            />
          </dl>

          <div className="mt-5">
            <LabelValue label="사용 용도" value={data.usagePurpose || '-'} />
          </div>

          {/* Port Forwarding 전용 */}
          {data.requestType === 'PORT_FORWARDING' && (
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
              <LabelValue label="내부 IP" value={data.internalIp || '-'} />
              <LabelValue label="내부 PORT" value={data.internalPort || '-'} />
              <LabelValue label="외부 IP" value={data.externalIp || '-'} />
              <LabelValue label="외부 PORT" value={data.externalPort || '-'} />
            </div>
          )}

          {data.requestDetail && (
            <div className="mt-5">
              <dt className="text-xs font-medium text-gray-500 uppercase tracking-wide">요청내용</dt>
              <dd className="mt-1 text-sm text-gray-900 whitespace-pre-wrap border border-gray-100 rounded-md bg-gray-50 p-3">
                {data.requestDetail}
              </dd>
            </div>
          )}
        </SectionCard>

        {/* 처리 정보 */}
        <SectionCard title="처리 정보">
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
            <LabelValue
              label="처리자"
              value={data.processorName ?? '-'}
            />
            <LabelValue
              label="처리날짜"
              value={fmtDateTime(data.processedAt)}
            />
          </dl>
        </SectionCard>

        {/* 활동기록 (댓글) */}
        <SectionCard title="활동기록">
          {data.comments.length === 0 ? (
            <p className="text-sm text-gray-400 mb-4">등록된 댓글이 없습니다.</p>
          ) : (
            <ul className="space-y-3 mb-6">
              {data.comments.map((c) => (
                <li key={c.id} className="flex gap-3 border-b border-gray-100 pb-3 last:border-0 last:pb-0">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-bold">
                    {c.authorName.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-medium text-gray-800">{c.authorName}</span>
                      <span className="text-xs text-gray-400">{fmtDateTime(c.createdAt)}</span>
                    </div>
                    <p className="text-sm text-gray-700 whitespace-pre-wrap">{c.content}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {/* 댓글 입력 폼 */}
          <form onSubmit={(e) => void handleCommentSubmit(e)}>
            <div className="w-full mb-2 border border-gray-100 rounded-md px-3 py-2 text-sm text-gray-500 bg-gray-50">
              {commentAuthor || '세션 정보 로딩 중...'}
            </div>
            <textarea
              rows={3}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="댓글을 입력하세요..."
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-brand resize-none"
            />
            <div className="mt-2 flex justify-end">
              <button
                type="submit"
                disabled={commentSubmitting || !commentText.trim() || !commentAuthor.trim()}
                className="px-4 py-2 text-sm font-medium rounded-md bg-brand text-white hover:bg-brand-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {commentSubmitting ? '등록 중...' : '등록'}
              </button>
            </div>
          </form>
        </SectionCard>

        {/* 변경이력 */}
        <SectionCard title="변경이력">
          {data.changeHistories.length === 0 ? (
            <p className="text-sm text-gray-400">변경 이력이 없습니다.</p>
          ) : (
            <ul className="space-y-3">
              {data.changeHistories.map((h) => (
                <li key={h.id} className="flex gap-3 border-b border-gray-100 pb-3 last:border-0 last:pb-0">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-100 text-gray-600 flex items-center justify-center text-xs font-bold">
                    {h.userName.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-sm font-medium text-gray-800">{h.userName}</span>
                      <span className="text-xs text-gray-400">{fmtDateTime(h.createdAt)}</span>
                    </div>
                    <p className="text-sm text-gray-700">{buildHistorySentence(h)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

      </div>
    </div>
  )
}

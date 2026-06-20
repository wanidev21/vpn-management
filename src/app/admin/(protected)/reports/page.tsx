'use client'

import { useEffect, useState, useCallback } from 'react'
import Image from 'next/image'

// ─── Types ────────────────────────────────────────────────────────────────────

interface RequestRow {
  id: number
  status: string
  requestType: string
  requesterName: string
  requesterAccount: string
  usagePeriodStart: string
  usagePeriodEnd: string
  usagePurpose: string
  internalIp: string | null
  internalPort: string | null
  externalIp: string | null
  externalPort: string | null
  processorName: string | null
  processedAt: string | null
  createdAt: string
}

interface MonthlyReport {
  year: number
  month: number
  summary: {
    total: number
    byStatus: Record<string, number>
    byType: Record<string, number>
  }
  requests: RequestRow[]
}

// ─── Constants ────────────────────────────────────────────────────────────────

const STATUS_LABELS: Record<string, string> = {
  PENDING: '대기',
  IN_USE: '사용중',
  COMPLETED: '완료',
  REJECTED: '반려',
}

const STATUS_COLORS: Record<string, string> = {
  PENDING: 'bg-gray-800 text-white',
  IN_USE: 'bg-blue-600 text-white',
  COMPLETED: 'bg-green-600 text-white',
  REJECTED: 'bg-red-600 text-white',
}

const TYPE_LABELS: Record<string, string> = {
  VPN_ACCOUNT: 'VPN 계정 생성',
  PORT_FORWARDING: 'Port Forwarding',
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtDate(v: string | null | undefined): string {
  if (!v) return ''
  try { return new Date(v).toISOString().slice(0, 10) } catch { return '' }
}

function today(): string {
  return new Date().toISOString().slice(0, 10)
}

// ─── Summary Cards (screen only) ─────────────────────────────────────────────

function SummaryCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-4 flex flex-col gap-1">
      <span className="text-xs text-gray-500 font-medium">{label}</span>
      <div className="flex items-center gap-1.5 mt-0.5">
        <span className={`inline-block px-1.5 py-0.5 rounded text-xs font-semibold ${color}`}>{label}</span>
        <span className="text-xl font-bold text-gray-900">{value}</span>
        <span className="text-xs text-gray-400">건</span>
      </div>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function MonthlyReportPage() {
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [report, setReport] = useState<MonthlyReport | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchReport = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/reports/monthly?year=${year}&month=${month}`)
      if (!res.ok) {
        const body = (await res.json()) as { error?: string }
        throw new Error(body.error ?? '데이터를 불러오지 못했습니다.')
      }
      setReport(await res.json() as MonthlyReport)
    } catch (err) {
      setError(err instanceof Error ? err.message : '오류가 발생했습니다.')
    } finally {
      setLoading(false)
    }
  }, [year, month])

  useEffect(() => { void fetchReport() }, [fetchReport])

  const yearOptions = Array.from({ length: 5 }, (_, i) => now.getFullYear() - 2 + i)

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          @page { size: A4; margin: 15mm 15mm 15mm 15mm; }
          tbody tr { break-inside: avoid; page-break-inside: avoid; }
          thead { display: table-header-group; }
        }
      ` }} />
      <div className="min-h-screen bg-gray-50 print:bg-white print:min-h-0">
      <div className="max-w-screen-xl mx-auto px-4 py-8 print:max-w-none print:p-0">

        {/* ── 화면 전용 컨트롤 ── */}
        <div className="print:hidden mb-6 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-lg font-semibold text-gray-800">월별 신청 현황</h1>
          <div className="flex items-center gap-2">
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-orange-400"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>{y}년</option>
              ))}
            </select>
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-orange-400"
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>{m}월</option>
              ))}
            </select>
            {report && report.requests.length > 0 && (
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-md bg-orange-500 text-white hover:bg-orange-600 transition-colors"
              >
                PDF 저장
              </button>
            )}
          </div>
        </div>

        {loading && (
          <div className="print:hidden flex justify-center py-16">
            <p className="text-gray-400 text-sm">불러오는 중...</p>
          </div>
        )}

        {error && (
          <div className="print:hidden bg-red-50 border border-red-200 rounded-md px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {!loading && report && (
          <>
            {/* ── 화면 전용 요약 카드 ── */}
            <div className="print:hidden mb-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="bg-white rounded-lg border border-orange-200 shadow-sm p-4 flex flex-col gap-1 col-span-2 sm:col-span-1">
                <span className="text-xs text-orange-500 font-semibold">전체</span>
                <div className="flex items-end gap-1 mt-0.5">
                  <span className="text-3xl font-bold text-gray-900">{report.summary.total}</span>
                  <span className="text-xs text-gray-400 mb-0.5">건</span>
                </div>
              </div>
              {Object.entries(STATUS_LABELS).map(([key, label]) => (
                <SummaryCard
                  key={key}
                  label={label}
                  value={report.summary.byStatus[key] ?? 0}
                  color={STATUS_COLORS[key] ?? 'bg-gray-200 text-gray-700'}
                />
              ))}
            </div>
            <div className="print:hidden mb-6 bg-white rounded-lg border border-gray-200 shadow-sm px-5 py-4 flex flex-wrap gap-6 text-sm">
              {Object.entries(TYPE_LABELS).map(([key, label]) => (
                <div key={key} className="flex items-center gap-1.5">
                  <span className="text-gray-500">{label}</span>
                  <span className="font-bold text-gray-900">{report.summary.byType[key] ?? 0}</span>
                  <span className="text-xs text-gray-400">건</span>
                </div>
              ))}
            </div>

            {/* ── PDF 전용 헤더 (1페이지) ── */}
            <div className="hidden print:block print:mb-6">
              {/* 상단: 로고 / 제목 / 출력일 */}
              <div className="flex items-center justify-between pb-3 mb-4" style={{ borderBottom: '2px solid #f97316' }}>
                <Image src="/logo.jpg" alt="XIIlab" width={110} height={34} className="object-contain" />
                <div className="text-center">
                  <p className="text-base font-bold text-gray-900 tracking-wide">방화벽 설정 요청 현황</p>
                  <p className="text-sm text-gray-500 mt-0.5">{report.year}년 {report.month}월</p>
                </div>
                <div className="text-right text-xs text-gray-400 space-y-0.5">
                  <p>출력일: {today()}</p>
                  <p className="text-gray-300">XIILab 내부문서</p>
                </div>
              </div>

              {/* 통계 요약 표 */}
              <table className="w-full text-xs mb-6 border-collapse">
                <thead>
                  <tr>
                    <th className="text-center px-3 py-2 font-semibold border border-gray-300 bg-gray-100 text-gray-700 w-16" style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>전체</th>
                    {Object.entries(STATUS_LABELS).map(([key, label]) => {
                      const bg: Record<string,string> = { PENDING:'#1f2937', IN_USE:'#2563eb', COMPLETED:'#16a34a', REJECTED:'#dc2626' }
                      return (
                        <th key={key} className="text-center px-3 py-2 font-semibold border border-gray-300 text-white" style={{ backgroundColor: bg[key] ?? '#9ca3af', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
                          {label}
                        </th>
                      )
                    })}
                    <th className="text-center px-3 py-2 font-semibold border border-gray-300 bg-gray-100 text-gray-700" style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>VPN 계정생성</th>
                    <th className="text-center px-3 py-2 font-semibold border border-gray-300 bg-gray-100 text-gray-700" style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>Port Forwarding</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="text-center px-3 py-2 border border-gray-300 font-bold text-base text-gray-900">{report.summary.total}</td>
                    {Object.keys(STATUS_LABELS).map((key) => (
                      <td key={key} className="text-center px-3 py-2 border border-gray-300 font-semibold text-gray-800">{report.summary.byStatus[key] ?? 0}</td>
                    ))}
                    <td className="text-center px-3 py-2 border border-gray-300 font-semibold text-gray-800">{report.summary.byType['VPN_ACCOUNT'] ?? 0}</td>
                    <td className="text-center px-3 py-2 border border-gray-300 font-semibold text-gray-800">{report.summary.byType['PORT_FORWARDING'] ?? 0}</td>
                  </tr>
                </tbody>
              </table>

              <p className="text-xs font-semibold text-gray-600 mb-2">
                {report.year}년 {report.month}월 신청 목록 (총 {report.requests.length}건)
              </p>
            </div>

            {/* ── 테이블 (화면 + PDF 공용) ── */}
            <div className="bg-white rounded-lg border border-gray-200 shadow-sm print:border-0 print:shadow-none print:rounded-none">
              <div className="print:hidden px-5 py-3 border-b border-gray-100 flex items-center justify-between">
                <span className="text-sm font-semibold text-gray-700">
                  {report.year}년 {report.month}월 신청 목록
                </span>
                <span className="text-xs text-gray-400">총 {report.requests.length}건</span>
              </div>

              {report.requests.length === 0 ? (
                <div className="print:hidden py-16 text-center text-gray-400 text-sm">
                  해당 월에 신청 내역이 없습니다.
                </div>
              ) : (
                <div className="overflow-x-auto print:overflow-visible">
                  <table className="w-full text-xs print:border-collapse print:border print:border-gray-300">
                    <thead className="print:table-header-group">
                      {/* 매 페이지 반복되는 제목 행 */}
                      <tr className="hidden print:table-row">
                        <td
                          colSpan={8}
                          className="px-3 py-2 text-xs font-bold text-orange-700 border border-gray-300"
                          style={{ backgroundColor: '#fff7ed', borderLeft: '4px solid #f97316', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
                        >
                          방화벽 설정 요청 현황 &nbsp;·&nbsp; {report.year}년 {report.month}월 &nbsp;·&nbsp; 총 {report.requests.length}건
                        </td>
                      </tr>
                      <tr className="border-b border-gray-200 print:border-gray-300" style={{ backgroundColor: '#e5e7eb', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
                        <th className="text-center px-3 py-2 font-semibold text-gray-700 whitespace-nowrap w-8 print:border print:border-gray-300">No</th>
                        <th className="text-left px-3 py-2 font-semibold text-gray-700 whitespace-nowrap w-14 print:border print:border-gray-300">상태</th>
                        <th className="text-left px-3 py-2 font-semibold text-gray-700 whitespace-nowrap w-44 print:border print:border-gray-300">사용기간</th>
                        <th className="text-left px-3 py-2 font-semibold text-gray-700 whitespace-nowrap w-16 print:border print:border-gray-300">요청자</th>
                        <th className="text-left px-3 py-2 font-semibold text-gray-700 whitespace-nowrap w-20 print:border print:border-gray-300">요청 구분</th>
                        <th className="text-left px-3 py-2 font-semibold text-gray-700 print:border print:border-gray-300">사용 용도</th>
                        <th className="text-left px-3 py-2 font-semibold text-gray-700 whitespace-nowrap w-20 print:border print:border-gray-300">처리자</th>
                        <th className="text-left px-3 py-2 font-semibold text-gray-700 whitespace-nowrap w-24 print:border print:border-gray-300">처리날짜</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.requests.map((row, idx) => (
                        <tr
                          key={row.id}
                          className="border-b border-gray-100 last:border-0 hover:bg-gray-50 print:hover:bg-transparent print:border-gray-300 break-inside-avoid"
                          style={idx % 2 === 1 ? { backgroundColor: '#f9fafb', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' } : {}}
                        >
                          <td className="px-3 py-2 text-center text-gray-500 whitespace-nowrap print:border print:border-gray-300">{idx + 1}</td>
                          <td className="px-3 py-2 whitespace-nowrap print:border print:border-gray-300">
                            <span
                              className={`inline-block px-1.5 py-0.5 rounded font-semibold ${STATUS_COLORS[row.status] ?? 'bg-gray-200 text-gray-700'}`}
                              style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
                            >
                              {STATUS_LABELS[row.status] ?? row.status}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-gray-700 whitespace-nowrap print:border print:border-gray-300">
                            {fmtDate(row.usagePeriodStart)} ~ {fmtDate(row.usagePeriodEnd)}
                          </td>
                          <td className="px-3 py-2 text-gray-800 whitespace-nowrap print:border print:border-gray-300">{row.requesterName}</td>
                          <td className="px-3 py-2 text-gray-600 whitespace-nowrap print:border print:border-gray-300">
                            {row.requestType === 'VPN_ACCOUNT' ? 'VPN' : 'Port FW'}
                          </td>
                          <td className="px-3 py-2 text-gray-600 max-w-0 print:max-w-none print:border print:border-gray-300">
                            <div className="truncate print:whitespace-normal">{row.usagePurpose}</div>
                          </td>
                          <td className="px-3 py-2 text-gray-700 whitespace-nowrap print:border print:border-gray-300">{row.processorName ?? '-'}</td>
                          <td className="px-3 py-2 text-gray-500 whitespace-nowrap print:border print:border-gray-300">{fmtDate(row.processedAt) || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* ── PDF 전용 푸터 ── */}
            <div className="hidden print:flex justify-between items-center print:mt-6 print:pt-3 text-xs text-gray-400 print:border-t print:border-gray-200">
              <span>XIILab 내부문서 — 무단 배포 금지</span>
              <span>방화벽 설정 요청 현황 | {report.year}년 {report.month}월</span>
            </div>
          </>
        )}
      </div>
    </div>
    </>
  )
}

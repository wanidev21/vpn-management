'use client'

import { useRef, useState } from 'react'

export interface BulkUploadModalProps {
  onClose: () => void
  onSuccess: () => void
}

interface ParsedRow {
  requestType: string
  requesterName: string
  requesterAccount: string
  usagePeriodStart: string
  usagePeriodEnd: string
  usagePurpose: string
  internalIp: string
  internalPort: string
  externalIp: string
  externalPort: string
  requestDetail: string
  status: string
  processorName: string
  processedAt: string
}

const EXPECTED_HEADERS = [
  '요청 구분',
  '요청자이름',
  '요청자계정',
  '사용시작일',
  '사용종료일',
  '사용 용도',
  '내부IP',
  '내부PORT',
  '외부IP',
  '외부PORT',
  '요청내용',
  '상태',
  '처리자',
  '처리날짜',
]

const HEADER_FIELD_MAP: Record<string, keyof ParsedRow> = {
  '요청 구분': 'requestType',
  '요청자이름': 'requesterName',
  '요청자계정': 'requesterAccount',
  '사용시작일': 'usagePeriodStart',
  '사용종료일': 'usagePeriodEnd',
  '사용 용도': 'usagePurpose',
  '내부IP': 'internalIp',
  '내부PORT': 'internalPort',
  '외부IP': 'externalIp',
  '외부PORT': 'externalPort',
  '요청내용': 'requestDetail',
  '상태': 'status',
  '처리자': 'processorName',
  '처리날짜': 'processedAt',
}

const TEMPLATE_SAMPLE_ROWS = [
  ['VPN_ACCOUNT',    '홍길동', 'gildong.hong@xiilab.com',  '2026-01-01', '2026-12-31', '업무용 VPN 접속',  '',              '',     '',             '',     '', '대기',  '',       ''],
  ['VPN_ACCOUNT',    '이영희', 'younghee.lee@xiilab.com',  '2025-01-01', '2025-12-31', '재택근무 VPN',     '',              '',     '',             '',     '', '완료',  '관리자', '2025-01-05'],
  ['PORT_FORWARDING','김철수', 'chulsoo.kim@xiilab.com',   '2026-01-01', '2026-12-31', '개발서버 접속',    '192.168.1.100', '8080', '203.0.113.10', '9090', '', '사용중','관리자', '2026-01-03'],
]

function downloadTemplate() {
  const lines = [EXPECTED_HEADERS.join(','), ...TEMPLATE_SAMPLE_ROWS.map((r) => r.join(','))]
  const csv = '﻿' + lines.join('\r\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'vpn_bulk_upload_template.csv'
  a.click()
  URL.revokeObjectURL(url)
}

function parseCsvLine(line: string): string[] {
  const result: string[] = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current)
      current = ''
    } else {
      current += ch
    }
  }
  result.push(current)
  return result
}

function parseCsv(text: string): { headers: string[]; rows: string[][] } {
  const lines = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim() !== '')

  if (lines.length === 0) return { headers: [], rows: [] }

  const headers = parseCsvLine(lines[0]).map((h) => h.trim())
  const rows = lines.slice(1).map((line) => parseCsvLine(line))

  return { headers, rows }
}

interface UploadResult {
  created: number
  errors: { index: number; message: string }[]
}

export default function BulkUploadModal({ onClose, onSuccess }: BulkUploadModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([])
  const [parseError, setParseError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [result, setResult] = useState<UploadResult | null>(null)

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setParseError(null)
    setParsedRows([])
    setResult(null)

    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (ev) => {
      try {
        const rawText = ev.target?.result as string
        const text = rawText.replace(/^﻿/, '')
        const { headers, rows } = parseCsv(text)

        const missingHeaders = EXPECTED_HEADERS.filter((h) => !headers.includes(h))
        if (missingHeaders.length > 0) {
          setParseError(`헤더가 올바르지 않습니다. 누락된 컬럼: ${missingHeaders.join(', ')}`)
          return
        }

        const getIdx = (headerName: string) => headers.indexOf(headerName)

        const parsed: ParsedRow[] = rows.map((row) => {
          const obj: ParsedRow = {
            requestType: '', requesterName: '', requesterAccount: '',
            usagePeriodStart: '', usagePeriodEnd: '', usagePurpose: '',
            internalIp: '', internalPort: '',
            externalIp: '', externalPort: '', requestDetail: '',
            status: '', processorName: '', processedAt: '',
          }
          for (const h of EXPECTED_HEADERS) {
            const field = HEADER_FIELD_MAP[h]
            if (field) obj[field] = (row[getIdx(h)] ?? '').trim()
          }
          return obj
        })

        setParsedRows(parsed)
      } catch {
        setParseError('CSV 파일을 읽는 중 오류가 발생했습니다.')
      }
    }
    reader.readAsText(file, 'utf-8')
  }

  async function handleUpload() {
    if (parsedRows.length === 0) return
    setUploading(true)
    setResult(null)

    try {
      const payload = parsedRows.map((row) => ({
        requestType: row.requestType,
        requesterName: row.requesterName,
        requesterAccount: row.requesterAccount,
        usagePeriodStart: row.usagePeriodStart,
        usagePeriodEnd: row.usagePeriodEnd,
        usagePurpose: row.usagePurpose,
        internalIp: row.internalIp || undefined,
        internalPort: row.internalPort || undefined,
        externalIp: row.externalIp || undefined,
        externalPort: row.externalPort || undefined,
        requestDetail: row.requestDetail || undefined,
        status: row.status || undefined,
        processorName: row.processorName || undefined,
        processedAt: row.processedAt || undefined,
      }))

      const res = await fetch('/api/requests/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requests: payload }),
      })

      const data: UploadResult = await res.json()

      if (!res.ok) {
        setParseError((data as { error?: string }).error ?? '업로드 중 서버 오류가 발생했습니다.')
        return
      }

      setResult(data)

      if (data.created > 0) {
        onSuccess()
      }
    } catch {
      setParseError('업로드 중 오류가 발생했습니다.')
    } finally {
      setUploading(false)
    }
  }

  const previewRows = parsedRows.slice(0, 5)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between flex-shrink-0">
          <h2 className="text-base font-semibold text-gray-900">일괄 등록</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors text-xl leading-none"
            aria-label="닫기"
          >
            &times;
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 overflow-y-auto flex-1">
          {/* CSV format hint + template download */}
          <div className="mb-4 rounded-md bg-brand-light border border-orange-200 px-4 py-3 text-xs text-brand">
            <div className="flex items-center justify-between mb-1">
              <p className="font-medium">CSV 헤더 형식 (요청 구분: VPN_ACCOUNT / PORT_FORWARDING)</p>
              <button
                type="button"
                onClick={downloadTemplate}
                className="ml-3 flex-shrink-0 px-2.5 py-1 text-xs font-medium rounded border border-brand text-brand hover:bg-brand-light transition-colors"
              >
                템플릿 다운로드
              </button>
            </div>
            <p className="font-mono break-all">{EXPECTED_HEADERS.join(',')}</p>
          </div>

          {/* File input */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              CSV 파일 선택
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              onChange={handleFileChange}
              className="block w-full text-sm text-gray-700 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-brand-light file:text-brand hover:file:bg-orange-100 cursor-pointer"
            />
          </div>

          {/* Parse error */}
          {parseError && (
            <div className="mb-4 rounded-md bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {parseError}
            </div>
          )}

          {/* Preview */}
          {parsedRows.length > 0 && !result && (
            <div className="mb-4">
              <p className="text-sm text-gray-600 mb-2">
                총 <strong>{parsedRows.length}</strong>건 파싱됨
                {parsedRows.length > 5 && ` (처음 5건만 미리보기)`}
              </p>
              <div className="overflow-x-auto border border-gray-200 rounded-md">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-2 py-1.5 text-left font-medium text-gray-500 whitespace-nowrap">#</th>
                      <th className="px-2 py-1.5 text-left font-medium text-gray-500 whitespace-nowrap">요청 구분</th>
                      <th className="px-2 py-1.5 text-left font-medium text-gray-500 whitespace-nowrap">요청자</th>
                      <th className="px-2 py-1.5 text-left font-medium text-gray-500 whitespace-nowrap">계정</th>
                      <th className="px-2 py-1.5 text-left font-medium text-gray-500 whitespace-nowrap">사용기간</th>
                      <th className="px-2 py-1.5 text-left font-medium text-gray-500 whitespace-nowrap">사용 용도</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((row, i) => (
                      <tr key={i} className="border-t border-gray-100">
                        <td className="px-2 py-1.5 text-gray-500">{i + 1}</td>
                        <td className="px-2 py-1.5 text-gray-700 whitespace-nowrap">{row.requestType}</td>
                        <td className="px-2 py-1.5 text-gray-700">{row.requesterName}</td>
                        <td className="px-2 py-1.5 text-gray-700">{row.requesterAccount}</td>
                        <td className="px-2 py-1.5 text-gray-700 whitespace-nowrap">
                          {row.usagePeriodStart} ~ {row.usagePeriodEnd}
                        </td>
                        <td className="px-2 py-1.5 text-gray-700 max-w-xs truncate">{row.usagePurpose}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Upload result */}
          {result && (
            <div className="mb-4">
              <div className="rounded-md bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-700 mb-3">
                <strong>{result.created}건</strong> 등록 완료
              </div>
              {result.errors.length > 0 && (
                <div className="rounded-md bg-red-50 border border-red-200 px-4 py-3">
                  <p className="text-sm font-medium text-red-700 mb-2">
                    오류 {result.errors.length}건:
                  </p>
                  <ul className="space-y-1">
                    {result.errors.map((err) => (
                      <li key={err.index} className="text-xs text-red-600">
                        {err.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-end gap-3 flex-shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100 transition-colors"
          >
            닫기
          </button>
          {!result && (
            <button
              onClick={() => void handleUpload()}
              disabled={parsedRows.length === 0 || uploading}
              className="px-4 py-2 text-sm font-medium rounded-md bg-brand text-white hover:bg-brand-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {uploading ? '업로드 중...' : `업로드 (${parsedRows.length}건)`}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

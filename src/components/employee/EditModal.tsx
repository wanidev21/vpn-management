'use client'

import { useState } from 'react'
import type { VpnRequest } from '@/types'

type RequestType = 'VPN_ACCOUNT' | 'PORT_FORWARDING'

interface EditModalProps {
  request: VpnRequest
  identity: { name: string; email: string }
  onClose: () => void
  onSuccess: () => void
}

interface FormValues {
  requestType: RequestType
  usagePeriodStart: string
  usagePeriodEnd: string
  usagePurpose: string
  requestDetail: string
  internalIp: string
  internalPort: string
}

type FieldErrors = Partial<Record<keyof FormValues, string>>

const LABEL_CLASS = 'block text-sm font-medium text-gray-700 mb-1'
const INPUT_CLASS =
  'border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-900 bg-white w-full focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand'
const ERROR_CLASS = 'mt-1 text-xs text-red-600'
const READONLY_CLASS =
  'border border-gray-200 rounded-md px-3 py-2 text-sm w-full bg-gray-50 text-gray-600'

const QUICK_DURATIONS = [
  { label: '+2일', amount: 2, unit: 'days' as const },
  { label: '+3일', amount: 3, unit: 'days' as const },
  { label: '+1주', amount: 7, unit: 'days' as const },
  { label: '+2주', amount: 14, unit: 'days' as const },
]

function calcEndDate(start: string, amount: number, unit: 'days' | 'months'): string {
  const d = new Date(start)
  if (unit === 'days') d.setDate(d.getDate() + amount)
  else d.setMonth(d.getMonth() + amount)
  return d.toISOString().split('T')[0]
}

function toDateString(value: Date | string | null | undefined): string {
  if (!value) return ''
  const d = new Date(value)
  if (isNaN(d.getTime())) return ''
  return d.toISOString().split('T')[0]
}

function validate(values: FormValues): FieldErrors {
  const errors: FieldErrors = {}

  if (!values.usagePeriodStart) errors.usagePeriodStart = '사용 시작일을 선택해주세요.'
  if (!values.usagePeriodEnd) {
    errors.usagePeriodEnd = '사용 종료일을 선택해주세요.'
  } else if (values.usagePeriodStart && values.usagePeriodEnd < values.usagePeriodStart) {
    errors.usagePeriodEnd = '종료일은 시작일 이후여야 합니다.'
  }
  if (!values.usagePurpose.trim()) errors.usagePurpose = '사용 용도를 입력해주세요.'
  if (values.requestType === 'PORT_FORWARDING') {
    if (!values.internalIp.trim()) errors.internalIp = '내부 IP를 입력해주세요.'
    if (!values.internalPort.trim()) errors.internalPort = '내부 PORT를 입력해주세요.'
  }

  return errors
}

export default function EditModal({ request, identity, onClose, onSuccess }: EditModalProps) {
  const [values, setValues] = useState<FormValues>({
    requestType: request.requestType as RequestType,
    usagePeriodStart: toDateString(request.usagePeriodStart),
    usagePeriodEnd: toDateString(request.usagePeriodEnd),
    usagePurpose: request.usagePurpose ?? '',
    requestDetail: request.requestDetail ?? '',
    internalIp: request.internalIp ?? '',
    internalPort: request.internalPort ?? '',
  })
  const [errors, setErrors] = useState<FieldErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  function handleChange<K extends keyof FormValues>(field: K, value: FormValues[K]) {
    setValues((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitError(null)

    const validationErrors = validate(values)
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      return
    }

    setSubmitting(true)
    try {
      const body = {
        requestType: values.requestType,
        usagePeriodStart: values.usagePeriodStart,
        usagePeriodEnd: values.usagePeriodEnd,
        usagePurpose: values.usagePurpose,
        requestDetail: values.requestDetail.trim() || null,
        internalIp: values.requestType === 'PORT_FORWARDING' ? values.internalIp || null : null,
        internalPort: values.requestType === 'PORT_FORWARDING' ? values.internalPort || null : null,
        updatedBy: identity.name,
      }

      const res = await fetch(`/api/requests/${request.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      if (!res.ok) {
        const data = (await res.json()) as { error?: string }
        throw new Error(data.error ?? '수정 중 오류가 발생했습니다.')
      }

      onSuccess()
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : '수정 중 오류가 발생했습니다.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="modal-panel bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">
            신청 수정 <span className="text-gray-400 font-normal">(#{request.id})</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors text-xl leading-none"
          >
            ✕
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="px-6 py-5 space-y-5">
          {submitError && (
            <div className="rounded-md bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {submitError}
            </div>
          )}

          {/* 요청자 정보 (read-only) */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className={LABEL_CLASS}>요청자 이름</p>
              <p className={READONLY_CLASS}>{request.requesterName}</p>
            </div>
            <div>
              <p className={LABEL_CLASS}>요청자 계정</p>
              <p className={READONLY_CLASS}>{request.requesterAccount}</p>
            </div>
          </div>

          {/* 요청 구분 */}
          <div>
            <label htmlFor="edit-requestType" className={LABEL_CLASS}>
              요청 구분 <span className="text-red-500">*</span>
            </label>
            <select
              id="edit-requestType"
              value={values.requestType}
              onChange={(e) => handleChange('requestType', e.target.value as RequestType)}
              className={INPUT_CLASS}
            >
              <option value="VPN_ACCOUNT">VPN 계정 생성</option>
              <option value="PORT_FORWARDING">Port Forwarding</option>
            </select>
          </div>

          {/* 사용기간 */}
          <div className="space-y-3">
            <div>
              <label htmlFor="edit-start" className={LABEL_CLASS}>
                사용 시작일 <span className="text-red-500">*</span>
              </label>
              <input
                id="edit-start"
                type="date"
                value={values.usagePeriodStart}
                onChange={(e) => handleChange('usagePeriodStart', e.target.value)}
                className={INPUT_CLASS}
              />
              {errors.usagePeriodStart && <p className={ERROR_CLASS}>{errors.usagePeriodStart}</p>}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_DURATIONS.map(({ label, amount, unit }) => (
                <button
                  key={label}
                  type="button"
                  disabled={!values.usagePeriodStart}
                  onClick={() => handleChange('usagePeriodEnd', calcEndDate(values.usagePeriodStart, amount, unit))}
                  className="px-3 py-1 text-xs font-medium rounded-full border border-gray-300 text-gray-600 hover:border-brand hover:text-brand hover:bg-brand-light disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  {label}
                </button>
              ))}
              <span className="text-xs text-gray-400">시작일 기준</span>
            </div>

            <div>
              <label htmlFor="edit-end" className={LABEL_CLASS}>
                사용 종료일 <span className="text-red-500">*</span>
              </label>
              <input
                id="edit-end"
                type="date"
                value={values.usagePeriodEnd}
                onChange={(e) => handleChange('usagePeriodEnd', e.target.value)}
                className={INPUT_CLASS}
              />
              {errors.usagePeriodEnd && <p className={ERROR_CLASS}>{errors.usagePeriodEnd}</p>}
            </div>
          </div>

          {/* 사용 용도 */}
          <div>
            <label htmlFor="edit-purpose" className={LABEL_CLASS}>
              사용 용도 <span className="text-red-500">*</span>
            </label>
            <textarea
              id="edit-purpose"
              rows={3}
              value={values.usagePurpose}
              onChange={(e) => handleChange('usagePurpose', e.target.value)}
              placeholder="사용 목적을 입력해주세요"
              className={INPUT_CLASS}
            />
            {errors.usagePurpose && <p className={ERROR_CLASS}>{errors.usagePurpose}</p>}
          </div>

          {/* 요청 내용 */}
          <div>
            <label htmlFor="edit-requestDetail" className={LABEL_CLASS}>
              요청 내용
            </label>
            <textarea
              id="edit-requestDetail"
              rows={3}
              value={values.requestDetail}
              onChange={(e) => handleChange('requestDetail', e.target.value)}
              placeholder="추가 요청 사항이 있으면 입력해주세요"
              className={INPUT_CLASS}
            />
          </div>

          {/* PORT_FORWARDING 전용 */}
          {values.requestType === 'PORT_FORWARDING' && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="edit-internalIp" className={LABEL_CLASS}>
                  내부 IP <span className="text-red-500">*</span>
                </label>
                <input
                  id="edit-internalIp"
                  type="text"
                  value={values.internalIp}
                  onChange={(e) => handleChange('internalIp', e.target.value)}
                  placeholder="예: 192.168.1.100"
                  className={INPUT_CLASS}
                />
                {errors.internalIp && <p className={ERROR_CLASS}>{errors.internalIp}</p>}
              </div>
              <div>
                <label htmlFor="edit-internalPort" className={LABEL_CLASS}>
                  내부 PORT <span className="text-red-500">*</span>
                </label>
                <input
                  id="edit-internalPort"
                  type="text"
                  value={values.internalPort}
                  onChange={(e) => handleChange('internalPort', e.target.value)}
                  placeholder="예: 8080"
                  className={INPUT_CLASS}
                />
                {errors.internalPort && <p className={ERROR_CLASS}>{errors.internalPort}</p>}
              </div>
            </div>
          )}

          {/* 버튼 */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-5 py-2 text-sm font-medium rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100 disabled:opacity-50 transition-colors"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-medium rounded-md bg-brand text-white hover:bg-brand-hover disabled:opacity-50 transition-colors"
            >
              {submitting ? '저장 중...' : '저장하기'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

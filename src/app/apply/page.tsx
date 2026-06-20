'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

type RequestType = 'VPN_ACCOUNT' | 'PORT_FORWARDING'

interface FormValues {
  requestType: RequestType
  requesterName: string
  requesterAccount: string
  usagePeriodStart: string
  usagePeriodEnd: string
  usagePurpose: string
  internalIp: string
  internalPort: string
}

type FieldErrors = Partial<Record<keyof FormValues, string>>

const LABEL_CLASS = 'block text-sm font-medium text-gray-700 mb-1'
const INPUT_CLASS =
  'border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-900 bg-white w-full focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand'
const ERROR_CLASS = 'mt-1 text-xs text-red-600'
const FIELD_WRAPPER = 'mb-3'

function validate(values: FormValues): FieldErrors {
  const errors: FieldErrors = {}

  if (!values.requesterName.trim()) {
    errors.requesterName = '요청자 이름을 입력해주세요.'
  }
  if (!values.requesterAccount.trim()) {
    errors.requesterAccount = '요청자 계정을 입력해주세요.'
  }
  if (!values.usagePeriodStart) {
    errors.usagePeriodStart = '사용 시작일을 선택해주세요.'
  }
  if (!values.usagePeriodEnd) {
    errors.usagePeriodEnd = '사용 종료일을 선택해주세요.'
  } else if (values.usagePeriodStart && values.usagePeriodEnd < values.usagePeriodStart) {
    errors.usagePeriodEnd = '종료일은 시작일 이후여야 합니다.'
  }
  if (!values.usagePurpose.trim()) {
    errors.usagePurpose = '사용 용도를 입력해주세요.'
  }
  if (values.requestType === 'PORT_FORWARDING') {
    if (!values.internalIp.trim()) errors.internalIp = '내부 IP를 입력해주세요.'
    if (!values.internalPort.trim()) errors.internalPort = '내부 PORT를 입력해주세요.'
  }

  return errors
}

export default function ApplyPage() {
  const router = useRouter()

  const [values, setValues] = useState<FormValues>({
    requestType: 'VPN_ACCOUNT',
    requesterName: '',
    requesterAccount: '',
    usagePeriodStart: '',
    usagePeriodEnd: '',
    usagePurpose: '',
    internalIp: '',
    internalPort: '',
  })
  const [errors, setErrors] = useState<FieldErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  // Pre-fill from sessionStorage if available
  useEffect(() => {
    const raw = sessionStorage.getItem('employeeIdentity')
    if (!raw) return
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
        const identity = parsed as { name: string; email: string }
        const account = identity.email.split('@')[0]
        setValues((prev) => ({
          ...prev,
          requesterName: identity.name,
          requesterAccount: account,
        }))
      }
    } catch {
      // ignore parse errors
    }
  }, [])

  function handleChange<K extends keyof FormValues>(field: K, value: FormValues[K]) {
    setValues((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }))
    }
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
        requesterName: values.requesterName,
        requesterAccount: values.requesterAccount,
        usagePeriodStart: values.usagePeriodStart,
        usagePeriodEnd: values.usagePeriodEnd,
        usagePurpose: values.usagePurpose,
        vpnAccountName: values.requestType === 'VPN_ACCOUNT' ? (values.requesterAccount || null) : null,
        internalIp: values.requestType === 'PORT_FORWARDING' ? (values.internalIp || null) : null,
        internalPort: values.requestType === 'PORT_FORWARDING' ? (values.internalPort || null) : null,
        externalIp: null,
        externalPort: null,
        requestDetail: null,
      }

      const res = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      if (!res.ok) {
        const data = (await res.json()) as { error?: string }
        throw new Error(data.error ?? '등록 중 오류가 발생했습니다.')
      }

      router.push('/apply/list')
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : '등록 중 오류가 발생했습니다.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="bg-gray-50 min-h-screen py-4">
      <div className="max-w-3xl mx-auto px-6">
        <div className="mb-3">
          <h1 className="text-xl font-bold text-gray-900">방화벽 설정 사용신청</h1>
          <p className="mt-0.5 text-sm text-gray-500">VPN 계정 생성 또는 Port Forwarding을 신청합니다.</p>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-5">
          <form onSubmit={(e) => void handleSubmit(e)} noValidate>
            {submitError && (
              <div className="mb-3 rounded-md bg-red-50 border border-red-200 px-4 py-2.5 text-sm text-red-700">
                {submitError}
              </div>
            )}

            {/* 요청 구분 */}
            <div className={FIELD_WRAPPER}>
              <label htmlFor="requestType" className={LABEL_CLASS}>
                요청 구분 <span className="text-red-500">*</span>
              </label>
              <select
                id="requestType"
                value={values.requestType}
                onChange={(e) =>
                  handleChange('requestType', e.target.value as RequestType)
                }
                className={INPUT_CLASS}
              >
                <option value="VPN_ACCOUNT">VPN 계정 생성</option>
                <option value="PORT_FORWARDING">Port Forwarding</option>
              </select>
            </div>

            {/* 요청자 이름 / 계정 */}
            <div className="mb-3 grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="requesterName" className={LABEL_CLASS}>
                  요청자 이름 <span className="text-red-500">*</span>
                </label>
                <input
                  id="requesterName"
                  type="text"
                  value={values.requesterName}
                  onChange={(e) => handleChange('requesterName', e.target.value)}
                  placeholder="홍길동"
                  className={INPUT_CLASS}
                />
                {errors.requesterName && <p className={ERROR_CLASS}>{errors.requesterName}</p>}
              </div>
              <div>
                <label htmlFor="requesterAccount" className={LABEL_CLASS}>
                  요청자 계정 <span className="text-red-500">*</span>
                </label>
                <input
                  id="requesterAccount"
                  type="text"
                  value={values.requesterAccount}
                  onChange={(e) => handleChange('requesterAccount', e.target.value)}
                  placeholder="gildong.hong"
                  className={INPUT_CLASS}
                />
                {errors.requesterAccount && (
                  <p className={ERROR_CLASS}>{errors.requesterAccount}</p>
                )}
              </div>
            </div>

            {/* 사용기간 */}
            <div className="mb-3 grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="usagePeriodStart" className={LABEL_CLASS}>
                  사용 시작일 <span className="text-red-500">*</span>
                </label>
                <input
                  id="usagePeriodStart"
                  type="date"
                  value={values.usagePeriodStart}
                  onChange={(e) => handleChange('usagePeriodStart', e.target.value)}
                  className={INPUT_CLASS}
                />
                {errors.usagePeriodStart && (
                  <p className={ERROR_CLASS}>{errors.usagePeriodStart}</p>
                )}
              </div>
              <div>
                <label htmlFor="usagePeriodEnd" className={LABEL_CLASS}>
                  사용 종료일 <span className="text-red-500">*</span>
                </label>
                <input
                  id="usagePeriodEnd"
                  type="date"
                  value={values.usagePeriodEnd}
                  onChange={(e) => handleChange('usagePeriodEnd', e.target.value)}
                  className={INPUT_CLASS}
                />
                {errors.usagePeriodEnd && (
                  <p className={ERROR_CLASS}>{errors.usagePeriodEnd}</p>
                )}
              </div>
            </div>

            {/* 사용 용도 */}
            <div className={FIELD_WRAPPER}>
              <label htmlFor="usagePurpose" className={LABEL_CLASS}>
                사용 용도 <span className="text-red-500">*</span>
              </label>
              <textarea
                id="usagePurpose"
                rows={2}
                value={values.usagePurpose}
                onChange={(e) => handleChange('usagePurpose', e.target.value)}
                placeholder="사용 목적을 입력해주세요"
                className={INPUT_CLASS}
              />
              {errors.usagePurpose && <p className={ERROR_CLASS}>{errors.usagePurpose}</p>}
            </div>

            {/* PORT_FORWARDING 전용 */}
            {values.requestType === 'PORT_FORWARDING' && (
              <div className="mb-3 grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="internalIp" className={LABEL_CLASS}>
                    내부 IP <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="internalIp"
                    type="text"
                    value={values.internalIp}
                    onChange={(e) => handleChange('internalIp', e.target.value)}
                    placeholder="예: 192.168.1.100"
                    className={INPUT_CLASS}
                  />
                  {errors.internalIp && <p className={ERROR_CLASS}>{errors.internalIp}</p>}
                </div>
                <div>
                  <label htmlFor="internalPort" className={LABEL_CLASS}>
                    내부 PORT <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="internalPort"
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
            <div className="mt-4 flex items-center justify-end gap-3 border-t border-gray-100 pt-4">
              <button
                type="button"
                onClick={() => router.push('/')}
                disabled={submitting}
                className="px-5 py-2 text-sm font-medium rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 text-sm font-medium rounded-md bg-brand text-white hover:bg-brand-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {submitting ? '신청 중...' : '신청하기'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

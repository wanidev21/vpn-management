'use client'

import { useState } from 'react'

export interface FormValues {
  requestType: 'VPN_ACCOUNT' | 'PORT_FORWARDING'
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
}

interface RequestFormProps {
  initialData?: Partial<FormValues>
  onSubmit: (values: FormValues) => Promise<void>
  submitLabel: string
  onCancel: () => void
}

const DEFAULT_VALUES: FormValues = {
  requestType: 'VPN_ACCOUNT',
  requesterName: '',
  requesterAccount: '',
  usagePeriodStart: '',
  usagePeriodEnd: '',
  usagePurpose: '',
  internalIp: '',
  internalPort: '',
  externalIp: '',
  externalPort: '',
  requestDetail: '',
}

type FieldErrors = Partial<Record<keyof FormValues, string>>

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
  } else if (
    values.usagePeriodStart &&
    values.usagePeriodEnd < values.usagePeriodStart
  ) {
    errors.usagePeriodEnd = '종료일은 시작일 이후여야 합니다.'
  }

  if (!values.usagePurpose.trim()) {
    errors.usagePurpose = '사용 용도를 입력해주세요.'
  }

  if (values.requestType === 'PORT_FORWARDING') {
    if (!values.internalIp.trim()) {
      errors.internalIp = '내부 IP를 입력해주세요.'
    }
    if (!values.internalPort.trim()) {
      errors.internalPort = '내부 PORT를 입력해주세요.'
    }
  }

  return errors
}

const LABEL_CLASS = 'block text-sm font-medium text-gray-700 mb-1'
const INPUT_CLASS = 'border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-900 bg-white w-full focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand'
const ERROR_CLASS = 'mt-1 text-xs text-red-600'
const FIELD_WRAPPER = 'mb-5'

export default function RequestForm({
  initialData,
  onSubmit,
  submitLabel,
  onCancel,
}: RequestFormProps) {
  const [values, setValues] = useState<FormValues>({
    ...DEFAULT_VALUES,
    ...initialData,
  })
  const [errors, setErrors] = useState<FieldErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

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
      await onSubmit(values)
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : '제출 중 오류가 발생했습니다.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} noValidate>
      {submitError && (
        <div className="mb-5 rounded-md bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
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
            handleChange('requestType', e.target.value as 'VPN_ACCOUNT' | 'PORT_FORWARDING')
          }
          className={INPUT_CLASS}
        >
          <option value="VPN_ACCOUNT">VPN 계정 생성</option>
          <option value="PORT_FORWARDING">Port Forwarding</option>
        </select>
      </div>

      {/* 요청자 이름 / 계정 */}
      <div className="mb-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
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
          {errors.requesterAccount && <p className={ERROR_CLASS}>{errors.requesterAccount}</p>}
        </div>
      </div>

      {/* 사용기간 */}
      <div className="mb-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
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
          {errors.usagePeriodStart && <p className={ERROR_CLASS}>{errors.usagePeriodStart}</p>}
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
          {errors.usagePeriodEnd && <p className={ERROR_CLASS}>{errors.usagePeriodEnd}</p>}
        </div>
      </div>

      {/* 사용 용도 */}
      <div className={FIELD_WRAPPER}>
        <label htmlFor="usagePurpose" className={LABEL_CLASS}>
          사용 용도 <span className="text-red-500">*</span>
        </label>
        <textarea
          id="usagePurpose"
          rows={3}
          value={values.usagePurpose}
          onChange={(e) => handleChange('usagePurpose', e.target.value)}
          placeholder="사용 목적을 입력해주세요"
          className={INPUT_CLASS}
        />
        {errors.usagePurpose && <p className={ERROR_CLASS}>{errors.usagePurpose}</p>}
      </div>

      {/* 조건부 필드: PORT_FORWARDING */}
      {values.requestType === 'PORT_FORWARDING' && (
        <>
          <div className="mb-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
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
          <div className="mb-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="externalIp" className={LABEL_CLASS}>
                외부 IP
              </label>
              <input
                id="externalIp"
                type="text"
                value={values.externalIp}
                onChange={(e) => handleChange('externalIp', e.target.value)}
                placeholder="예: 203.0.113.10"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="externalPort" className={LABEL_CLASS}>
                외부 PORT
              </label>
              <input
                id="externalPort"
                type="text"
                value={values.externalPort}
                onChange={(e) => handleChange('externalPort', e.target.value)}
                placeholder="예: 9090"
                className={INPUT_CLASS}
              />
            </div>
          </div>
        </>
      )}

      {/* 요청내용 */}
      <div className={FIELD_WRAPPER}>
        <label htmlFor="requestDetail" className={LABEL_CLASS}>
          요청내용
        </label>
        <textarea
          id="requestDetail"
          rows={5}
          value={values.requestDetail}
          onChange={(e) => handleChange('requestDetail', e.target.value)}
          placeholder="요청 상세 내용을 입력해주세요 (선택)"
          className={INPUT_CLASS}
        />
      </div>

      {/* 하단 버튼 */}
      <div className="mt-8 flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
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
          {submitting ? '저장 중...' : submitLabel}
        </button>
      </div>
    </form>
  )
}

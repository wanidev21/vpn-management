'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

interface FormValues {
  name: string
  email: string
}

type FieldErrors = Partial<Record<keyof FormValues, string>>

const LABEL_CLASS = 'block text-sm font-medium text-gray-700 mb-1'
const INPUT_CLASS =
  'border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-900 bg-white w-full focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand'
const ERROR_CLASS = 'mt-1 text-xs text-red-600'

function validate(values: FormValues): FieldErrors {
  const errors: FieldErrors = {}

  if (!values.name.trim()) {
    errors.name = '이름을 입력해주세요.'
  }

  if (!values.email.trim()) {
    errors.email = '이메일을 입력해주세요.'
  } else if (!values.email.toLowerCase().endsWith('@xiilab.com')) {
    errors.email = '이메일은 @xiilab.com 도메인이어야 합니다.'
  }

  return errors
}

export default function EnterPage() {
  const router = useRouter()

  const [values, setValues] = useState<FormValues>({ name: '', email: '' })
  const [errors, setErrors] = useState<FieldErrors>({})

  function handleChange<K extends keyof FormValues>(field: K, value: string) {
    setValues((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }))
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    const validationErrors = validate(values)
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      return
    }

    sessionStorage.setItem(
      'employeeIdentity',
      JSON.stringify({ name: values.name.trim(), email: values.email.trim().toLowerCase() })
    )

    router.push('/apply/list')
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-gray-900">임직원 사용신청</h1>
          <p className="mt-2 text-sm text-gray-500">
            신청 목록 조회 및 신청을 위해 이름과 이메일을 입력해주세요.
          </p>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-8">
          <form onSubmit={handleSubmit} noValidate>
            <div className="mb-5">
              <label htmlFor="name" className={LABEL_CLASS}>
                이름 <span className="text-red-500">*</span>
              </label>
              <input
                id="name"
                type="text"
                value={values.name}
                onChange={(e) => handleChange('name', e.target.value)}
                placeholder="홍길동"
                className={INPUT_CLASS}
                autoComplete="name"
              />
              {errors.name && <p className={ERROR_CLASS}>{errors.name}</p>}
            </div>

            <div className="mb-7">
              <label htmlFor="email" className={LABEL_CLASS}>
                이메일 <span className="text-red-500">*</span>
              </label>
              <input
                id="email"
                type="email"
                value={values.email}
                onChange={(e) => handleChange('email', e.target.value)}
                placeholder="gildong.hong@xiilab.com"
                className={INPUT_CLASS}
                autoComplete="email"
              />
              {errors.email && <p className={ERROR_CLASS}>{errors.email}</p>}
              <p className="mt-1 text-xs text-gray-400">@xiilab.com 계정만 사용 가능합니다.</p>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 text-sm font-medium rounded-md bg-brand text-white hover:bg-brand-hover transition-colors"
            >
              계속하기
            </button>
          </form>
        </div>

        <div className="mt-6 text-center">
          <Link
            href="/"
            className="text-sm text-gray-500 hover:text-gray-700 transition-colors"
          >
            ← 홈으로 돌아가기
          </Link>
        </div>
      </div>
    </div>
  )
}

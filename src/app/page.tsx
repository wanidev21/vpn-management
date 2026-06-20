'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'

type FieldErrors = Partial<{ name: string; email: string }>

function validate(name: string, email: string): FieldErrors {
  const errors: FieldErrors = {}
  if (!name.trim()) errors.name = '이름을 입력해주세요.'
  if (!email.trim()) {
    errors.email = '이메일을 입력해주세요.'
  } else if (!email.toLowerCase().endsWith('@xiilab.com')) {
    errors.email = '@xiilab.com 도메인만 사용 가능합니다.'
  }
  return errors
}

export default function HomePage() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const errs = validate(name, email)
    if (Object.keys(errs).length > 0) {
      setErrors(errs)
      return
    }
    sessionStorage.setItem(
      'employeeIdentity',
      JSON.stringify({ name: name.trim(), email: email.trim().toLowerCase() }),
    )
    router.push('/apply/list')
  }

  function clearError(field: keyof FieldErrors) {
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4 relative">
      {/* 관리자 링크 — 우측 상단 */}
      <div className="absolute top-5 right-6">
        <Link
          href="/admin/login"
          className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-600 transition-colors group"
          aria-label="관리자 로그인"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25z" />
          </svg>
          <span className="group-hover:underline">관리자</span>
        </Link>
      </div>

      <div className="text-center mb-10">
        <div className="flex justify-center mb-6">
          <Image src="/logo.jpg" alt="XIIlab 로고" width={300} height={90} className="object-contain" priority />
        </div>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">방화벽 설정 요청</h1>
        <p className="text-gray-500 text-sm">VPN 계정 생성 및 Port Forwarding 신청 시스템</p>
      </div>

      <div className="w-full max-w-sm bg-white border border-gray-200 rounded-xl shadow-sm p-8">
        <form onSubmit={handleSubmit} noValidate>
          <div className="mb-4">
            <label htmlFor="emp-name" className="block text-sm font-medium text-gray-700 mb-1">
              이름 <span className="text-red-500">*</span>
            </label>
            <input
              id="emp-name"
              type="text"
              value={name}
              onChange={(e) => { setName(e.target.value); clearError('name') }}
              placeholder="홍길동"
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand"
            />
            {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
          </div>

          <div className="mb-6">
            <label htmlFor="emp-email" className="block text-sm font-medium text-gray-700 mb-1">
              이메일 <span className="text-red-500">*</span>
            </label>
            <input
              id="emp-email"
              type="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); clearError('email') }}
              placeholder="gildong.hong@xiilab.com"
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand"
            />
            {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
          </div>

          <button
            type="submit"
            className="w-full py-2.5 text-sm font-semibold rounded-md bg-brand text-white hover:bg-brand-hover transition-colors"
          >
            시작하기
          </button>
        </form>
      </div>

    </div>
  )
}

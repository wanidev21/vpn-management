'use client'

import { useRouter } from 'next/navigation'
import RequestForm, { FormValues } from '@/components/RequestForm'

export default function AdminNewRequestPage() {
  const router = useRouter()

  async function handleSubmit(values: FormValues) {
    const body = {
      requestType: values.requestType,
      requesterName: values.requesterName,
      requesterAccount: values.requesterAccount,
      usagePeriodStart: values.usagePeriodStart,
      usagePeriodEnd: values.usagePeriodEnd,
      usagePurpose: values.usagePurpose,
      internalIp: values.internalIp || null,
      internalPort: values.internalPort || null,
      externalIp: values.externalIp || null,
      externalPort: values.externalPort || null,
      requestDetail: values.requestDetail || null,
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

    const created = (await res.json()) as { id: number }
    router.push(`/admin/requests/${created.id}`)
  }

  function handleCancel() {
    router.push('/admin/requests')
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">VPN 신청 등록</h1>
          <p className="mt-1 text-sm text-gray-500">방화벽 설정 요청을 새로 등록합니다.</p>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-6">
          <RequestForm
            onSubmit={handleSubmit}
            submitLabel="등록"
            onCancel={handleCancel}
          />
        </div>
      </div>
    </div>
  )
}

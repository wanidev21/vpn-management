'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import RequestForm, { FormValues } from '@/components/RequestForm'

interface VpnRequestData {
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
  requestDetail: string | null
}

function toDateString(value: string | null | undefined): string {
  if (!value) return ''
  try {
    return new Date(value).toISOString().slice(0, 10)
  } catch {
    return ''
  }
}

export default function AdminRequestEditPage() {
  const router = useRouter()
  const params = useParams()
  const id = params.id as string

  const [initialData, setInitialData] = useState<Partial<FormValues> | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchRequest() {
      try {
        const res = await fetch(`/api/requests/${id}`)
        if (!res.ok) {
          const body = (await res.json()) as { error?: string }
          throw new Error(body.error ?? '데이터를 불러오지 못했습니다.')
        }
        const data: VpnRequestData = await res.json()

        if (data.status !== 'PENDING') {
          router.replace(`/admin/requests/${id}`)
          return
        }

        setInitialData({
          requestType: (data.requestType === 'PORT_FORWARDING'
            ? 'PORT_FORWARDING'
            : 'VPN_ACCOUNT') as 'VPN_ACCOUNT' | 'PORT_FORWARDING',
          requesterName: data.requesterName,
          requesterAccount: data.requesterAccount,
          usagePeriodStart: toDateString(data.usagePeriodStart),
          usagePeriodEnd: toDateString(data.usagePeriodEnd),
          usagePurpose: data.usagePurpose,
          internalIp: data.internalIp ?? '',
          internalPort: data.internalPort ?? '',
          externalIp: data.externalIp ?? '',
          externalPort: data.externalPort ?? '',
          requestDetail: data.requestDetail ?? '',
        })
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : '데이터를 불러오지 못했습니다.')
      } finally {
        setLoading(false)
      }
    }

    void fetchRequest()
  }, [id, router])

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
      updatedBy: values.requesterName,
    }

    const res = await fetch(`/api/requests/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })

    if (!res.ok) {
      const data = (await res.json()) as { error?: string }
      throw new Error(data.error ?? '수정 중 오류가 발생했습니다.')
    }

    router.push(`/admin/requests/${id}`)
  }

  function handleCancel() {
    router.push(`/admin/requests/${id}`)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-500 text-sm">로딩 중...</p>
      </div>
    )
  }

  if (loadError || initialData === null) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 text-sm mb-4">{loadError ?? '데이터를 불러오지 못했습니다.'}</p>
          <button
            onClick={() => router.push('/admin/requests')}
            className="px-4 py-2 text-sm font-medium rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100 transition-colors"
          >
            목록으로 돌아가기
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">VPN 신청 수정</h1>
          <p className="mt-1 text-sm text-gray-500">신청 ID: {id}</p>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-6">
          <RequestForm
            initialData={initialData}
            onSubmit={handleSubmit}
            submitLabel="수정"
            onCancel={handleCancel}
          />
        </div>
      </div>
    </div>
  )
}

import Link from 'next/link'

export default function ApplySuccessPage() {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-10 text-center max-w-md w-full mx-4">
        <div className="text-5xl mb-6">✅</div>
        <h1 className="text-2xl font-bold text-gray-900 mb-3">신청이 완료되었습니다</h1>
        <p className="text-sm text-gray-500 mb-8">
          방화벽 설정 요청이 접수되었습니다.
          <br />
          관리자 검토 후 처리될 예정입니다.
        </p>
        <Link
          href="/apply/list"
          className="inline-flex items-center px-6 py-3 text-sm font-medium rounded-md bg-brand text-white hover:bg-brand-hover transition-colors"
        >
          신청 목록으로 돌아가기
        </Link>
      </div>
    </div>
  )
}

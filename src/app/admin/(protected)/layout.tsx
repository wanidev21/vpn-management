import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import AdminLogoutButton from '@/components/AdminLogoutButton'
import AdminNav from '@/components/AdminNav'
import Link from 'next/link'
import { redirect } from 'next/navigation'

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await getServerSession(authOptions)

  if (!session) {
    redirect('/admin/login')
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Orange accent bar */}
      <div className="h-1 bg-orange-500 print:hidden" />
      <header className="bg-white border-b border-gray-200 shadow-sm print:hidden">
        <div className="max-w-screen-xl mx-auto px-4 py-3 flex items-center justify-between">
          <nav className="flex items-center gap-1">
            <Link
              href="/admin"
              className="text-sm font-bold text-orange-500 hover:text-orange-600 transition-colors mr-4"
            >
              관리자 페이지
            </Link>
            <AdminNav />
          </nav>
          <div className="flex items-center gap-3">
            {session?.user?.name && (
              <span className="text-sm text-gray-500">{session.user.name}</span>
            )}
            <AdminLogoutButton />
          </div>
        </div>
      </header>
      {children}
    </div>
  )
}

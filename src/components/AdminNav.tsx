'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const NAV_ITEMS = [
  { href: '/admin/requests', label: '신청 목록' },
  { href: '/admin/reports', label: '월별 리포트' },
]

export default function AdminNav() {
  const pathname = usePathname()

  return (
    <>
      {NAV_ITEMS.map(({ href, label }) => {
        const active = pathname.startsWith(href)
        return (
          <Link
            key={href}
            href={href}
            className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
              active
                ? 'text-orange-600 font-semibold bg-orange-50'
                : 'text-gray-600 hover:text-orange-600 hover:bg-orange-50'
            }`}
          >
            {label}
          </Link>
        )
      })}
    </>
  )
}

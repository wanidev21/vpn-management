'use client'

import { signOut } from 'next-auth/react'

export default function AdminLogoutButton() {
  return (
    <button
      onClick={() => void signOut({ callbackUrl: '/' })}
      className="px-3 py-1.5 text-sm font-medium rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100 transition-colors"
    >
      로그아웃
    </button>
  )
}

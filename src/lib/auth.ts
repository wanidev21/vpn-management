import type { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'

// Admin accounts with hashed passwords
// Password: xiirocks!
const ADMIN_ACCOUNTS = [
  { email: 'ji.park@xiilab.com',      name: '박종인',  smtpAppPass: process.env.SMTP_APP_PASS_JI_PARK },
  { email: 'jungwan.kim@xiilab.com',  name: '김정완',  smtpAppPass: process.env.SMTP_APP_PASS_JUNGWAN_KIM },
  { email: 'hj.song@xiilab.com',      name: '송한준',  smtpAppPass: process.env.SMTP_APP_PASS_HJ_SONG },
]

export function getAdminSmtpAppPass(email: string): string | undefined {
  return ADMIN_ACCOUNTS.find((a) => a.email === email)?.smtpAppPass
}

// Pre-hashed password for "xiirocks!"
const PASSWORD_HASH = bcrypt.hashSync('xiirocks!', 10)

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null
        }

        const account = ADMIN_ACCOUNTS.find(
          (a) => a.email === credentials.email,
        )
        if (!account) return null

        const isValid = await bcrypt.compare(credentials.password, PASSWORD_HASH)
        if (!isValid) return null

        return {
          id: account.email,
          name: account.name,
          email: account.email,
        }
      },
    }),
  ],
  session: {
    strategy: 'jwt',
  },
  pages: {
    signIn: '/admin/login',
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.email = user.email
        token.name = user.name
      }
      return token
    },
    async session({ session, token }) {
      if (token && session.user) {
        session.user.email = token.email as string
        session.user.name = token.name as string
      }
      return session
    },
  },
}

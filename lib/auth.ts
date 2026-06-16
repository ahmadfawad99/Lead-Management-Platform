// ─────────────────────────────────────────────────────────────────────────────
// NextAuth Configuration — Credentials Provider with tenant-aware sessions
// ─────────────────────────────────────────────────────────────────────────────
import NextAuth, { type NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email:    { label: 'Email',    type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null

        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
          include: {
            tenants: {
              include: { tenant: true },
              orderBy: { joinedAt: 'desc' },
              take: 1,
            },
          },
        })

        if (!user) return null

        const passwordMatch = await bcrypt.compare(credentials.password, user.passwordHash)
        if (!passwordMatch) return null

        const tenantUser = user.tenants[0]
        if (!tenantUser) return null

        return {
          id:       user.id,
          email:    user.email,
          name:     user.name,
          role:     tenantUser.role,     // EXECUTIVE | SUPERVISOR | ADMIN
          tenantId: tenantUser.tenantId,
          tenantName: tenantUser.tenant.name,
          isOnboarded: user.isOnboarded,
        }
      },
    }),
  ],

  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id         = user.id
        token.role       = (user as any).role
        token.tenantId   = (user as any).tenantId
        token.tenantName = (user as any).tenantName
        token.isOnboarded = (user as any).isOnboarded
      }
      
      // Handle session update
      if (trigger === 'update' && session) {
        if (session.isOnboarded !== undefined) token.isOnboarded = session.isOnboarded
        if (session.name !== undefined) token.name = session.name
        if (session.email !== undefined) token.email = session.email
      }

      return token
    },
    async session({ session, token }) {
      if (token) {
        session.user.id         = token.id as string
        session.user.role       = token.role as string
        session.user.tenantId   = token.tenantId as string
        session.user.tenantName = token.tenantName as string
        session.user.isOnboarded = token.isOnboarded as boolean
      }
      return session
    },
  },

  pages: {
    signIn: '/login',
  },

  session: {
    strategy: 'jwt',
    maxAge:   8 * 60 * 60, // 8 hours
  },

  secret: process.env.NEXTAUTH_SECRET,
}

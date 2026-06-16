// ─────────────────────────────────────────────────────────────────────────────
// TypeScript module augmentation — extends NextAuth session/user/token types
// with tenant and role fields
// ─────────────────────────────────────────────────────────────────────────────
import 'next-auth'
import 'next-auth/jwt'

declare module 'next-auth' {
  interface Session {
    user: {
      id:         string
      name:       string
      email:      string
      role:       string       // EXECUTIVE | SUPERVISOR | ADMIN
      tenantId:   string
      tenantName: string
      isOnboarded: boolean
    }
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id:         string
    role:       string
    tenantId:   string
    tenantName: string
    isOnboarded: boolean
  }
}

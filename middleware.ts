// ─────────────────────────────────────────────────────────────────────────────
// Route Middleware — Authentication & Role-Based Access Control
// ─────────────────────────────────────────────────────────────────────────────
import { withAuth } from 'next-auth/middleware'
import { NextResponse } from 'next/server'

export default withAuth(
  function middleware(req) {
    const token    = req.nextauth.token
    const pathname = req.nextUrl.pathname
    const role     = token?.role as string | undefined

    // Admin can access everything
    if (role === 'ADMIN') return NextResponse.next()

    // Supervisor routes — only SUPERVISOR and ADMIN
    if (pathname.startsWith('/supervisor') && role !== 'SUPERVISOR') {
      return NextResponse.redirect(new URL('/executive/dashboard', req.url))
    }

    // Executive routes — only EXECUTIVE and ADMIN
    if (pathname.startsWith('/executive') && role !== 'EXECUTIVE') {
      return NextResponse.redirect(new URL('/supervisor/dashboard', req.url))
    }

    return NextResponse.next()
  },
  {
    callbacks: {
      authorized: ({ token }) => !!token,
    },
  }
)

export const config = {
  matcher: [
    '/executive/:path*',
    '/supervisor/:path*',
    '/admin/:path*',
    '/api/upload/:path*',
    '/api/classify/:path*',
    '/api/download/:path*',
    '/api/suppression/:path*',
    '/api/metrics/:path*',
  ],
}

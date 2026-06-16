import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// GET /api/admin/audit-logs
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const logs = await prisma.auditLog.findMany({
    where: { tenantId: session.user.tenantId },
    include: {
      user: {
        select: { name: true, email: true }
      }
    },
    orderBy: { timestamp: 'desc' },
    take: 100 // Last 100 actions
  })

  return NextResponse.json(logs)
}

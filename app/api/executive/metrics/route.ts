// GET /api/executive/metrics — personal metrics for logged-in executive
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET(_req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const agg = await prisma.dailyUserMetrics.aggregate({
    where: { tenantId: session.user.tenantId, userId: session.user.id },
    _sum: {
      uploadsCount: true,
      totalRows: true,
      uniqueCount: true,
      duplicateCount: true,
      unsubCount: true,
      existingCustomerCount: true,
      notInterestedCount: true,
    },
  })

  return NextResponse.json({
    totalUploads:         agg._sum.uploadsCount ?? 0,
    totalRows:            agg._sum.totalRows ?? 0,
    uniqueCount:          agg._sum.uniqueCount ?? 0,
    duplicateCount:       agg._sum.duplicateCount ?? 0,
    unsubCount:           agg._sum.unsubCount ?? 0,
    existingCustomerCount: agg._sum.existingCustomerCount ?? 0,
    notInterestedCount:   agg._sum.notInterestedCount ?? 0,
  })
}

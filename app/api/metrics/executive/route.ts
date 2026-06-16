// GET /api/metrics/executive — returns per-executive stats for supervisor dashboard
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { subDays, format } from 'date-fns'

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { tenantId } = session.user
  const { searchParams } = req.nextUrl
  const days = parseInt(searchParams.get('days') ?? '14')

  const startDate = format(subDays(new Date(), days), 'yyyy-MM-dd')

  // Per-executive aggregates
  const metrics = await prisma.dailyUserMetrics.groupBy({
    by: ['userId'],
    where: { tenantId, date: { gte: startDate } },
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

  // Fetch user names
  const userIds = metrics.map(m => m.userId)
  const users   = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, name: true, email: true },
  })
  const userMap = Object.fromEntries(users.map(u => [u.id, u]))

  const result = metrics.map(m => {
    const total     = m._sum.totalRows ?? 0
    const unique    = m._sum.uniqueCount ?? 0
    const rejected  = total - unique
    return {
      userId:       m.userId,
      name:         userMap[m.userId]?.name ?? 'Unknown',
      email:        userMap[m.userId]?.email ?? '',
      uploads:      m._sum.uploadsCount ?? 0,
      totalLeads:   total,
      uniqueLeads:  unique,
      duplicates:   m._sum.duplicateCount ?? 0,
      unsub:        m._sum.unsubCount ?? 0,
      existingCustomers: m._sum.existingCustomerCount ?? 0,
      notInterested: m._sum.notInterestedCount ?? 0,
      rejectedLeads: rejected,
      uniqueRatio:  total > 0 ? Math.round((unique / total) * 100) : 0,
      rejectionRate: total > 0 ? Math.round((rejected / total) * 100) : 0,
    }
  })

  return NextResponse.json(result)
}

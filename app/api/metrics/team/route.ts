// GET /api/metrics/team — daily team productivity for charts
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

  const records = await prisma.tenantUsageMetrics.findMany({
    where: { tenantId, date: { gte: startDate } },
    orderBy: { date: 'asc' },
  })

  // Source metrics
  const sourceMetrics = await prisma.dailySourceMetrics.groupBy({
    by: ['sourceId'],
    where: { tenantId, date: { gte: startDate } },
    _sum: {
      totalRows: true,
      uniqueCount: true,
      duplicateCount: true,
      unsubCount: true,
      existingCustomerCount: true,
      notInterestedCount: true,
      uploadsCount: true,
    },
  })

  const sourceIds = sourceMetrics.map(s => s.sourceId)
  const sources   = await prisma.leadSource.findMany({
    where: { id: { in: sourceIds } },
    select: { id: true, name: true },
  })
  const sourceMap = Object.fromEntries(sources.map(s => [s.id, s]))

  const sourceData = sourceMetrics.map(s => {
    const total  = s._sum.totalRows ?? 0
    const unique = s._sum.uniqueCount ?? 0
    const dups   = s._sum.duplicateCount ?? 0
    const unsub  = s._sum.unsubCount ?? 0
    const cust   = s._sum.existingCustomerCount ?? 0
    const ni     = s._sum.notInterestedCount ?? 0
    
    return {
      sourceId:   s.sourceId,
      sourceName: sourceMap[s.sourceId]?.name ?? 'Unknown',
      totalLeads: total,
      uniqueLeads: unique,
      duplicates:  dups,
      unsub:       unsub,
      customers:   cust,
      notInterested: ni,
      uploads:     s._sum.uploadsCount ?? 0,
      uniqueRatio: total > 0 ? Math.round((unique / total) * 100) : 0,
      rejectionRatio: total > 0 ? Math.round(((total - unique) / total) * 100) : 0,
      duplicateRatio: total > 0 ? Math.round((dups / total) * 100) : 0,
    }
  }).sort((a, b) => b.uniqueRatio - a.uniqueRatio)

  return NextResponse.json({ daily: records, sources: sourceData })
}

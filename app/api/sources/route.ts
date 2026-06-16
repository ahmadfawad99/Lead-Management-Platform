// GET /api/sources — returns lead sources for the tenant
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET(_req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json([], { status: 401 })

  const sources = await prisma.leadSource.findMany({
    where: { tenantId: session.user.tenantId },
    orderBy: { name: 'asc' },
  })
  return NextResponse.json(sources)
}

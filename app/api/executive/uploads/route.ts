// GET /api/executive/uploads — returns uploads for the logged-in executive
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET(_req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const uploads = await prisma.upload.findMany({
    where: { tenantId: session.user.tenantId, userId: session.user.id },
    include: { source: { select: { name: true } } },
    orderBy: { uploadedAt: 'desc' },
    take: 50,
  })

  return NextResponse.json(uploads)
}

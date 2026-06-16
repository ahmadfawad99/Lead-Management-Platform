// GET /api/upload/rows/[uploadId] — fetch classified rows for results page
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET(
  _req: NextRequest,
  { params }: { params: { uploadId: string } }
) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Check upload belongs to tenant
  const upload = await prisma.upload.findFirst({
    where: { id: params.uploadId, tenantId: session.user.tenantId },
  })
  if (!upload) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const rows = await prisma.uploadRow.findMany({
    where: { uploadId: params.uploadId },
    orderBy: { rowIndex: 'asc' },
    select: {
      id: true, rowIndex: true, email: true, normalizedEmail: true,
      name: true, company: true, jobTitle: true, phone: true, source: true,
      status: true, matchedSource: true, reason: true, processedAt: true,
      rawData: true,
    },
  })

  return NextResponse.json(rows)
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { uploadId: string } }
) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { tenantId } = session.user
  const { rowId, status } = await req.json()

  if (!['UNIQUE', 'DUPLICATE'].includes(status)) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 })
  }

  // Verify ownership
  const row = await prisma.uploadRow.findFirst({
    where: { 
      id: rowId, 
      uploadId: params.uploadId,
      upload: { tenantId }
    },
  })

  if (!row) return NextResponse.json({ error: 'Row not found' }, { status: 404 })

  const updated = await prisma.uploadRow.update({
    where: { id: rowId },
    data: { 
      status,
      reason: `Manually resolved as ${status.toLowerCase()} by user`
    }
  })

  return NextResponse.json(updated)
}

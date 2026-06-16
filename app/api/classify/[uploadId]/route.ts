// GET /api/classify/[uploadId] — returns job status and progress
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

  const job = await prisma.processingJob.findFirst({
    where: { uploadId: params.uploadId },
    orderBy: { createdAt: 'desc' }, // always use the most recent job
  })

  const upload = await prisma.upload.findUnique({
    where: { id: params.uploadId },
    select: { 
      status: true, 
      totalRows: true, 
      masterCommitted: true, 
      downloadedAt: true,
      processedAt: true 
    },
  })

  return NextResponse.json({
    status:   job?.status ?? upload?.status ?? 'PENDING',
    progress: job?.progress ?? 0,
    stats:    job?.stats ? JSON.parse(job.stats) : null,
    totalRows: upload?.totalRows ?? 0,
    masterCommitted: upload?.masterCommitted ?? false,
    downloadedAt: upload?.downloadedAt ?? null,
    updatedAt: upload?.processedAt ?? null,
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/commit/[uploadId]
// Commits UNIQUE rows from a processed upload into the MasterLead table.
// The masterCommitted flag is used as an idempotency guard — calling this
// endpoint a second time returns a 200 with committed: 0, skipped: <total>.
// ─────────────────────────────────────────────────────────────────────────────
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { normalizeRow } from '@/lib/normalizer'

export async function POST(
  _req: NextRequest,
  { params }: { params: { uploadId: string } }
) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { tenantId, id: userId } = session.user

  // ── Fetch upload, scoped to this tenant ───────────────────────────────────
  const upload = await prisma.upload.findFirst({
    where: { id: params.uploadId, tenantId },
  })

  if (!upload) {
    return NextResponse.json({ error: 'Upload not found' }, { status: 404 })
  }

  if (upload.status !== 'DONE') {
    return NextResponse.json(
      { error: 'Classification is not complete yet. Wait for status DONE.' },
      { status: 409 }
    )
  }

  // ── Idempotency guard ─────────────────────────────────────────────────────
  if (upload.masterCommitted) {
    // Already committed — return 200 so the UI can sync without an error state
    const totalUnique = await prisma.uploadRow.count({
      where: { uploadId: params.uploadId, status: 'UNIQUE' },
    })
    return NextResponse.json(
      {
        committed: 0,
        skipped: totalUnique,
        alreadyCommitted: true,
        committedAt: upload.processedAt,
      },
      { status: 200 }
    )
  }

  // ── Fetch all UNIQUE rows ─────────────────────────────────────────────────
  const uniqueRows = await prisma.uploadRow.findMany({
    where: { uploadId: params.uploadId, status: 'UNIQUE' },
  })

  let committed = 0
  let skipped   = 0

  // ── Upsert each unique row into MasterLead ────────────────────────────────
  for (const row of uniqueRows) {
    const norm = normalizeRow({
      email:       row.email       ?? '',
      phone:       row.phone       ?? '',
      linkedinUrl: row.linkedinUrl ?? '',
    })

    // Skip rows that have no usable normalised email
    if (!norm.normalizedEmail) {
      skipped++
      continue
    }

    try {
      await prisma.masterLead.upsert({
        where: {
          tenantId_normalizedEmail: {
            tenantId: upload.tenantId,
            normalizedEmail: norm.normalizedEmail,
          },
        },
        update: {}, // record already exists — no-op
        create: {
          tenantId:           upload.tenantId,
          email:              row.email        ?? '',
          normalizedEmail:    norm.normalizedEmail,
          name:               row.name,
          company:            row.company,
          phone:              row.phone        ?? '',
          normalizedPhone:    norm.normalizedPhone,
          linkedinUrl:        row.linkedinUrl  ?? '',
          normalizedLinkedin: norm.normalizedLinkedIn,
          source:             row.source || 'Upload',
          addedByUploadId:    params.uploadId,
        },
      })
      committed++
    } catch {
      skipped++
    }
  }

  // ── Mark upload as committed ──────────────────────────────────────────────
  await prisma.upload.update({
    where: { id: params.uploadId },
    data:  { masterCommitted: true },
  })

  // ── Audit log ─────────────────────────────────────────────────────────────
  await prisma.auditLog.create({
    data: {
      tenantId,
      userId,
      action:   'MASTER_COMMITTED',
      entity:   'Upload',
      entityId: params.uploadId,
      diff:     JSON.stringify({ committed, skipped }),
    },
  })

  return NextResponse.json({ committed, skipped, alreadyCommitted: false }, { status: 200 })
}

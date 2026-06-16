// POST /api/suppression/upload
// Supervisor uploads a suppression list CSV/XLSX file
// Parses emails, normalizes, inserts into SuppressionListEntry
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { normalizeEmail } from '@/lib/normalizer'
import Papa from 'papaparse'
import * as XLSX from 'xlsx'

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (session.user.role !== 'SUPERVISOR' && session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { tenantId, id: userId } = session.user

  try {
    const formData = await req.formData()
    const file     = formData.get('file') as File | null
    const listId   = formData.get('listId') as string | null
    const listType = formData.get('listType') as string | null // UNSUBSCRIBE | NOT_INTERESTED
    const listName = formData.get('listName') as string | null

    if (!file) return NextResponse.json({ error: 'No file provided' }, { status: 400 })

    const ext        = file.name.split('.').pop()?.toLowerCase()
    const fileBuffer = Buffer.from(await file.arrayBuffer())
    let emails: string[] = []

    // Parse
    if (ext === 'csv') {
      const text   = fileBuffer.toString('utf-8')
      const result = Papa.parse<Record<string, string>>(text, {
        header: true, skipEmptyLines: true,
        transformHeader: (h: string) => h.trim().toLowerCase(),
      })
      emails = result.data
        .map(r => r['email'] || r['email_address'] || Object.values(r)[0] || '')
        .filter(Boolean)
    } else if (ext === 'xlsx' || ext === 'xls') {
      const wb  = XLSX.read(fileBuffer, { type: 'buffer' })
      const ws  = wb.Sheets[wb.SheetNames[0]]
      const raw = XLSX.utils.sheet_to_json<Record<string, string>>(ws, { raw: false })
      emails = raw.map(r => {
        const lower = Object.fromEntries(Object.entries(r).map(([k, v]) => [k.toLowerCase(), v]))
        return lower['email'] || lower['email_address'] || Object.values(lower)[0] || ''
      }).filter(Boolean)
    } else {
      return NextResponse.json({ error: 'Unsupported file type.' }, { status: 400 })
    }

    // Resolve or create suppression list
    let list
    if (listId) {
      list = await prisma.suppressionList.findFirst({ where: { id: listId, tenantId } })
      if (!list) return NextResponse.json({ error: 'List not found' }, { status: 404 })
    } else {
      if (!listType || !listName) {
        return NextResponse.json({ error: 'listType and listName required for new list' }, { status: 400 })
      }
      list = await prisma.suppressionList.create({
        data: { tenantId, name: listName, type: listType },
      })
    }

    // Upsert entries
    let inserted = 0
    for (const email of emails) {
      const ne = normalizeEmail(email)
      if (!ne) continue
      try {
        await prisma.suppressionListEntry.upsert({
          where: { listId_normalizedEmail: { listId: list.id, normalizedEmail: ne } },
          update: {},
          create: { listId: list.id, email, normalizedEmail: ne },
        })
        inserted++
      } catch { /* skip duplicates */ }
    }

    // Log upload
    await prisma.suppressionUploadLog.create({
      data: { listId: list.id, userId, filename: file.name, recordCount: inserted },
    })

    await prisma.auditLog.create({
      data: {
        tenantId, userId,
        action: 'SUPPRESSION_LIST_UPDATED',
        entity: 'SuppressionList',
        entityId: list.id,
        diff: JSON.stringify({ filename: file.name, inserted }),
      },
    })

    return NextResponse.json({ listId: list.id, inserted }, { status: 201 })
  } catch (err) {
    console.error('[suppression/upload]', err)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}

// GET /api/suppression/upload — list all suppression lists for tenant
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const lists = await prisma.suppressionList.findMany({
    where: { tenantId: session.user.tenantId, isActive: true },
    include: { _count: { select: { entries: true } } },
    orderBy: { createdAt: 'desc' },
  })

  return NextResponse.json(lists)
}

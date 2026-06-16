import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import fs from 'fs'
import path from 'path'
import * as XLSX from 'xlsx'

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/download/[uploadId]
// Pure read + export. Does NOT write to the database.
// To commit unique leads to MasterLead, call POST /api/commit/[uploadId] first.
// ─────────────────────────────────────────────────────────────────────────────
export async function GET(
  req: NextRequest,
  { params }: { params: { uploadId: string } }
) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { tenantId } = session.user

  const upload = await prisma.upload.findFirst({
    where: { id: params.uploadId, tenantId },
    include: { source: true },
  })

  if (!upload) return NextResponse.json({ error: 'Upload not found' }, { status: 404 })
  if (upload.status !== 'DONE') {
    return NextResponse.json({ error: 'Processing not complete yet' }, { status: 409 })
  }

  // ── Record download timestamp ─────────────────────────────────────────────
  await prisma.upload.update({
    where: { id: params.uploadId },
    data: { downloadedAt: new Date() },
  })

  const { searchParams } = new URL(req.url)
  const onlyUnique = searchParams.get('filter') === 'unique'
  const formatType = searchParams.get('format') || 'csv' // csv | xlsx

  const whereClause: any = { uploadId: params.uploadId }
  if (onlyUnique) {
    whereClause.status = 'UNIQUE'
  }

  const rows = await prisma.uploadRow.findMany({
    where: whereClause,
    orderBy: { rowIndex: 'asc' },
  })

  // ── Prepare headers and rows from rawData ────────────────────────────────
  // To get headers, we look at ANY row from this upload (not just the filtered ones)
  const schemaRow = await prisma.uploadRow.findFirst({
    where: { uploadId: params.uploadId },
  })

  if (!schemaRow) {
    return new NextResponse('Upload data missing.', { status: 404 })
  }

  const firstRaw = JSON.parse(schemaRow.rawData || '{}')
  const originalHeaders = Object.keys(firstRaw)
  
  // Return ONLY original columns for all download types as requested
  const header = [...originalHeaders]

  const csvRows = rows.map(r => {
    const raw = JSON.parse(r.rawData || '{}')
    return originalHeaders.map(h => raw[h] ?? '')
  })

  const csvData = [header, ...csvRows]
  
  let finalContent: any
  let contentType: string
  
  const prefix = onlyUnique ? 'leads_unique_only' : 'leads_export'
  const extension = formatType === 'xlsx' ? 'xlsx' : 'csv'
  const filename = `${prefix}_${Date.now()}.${extension}`
  const downloadDir = path.join(process.cwd(), 'downloads')

  if (formatType === 'xlsx') {
    contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.aoa_to_sheet(csvData)
    
    // Some basic styling (widths)
    ws['!cols'] = [
      { wch: 5 }, { wch: 30 }, { wch: 30 }, { wch: 20 }, { wch: 25 }, { wch: 20 },
      { wch: 15 }, { wch: 35 }, { wch: 15 }, { wch: 20 }, { wch: 20 }, { wch: 35 },
      { wch: 12 }, { wch: 25 }
    ]
    
    XLSX.utils.book_append_sheet(wb, ws, 'Validation Results')
    finalContent = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })
  } else {
    const escape = (v: any) => {
      const s = v === null || v === undefined ? '' : String(v)
      return s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')
        ? `"${s.replace(/"/g, '""')}"` : s
    }
    finalContent = csvData
      .map(row => row.map(escape).join(','))
      .join('\r\n')
    contentType = 'text/csv; charset=UTF-8'
  }
  
  try {
    // Save a physical copy locally
    if (!fs.existsSync(downloadDir)) fs.mkdirSync(downloadDir)
    fs.writeFileSync(path.join(downloadDir, filename), finalContent)
  } catch (err) {
    console.error('Failed to save local copy of download:', err)
  }

  // Return with extremely robust headers
  return new NextResponse(finalContent, {
    headers: {
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': (typeof finalContent === 'string' ? Buffer.byteLength(finalContent) : finalContent.length).toString(),
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
    }
  })
}

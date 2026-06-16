// POST /api/upload/parse-headers
// Accepts a CSV/XLSX file in multipart form, returns detected column headers.
// Does NOT save anything to DB — purely a lightweight preview step.

// Route segment config — allow large files (same limit as /api/upload)
export const maxDuration = 30
export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import Papa from 'papaparse'
import * as XLSX from 'xlsx'

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const formData = await req.formData()
    const file = formData.get('file') as File | null
    if (!file) return NextResponse.json({ error: 'No file provided' }, { status: 400 })

    const ext = file.name.split('.').pop()?.toLowerCase()
    const fileBuffer = Buffer.from(await file.arrayBuffer())

    let headers: string[] = []

    if (ext === 'csv') {
      const text = fileBuffer.toString('utf-8')
      const result = Papa.parse<Record<string, string>>(text, {
        header: true,
        preview: 2, // only parse first 2 rows — we just need headers
        skipEmptyLines: true,
        transformHeader: (h: string) => h.trim().toLowerCase().replace(/\s+/g, '_'),
      })
      headers = result.meta.fields ?? []
    } else if (ext === 'xlsx' || ext === 'xls') {
      const wb = XLSX.read(fileBuffer, { type: 'buffer' })
      const ws = wb.Sheets[wb.SheetNames[0]]
      const raw = XLSX.utils.sheet_to_json<unknown[]>(ws, { raw: false, header: 1 })
      if (raw.length > 0) {
        headers = (raw[0] as string[]).map(h =>
          String(h ?? '').trim().toLowerCase().replace(/\s+/g, '_')
        )
      }
    } else {
      return NextResponse.json({ error: 'Unsupported file type.' }, { status: 400 })
    }

    return NextResponse.json({ headers, filename: file.name })
  } catch (err) {
    console.error('[parse-headers]', err)
    return NextResponse.json({ error: 'Failed to parse file headers.' }, { status: 500 })
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/upload
// Accepts multipart form: file (CSV/XLSX) + sourceId
// Parses, validates, saves rows to DB, triggers async classification
// POC: saves file to local /uploads dir. Production: stream to S3/R2/Azure Blob
// ─────────────────────────────────────────────────────────────────────────────

// Next.js App Router route segment config:
// Increase body size limit from default 4MB to 100MB for large CSV/XLSX uploads
export const maxDuration = 60 // seconds — give large files time to parse & save rows
export const dynamic = 'force-dynamic'

// Override body size limit for multipart form data (API routes, not Server Actions)
export const fetchCache = 'force-no-store'
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { classificationQueue, redisConnection } from '@/lib/queue/classificationQueue'
import { classifyUpload } from '@/lib/classifier'
import { normalizeEmail } from '@/lib/normalizer'
import Papa from 'papaparse'
import * as XLSX from 'xlsx'
import { writeFile, mkdir } from 'fs/promises'
import { join } from 'path'
import { v4 as uuidv4 } from 'uuid'

const MAX_ROWS = 500_000

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (session.user.role !== 'EXECUTIVE' && session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { tenantId, id: userId } = session.user

  try {
    const formData  = await req.formData()
    const file       = formData.get('file')       as File   | null
    const sourceId   = formData.get('sourceId')   as string | null
    const matchFields = (formData.get('matchField') as string | null) || 'email'

    if (!file) return NextResponse.json({ error: 'No file provided' }, { status: 400 })

    const filename    = file.name
    const ext         = filename.split('.').pop()?.toLowerCase()
    const fileBuffer  = Buffer.from(await file.arrayBuffer())
    const fileSize    = fileBuffer.length

    // ── Parse file ────────────────────────────────────────────────────────
    let rows: Record<string, string>[] = []

    if (ext === 'csv') {
      const text   = fileBuffer.toString('utf-8')
      const result = Papa.parse<Record<string, string>>(text, {
        header:        true,
        skipEmptyLines: true,
        transformHeader: (h: string) => h.trim().toLowerCase().replace(/\s+/g, '_'),
      })
      rows = result.data
    } else if (ext === 'xlsx' || ext === 'xls') {
      const wb    = XLSX.read(fileBuffer, { type: 'buffer' })
      const ws    = wb.Sheets[wb.SheetNames[0]]
      const raw   = XLSX.utils.sheet_to_json<Record<string, string>>(ws, { raw: false })
      rows = raw.map(r => {
        const normalized: Record<string, string> = {}
        for (const [k, v] of Object.entries(r)) {
          normalized[k.trim().toLowerCase().replace(/\s+/g, '_')] = String(v ?? '')
        }
        return normalized
      })
    } else {
      return NextResponse.json({ error: 'Unsupported file type. Use CSV or XLSX.' }, { status: 400 })
    }

    // ── Validate columns ──────────────────────────────────────────────────
    if (rows.length === 0) {
      return NextResponse.json({ error: 'File is empty.' }, { status: 400 })
    }

    const headers = Object.keys(rows[0]).map(h => h.toLowerCase())
    const selectedFields = matchFields.split(',')
    const missingFields = selectedFields.filter(f => !headers.includes(f))
    
    if (missingFields.length > 0) {
      return NextResponse.json(
        { error: `The following selected deduplication columns were not found: ${missingFields.join(', ')}` },
        { status: 400 }
      )
    }

    if (rows.length > MAX_ROWS) {
      return NextResponse.json(
        { error: `File exceeds maximum of ${MAX_ROWS.toLocaleString()} rows.` },
        { status: 400 }
      )
    }

    // ── Save file to storage (POC: local FS) ──────────────────────────────
    const safeId    = uuidv4()
    const uploadDir = join(process.cwd(), 'uploads')
    await mkdir(uploadDir, { recursive: true })
    const storagePath = join(uploadDir, `${safeId}-${filename}`)
    await writeFile(storagePath, fileBuffer)

    // ── Create Upload record ───────────────────────────────────────────────
    const upload = await prisma.upload.create({
      data: {
        tenantId,
        userId,
        sourceId:    sourceId || null,
        filename:    `${safeId}-${filename}`,
        originalName: filename,
        fileSize,
        totalRows:   rows.length,
        status:      'PENDING',
        matchFields,
        storagePath,
      },
    })

    // ── Insert rows ────────────────────────────────────────────────────────
    const rowData = rows.map((r, i) => {
      const keys = Object.keys(r)
      const findKey = (search: string[]) => keys.find(k => search.includes(k.toLowerCase().replace(/\s+/g, '_')))
      
      const emailKey   = findKey(['email', 'email_address', 'e_mail', 'emailaddress', selectedFields[0]])
      const nameKey    = findKey(['name', 'full_name', 'fullname', 'contact_name', 'first_name'])
      const companyKey = findKey(['company', 'company_name', 'account_name', 'business_name', 'organization'])
      const titleKey   = findKey(['job_title', 'jobtitle', 'title', 'role', 'position'])
      const phoneKey   = findKey(['phone', 'phone_number', 'mobile', 'telephone', 'tel'])
      const linkedinKey = findKey(['linkedin_url', 'linkedin', 'profile_url', 'url'])

      const emailValue = r[emailKey || ''] || ''

      return {
        uploadId:    upload.id,
        rowIndex:    i,
        email:       emailValue,
        name:        r[nameKey || ''] || '',
        company:     r[companyKey || ''] || '',
        jobTitle:    r[titleKey || ''] || '',
        phone:       r[phoneKey || ''] || '',
        linkedinUrl: r[linkedinKey || ''] || '',
        source:      r['source'] || r['Source'] || '',
        rawData:     JSON.stringify(r),
        normalizedEmail: normalizeEmail(emailValue),
      }
    })

    // Insert in chunks to avoid SQLite limits
    for (let i = 0; i < rowData.length; i += 100) {
      await prisma.uploadRow.createMany({ data: rowData.slice(i, i + 100) })
    }

    // ── Audit log ─────────────────────────────────────────────────────────
    await prisma.auditLog.create({
      data: {
        tenantId,
        userId,
        action:   'UPLOAD_CREATED',
        entity:   'Upload',
        entityId: upload.id,
        diff:     JSON.stringify({ filename, totalRows: rows.length }),
      },
    })

    await prisma.activityLog.create({
      data: {
        tenantId,
        userId,
        event:    'file_uploaded',
        metadata: JSON.stringify({ uploadId: upload.id, filename, rows: rows.length }),
      },
    })

    // ── Trigger async classification via BullMQ (with fallback if Redis is down) ──
    let queued = false
    try {
      // Test Redis connection with a 1-second timeout
      await Promise.race([
        redisConnection.ping(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Redis connection timeout')), 1000))
      ])

      await classificationQueue.add(`classify-${upload.id}`, {
        uploadId:   upload.id,
        tenantId,
        matchFields,
      })
      queued = true
      console.log(`[upload] Successfully queued job classify-${upload.id} via BullMQ`)
    } catch (queueErr) {
      console.warn(`[upload] Redis/BullMQ connection failed, falling back to inline classification:`, queueErr)
    }

    if (!queued) {
      // Run inline classification asynchronously without blocking the client response
      setImmediate(() => {
        classifyUpload(upload.id, tenantId, matchFields).catch(err => {
          console.error(`[upload] Inline classification failed for uploadId=${upload.id}:`, err)
        })
      })
      console.log(`[upload] Started inline classification for uploadId=${upload.id}`)
    }

    return NextResponse.json({ uploadId: upload.id, totalRows: rows.length }, { status: 201 })
  } catch (err) {
    console.error('[upload] EXACT ERROR:', err)
    const errMessage = err instanceof Error ? err.message : String(err)
    
    // Check if the error indicates that the database or disk is full
    let errorType: string | undefined = undefined
    if (
      errMessage.includes('Error code 13') ||
      errMessage.includes('database is full') ||
      errMessage.includes('SQLITE_FULL') ||
      errMessage.includes('code: 13')
    ) {
      errorType = 'DISK_FULL'
    }

    return NextResponse.json(
      { 
        error: `Server error during upload: ${errMessage}`, 
        errorType 
      }, 
      { status: 500 }
    )
  }
}

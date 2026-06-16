// ─────────────────────────────────────────────────────────────────────────────
// Lead Classification Engine
// ─────────────────────────────────────────────────────────────────────────────
// Pipeline:
//   Step 1: Normalize (email, phone, domain, linkedin)
//   Step 2: Match against suppression → customers → master DB
//   Step 3: Assign final status with priority:
//           UNSUB > EXISTING_CUSTOMER > NOT_INTERESTED > DUPLICATE > UNIQUE
//
// Processes in chunks of CHUNK_SIZE to prevent large DB transactions.
// POC: inline async — Production: swap to Redis/BullMQ background worker
// ─────────────────────────────────────────────────────────────────────────────

import { prisma } from '@/lib/prisma'
import { normalizeRow } from '@/lib/normalizer'
import { format } from 'date-fns'

const CHUNK_SIZE = 500

export type LeadStatus =
  | 'UNIQUE'
  | 'DUPLICATE'
  | 'UNSUB'
  | 'EXISTING_CUSTOMER'
  | 'NOT_INTERESTED'
  | 'REVIEW'

interface ClassificationResult {
  id:           string
  status:       LeadStatus
  matchedSource: string | null
  reason:       string | null
  normalizedEmail: string
  normalizedPhone: string
  normalizedDomain: string
}

/**
 * Main classification function.
 * Called by the API route after an upload is saved.
 * Runs asynchronously — does not block the HTTP response.
 */
export async function classifyUpload(uploadId: string, tenantId: string, matchFields = 'email'): Promise<void> {
  // Retrieve or create the processing job
  let job = await prisma.processingJob.findFirst({ where: { uploadId } })
  if (!job) {
    job = await prisma.processingJob.create({
      data: { tenantId, uploadId, status: 'QUEUED' },
    })
  }

  try {
    // Mark job as running
    await prisma.processingJob.update({
      where: { id: job.id },
      data: { status: 'RUNNING', startedAt: new Date() },
    })

    await prisma.upload.update({
      where: { id: uploadId },
      data: { status: 'PROCESSING' },
    })

    // Fetch all rows for this upload
    const allRows = await prisma.uploadRow.findMany({ where: { uploadId } })
    const totalRows = allRows.length

    // Pre-fetch suppression list IDs for this tenant
    const unsubLists = await prisma.suppressionList.findMany({
      where: { tenantId, type: 'UNSUBSCRIBE', isActive: true },
      select: { id: true },
    })
    const niLists = await prisma.suppressionList.findMany({
      where: { tenantId, type: 'NOT_INTERESTED', isActive: true },
      select: { id: true },
    })
    const unsubListIds = unsubLists.map(l => l.id)
    const niListIds    = niLists.map(l => l.id)

    // Fetch dynamic matching rules for Duplicate check
    const matchingRules = await prisma.matchingRule.findMany({
      where: { tenantId, enabled: true },
      orderBy: { priority: 'asc' },
    })

    // Counters for metrics
    let uniqueCount = 0, dupCount = 0, unsubCount = 0, custCount = 0, niCount = 0, reviewCount = 0
    let batchIndex = 0

    // Process in chunks
    for (let offset = 0; offset < totalRows; offset += CHUNK_SIZE) {
      const chunk = allRows.slice(offset, offset + CHUNK_SIZE)
      const chunkIds = chunk.map(r => r.id)

      // Create UploadBatch record
      const batch = await prisma.uploadBatch.create({
        data: {
          uploadId,
          batchIndex: batchIndex++,
          size: chunk.length,
          status: 'PENDING',
        },
      })

      // ── Batch Fetching for this chunk ──────────────────────────────────────
      const normalizedRows = chunk.map(r => ({
        id: r.id,
        ...normalizeRow({
          email:      r.email,
          phone:      r.phone,
          linkedinUrl: r.linkedinUrl,
        }),
        name:    r.name,
        company: r.company
      }))

      const emails    = normalizedRows.map(r => r.normalizedEmail)
      const phones    = normalizedRows.map(r => r.normalizedPhone).filter(Boolean) as string[]
      const linkedins = normalizedRows.map(r => r.normalizedLinkedIn).filter(Boolean) as string[]
      const names     = normalizedRows.map(r => r.name).filter(Boolean) as string[]
      const companies = normalizedRows.map(r => r.company).filter(Boolean) as string[]

      // 1. Suppression
      const suppressionMatches = await prisma.suppressionListEntry.findMany({
        where: {
          listId: { in: [...unsubListIds, ...niListIds] },
          normalizedEmail: { in: emails },
        },
        include: { list: { select: { type: true } } },
      })

      // 2. Customers
      const customerMatches = await prisma.customerContact.findMany({
        where: { normalizedEmail: { in: emails } },
        include: { customer: { select: { tenantId: true, companyName: true } } },
      })

      // 3. Exact Duplicates
      const selectedFields = matchFields.split(',')
      const exactMatches = await prisma.masterLead.findMany({
        where: {
          tenantId,
          OR: [
            { normalizedEmail: { in: emails } },
            { normalizedPhone: { in: phones } },
            { normalizedLinkedin: { in: linkedins } },
          ],
        },
      })

      // 4. Fuzzy Candidates
      const fuzzyCandidates = await prisma.masterLead.findMany({
        where: {
          tenantId,
          OR: [
            { normalizedPhone: { in: phones } },
            { name: { in: names } },
            { company: { in: companies } },
          ],
        },
      })

      const results: ClassificationResult[] = []

      for (const row of normalizedRows) {
        let status: LeadStatus      = 'UNIQUE'
        let matchedSource: string | null = null
        let reason: string | null        = null

        // ── Priority 1: UNSUB ─────────────────────────────────────────────
        const unsub = suppressionMatches.find(m => m.normalizedEmail === row.normalizedEmail && m.list.type === 'UNSUBSCRIBE')
        if (unsub) {
          status = 'UNSUB'
          matchedSource = 'Unsubscribe List'
          reason = 'Email found in unsubscribe list'
        }

        // ── Priority 2: EXISTING CUSTOMER ─────────────────────────────────
        if (status === 'UNIQUE') {
          const cust = customerMatches.find(m => m.normalizedEmail === row.normalizedEmail && m.customer.tenantId === tenantId)
          if (cust) {
            status = 'EXISTING_CUSTOMER'
            matchedSource = 'Customer Database'
            reason = `Existing customer contact at ${cust.customer.companyName}`
          }
        }

        // ── Priority 3: NOT INTERESTED ────────────────────────────────────
        if (status === 'UNIQUE') {
          const ni = suppressionMatches.find(m => m.normalizedEmail === row.normalizedEmail && m.list.type === 'NOT_INTERESTED')
          if (ni) {
            status = 'NOT_INTERESTED'
            matchedSource = 'Not Interested List'
            reason = 'Prospect previously marked as not interested'
          }
        }

        // ── Priority 4: DUPLICATE (ALL selected fields must match) ───────────
        if (status === 'UNIQUE') {
          const matches = exactMatches.filter(m => {
            let allMatch = true
            for (const field of selectedFields) {
              if (field === 'email' || field === 'email_address') {
                if (m.normalizedEmail !== row.normalizedEmail) allMatch = false
              } else if (field === 'phone') {
                if (!row.normalizedPhone || m.normalizedPhone !== row.normalizedPhone) allMatch = false
              } else if (field === 'linkedin_url' || field === 'linkedin') {
                if (!row.normalizedLinkedIn || m.normalizedLinkedin !== row.normalizedLinkedIn) allMatch = false
              }
            }
            return allMatch
          })

          if (matches.length > 0) {
            status = 'DUPLICATE'
            matchedSource = 'Master Database'
            reason = `Existing record matches all selected fields: ${selectedFields.join(', ')}`
          }
        }

        // ── Priority 4.5: REVIEW (Fuzzy matching) ──────────────────────────
        if (status === 'UNIQUE') {
          const candidates = fuzzyCandidates.filter(m => {
            let matchCount = 0
            if (m.normalizedPhone && row.normalizedPhone && m.normalizedPhone === row.normalizedPhone) matchCount++
            if (m.name && row.name && m.name.toLowerCase() === row.name.toLowerCase()) matchCount++
            if (m.company && row.company && m.company.toLowerCase() === row.company.toLowerCase()) matchCount++
            return matchCount >= 2
          })

          if (candidates.length > 0) {
            const fields = []
            const m = candidates[0]
            if (m.normalizedPhone === row.normalizedPhone) fields.push('phone')
            if (m.name?.toLowerCase() === row.name?.toLowerCase()) fields.push('name')
            if (m.company?.toLowerCase() === row.company?.toLowerCase()) fields.push('company')

            status = 'REVIEW'
            matchedSource = 'Master Database (Fuzzy)'
            reason = `Potential duplicate: shares ${fields.join(' and ')} with an existing lead`
          }
        }

        // ── Priority 5: UNIQUE ─────────────────────────────────────────────
        if (status === 'UNIQUE') {
          uniqueCount++
        } else if (status === 'DUPLICATE')      dupCount++
        else if (status === 'REVIEW')           reviewCount++
        else if (status === 'UNSUB')            unsubCount++
        else if (status === 'EXISTING_CUSTOMER') custCount++
        else if (status === 'NOT_INTERESTED')   niCount++

        results.push({
          id: row.id,
          status,
          matchedSource,
          reason,
          normalizedEmail:  row.normalizedEmail,
          normalizedPhone:  row.normalizedPhone,
          normalizedDomain: row.normalizedDomain,
        })
      }

      // Bulk update rows using a transaction
      await prisma.$transaction(
        results.map(r => prisma.uploadRow.update({
          where: { id: r.id },
          data: {
            batchId:         batch.id,
            status:          r.status,
            matchedSource:   r.matchedSource,
            reason:          r.reason,
            normalizedEmail: r.normalizedEmail,
            normalizedPhone: r.normalizedPhone,
            normalizedDomain: r.normalizedDomain,
            processedAt:     new Date(),
          },
        }))
      )

      // Mark batch done
      await prisma.uploadBatch.update({
        where: { id: batch.id },
        data: { status: 'DONE', processedAt: new Date() },
      })

      // Update job progress
      const progress = Math.round(((offset + chunk.length) / totalRows) * 100)
      await prisma.processingJob.update({
        where: { id: job.id },
        data: { progress },
      })
    }

    // Finalize
    const stats = { uniqueCount, dupCount, unsubCount, custCount, niCount, reviewCount }
    const now = new Date()

    await prisma.processingJob.update({
      where: { id: job.id },
      data: {
        status:    'DONE',
        progress:  100,
        finishedAt: now,
        stats:     JSON.stringify(stats),
      },
    })

    await prisma.upload.update({
      where: { id: uploadId },
      data: { status: 'DONE', processedAt: now, totalRows },
    })

    // ── Update pre-aggregated metrics ──────────────────────────────────────
    const upload = await prisma.upload.findUnique({
      where: { id: uploadId },
      select: { userId: true, sourceId: true, uploadedAt: true },
    })

    if (upload) {
      const dateStr = format(upload.uploadedAt, 'yyyy-MM-dd')

      // DailyUserMetrics
      await prisma.dailyUserMetrics.upsert({
        where: { tenantId_userId_date: { tenantId, userId: upload.userId, date: dateStr } },
        update: {
          uploadsCount:          { increment: 1 },
          totalRows:             { increment: totalRows },
          uniqueCount:           { increment: uniqueCount },
          duplicateCount:        { increment: dupCount },
          unsubCount:            { increment: unsubCount },
          existingCustomerCount: { increment: custCount },
          notInterestedCount:    { increment: niCount },
          // Note: added reviewCount if exists in schema
        },
        create: {
          tenantId,
          userId: upload.userId,
          date: dateStr,
          uploadsCount: 1,
          totalRows,
          uniqueCount,
          duplicateCount: dupCount,
          unsubCount,
          existingCustomerCount: custCount,
          notInterestedCount: niCount,
        },
      })

      // DailySourceMetrics
      if (upload.sourceId) {
        await prisma.dailySourceMetrics.upsert({
          where: { tenantId_sourceId_date: { tenantId, sourceId: upload.sourceId, date: dateStr } },
          update: {
            uploadsCount:  { increment: 1 },
            totalRows:     { increment: totalRows },
            uniqueCount:   { increment: uniqueCount },
            duplicateCount: { increment: dupCount },
            unsubCount:    { increment: unsubCount },
            existingCustomerCount: { increment: custCount },
            notInterestedCount:    { increment: niCount },
          },
          create: {
            tenantId,
            sourceId: upload.sourceId,
            date: dateStr,
            uploadsCount: 1,
            totalRows,
            uniqueCount,
            duplicateCount: dupCount,
            unsubCount,
            existingCustomerCount: custCount,
            notInterestedCount: niCount,
          },
        })
      }

      // TenantUsageMetrics
      await prisma.tenantUsageMetrics.upsert({
        where: { tenantId_date: { tenantId, date: dateStr } },
        update: {
          totalUploads: { increment: 1 },
          totalRows:    { increment: totalRows },
          totalUnique:  { increment: uniqueCount },
        },
        create: {
          tenantId,
          date: dateStr,
          totalUploads: 1,
          totalRows,
          totalUnique: uniqueCount,
        },
      })
    }
  } catch (err) {
    await prisma.processingJob.update({
      where: { id: job.id },
      data: {
        status: 'FAILED',
        finishedAt: new Date(),
        errorMessage: String(err),
      },
    })
    await prisma.upload.update({
      where: { id: uploadId },
      data: { status: 'FAILED', errorMessage: String(err) },
    })
    throw err
  }
}

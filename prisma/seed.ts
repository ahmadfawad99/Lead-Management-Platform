import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Cleaning existing data...')
  await prisma.activityLog.deleteMany()
  await prisma.auditLog.deleteMany()
  await prisma.dailyUserMetrics.deleteMany()
  await prisma.dailySourceMetrics.deleteMany()
  await prisma.tenantUsageMetrics.deleteMany()
  await prisma.masterLead.deleteMany()
  await prisma.customerContact.deleteMany()
  await prisma.customer.deleteMany()
  await prisma.suppressionListEntry.deleteMany()
  await prisma.suppressionUploadLog.deleteMany()
  await prisma.suppressionList.deleteMany()
  await prisma.matchingRule.deleteMany()
  await prisma.exportRow.deleteMany() // Added these
  await prisma.export.deleteMany()
  await prisma.processingJob.deleteMany()
  await prisma.uploadRow.deleteMany()
  await prisma.uploadBatch.deleteMany()
  await prisma.upload.deleteMany()
  await prisma.leadSource.deleteMany()
  await prisma.tenantUser.deleteMany()
  // Note: We keep Tenants and Users to avoid breaking existing sessions if needed, 
  // but for a full clean we could delete them too.
  
  console.log('🌱 Seeding Lead Management Platform database...')

  // ── 1. Create demo tenant ─────────────────────────────────────────────────
  const tenant = await prisma.tenant.upsert({
    where: { slug: 'acme-corp' },
    update: {},
    create: {
      name: 'Acme Corp',
      slug: 'acme-corp',
      plan: 'pro',
    },
  })
  console.log('✅ Tenant created:', tenant.name)

  // ── 2. Create users ───────────────────────────────────────────────────────
  const adminPw     = await bcrypt.hash('admin123', 10)
  const supervisorPw = await bcrypt.hash('super123', 10)
  const exec1Pw     = await bcrypt.hash('exec123', 10)
  const exec2Pw     = await bcrypt.hash('exec456', 10)

  const admin = await prisma.user.upsert({
    where: { email: 'admin@leadpro.com' },
    update: {},
    create: { name: 'Admin User', email: 'admin@leadpro.com', passwordHash: adminPw, isOnboarded: true },
  })

  const supervisor = await prisma.user.upsert({
    where: { email: 'supervisor@leadpro.com' },
    update: {},
    create: { name: 'Sarah Mitchell', email: 'supervisor@leadpro.com', passwordHash: supervisorPw, isOnboarded: true },
  })

  const exec1 = await prisma.user.upsert({
    where: { email: 'exec1@leadpro.com' },
    update: {},
    create: { name: 'James Carter', email: 'exec1@leadpro.com', passwordHash: exec1Pw, isOnboarded: true },
  })

  const exec2 = await prisma.user.upsert({
    where: { email: 'exec2@leadpro.com' },
    update: {},
    create: { name: 'Priya Sharma', email: 'exec2@leadpro.com', passwordHash: exec2Pw, isOnboarded: true },
  })

  // ── 3. Link users to tenant ───────────────────────────────────────────────
  for (const [user, role] of [
    [admin, 'ADMIN'],
    [supervisor, 'SUPERVISOR'],
    [exec1, 'EXECUTIVE'],
    [exec2, 'EXECUTIVE'],
  ] as const) {
    await prisma.tenantUser.upsert({
      where: { tenantId_userId: { tenantId: tenant.id, userId: user.id } },
      update: {},
      create: { tenantId: tenant.id, userId: user.id, role },
    })
  }
  console.log('✅ Users created: admin, supervisor, exec1, exec2')

  // ── 4. Lead sources ───────────────────────────────────────────────────────
  const sourceNames = ['Apollo', 'LinkedIn', 'YellowPages', 'Yelp', 'Lead411', 'Scraper.io']
  const sources: Record<string, any> = {}
  for (const name of sourceNames) {
    sources[name] = await prisma.leadSource.upsert({
      where: { tenantId_name: { tenantId: tenant.id, name } },
      update: {},
      create: { tenantId: tenant.id, name },
    })
  }
  console.log('✅ Lead sources created')

  // ── 5. Matching rules ─────────────────────────────────────────────────────
  const rules = [
    { field: 'EMAIL', matchType: 'NORMALIZED', priority: 1 },
    { field: 'DOMAIN', matchType: 'NORMALIZED', priority: 2 },
    { field: 'PHONE', matchType: 'NORMALIZED', priority: 3 },
    { field: 'LINKEDIN_URL', matchType: 'EXACT', priority: 4 },
  ]
  for (const rule of rules) {
    const existing = await prisma.matchingRule.findFirst({
      where: { tenantId: tenant.id, field: rule.field },
    })
    if (!existing) {
      await prisma.matchingRule.create({ data: { tenantId: tenant.id, ...rule } })
    }
  }
  console.log('✅ Matching rules configured')

  // ── 6. Suppression lists ──────────────────────────────────────────────────
  const unsubList = await prisma.suppressionList.upsert({
    where: { id: 'seed-unsub-list' },
    update: {},
    create: {
      id: 'seed-unsub-list',
      tenantId: tenant.id,
      name: 'Global Unsubscribe',
      type: 'UNSUBSCRIBE',
      description: 'Main unsubscribe list',
    },
  })

  const niList = await prisma.suppressionList.upsert({
    where: { id: 'seed-ni-list' },
    update: {},
    create: {
      id: 'seed-ni-list',
      tenantId: tenant.id,
      name: 'Not Interested',
      type: 'NOT_INTERESTED',
      description: 'Prospects who declined',
    },
  })

  // Seed suppression entries
  const unsubEmails = Array.from({ length: 200 }, (_, i) => `unsub${i + 1}@example.com`)
  const niEmails    = Array.from({ length: 150 }, (_, i) => `notinterested${i + 1}@example.com`)

  for (const email of unsubEmails) {
    const ne = email.toLowerCase().trim()
    await prisma.suppressionListEntry.upsert({
      where: { listId_normalizedEmail: { listId: unsubList.id, normalizedEmail: ne } },
      update: {},
      create: { listId: unsubList.id, email, normalizedEmail: ne },
    })
  }
  for (const email of niEmails) {
    const ne = email.toLowerCase().trim()
    await prisma.suppressionListEntry.upsert({
      where: { listId_normalizedEmail: { listId: niList.id, normalizedEmail: ne } },
      update: {},
      create: { listId: niList.id, email, normalizedEmail: ne },
    })
  }
  console.log('✅ Suppression lists seeded (350 entries)')

  // ── 7. Existing customers ─────────────────────────────────────────────────
  const customerDomains = ['techcorp.com', 'innovate.io', 'startup.co', 'enterprise.net', 'digital.biz']
  for (let i = 0; i < 5; i++) {
    const customer = await prisma.customer.create({
      data: {
        tenantId: tenant.id,
        companyName: `Customer Corp ${i + 1}`,
        domain: customerDomains[i],
      },
    })
    for (let j = 0; j < 20; j++) {
      const email = `contact${j + 1}@${customerDomains[i]}`
      const ne = email.toLowerCase().trim()
      await prisma.customerContact.create({
        data: { customerId: customer.id, email, normalizedEmail: ne, name: `Contact ${j + 1}` },
      })
    }
  }
  console.log('✅ Customers & contacts seeded (5 companies, 100 contacts)')

  // ── 8. Master leads (simulate large DB) ──────────────────────────────────
  // Seed 50k master records in batches of 1000
  // Production: 5M+ — same logic, more data
  const MASTER_COUNT = 50_000
  const BATCH_SIZE   = 1_000
  console.log(`⏳ Seeding ${MASTER_COUNT.toLocaleString()} master leads (this may take a moment)...`)

  let inserted = 0
  for (let batch = 0; batch < MASTER_COUNT / BATCH_SIZE; batch++) {
    const records = Array.from({ length: BATCH_SIZE }, (_, i) => {
      const idx   = batch * BATCH_SIZE + i + 1
      const email = `lead${idx}@masterdomain${Math.floor(idx / 100) + 1}.com`
      const ne    = email.toLowerCase().trim()
      return { tenantId: tenant.id, email, normalizedEmail: ne, source: 'Historical' }
    })
    // Deduplicate within batch by normalizedEmail
    const unique = records.filter(
      (r, idx, arr) => arr.findIndex(x => x.normalizedEmail === r.normalizedEmail) === idx
    )
    await prisma.masterLead.createMany({ data: unique })
    inserted += unique.length
    if (batch % 10 === 0) process.stdout.write(`  ${inserted.toLocaleString()}/${MASTER_COUNT.toLocaleString()}\r`)
  }
  console.log(`\n✅ ${inserted.toLocaleString()} master leads seeded`)

  // ── 9. Seed historical metrics for dashboard charts ───────────────────────
  const today = new Date()
  const users = [exec1, exec2]
  const srcList = Object.values(sources)

  for (let d = 13; d >= 0; d--) {
    const date = new Date(today)
    date.setDate(today.getDate() - d)
    const dateStr = date.toISOString().split('T')[0]

    // Daily user metrics
    for (const u of users) {
      const total = Math.floor(Math.random() * 2000) + 500
      const unique = Math.floor(total * (0.4 + Math.random() * 0.3))
      const dup    = Math.floor((total - unique) * 0.5)
      const unsub  = Math.floor((total - unique) * 0.2)
      const cust   = Math.floor((total - unique) * 0.15)
      const ni     = total - unique - dup - unsub - cust

      await prisma.dailyUserMetrics.upsert({
        where: { tenantId_userId_date: { tenantId: tenant.id, userId: u.id, date: dateStr } },
        update: {},
        create: {
          tenantId: tenant.id,
          userId: u.id,
          date: dateStr,
          uploadsCount: Math.floor(Math.random() * 3) + 1,
          totalRows: total,
          uniqueCount: unique,
          duplicateCount: dup,
          unsubCount: unsub,
          existingCustomerCount: cust,
          notInterestedCount: Math.max(0, ni),
        },
      })
    }

    // Daily source metrics
    for (const src of srcList) {
      const total = Math.floor(Math.random() * 3000) + 200
      const unique = Math.floor(total * (0.3 + Math.random() * 0.4))
      await prisma.dailySourceMetrics.upsert({
        where: { tenantId_sourceId_date: { tenantId: tenant.id, sourceId: src.id, date: dateStr } },
        update: {},
        create: {
          tenantId: tenant.id,
          sourceId: src.id,
          date: dateStr,
          uploadsCount: Math.floor(Math.random() * 2) + 1,
          totalRows: total,
          uniqueCount: unique,
          duplicateCount: Math.floor((total - unique) * 0.6),
          unsubCount: Math.floor((total - unique) * 0.2),
          existingCustomerCount: Math.floor((total - unique) * 0.1),
          notInterestedCount: Math.floor((total - unique) * 0.1),
        },
      })
    }

    // Tenant usage
    const totalRows = Math.floor(Math.random() * 8000) + 2000
    await prisma.tenantUsageMetrics.upsert({
      where: { tenantId_date: { tenantId: tenant.id, date: dateStr } },
      update: {},
      create: {
        tenantId: tenant.id,
        date: dateStr,
        totalUploads: Math.floor(Math.random() * 5) + 2,
        totalRows,
        totalUnique: Math.floor(totalRows * 0.5),
      },
    })
  }
  console.log('✅ Historical metrics seeded (14 days)')

  console.log('\n🎉 Seed complete!\n')
  console.log('Demo accounts:')
  console.log('  Admin:      admin@leadpro.com      / admin123')
  console.log('  Supervisor: supervisor@leadpro.com / super123')
  console.log('  Executive1: exec1@leadpro.com      / exec123')
  console.log('  Executive2: exec2@leadpro.com      / exec456')
}

main()
  .catch(e => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())

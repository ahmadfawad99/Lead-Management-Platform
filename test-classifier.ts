import { prisma } from './lib/prisma'
import { classifyUpload } from './lib/classifier'
import bcrypt from 'bcryptjs'

async function testClassification() {
  console.log('🧪 Testing Classification Engine...')

  const tenant = await prisma.tenant.findFirst()
  const user   = await prisma.user.findFirst({ where: { email: 'exec1@leadpro.com' } })
  if (!tenant || !user) throw new Error('No tenant or user found')

  // 1. Create a dummy upload
  const upload = await prisma.upload.create({
    data: {
      tenantId: tenant.id,
      userId: user.id,
      filename: 'test.csv',
      originalName: 'test.csv',
      storagePath: 'test/path',
      status: 'PENDING',
    }
  })

  // 2. Create test rows that should match each status
  const testData = [
    { email: 'unsub1@example.com', name: 'Should be Unsub' }, // in seed
    { email: 'contact1@techcorp.com', name: 'Should be Customer' }, // in seed
    { email: 'notinterested1@example.com', name: 'Should be NI' }, // in seed
    { email: 'lead1@masterdomain1.com', name: 'Should be Duplicate' }, // in seed
    { email: 'brand_new_lead@test.com', name: 'Should be Unique' },
  ]

  await prisma.uploadRow.createMany({
    data: testData.map((d, i) => ({
      uploadId: upload.id,
      rowIndex: i,
      email: d.email,
      name: d.name,
      rawData: JSON.stringify(d)
    }))
  })

  console.log(`✅ Created test upload ${upload.id} with ${testData.length} rows.`)

  // 3. Run classifier
  await classifyUpload(upload.id, tenant.id)

  // 4. Verify results
  const rows = await prisma.uploadRow.findMany({ where: { uploadId: upload.id }, orderBy: { rowIndex: 'asc' } })
  
  const expected = ['UNSUB', 'EXISTING_CUSTOMER', 'NOT_INTERESTED', 'DUPLICATE', 'UNIQUE']
  let success = true

  rows.forEach((r, i) => {
    console.log(`  Row ${i}: ${r.email} -> ${r.status} (${r.reason})`)
    if (r.status !== expected[i]) {
      console.error(`  ❌ Expected ${expected[i]} but got ${r.status}`)
      success = false
    }
  })

  if (success) console.log('🎉 Classification priority test PASSED!')
  else console.error('❌ Classification priority test FAILED!')

  // Cleanup
  await prisma.exportRow.deleteMany({ where: { export: { uploadId: upload.id } } })
  await prisma.export.deleteMany({ where: { uploadId: upload.id } })
  await prisma.uploadRow.deleteMany({ where: { uploadId: upload.id } })
  await prisma.uploadBatch.deleteMany({ where: { uploadId: upload.id } })
  await prisma.processingJob.deleteMany({ where: { uploadId: upload.id } })
  await prisma.upload.delete({ where: { id: upload.id } })
}

testClassification()
  .catch(console.error)
  .finally(() => prisma.$disconnect())

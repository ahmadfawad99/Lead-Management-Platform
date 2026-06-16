// ─────────────────────────────────────────────────────────────────────────────
// lib/workers/classificationWorker.ts
// BullMQ worker — consumes jobs from the 'lead-classification' queue.
// Run this as a separate long-lived process:
//   npx ts-node --project tsconfig.json lib/workers/classificationWorker.ts
// Or add "worker": "tsx lib/workers/classificationWorker.ts" to package.json scripts.
//
// Retry config (set on the Queue in classificationQueue.ts):
//   - 3 attempts, exponential backoff: 2s → 4s → 8s
//   - On all retries exhausted: rows for that uploadId are marked ERROR
// ─────────────────────────────────────────────────────────────────────────────
import { Worker, Job } from 'bullmq'
import {
  CLASSIFICATION_QUEUE_NAME,
  redisConnection,
  ClassificationJobData,
} from '@/lib/queue/classificationQueue'
import { classifyUpload } from '@/lib/classifier'
import { prisma } from '@/lib/prisma'

const worker = new Worker<ClassificationJobData>(
  CLASSIFICATION_QUEUE_NAME,
  async (job: Job<ClassificationJobData>) => {
    const { uploadId, tenantId, matchFields } = job.data

    console.log(
      `[worker] Starting classification | uploadId=${uploadId} attempt=${job.attemptsMade + 1}`
    )

    await classifyUpload(uploadId, tenantId, matchFields)

    console.log(`[worker] Classification complete | uploadId=${uploadId}`)
  },
  {
    connection: redisConnection,
    concurrency: 4, // process up to 4 uploads simultaneously
  }
)

// ── On permanent failure (all retries exhausted) ──────────────────────────────
worker.on('failed', async (job, err) => {
  if (!job) return

  const { uploadId } = job.data
  const isFinal = job.attemptsMade >= (job.opts.attempts ?? 1)

  console.error(
    `[worker] Job failed | uploadId=${uploadId} attempt=${job.attemptsMade} final=${isFinal}`,
    err
  )

  if (isFinal) {
    console.error(`[worker] All retries exhausted — marking rows ERROR for uploadId=${uploadId}`)
    try {
      // Mark every row as ERROR so the UI shows a clear failure state
      await prisma.uploadRow.updateMany({
        where: {
          uploadId,
        },
        data: { status: 'ERROR' as any },
      })

      await prisma.upload.update({
        where: { id: uploadId },
        data: {
          status: 'FAILED',
          errorMessage: `Classification failed after ${job.attemptsMade} attempts: ${err.message}`,
        },
      })
    } catch (dbErr) {
      console.error('[worker] Failed to update error state in DB:', dbErr)
    }
  }
})

worker.on('completed', (job) => {
  console.log(`[worker] Job completed | jobId=${job.id} uploadId=${job.data.uploadId}`)
})

worker.on('error', (err) => {
  console.error('[worker] Worker error:', err)
})

console.log(
  `[worker] Lead classification worker started. Listening on queue: ${CLASSIFICATION_QUEUE_NAME}`
)

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('[worker] SIGTERM received — closing worker gracefully')
  await worker.close()
  process.exit(0)
})

process.on('SIGINT', async () => {
  console.log('[worker] SIGINT received — closing worker gracefully')
  await worker.close()
  process.exit(0)
})

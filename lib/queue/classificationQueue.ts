// ─────────────────────────────────────────────────────────────────────────────
// lib/queue/classificationQueue.ts
// Shared BullMQ Queue definition used by both producer (upload route)
// and consumer (classificationWorker).
// ─────────────────────────────────────────────────────────────────────────────
import { Queue } from 'bullmq'
import IORedis from 'ioredis'

// Parse REDIS_URL from env — falls back to localhost for local dev
const REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379'

export const CLASSIFICATION_QUEUE_NAME = 'lead-classification'

// Singleton connection — reused across the process
export const redisConnection = new IORedis(REDIS_URL, {
  maxRetriesPerRequest: null, // required by BullMQ
  enableReadyCheck: false,
})

export const classificationQueue = new Queue(CLASSIFICATION_QUEUE_NAME, {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000, // 2s, 4s, 8s
    },
    removeOnComplete: { count: 500 }, // keep last 500 completed jobs for audit
    removeOnFail:    { count: 500 },
  },
})

export interface ClassificationJobData {
  uploadId:    string
  tenantId:    string
  matchFields: string // comma-separated
}

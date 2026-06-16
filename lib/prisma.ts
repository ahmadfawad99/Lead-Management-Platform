import { PrismaClient } from '@prisma/client'

// POC: SQLite — Production swap: PostgreSQL connection pooling via PgBouncer
// Use a singleton to avoid exhausting DB connections in Next.js hot reload

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma

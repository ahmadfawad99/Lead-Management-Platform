import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// GET /api/admin/rules - Fetch all matching rules for the tenant
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const rules = await prisma.matchingRule.findMany({
    where: { tenantId: session.user.tenantId },
    orderBy: { priority: 'asc' },
  })

  return NextResponse.json(rules)
}

// POST /api/admin/rules - Create or Update rules
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const body = await req.json()
    const { id, field, matchType, priority, enabled } = body

    if (id) {
      // Update
      const rule = await prisma.matchingRule.update({
        where: { id },
        data: { field, matchType, priority, enabled },
      })
      return NextResponse.json(rule)
    } else {
      // Create
      const rule = await prisma.matchingRule.create({
        data: {
          tenantId: session.user.tenantId,
          field,
          matchType,
          priority: parseInt(priority),
          enabled: !!enabled,
        },
      })
      return NextResponse.json(rule, { status: 201 })
    }
  } catch (error) {
    return NextResponse.json({ error: 'Failed to save rule' }, { status: 500 })
  }
}

// DELETE /api/admin/rules?id=xxx
export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id')

  if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 })

  await prisma.matchingRule.delete({ where: { id } })
  return NextResponse.json({ success: true })
}

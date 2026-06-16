import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { name, email, password } = await req.json()
    const passwordHash = await bcrypt.hash(password, 10)

    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        name,
        email,
        passwordHash,
        isOnboarded: true
      }
    })

    // Log the onboarding event
    await prisma.auditLog.create({
      data: {
        tenantId: session.user.tenantId,
        userId: session.user.id,
        action: 'USER_ONBOARDED',
        entity: 'User',
        entityId: session.user.id,
        diff: JSON.stringify({ name, email })
      }
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to complete onboarding' }, { status: 500 })
  }
}

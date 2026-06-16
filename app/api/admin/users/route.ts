import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'
import { sendOnboardingEmail } from '@/lib/mail'

// GET /api/admin/users - List all users in the tenant
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const tenantUsers = await prisma.tenantUser.findMany({
    where: { tenantId: session.user.tenantId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          createdAt: true,
        },
      },
    },
  })

  const users = tenantUsers.map(tu => ({
    id: tu.user.id,
    name: tu.user.name,
    email: tu.user.email,
    role: tu.role,
    createdAt: tu.user.createdAt,
  }))

  return NextResponse.json(users)
}

// POST /api/admin/users - Create or Update a user
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { id, name, email, password, role } = await req.json()
    const tenantId = session.user.tenantId

    if (id) {
      // Update
      const updateData: any = { name, email }
      const updatedUser = await prisma.user.update({
        where: { id },
        data: updateData
      })
      
      await prisma.tenantUser.update({
        where: { tenantId_userId: { tenantId, userId: id } },
        data: { role }
      })

      // Log action
      await prisma.auditLog.create({
        data: {
          tenantId,
          userId: session.user.id,
          action: 'USER_UPDATED',
          entity: 'User',
          entityId: id,
          diff: JSON.stringify({ name, email, role })
        }
      })

      return NextResponse.json({ success: true })
    } else {
      // Create
      const tempPassword = Math.random().toString(36).slice(-8)
      const passwordHash = await bcrypt.hash(tempPassword, 10)
      
      const newUser = await prisma.user.create({
        data: {
          name,
          email,
          passwordHash,
          isOnboarded: false,
          tenants: {
            create: {
              tenantId,
              role
            }
          }
        }
      })

      // Log action
      await prisma.auditLog.create({
        data: {
          tenantId,
          userId: session.user.id,
          action: 'USER_CREATED',
          entity: 'User',
          entityId: newUser.id,
          diff: JSON.stringify({ name, email, role })
        }
      })

      // Send actual email
      try {
        await sendOnboardingEmail(email, tempPassword)
      } catch (mailError) {
        console.error('Failed to send onboarding email:', mailError)
        // We don't block user creation if email fails, 
        // as the admin still sees the temp password in the UI
      }

      return NextResponse.json({ ...newUser, tempPassword }, { status: 201 })
    }
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to save user' }, { status: 500 })
  }
}

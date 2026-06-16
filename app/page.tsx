import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

export default async function HomePage() {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/login')
  
  if (!session.user.isOnboarded) {
    redirect('/onboarding')
  }

  if (session.user.role === 'ADMIN') redirect('/supervisor/dashboard')
  if (session.user.role === 'EXECUTIVE') redirect('/executive/dashboard')
  redirect('/supervisor/dashboard')
}

'use client'
import { useSession } from 'next-auth/react'
import { useRouter, usePathname } from 'next/navigation'
import { useEffect } from 'react'

export default function OnboardingGuard({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession()
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    if (status === 'authenticated' && !session?.user?.isOnboarded && pathname !== '/onboarding') {
      router.push('/onboarding')
    }
  }, [session, status, pathname, router])

  if (status === 'loading') {
    return <div className="loading-screen"><div className="spinner" /></div>
  }

  if (status === 'authenticated' && !session?.user?.isOnboarded && pathname !== '/onboarding') {
    return null // Will redirect
  }

  return <>{children}</>
}

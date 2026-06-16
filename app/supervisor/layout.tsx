import AuthProvider from '@/components/AuthProvider'
import Sidebar from '@/components/Sidebar'
import OnboardingGuard from '@/components/OnboardingGuard'

export default function SupervisorLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <OnboardingGuard>
        <div className="app-shell">
          <Sidebar />
          <main className="main-content">{children}</main>
        </div>
      </OnboardingGuard>
    </AuthProvider>
  )
}

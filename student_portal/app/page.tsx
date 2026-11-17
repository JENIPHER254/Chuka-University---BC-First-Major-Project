import AppShell from '../../frontend/components/app-shell'
import StudentPortalGate from '../components/student-portal-gate'

export default function HomePage() {
  return (
    <StudentPortalGate>
      <AppShell allowStudent />
    </StudentPortalGate>
  )
}

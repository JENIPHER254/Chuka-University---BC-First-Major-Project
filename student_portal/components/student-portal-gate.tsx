'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { getSession, onSessionChange, signOut } from '../../frontend/lib/auth'

export default function StudentPortalGate({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [allowed, setAllowed] = useState(false)
  const redirecting = useRef(false)

  useEffect(() => {
    const checkSession = () => {
      const session = getSession()
      if (!session) {
        setAllowed(false)
        router.replace('/login?next=%2F')
        return
      }

      if (session.role !== 'Student') {
        setAllowed(false)
        if (!redirecting.current) {
          redirecting.current = true
          void signOut().then(() => router.replace('/login?accountType=staff'))
        }
        return
      }

      setAllowed(true)
    }

    checkSession()
    return onSessionChange(checkSession)
  }, [router])

  return allowed ? children : null
}

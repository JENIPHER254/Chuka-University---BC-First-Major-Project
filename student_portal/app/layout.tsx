import type { Metadata } from 'next'
import '../../frontend/app/globals.css'
import '../student-portal.css'

export const metadata: Metadata = {
  title: 'Chuka University | Student Portal',
  description: 'Student admission, registration and fee information for Chuka University.',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" />
      </head>
      <body className="student-portal-app">{children}</body>
    </html>
  )
}

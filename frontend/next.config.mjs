/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    const studentPortalUrl = (
      process.env.NEXT_PUBLIC_STUDENT_PORTAL_URL ?? 'http://localhost:3002'
    ).replace(/\/+$/, '')

    return [
      {
        source: '/register',
        destination: `${studentPortalUrl}/register`,
        permanent: false,
      },
    ]
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig

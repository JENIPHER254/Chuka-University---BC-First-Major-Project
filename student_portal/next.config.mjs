/** @type {import('next').NextConfig} */
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(fileURLToPath(import.meta.url))

const nextConfig = {
  turbopack: {
    root: path.resolve(root, '..'),
  },
  experimental: {
    externalDir: true,
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig

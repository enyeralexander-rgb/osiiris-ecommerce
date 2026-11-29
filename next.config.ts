import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      // ── Imágenes de Producto y Medios (Cloudinary) ──
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
        pathname: '/**',
      },
      // ── Biblioteca de medios (Vercel Blob) ──
      {
        protocol: 'https',
        hostname: '*.public.blob.vercel-storage.com',
        pathname: '/**',
      },
      // ── Avatares OAuth ──
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',  // Google OAuth
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'avatars.githubusercontent.com',  // GitHub OAuth
        pathname: '/**',
      },
      // ── Imágenes de stock (desarrollo / seed) ──
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'images.pexels.com',
        pathname: '/**',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
        ],
      },
    ]
  },
  // Suppress hydration warnings from browser extensions
  reactStrictMode: true,
  // Fix workspace root detection when pnpm-lock.yaml exists in parent directory
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;

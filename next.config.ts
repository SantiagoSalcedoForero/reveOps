import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'mrkfhifngcuqcydkwjzu.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com', // Google profile photos
      },
      {
        protocol: 'https',
        hostname: 'www.google.com', // Favicon API for company logos
      },
      {
        protocol: 'https',
        hostname: 't3.gstatic.com', // Favicon redirects
      },
    ],
  },
};

export default nextConfig;

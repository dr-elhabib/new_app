import { readFileSync } from 'node:fs';

const rootPkg = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
);

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_APP_VERSION: rootPkg.version ?? '0.0.0',
  },
  output: 'standalone',
  // Trace from the monorepo root so the standalone build includes workspace packages.
  outputFileTracingRoot: new URL('../../', import.meta.url).pathname,
  transpilePackages: ['@oriachad/shared'],
  async redirects() {
    return [
      { source: '/students', destination: '/data/students', permanent: false },
      { source: '/students/:id', destination: '/data/students/:id', permanent: false },
      { source: '/classes', destination: '/data/classes', permanent: false },
      { source: '/classes/:id', destination: '/data/classes/:id', permanent: false },
      { source: '/professors', destination: '/data/professors', permanent: false },
      { source: '/grades', destination: '/data/grades', permanent: false },
      { source: '/grades/:path*', destination: '/data/grades/:path*', permanent: false },
      { source: '/journal', destination: '/planning/journal', permanent: false },
      { source: '/journal/:path*', destination: '/planning/journal/:path*', permanent: false },
      { source: '/cards', destination: '/casework/cards', permanent: false },
      { source: '/cards/:path*', destination: '/casework/cards/:path*', permanent: false },
    ];
  },
  async rewrites() {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
    return [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }];
  },
};

export default nextConfig;

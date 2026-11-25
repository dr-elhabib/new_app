import { type NextRequest, NextResponse } from 'next/server';

const OPEN_PATHS = [
  '/login',
  '/signup',
  '/reset-password',
  '/landing',
  '/features',
  '/outputs',
  '/subscription',
  '/privacy',
  '/guide',
];

/**
 * Without a session cookie:
 * - `/` rewrites to the public landing page (`/landing`) while keeping the URL at `/`.
 * - Public marketing pages in `OPEN_PATHS` are accessible directly.
 * - All other routes redirect to `/login`.
 */
export function middleware(req: NextRequest): NextResponse {
  const { pathname } = req.nextUrl;

  if (!req.cookies.has('oa_s') && pathname === '/') {
    const url = req.nextUrl.clone();
    url.pathname = '/landing';
    return NextResponse.rewrite(url);
  }

  if (OPEN_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return NextResponse.next();
  }

  if (!req.cookies.has('oa_s')) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.search = '';
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  // Skip the API proxy, Next internals and static files.
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)'],
};

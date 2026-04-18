import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

const ALLOWED_DOMAIN = process.env.ALLOWED_EMAIL_DOMAIN ?? 'verifty.com'
const PUBLIC_PATHS = ['/login', '/auth/callback', '/auth/error', '/api/public', '/api/cron']

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )
  const { pathname } = request.nextUrl
  const { data: { user } } = await supabase.auth.getUser()

  if (PUBLIC_PATHS.some(p => pathname.startsWith(p))) {
    if (user && pathname.startsWith('/login')) {
      const reauth = request.nextUrl.searchParams.get('reauth')
      if (reauth) return supabaseResponse
      return NextResponse.redirect(new URL('/dashboard', request.url))
    }
    return supabaseResponse
  }

  if (!user) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('redirectTo', pathname)
    return NextResponse.redirect(loginUrl)
  }

  const emailDomain = user.email?.split('@')[1]
  if (emailDomain !== ALLOWED_DOMAIN) {
    await supabase.auth.signOut()
    return NextResponse.redirect(new URL('/auth/error?reason=domain_not_allowed', request.url))
  }

  return supabaseResponse
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}

import { NextResponse, type NextRequest } from 'next/server'
import { updateSession } from '@/utils/supabase/middleware'

export async function proxy(request: NextRequest) {
  const { supabaseResponse, user, supabase } = await updateSession(request)

  const url = request.nextUrl.clone()
  const path = url.pathname

  // 1. Guard dashboard paths
  if (path.startsWith('/dashboard')) {
    if (!user) {
      url.pathname = '/auth/login'
      return NextResponse.redirect(url)
    }

    const { data: profile, error } = await supabase
      .from('profiles')
      .select('role_id')
      .eq('id', user.id)
      .single()

    if (error || !profile) {
      // Force sign out if profile error
      url.pathname = '/auth/login'
      const response = NextResponse.redirect(url)
      response.cookies.delete('sb-tgfgfpdjfltfjmqeujbp-auth-token') // Clear session cookies
      return response
    }

    const roleId = profile.role_id

    // Check permissions
    if (path.startsWith('/dashboard/superadmin') && roleId !== 1) {
      url.pathname = roleId === 2 ? '/dashboard/admin' : '/dashboard/masyarakat'
      return NextResponse.redirect(url)
    }

    if (path.startsWith('/dashboard/admin')) {
      if (roleId !== 1 && roleId !== 2) {
        url.pathname = '/dashboard/masyarakat'
        return NextResponse.redirect(url)
      }
    }

    if (path.startsWith('/dashboard/masyarakat') && roleId !== 3) {
      url.pathname = roleId === 1 ? '/dashboard/superadmin' : '/dashboard/admin'
      return NextResponse.redirect(url)
    }

    // Default root dashboard path redirect
    if (path === '/dashboard') {
      if (roleId === 1) url.pathname = '/dashboard/superadmin'
      else if (roleId === 2) url.pathname = '/dashboard/admin'
      else url.pathname = '/dashboard/masyarakat'
      return NextResponse.redirect(url)
    }
  }

  // 2. Guard auth pages
  if (path.startsWith('/auth/')) {
    if (user) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('role_id')
        .eq('id', user.id)
        .single()

      if (profile) {
        const roleId = profile.role_id
        if (roleId === 1) url.pathname = '/dashboard/superadmin'
        else if (roleId === 2) url.pathname = '/dashboard/admin'
        else url.pathname = '/dashboard/masyarakat'
        return NextResponse.redirect(url)
      }
    }
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - Images / SVGs / etc.
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}

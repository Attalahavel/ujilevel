'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/Card'
import ThemeToggle from '@/components/ui/ThemeToggle'
import { AlertCircle, ArrowLeft } from 'lucide-react'
import { useToast } from '@/components/ui/Toast'

const getFriendlyErrorMessage = (message: string) => {
  const msg = message.toLowerCase()
  if (msg.includes('invalid login credentials') || msg.includes('invalid credentials') || msg.includes('user not found') || msg.includes('email not found')) {
    return 'Email atau kata sandi Anda salah. Silakan periksa kembali.'
  }
  if (msg.includes('email not confirmed')) {
    return 'Email Anda belum dikonfirmasi. Silakan periksa kotak masuk email Anda.'
  }
  if (msg.includes('database error') || msg.includes('querying schema')) {
    return 'Terjadi gangguan koneksi database sistem. Silakan coba beberapa saat lagi.'
  }
  if (msg.includes('rate limit') || msg.includes('too many requests')) {
    return 'Terlalu banyak percobaan masuk. Silakan tunggu beberapa menit.'
  }
  return message || 'Terjadi kesalahan saat masuk. Silakan coba lagi.'
}

export default function LoginPage() {
  const router = useRouter()
  const supabase = createClient()
  const { showToast } = useToast()
  
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (signInError) {
        setError(getFriendlyErrorMessage(signInError.message))
        setLoading(false)
        return
      }

      // Successful login - Middleware will take care of role routing.
      // But we can speed it up by querying role and pushing route immediately.
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('role_id, nama_lengkap')
          .eq('id', user.id)
          .single()

        if (profile) {
          const roleId = profile.role_id
          showToast(`Berhasil masuk! Selamat datang ${profile.nama_lengkap || ''}`, 'success')
          if (roleId === 1) router.push('/dashboard/superadmin')
          else if (roleId === 2) router.push('/dashboard/admin')
          else router.push('/dashboard/masyarakat')
          router.refresh()
          return
        }
      }
      
      // Fallback
      router.push('/dashboard')
      router.refresh()
    } catch (err: any) {
      setError('Terjadi kesalahan saat masuk. Silakan coba lagi.')
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4 bg-muted/30 relative">
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-md space-y-4">
        <Link href="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary transition-colors mb-2">
          <ArrowLeft className="w-4 h-4" /> Kembali ke Beranda
        </Link>
        
        <Card className="border-border shadow-lg">
          <CardHeader className="space-y-1 text-center">
            <div className="text-2xl font-bold tracking-tight text-primary mb-2">
              LAPOR<span className="text-foreground">.ID</span>
            </div>
            <CardTitle className="text-xl">Selamat Datang Kembali</CardTitle>
            <CardDescription>
              Masuk ke akun Anda untuk memantau atau membuat laporan pengaduan
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              {error && (
                <div className="flex items-center gap-2 p-3 text-sm rounded-lg bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="space-y-2">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Alamat Email
                </label>
                <Input
                  type="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={loading}
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Kata Sandi
                  </label>
                </div>
                <Input
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={loading}
                />
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Memproses...' : 'Masuk ke Sistem'}
              </Button>
            </form>
          </CardContent>
          <CardFooter className="flex flex-col space-y-2 text-center text-xs text-muted-foreground">
            <div>
              Belum punya akun?{' '}
              <Link href="/auth/register" className="font-semibold text-primary hover:underline">
                Daftar Sekarang
              </Link>
            </div>
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}

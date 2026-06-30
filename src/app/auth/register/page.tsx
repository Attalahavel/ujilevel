'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/Card'
import ThemeToggle from '@/components/ui/ThemeToggle'
import { AlertCircle, CheckCircle2, ArrowLeft } from 'lucide-react'

const getFriendlyErrorMessage = (message: string) => {
  const msg = message.toLowerCase()
  if (msg.includes('rate limit') || msg.includes('limit exceeded')) {
    return 'Batas pengiriman email pendaftaran telah terlampaui. Silakan tunggu beberapa menit sebelum mencoba mendaftar kembali.'
  }
  if (msg.includes('already registered') || msg.includes('user already exists') || msg.includes('email already')) {
    return 'Alamat email ini sudah terdaftar. Silakan gunakan email lain atau langsung masuk.'
  }
  if (msg.includes('password should be')) {
    return 'Kata sandi minimal harus terdiri dari 6 karakter.'
  }
  return message || 'Terjadi kesalahan saat mendaftar. Silakan coba lagi.'
}

export default function RegisterPage() {
  const router = useRouter()
  const supabase = createClient()
  
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    setLoading(true)

    if (password.length < 6) {
      setError('Kata sandi harus minimal 6 karakter.')
      setLoading(false)
      return
    }

    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            nama_lengkap: fullName,
            no_telepon: phone,
          },
        },
      })

      if (signUpError) {
        setError(getFriendlyErrorMessage(signUpError.message))
        setLoading(false)
        return
      }

      // Check if user is logged in automatically (depends on email confirmation setting in Supabase)
      if (data?.session) {
        setSuccess('Registrasi berhasil! Mengalihkan ke dashboard...')
        setTimeout(() => {
          router.push('/dashboard/masyarakat')
          router.refresh()
        }, 1500)
      } else {
        setSuccess('Registrasi berhasil! Silakan periksa email Anda untuk verifikasi atau langsung masuk.')
        setFullName('')
        setPhone('')
        setEmail('')
        setPassword('')
        setLoading(false)
      }
    } catch (err: any) {
      setError('Terjadi kesalahan saat registrasi. Silakan coba lagi.')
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
            <CardTitle className="text-xl">Daftar Akun Baru</CardTitle>
            <CardDescription>
              Buat akun pelapor untuk mulai menyampaikan aspirasi dan pengaduan Anda
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleRegister} className="space-y-4">
              {error && (
                <div className="flex items-center gap-2 p-3 text-sm rounded-lg bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {success && (
                <div className="flex items-center gap-2 p-3 text-sm rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{success}</span>
                </div>
              )}

              <div className="space-y-2">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Nama Lengkap
                </label>
                <Input
                  type="text"
                  placeholder="Masukkan nama asli sesuai KTP"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  disabled={loading}
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Nomor Telepon
                </label>
                <Input
                  type="tel"
                  placeholder="Contoh: 081234567890"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                  disabled={loading}
                />
              </div>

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
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Kata Sandi
                </label>
                <Input
                  type="password"
                  placeholder="Minimal 6 karakter"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={loading}
                />
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Mendaftarkan...' : 'Daftar Akun'}
              </Button>
            </form>
          </CardContent>
          <CardFooter className="flex flex-col space-y-2 text-center text-xs text-muted-foreground">
            <div>
              Sudah punya akun?{' '}
              <Link href="/auth/login" className="font-semibold text-primary hover:underline">
                Masuk di sini
              </Link>
            </div>
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}

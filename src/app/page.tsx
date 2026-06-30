'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import AOS from 'aos'
import 'aos/dist/aos.css'
import { createClient } from '@/utils/supabase/client'
import ThemeToggle from '@/components/ui/ThemeToggle'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import Modal from '@/components/ui/Modal'
import {
  FileText,
  Clock,
  CheckCircle2,
  MapPin,
  ChevronRight,
  MessageSquare,
  Shield,
  Activity,
  User,
  ArrowRight,
  XCircle,
  Search
} from 'lucide-react'

// Define interfaces
interface Pengaduan {
  id: string
  judul: string
  deskripsi: string
  lokasi: string
  status: string
  created_at: string
  profiles?: {
    nama_lengkap: string
  }
  foto_pengaduan?: {
    path_foto: string
  }[]
}

export default function LandingPage() {
  const supabase = createClient()
  const [user, setUser] = useState<any>(null)
  const [userRole, setUserRole] = useState<number | null>(null)

  useEffect(() => {
    AOS.init({
      duration: 800,
      once: true,
      easing: 'ease-out',
    })
  }, [])

  // Realtime Statistics State
  const [stats, setStats] = useState({
    total: 0,
    diproses: 0,
    selesai: 0,
    ditolak: 0
  })

  // Reports list
  const [reports, setReports] = useState<Pengaduan[]>([])
  const [showAllReports, setShowAllReports] = useState(false)
  const [selectedReport, setSelectedReport] = useState<Pengaduan | null>(null)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  
  // Search, Pagination & History States
  const [searchQuery, setSearchQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [reportHistory, setReportHistory] = useState<any[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)

  useEffect(() => {
    // Check current auth status
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (session?.user) {
        setUser(session.user)
        // Get user role
        const { data: profile } = await supabase
          .from('profiles')
          .select('role_id')
          .eq('id', session.user.id)
          .single()
        if (profile) {
          setUserRole(profile.role_id)
        }
      }
    }
    checkUser()

    // Fetch stats and latest reports
    const fetchData = async () => {
      try {
        // Fetch counters via security definer RPC
        const { data: dbStats } = await supabase
          .rpc('get_landing_stats')

        if (dbStats) {
          setStats({
            total: dbStats.total ?? 0,
            diproses: dbStats.diproses ?? 0,
            selesai: dbStats.selesai ?? 0,
            ditolak: dbStats.ditolak ?? 0
          })
        }

        // Fetch all public reports via security definer RPC
        const { data: pengaduanData } = await supabase
          .rpc('get_all_landing_reports')

        if (pengaduanData && pengaduanData.length > 0) {
          const formatted: Pengaduan[] = pengaduanData.map((item: any) => ({
            id: item.id,
            judul: item.judul,
            deskripsi: item.deskripsi,
            lokasi: item.lokasi,
            status: item.status,
            created_at: item.created_at,
            profiles: item.nama_lengkap ? { nama_lengkap: item.nama_lengkap } : undefined,
            foto_pengaduan: item.path_foto ? [{ path_foto: item.path_foto }] : []
          }))
          setReports(formatted)
        } else {
          // Fallback static mock data if DB is empty
          setReports(mockFallbackReports)
        }
      } catch (err) {
        console.error('Error fetching landing data:', err)
        setReports(mockFallbackReports)
      }
    }

    fetchData()
  }, [])

  // Mock data definition
  const mockFallbackReports: Pengaduan[] = [
    {
      id: 'mock-1',
      judul: 'Jalan Rusak di Kecamatan Sukamaju',
      deskripsi: 'Jalanan berlubang cukup parah di sekitar jalan protokol Sukamaju, membahayakan pengendara motor khususnya saat hujan.',
      lokasi: 'Bandung, Jawa Barat',
      status: 'diproses',
      created_at: new Date().toISOString(),
      profiles: { nama_lengkap: 'Budi Santoso' }
    },
    {
      id: 'mock-2',
      judul: 'Lampu Jalan Protokol Mati',
      deskripsi: 'Sudah seminggu lampu jalan di perempatan jalan utama padam. Kawasan menjadi sangat gelap gulita di malam hari.',
      lokasi: 'Jakarta Selatan',
      status: 'selesai',
      created_at: new Date(Date.now() - 3600000 * 4).toISOString(),
      profiles: { nama_lengkap: 'Siti Aminah' }
    },
    {
      id: 'mock-3',
      judul: 'Sampah Menumpuk di Pasar Tradisional',
      deskripsi: 'Tumpukan sampah basah meluap ke badan jalan pasar, menimbulkan bau menyengat dan mengganggu pejalan kaki.',
      lokasi: 'Surabaya, Jawa Timur',
      status: 'pending',
      created_at: new Date(Date.now() - 3600000 * 24).toISOString(),
      profiles: { nama_lengkap: 'Rian Hidayat' }
    }
  ]

  const handleOpenDetail = async (report: Pengaduan) => {
    setSelectedReport(report)
    setIsDetailOpen(true)
    setLoadingHistory(true)
    setReportHistory([])
    try {
      const { data, error } = await supabase
        .rpc('get_report_history', { p_pengaduan_id: report.id })
      if (!error && data) {
        setReportHistory(data)
      }
    } catch (err) {
      console.error('Error fetching report history:', err)
    } finally {
      setLoadingHistory(false)
    }
  }

  // Get status color styling
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending': return <Badge variant="pending">Pending</Badge>
      case 'diproses': return <Badge variant="diproses">Diproses</Badge>
      case 'selesai': return <Badge variant="selesai">Selesai</Badge>
      case 'ditolak': return <Badge variant="ditolak">Ditolak</Badge>
      default: return <Badge variant="default">{status}</Badge>
    }
  }

  // Format date readable
  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  // Helper to get Dashboard Link
  const getDashboardLink = () => {
    if (!user) return '/auth/login'
    if (userRole === 1) return '/dashboard/superadmin'
    if (userRole === 2) return '/dashboard/admin'
    return '/dashboard/masyarakat'
  }

  const handleSearchChange = (val: string) => {
    setSearchQuery(val)
    setCurrentPage(1)
    if (val.trim() !== '') {
      setShowAllReports(true)
    }
  }

  // Filtered reports by search query
  const filteredReports = reports.filter(report => {
    const query = searchQuery.toLowerCase()
    return (
      report.judul.toLowerCase().includes(query) ||
      report.deskripsi.toLowerCase().includes(query) ||
      report.lokasi.toLowerCase().includes(query) ||
      (report.profiles?.nama_lengkap || '').toLowerCase().includes(query)
    )
  })

  const ITEMS_PER_PAGE = 6
  const totalPages = Math.ceil(filteredReports.length / ITEMS_PER_PAGE)
  const displayedReports = showAllReports 
    ? filteredReports.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE)
    : filteredReports.slice(0, 3)

  return (
    <div className="flex flex-col min-h-screen">
      {/* Navbar */}
      <header className="sticky top-0 z-40 w-full border-b border-border bg-background/95 backdrop-blur-xs">
        <div className="container mx-auto px-4 md:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link href="/" className="flex flex-col">
              <span className="text-xl font-bold tracking-tight text-primary">
                LAPOR<span className="text-foreground">.ID</span>
              </span>
              <span className="text-[10px] text-muted-foreground -mt-1 hidden sm:inline">
                Layanan Aspirasi & Pengaduan Masyarakat
              </span>
            </Link>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            <Link href="#beranda" className="hover:text-primary transition-colors">Beranda</Link>
            <Link href="#tentang" className="hover:text-primary transition-colors">Tentang</Link>
            <Link href="#statistik" className="hover:text-primary transition-colors">Statistik</Link>
            <Link href="#kontak" className="hover:text-primary transition-colors">Kontak</Link>
          </nav>

          <div className="flex items-center gap-4">
            <ThemeToggle />

            {user ? (
              <div className="flex items-center gap-3">
                <Link href={getDashboardLink()}>
                  <Button size="sm">Dashboard</Button>
                </Link>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link href="/auth/login" className="hidden sm:inline">
                  <Button variant="ghost" size="sm">Masuk</Button>
                </Link>
                <Link href="/auth/register">
                  <Button size="sm" className="bg-primary text-white hover:bg-primary/95">
                    Buat Laporan
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section
          id="beranda"
          className="relative bg-linear-to-b from-red-700 to-red-900 dark:from-red-950 dark:to-zinc-950 text-white py-20 lg:py-28 overflow-hidden"
        >
          {/* Background Decorative Circles */}
          <div className="absolute top-0 right-0 w-96 h-96 bg-white/5 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-96 h-96 bg-black/10 rounded-full blur-3xl pointer-events-none" />

          <div className="container mx-auto px-4 md:px-8 grid lg:grid-cols-12 gap-12 items-center">
            {/* Hero Left */}
            <div className="lg:col-span-7 space-y-6 text-left" data-aos="fade-up" data-aos-duration="1000">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-white text-xs border border-white/20">
                <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
                Platform Pengaduan Nasional Modern
              </div>
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight">
                Suarakan <br />
                <span className="text-red-200">Keluhanmu</span>
              </h1>
              <p className="text-lg text-red-50/90 max-w-xl leading-relaxed">
                Platform pengaduan masyarakat modern untuk menyampaikan aspirasi, laporan, dan keluhan kepada instansi pemerintah secara cepat, aman, dan transparan.
              </p>
              <div className="flex flex-wrap gap-4 pt-2">
                <Link href={user ? getDashboardLink() : "/auth/register"}>
                  <Button size="lg" variant="primary" className="font-bold">
                    Buat Pengaduan
                  </Button>
                </Link>
                <Link href="#laporan-terbaru">
                  <Button size="lg" variant="outline" className="border-white/40 text-white hover:bg-white hover:text-slate-800 backdrop-blur-xs font-semibold">
                    Lihat Status
                  </Button>
                </Link>
              </div>
            </div>

            {/* Hero Right: Live Glassmorphic Monitoring Widget */}
            <div className="lg:col-span-5" data-aos="fade-left" data-aos-duration="1000" data-aos-delay="200">
              <div className="glass rounded-2xl p-6 shadow-2xl relative overflow-hidden text-white">
                <div className="flex items-center justify-between pb-4 mb-6 border-b border-white/10">
                  <div>
                    <h3 className="font-bold text-lg">Dashboard Monitoring</h3>
                    <p className="text-xs text-white/70">Statistik laporan realtime</p>
                  </div>
                  <span className="flex h-2.5 w-2.5 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* Total Card */}
                  <div className="bg-white/5 border border-white/10 rounded-xl p-4 flex items-center gap-3">
                    <div className="p-2.5 rounded-lg bg-red-500/20 text-red-200">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-2xl font-extrabold">{stats.total ?? 0}</p>
                      <p className="text-xs text-white/70">Total Laporan</p>
                    </div>
                  </div>

                  {/* Process Card */}
                  <div className="bg-white/5 border border-white/10 rounded-xl p-4 flex items-center gap-3">
                    <div className="p-2.5 rounded-lg bg-amber-500/20 text-amber-200">
                      <Clock className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-2xl font-extrabold">{stats.diproses ?? 0}</p>
                      <p className="text-xs text-white/70">Diproses</p>
                    </div>
                  </div>

                  {/* Selesai Card */}
                  <div className="bg-white/5 border border-white/10 rounded-xl p-4 flex items-center gap-3">
                    <div className="p-2.5 rounded-lg bg-emerald-500/20 text-emerald-200">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-2xl font-extrabold">{stats.selesai ?? 0}</p>
                      <p className="text-xs text-white/70">Selesai</p>
                    </div>
                  </div>

                  {/* Ditolak Card */}
                  <div className="bg-white/5 border border-white/10 rounded-xl p-4 flex items-center gap-3">
                    <div className="p-2.5 rounded-lg bg-red-500/20 text-red-200">
                      <XCircle className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-2xl font-extrabold">{stats.ditolak ?? 0}</p>
                      <p className="text-xs text-white/70">Ditolak</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Tentang Section */}
        <section id="tentang" className="py-20 bg-muted/30">
          <div className="container mx-auto px-4 md:px-8">
            <div className="text-center max-w-2xl mx-auto space-y-3 mb-16" data-aos="fade-up">
              <h2 className="text-3xl font-extrabold tracking-tight">Bagaimana Lapor.id Bekerja?</h2>
              <p className="text-muted-foreground">3 langkah mudah menyampaikan pengaduan Anda sampai selesai diproses.</p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {/* Step 1 */}
              <Card className="border-none bg-background card-hover-effect shadow-sm" data-aos="fade-up" data-aos-delay="100">
                <CardContent className="pt-6 text-center space-y-4">
                  <div className="mx-auto w-12 h-12 rounded-xl bg-red-100 dark:bg-red-950/30 text-primary flex items-center justify-center font-bold text-lg">
                    1
                  </div>
                  <h3 className="font-bold text-lg">Tulis Laporan</h3>
                  <p className="text-sm text-muted-foreground">
                    Laporkan keluhan, aspirasi, atau pengaduan Anda dengan melengkapi formulir laporan beserta foto bukti yang valid.
                  </p>
                </CardContent>
              </Card>

              {/* Step 2 */}
              <Card className="border-none bg-background card-hover-effect shadow-sm" data-aos="fade-up" data-aos-delay="200">
                <CardContent className="pt-6 text-center space-y-4">
                  <div className="mx-auto w-12 h-12 rounded-xl bg-red-100 dark:bg-red-950/30 text-primary flex items-center justify-center font-bold text-lg">
                    2
                  </div>
                  <h3 className="font-bold text-lg">Tindak Lanjut</h3>
                  <p className="text-sm text-muted-foreground">
                    Laporan Anda akan ditinjau oleh Admin, diverifikasi keasliannya, dan langsung diteruskan ke instansi berwenang untuk diproses.
                  </p>
                </CardContent>
              </Card>

              {/* Step 3 */}
              <Card className="border-none bg-background card-hover-effect shadow-sm" data-aos="fade-up" data-aos-delay="300">
                <CardContent className="pt-6 text-center space-y-4">
                  <div className="mx-auto w-12 h-12 rounded-xl bg-red-100 dark:bg-red-950/30 text-primary flex items-center justify-center font-bold text-lg">
                    3
                  </div>
                  <h3 className="font-bold text-lg">Selesai</h3>
                  <p className="text-sm text-muted-foreground">
                    Instansi terkait akan memberikan tanggapan/solusi, dan status pengaduan Anda akan diperbarui secara terbuka di sistem.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* Live Stats Section */}
        <section id="statistik" className="py-20">
          <div className="container mx-auto px-4 md:px-8">
            <div className="text-center max-w-2xl mx-auto space-y-3 mb-16" data-aos="fade-up">
              <h2 className="text-3xl font-extrabold tracking-tight">Statistik Laporan</h2>
              <p className="text-muted-foreground">Data statistik pengaduan masyarakat secara terbuka.</p>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
              {/* Stat 1 */}
              <div className="bg-card border border-border rounded-xl p-6 text-center card-hover-effect shadow-sm" data-aos="zoom-in" data-aos-delay="100">
                <div className="w-12 h-12 rounded-full bg-red-500/10 text-primary flex items-center justify-center mx-auto mb-4">
                  <FileText className="w-6 h-6" />
                </div>
                <h4 className="text-3xl font-extrabold text-foreground">{stats.total ?? 0}</h4>
                <p className="text-sm text-muted-foreground mt-1">Total Laporan</p>
              </div>

              {/* Stat 2 */}
              <div className="bg-card border border-border rounded-xl p-6 text-center card-hover-effect shadow-sm" data-aos="zoom-in" data-aos-delay="200">
                <div className="w-12 h-12 rounded-full bg-amber-500/10 text-amber-600 flex items-center justify-center mx-auto mb-4">
                  <Clock className="w-6 h-6" />
                </div>
                <h4 className="text-3xl font-extrabold text-foreground">{stats.diproses ?? 0}</h4>
                <p className="text-sm text-muted-foreground mt-1">Diproses</p>
              </div>

              {/* Stat 3 */}
              <div className="bg-card border border-border rounded-xl p-6 text-center card-hover-effect shadow-sm" data-aos="zoom-in" data-aos-delay="300">
                <div className="w-12 h-12 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="text-3xl font-extrabold text-foreground">{stats.selesai ?? 0}</h4>
                <p className="text-sm text-muted-foreground mt-1">Selesai</p>
              </div>

              {/* Stat 4 */}
              <div className="bg-card border border-border rounded-xl p-6 text-center card-hover-effect shadow-sm" data-aos="zoom-in" data-aos-delay="400">
                <div className="w-12 h-12 rounded-full bg-red-500/10 text-red-600 flex items-center justify-center mx-auto mb-4">
                  <XCircle className="w-6 h-6" />
                </div>
                <h4 className="text-3xl font-extrabold text-foreground">{stats.ditolak ?? 0}</h4>
                <p className="text-sm text-muted-foreground mt-1">Ditolak</p>
              </div>
            </div>
          </div>
        </section>

        {/* Laporan Terbaru Section */}
        <section id="laporan-terbaru" className="py-20 bg-muted/20">
          <div className="container mx-auto px-4 md:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8" data-aos="fade-up">
              <div>
                <h2 className="text-3xl font-extrabold tracking-tight">Laporan Terbaru</h2>
                <p className="text-muted-foreground mt-1">Daftar laporan pengaduan masyarakat yang masuk ke sistem.</p>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
                {/* Search Bar */}
                <div className="relative w-full sm:w-64 md:w-80">
                  <input
                    type="text"
                    placeholder="Cari laporan..."
                    value={searchQuery}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-border bg-background text-foreground focus:outline-hidden focus:ring-2 focus:ring-primary/50"
                  />
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-muted-foreground">
                    <Search className="w-3.5 h-3.5" />
                  </span>
                </div>
                {/* View Toggle Button */}
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="hidden sm:inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  onClick={() => {
                    setShowAllReports(!showAllReports)
                    setCurrentPage(1)
                  }}
                >
                  {showAllReports ? 'Tampilkan Lebih Sedikit' : 'Lihat Semua'}
                  <ChevronRight className={`w-4 h-4 transition-transform duration-200 ${showAllReports ? 'rotate-90' : ''}`} />
                </Button>
              </div>
            </div>

            {displayedReports.length === 0 ? (
              <div className="text-center py-12 bg-background rounded-xl border border-border shadow-xs w-full" data-aos="fade-up">
                <p className="text-sm text-muted-foreground">Tidak ada laporan yang ditemukan.</p>
              </div>
            ) : (
              <div className="grid md:grid-cols-3 gap-8">
                {displayedReports.map((report, idx) => (
                <Card key={report.id} className="group overflow-hidden flex flex-col justify-between bg-background border border-border card-hover-effect" data-aos="fade-up" data-aos-delay={idx * 150}>
                  <div>
                    {/* Top Image (Photo or Red Gradient Placeholder) */}
                    {report.foto_pengaduan && report.foto_pengaduan.length > 0 ? (
                      <div className="h-44 w-full relative overflow-hidden border-b border-border">
                        <img
                          src={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/foto-laporan/${report.foto_pengaduan[0].path_foto}`}
                          alt={report.judul}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute top-4 left-4">
                          {getStatusBadge(report.status)}
                        </div>
                        <div className="absolute bottom-4 right-4 bg-black/50 backdrop-blur-xs px-2.5 py-1 rounded-md text-[10px] text-white font-semibold">
                          {formatDate(report.created_at)}
                        </div>
                      </div>
                    ) : (
                      <div className="h-44 w-full bg-linear-to-r from-red-600 to-red-800 dark:from-red-800 dark:to-red-950 relative flex items-center justify-center text-white/20 border-b border-border">
                        <FileText className="w-16 h-16 stroke-1" />
                        <div className="absolute top-4 left-4">
                          {getStatusBadge(report.status)}
                        </div>
                        <div className="absolute bottom-4 right-4 bg-black/45 backdrop-blur-xs px-2.5 py-1 rounded-md text-[10px] text-white font-semibold">
                          {formatDate(report.created_at)}
                        </div>
                      </div>
                    )}

                    <div className="p-5 space-y-3">
                      <h3 className="font-bold text-lg line-clamp-1 text-foreground" title={report.judul}>
                        {report.judul}
                      </h3>
                      <p className="text-sm text-muted-foreground line-clamp-3">
                        {report.deskripsi}
                      </p>
                    </div>
                  </div>

                  <div className="p-5 pt-0 border-t border-border mt-auto space-y-4">
                    <div className="flex flex-col gap-2 text-xs text-muted-foreground pt-3">
                      <div className="flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-primary" />
                        <span>Pelapor: <strong>{report.profiles?.nama_lengkap || 'Anonim'}</strong></span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-primary" />
                        <span>Lokasi: {report.lokasi}</span>
                      </div>
                    </div>

                    <Button
                      variant="secondary"
                      className="w-full text-xs font-semibold cursor-pointer group-hover:bg-primary group-hover:text-primary-foreground group-hover:shadow-md hover:bg-primary/90! hover:text-primary-foreground! transition-all duration-300"
                      onClick={() => handleOpenDetail(report)}
                    >
                      Detail Laporan
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
            )}

            {/* Pagination Controls */}
            {showAllReports && totalPages > 1 && (
              <div className="flex justify-center items-center gap-2 mt-8" data-aos="fade-up">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  className="cursor-pointer"
                >
                  Sebelumnya
                </Button>
                <span className="text-xs text-muted-foreground font-semibold px-2">
                  Halaman {currentPage} dari {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  className="cursor-pointer"
                >
                  Selanjutnya
                </Button>
              </div>
            )}

            <div className="text-center sm:hidden mt-8">
              <Button
                variant="outline"
                className="w-full"
                onClick={() => setShowAllReports(!showAllReports)}
              >
                {showAllReports ? 'Tampilkan Lebih Sedikit' : 'Lihat Semua Laporan'}
              </Button>
            </div>
          </div>
        </section>

        {/* CTA Banner */}
        <section className="py-16 bg-primary text-primary-foreground text-center overflow-hidden">
          <div className="container mx-auto px-4 md:px-8 max-w-3xl space-y-6" data-aos="zoom-in" data-aos-duration="1000">
            <Shield className="w-12 h-12 mx-auto stroke-1" />
            <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight">Kerahasiaan Anda Dijamin Aman</h2>
            <p className="text-lg text-primary-foreground/90 leading-relaxed">
              Semua laporan dilindungi oleh sistem keamanan berbasis Row Level Security (RLS). Hanya Anda dan admin berwenang yang dapat melihat detail laporan Anda.
            </p>
            <div className="pt-2">
              <Link href={user ? getDashboardLink() : "/auth/register"}>
                <Button size="lg" variant="white" className="font-bold shadow-lg">
                  Mulai Melapor Sekarang <ArrowRight className="w-5 h-5 ml-1.5" />
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer id="kontak" className="bg-zinc-950 text-zinc-400 py-12 border-t border-zinc-900">
        <div className="container mx-auto px-4 md:px-8 grid md:grid-cols-4 gap-8">
          <div className="space-y-4">
            <span className="text-lg font-bold text-white tracking-tight">
              LAPOR<span className="text-primary">.ID</span>
            </span>
            <p className="text-sm">
              Platform layanan aspirasi dan pengaduan online masyarakat berintegritas.
            </p>
          </div>
          <div>
            <h4 className="text-white font-semibold text-sm mb-4">Navigasi</h4>
            <ul className="space-y-2 text-sm">
              <li><Link href="#beranda" className="hover:text-white transition-colors">Beranda</Link></li>
              <li><Link href="#tentang" className="hover:text-white transition-colors">Tentang</Link></li>
              <li><Link href="#statistik" className="hover:text-white transition-colors">Statistik</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-white font-semibold text-sm mb-4">Kebijakan</h4>
            <ul className="space-y-2 text-sm">
              <li><Link href="#" className="hover:text-white transition-colors">Kebijakan Privasi</Link></li>
              <li><Link href="#" className="hover:text-white transition-colors">Syarat & Ketentuan</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-white font-semibold text-sm mb-4">Kontak Kami</h4>
            <p className="text-sm">
              Email: support@lapor.id<br />
              Telepon: (021) 1234-5678<br />
              Jakarta, Indonesia
            </p>
          </div>
        </div>
        <div className="container mx-auto px-4 md:px-8 border-t border-zinc-900 mt-8 pt-6 text-center text-xs">
          &copy; {new Date().getFullYear()} LAPOR.ID. Hak Cipta Dilindungi.
        </div>
      </footer>

      {/* Report Detail Modal */}
      {selectedReport && (
        <Modal
          isOpen={isDetailOpen}
          onClose={() => setIsDetailOpen(false)}
          title="Detail Pengaduan"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              {getStatusBadge(selectedReport.status)}
              <span className="text-xs text-muted-foreground">{formatDate(selectedReport.created_at)}</span>
            </div>

            <div>
              <h3 className="text-lg font-bold text-foreground">{selectedReport.judul}</h3>
              <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                <MapPin className="w-3.5 h-3.5 text-primary" />
                <span>{selectedReport.lokasi}</span>
              </div>
            </div>

            {selectedReport.foto_pengaduan && selectedReport.foto_pengaduan.length > 0 ? (
              <div className="rounded-lg overflow-hidden border border-border">
                <img
                  src={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/foto-laporan/${selectedReport.foto_pengaduan[0].path_foto}`}
                  alt={selectedReport.judul}
                  className="w-full object-cover max-h-64"
                />
              </div>
            ) : (
              <div className="h-40 w-full rounded-lg bg-linear-to-r from-red-600/10 to-red-800/10 border border-red-500/20 flex items-center justify-center text-primary/40 text-sm">
                Tidak ada foto bukti terlampir
              </div>
            )}

            <div className="space-y-1">
              <h4 className="text-sm font-semibold text-foreground">Deskripsi Laporan:</h4>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
                {selectedReport.deskripsi}
              </p>
            </div>

            <div className="space-y-1 pt-2 border-t border-border">
              <h4 className="text-xs font-semibold text-foreground">Pelapor:</h4>
              <p className="text-xs text-muted-foreground">
                {selectedReport.profiles?.nama_lengkap || 'Anonim'}
              </p>
            </div>

            {/* History Section */}
            <div className="space-y-3 pt-3 border-t border-border text-left">
              <h4 className="text-sm font-bold text-foreground">Histori Tindak Lanjut:</h4>
              {loadingHistory ? (
                <div className="text-xs text-muted-foreground py-2 flex items-center gap-1.5 justify-center sm:justify-start">
                  <span className="animate-spin h-3.5 w-3.5 border-2 border-primary border-t-transparent rounded-full" />
                  Memuat histori...
                </div>
              ) : reportHistory.length === 0 ? (
                <p className="text-xs text-muted-foreground italic py-1">Belum ada histori tindak lanjut untuk laporan ini.</p>
              ) : (
                <div className="relative pl-4 border-l border-border space-y-4 py-1">
                  {reportHistory.map((history) => (
                    <div key={history.id} className="relative space-y-1">
                      {/* Timeline dot */}
                      <span className="absolute left-[-21px] top-1.5 w-2.5 h-2.5 rounded-full border border-background bg-primary" />
                      <div className="flex items-center gap-2">
                        {getStatusBadge(history.status)}
                        <span className="text-[10px] text-muted-foreground">
                          {formatDate(history.created_at)}
                        </span>
                      </div>
                      {history.catatan && (
                        <p className="text-xs text-muted-foreground bg-muted/40 p-2 rounded-md border border-border/10">
                          {history.catatan}
                        </p>
                      )}
                      {history.nama_petugas && (
                        <p className="text-[10px] text-muted-foreground/80 italic">
                          Oleh: {history.nama_petugas}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-border">
              <Button onClick={() => setIsDetailOpen(false)} variant="outline" size="sm">
                Tutup
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

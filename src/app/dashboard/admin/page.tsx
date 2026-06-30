'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { Card, CardContent } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import Modal from '@/components/ui/Modal'
import ThemeToggle from '@/components/ui/ThemeToggle'
import NotificationBell from '@/components/ui/NotificationBell'
import { useToast } from '@/components/ui/Toast'
import {
  Search,
  MapPin,
  Calendar,
  Trash2,
  LogOut,
  Loader2,
  FileText,
  AlertCircle,
  Clock,
  CheckCircle,
  HelpCircle,
  MessageSquare,
  RefreshCw,
  User,
  ShieldAlert,
  Download
} from 'lucide-react'

// Define interfaces
interface Pengaduan {
  id: string
  judul: string
  deskripsi: string
  lokasi: string
  status: string
  created_at: string
  user_id: string
  profiles?: {
    nama_lengkap: string
    no_telepon: string
  }
  foto_pengaduan?: {
    path_foto: string
  }[]
  histori_status?: {
    id: number
    status: string
    catatan: string
    created_at: string
    profiles?: {
      nama_lengkap: string
    }
  }[]
}

export default function AdminDashboard() {
  const router = useRouter()
  const supabase = createClient()
  const { showToast } = useToast()
  const [user, setUser] = useState<any>(null)
  const [profile, setProfile] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  // Report Data
  const [reports, setReports] = useState<Pengaduan[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('semua')

  // Modals States
  const [isStatusOpen, setIsStatusOpen] = useState(false)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)

  // Selected Data
  const [selectedReport, setSelectedReport] = useState<Pengaduan | null>(null)
  const [reportToDelete, setReportToDelete] = useState<string | null>(null)

  // Form States (Change Status)
  const [statusToChange, setStatusToChange] = useState('')
  const [catatan, setCatatan] = useState('')
  const [formLoading, setFormLoading] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  useEffect(() => {
    const getSession = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        router.push('/auth/login')
        return
      }
      setUser(session.user)

      // Fetch Profile to verify role
      const { data: prof } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single()

      if (!prof || (prof.role_id !== 1 && prof.role_id !== 2)) {
        router.push('/')
        return
      }
      setProfile(prof)

      // Fetch all reports
      await fetchAllReports()
      setLoading(false)
    }

    getSession()
  }, [])

  const fetchAllReports = async () => {
    try {
      const { data, error } = await supabase
        .from('pengaduan')
        .select(`
          id,
          judul,
          deskripsi,
          lokasi,
          status,
          created_at,
          user_id,
          profiles ( nama_lengkap, no_telepon ),
          foto_pengaduan ( path_foto ),
          histori_status (
            id,
            status,
            catatan,
            created_at,
            profiles ( nama_lengkap )
          )
        `)
        .is('deleted_at', null)
        .order('created_at', { ascending: false })

      if (error) throw error

      const formatted: Pengaduan[] = (data || []).map((item: any) => ({
        ...item,
        profiles: Array.isArray(item.profiles)
          ? item.profiles[0]
          : item.profiles,
        histori_status: (item.histori_status || []).map((h: any) => ({
          ...h,
          profiles: Array.isArray(h.profiles) ? h.profiles[0] : h.profiles
        }))
      }))
      setReports(formatted)
    } catch (err) {
      console.error('Error fetching admin reports:', err)
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/')
    router.refresh()
  }

  // Update Status Handler
  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedReport) return
    setFormLoading(true)
    setFormError(null)

    try {
      // 1. Update report status in DB
      const { error: updateError } = await supabase
        .from('pengaduan')
        .update({
          status: statusToChange,
          updated_at: new Date().toISOString()
        })
        .eq('id', selectedReport.id)

      if (updateError) throw updateError

      // 2. Insert into histori_status
      const { error: historyError } = await supabase
        .from('histori_status')
        .insert({
          pengaduan_id: selectedReport.id,
          status: statusToChange,
          diubah_oleh: user.id,
          catatan: catatan || 'Status diubah oleh petugas admin.'
        })

      if (historyError) throw historyError

      // 3. Log Activity
      await supabase.from('log_aktivitas').insert({
        user_id: user.id,
        aksi: 'Ubah Status Laporan',
        keterangan: `Laporan ID: ${selectedReport.id} status diubah menjadi "${statusToChange}". Catatan: "${catatan}"`
      })

      // Reset & Refresh
      setIsStatusOpen(false)
      setSelectedReport(null)
      setCatatan('')
      await fetchAllReports()
      showToast('Status laporan berhasil diperbarui.', 'success')
    } catch (err: any) {
      setFormError(err.message || 'Terjadi kesalahan saat memperbarui status.')
      showToast(err.message || 'Gagal memperbarui status laporan.', 'error')
    } finally {
      setFormLoading(false)
    }
  }

  // Delete Report Handler (Spam/Soft Delete)
  const handleDeleteReport = async () => {
    if (!reportToDelete) return
    setFormLoading(true)

    try {
      const { error: deleteError } = await supabase
        .from('pengaduan')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', reportToDelete)

      if (deleteError) throw deleteError

      // Log Activity
      await supabase.from('log_aktivitas').insert({
        user_id: user.id,
        aksi: 'Hapus Laporan Spam',
        keterangan: `Laporan spam di-soft-delete dengan ID: ${reportToDelete}`
      })

      setIsDeleteOpen(false)
      setReportToDelete(null)
      await fetchAllReports()
      showToast('Laporan spam berhasil dihapus.', 'success')
    } catch (err: any) {
      console.error('Error soft-deleting report:', err)
      showToast(err.message || 'Terjadi kesalahan saat menghapus laporan.', 'error')
    } finally {
      setFormLoading(false)
    }
  }

  const openStatusModal = (report: Pengaduan) => {
    setSelectedReport(report)
    setStatusToChange(report.status)
    setCatatan('')
    setIsStatusOpen(true)
  }

  const openDetailModal = (report: Pengaduan) => {
    setSelectedReport(report)
    setIsDetailOpen(true)
  }

  const openDeleteModal = (reportId: string) => {
    setReportToDelete(reportId)
    setIsDeleteOpen(true)
  }

  // Filter & Search Logic
  const filteredReports = reports.filter((report) => {
    const reporterName = report.profiles?.nama_lengkap || 'anonim'
    const matchesSearch =
      report.judul.toLowerCase().includes(searchQuery.toLowerCase()) ||
      report.deskripsi.toLowerCase().includes(searchQuery.toLowerCase()) ||
      reporterName.toLowerCase().includes(searchQuery.toLowerCase())

    if (statusFilter === 'semua') return matchesSearch
    return report.status === statusFilter && matchesSearch
  })

  // Statistics counters
  const totalReports = reports.length
  const pendingCount = reports.filter(r => r.status === 'pending').length
  const diprosesCount = reports.filter(r => r.status === 'diproses').length
  const selesaiCount = reports.filter(r => r.status === 'selesai').length
  const ditolakCount = reports.filter(r => r.status === 'ditolak').length

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending': return <Badge variant="pending">Pending</Badge>
      case 'diproses': return <Badge variant="diproses">Diproses</Badge>
      case 'selesai': return <Badge variant="selesai">Selesai</Badge>
      case 'ditolak': return <Badge variant="ditolak">Ditolak</Badge>
      default: return <Badge variant="default">{status}</Badge>
    }
  }

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground font-semibold">Memuat dashboard petugas...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-muted/20 pb-12">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 w-full border-b border-border bg-background/95 backdrop-blur-xs">
        <div className="container mx-auto px-4 md:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl font-bold tracking-tight text-primary">
              LAPOR<span className="text-foreground">.ID</span>
            </span>
            <span className="h-4 w-px bg-border mx-2" />
            <span className="text-xs font-semibold text-muted-foreground bg-muted px-2.5 py-1 rounded-md flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-primary" />
              Dashboard Admin
            </span>
          </div>

          <div className="flex items-center gap-4">
            <NotificationBell />
            <ThemeToggle />
            <div className="flex items-center gap-3">
              <span className="text-sm font-semibold text-foreground hidden sm:inline">
                {profile?.nama_lengkap} (Admin)
              </span>
              <Button onClick={handleLogout} variant="outline" size="sm" className="gap-1.5 cursor-pointer">
                <LogOut className="w-4 h-4" /> <span className="hidden sm:inline">Keluar</span>
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 md:px-8 pt-8 space-y-8">
        {/* Header section with refresh button */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">Monitoring Pengaduan</h1>
            <p className="text-muted-foreground text-sm mt-1">Kelola dan tindak lanjuti setiap aspirasi dan laporan masyarakat.</p>
          </div>
          <Button variant="outline" size="sm" onClick={fetchAllReports} className="cursor-pointer gap-1.5">
            <RefreshCw className="w-4 h-4" /> Segarkan
          </Button>
        </div>

        {/* System Stats Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <Card className="border-border shadow-xs bg-background p-4 flex items-center gap-3">
            <div className="p-3 rounded-lg bg-primary/10 text-primary shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-extrabold text-foreground">{totalReports}</p>
              <p className="text-[10px] text-muted-foreground font-semibold">Total Laporan</p>
            </div>
          </Card>

          <Card className="border-border shadow-xs bg-background p-4 flex items-center gap-3">
            <div className="p-3 rounded-lg bg-yellow-500/10 text-yellow-600 shrink-0">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-extrabold text-foreground">{pendingCount}</p>
              <p className="text-[10px] text-muted-foreground font-semibold">Status Pending</p>
            </div>
          </Card>

          <Card className="border-border shadow-xs bg-background p-4 flex items-center gap-3">
            <div className="p-3 rounded-lg bg-blue-500/10 text-blue-600 shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-extrabold text-foreground">{diprosesCount}</p>
              <p className="text-[10px] text-muted-foreground font-semibold">Sedang Diproses</p>
            </div>
          </Card>

          <Card className="border-border shadow-xs bg-background p-4 flex items-center gap-3">
            <div className="p-3 rounded-lg bg-emerald-500/10 text-emerald-600 shrink-0">
              <CheckCircle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-extrabold text-foreground">{selesaiCount}</p>
              <p className="text-[10px] text-muted-foreground font-semibold">Selesai</p>
            </div>
          </Card>

          <Card className="border-border shadow-xs bg-background p-4 flex items-center gap-3">
            <div className="p-3 rounded-lg bg-red-500/10 text-red-600 shrink-0">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-extrabold text-foreground">{ditolakCount}</p>
              <p className="text-[10px] text-muted-foreground font-semibold">Ditolak</p>
            </div>
          </Card>
        </div>

        {/* Filter and Table List */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            {/* Filter Tabs */}
            <div className="flex flex-wrap gap-1 bg-muted p-1 rounded-lg w-full sm:w-auto">
              {['semua', 'pending', 'diproses', 'selesai', 'ditolak'].map((status) => (
                <button
                  key={status}
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize transition-all cursor-pointer ${statusFilter === status
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                    }`}
                >
                  {status}
                </button>
              ))}
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Cari judul, isi, atau nama pelapor..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 border-border bg-background"
              />
            </div>
          </div>

          {/* Reports Table/Grid */}
          {filteredReports.length > 0 ? (
            <>
              {/* Desktop View (Table) */}
              <div className="hidden md:block border border-border bg-background rounded-xl overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-muted/50 border-b border-border text-muted-foreground font-bold uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="px-6 py-4">Pelapor & Tanggal</th>
                        <th className="px-6 py-4">Detail Pengaduan</th>
                        <th className="px-6 py-4">Lokasi</th>
                        <th className="px-6 py-4 text-center">Status</th>
                        <th className="px-6 py-4 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredReports.map((report) => (
                        <tr key={report.id} className="hover:bg-muted/10 transition-colors">
                          <td className="px-6 py-4 whitespace-nowrap space-y-1">
                            <div className="font-bold flex items-center gap-1 text-foreground">
                              <User className="w-3.5 h-3.5 text-primary" /> {report.profiles?.nama_lengkap || 'Anonim'}
                            </div>
                            <div className="text-[10px] text-muted-foreground flex items-center gap-1">
                              <Calendar className="w-3 h-3" /> {new Date(report.created_at).toLocaleDateString('id-ID')}
                            </div>
                          </td>
                          <td className="px-6 py-4 max-w-xs sm:max-w-md">
                            <div className="font-bold text-foreground truncate">{report.judul}</div>
                            <div className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{report.deskripsi}</div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-muted-foreground">
                            <div className="flex items-center gap-1 text-xs">
                              <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                              <span className="truncate max-w-[150px]">{report.lokasi}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-center whitespace-nowrap">
                            {getStatusBadge(report.status)}
                          </td>
                          <td className="px-6 py-4 text-right whitespace-nowrap space-x-1">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openDetailModal(report)}
                              className="text-xs cursor-pointer"
                            >
                              Detail
                            </Button>
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => openStatusModal(report)}
                              className="text-xs cursor-pointer"
                            >
                              Tindak Lanjut
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openDeleteModal(report.id)}
                              className="px-2 text-xs border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                              title="Hapus laporan sebagai spam"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile View (Cards) */}
              <div className="md:hidden space-y-4">
                {filteredReports.map((report) => (
                  <Card key={report.id} className="p-4 bg-background border border-border shadow-xs space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1 text-xs font-bold text-foreground">
                        <User className="w-3.5 h-3.5 text-primary" /> {report.profiles?.nama_lengkap || 'Anonim'}
                      </div>
                      <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> {new Date(report.created_at).toLocaleDateString('id-ID')}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h4 className="font-bold text-sm text-foreground line-clamp-1">{report.judul}</h4>
                      <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">{report.deskripsi}</p>
                    </div>

                    <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                      <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                      <span className="truncate">{report.lokasi}</span>
                    </div>

                    <div className="flex items-center justify-between pt-2.5 border-t border-border/60">
                      {getStatusBadge(report.status)}
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openDetailModal(report)}
                          className="text-xs px-2.5 py-1"
                        >
                          Detail
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => openStatusModal(report)}
                          className="text-xs px-2.5 py-1"
                        >
                          Tindak Lanjut
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openDeleteModal(report.id)}
                          className="p-1.5 border-red-200 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </>
          ) : (
            <div className="text-center py-16 bg-background rounded-xl border border-border border-dashed space-y-4">
              <FileText className="w-12 h-12 mx-auto text-muted-foreground/60 stroke-1" />
              <div className="space-y-1">
                <h3 className="font-bold text-lg">Tidak Ada Laporan Ditemukan</h3>
                <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                  Belum ada laporan pengaduan masuk atau tidak ada laporan yang cocok dengan kata kunci pencarian Anda.
                </p>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* CHANGE STATUS & RESPONSE MODAL */}
      {selectedReport && (
        <Modal
          isOpen={isStatusOpen}
          onClose={() => {
            setIsStatusOpen(false)
            setSelectedReport(null)
          }}
          title="Tindak Lanjut Pengaduan"
        >
          <form onSubmit={handleUpdateStatus} className="space-y-4">
            {formError && (
              <div className="flex items-center gap-2 p-3 text-xs rounded-lg bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="space-y-1 bg-muted/20 p-3 rounded-lg border border-border">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">Laporan:</span>
              <p className="text-sm font-bold text-foreground">{selectedReport.judul}</p>
              <p className="text-xs text-muted-foreground mt-1">Oleh: {selectedReport.profiles?.nama_lengkap || 'Anonim'}</p>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Pilih Status Baru</label>
              <select
                value={statusToChange}
                onChange={(e) => setStatusToChange(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-hidden focus:ring-2 focus:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
                required
                disabled={formLoading}
              >
                <option value="pending">Pending (Menunggu)</option>
                <option value="diproses">Diproses (Tindak Lanjut)</option>
                <option value="selesai">Selesai (Ditangani)</option>
                <option value="ditolak">Ditolak (Spam/Salah Alamat)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Catatan Tanggapan / Progress</label>
              <Textarea
                placeholder="Tuliskan alasan penolakan, progress perbaikan, atau solusi penyelesaian laporan..."
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                required
                rows={4}
                disabled={formLoading}
              />
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-border">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsStatusOpen(false)}
                disabled={formLoading}
              >
                Batal
              </Button>
              <Button type="submit" disabled={formLoading}>
                {formLoading ? 'Memproses...' : 'Simpan Tindak Lanjut'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* CONFIRM DELETE MODAL */}
      <Modal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        title="Hapus Laporan Spam / Tidak Valid"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-3 text-sm rounded-lg bg-red-500/10 text-red-600">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">Hapus laporan ini?</p>
              <p className="text-xs">Tindakan ini akan mengarsipkan/menyembunyikan laporan dari daftar pantauan karena dianggap sampah (spam) atau tidak valid.</p>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setIsDeleteOpen(false)}
              disabled={formLoading}
            >
              Batal
            </Button>
            <Button
              variant="danger"
              onClick={handleDeleteReport}
              disabled={formLoading}
            >
              {formLoading ? 'Menghapus...' : 'Ya, Hapus Laporan'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* DETAIL MODAL WITH FULL HISTORI STATUS TIMELINE */}
      {selectedReport && (
        <Modal
          isOpen={isDetailOpen}
          onClose={() => {
            setIsDetailOpen(false)
            setSelectedReport(null)
          }}
          title="Detail Pengaduan & Informasi Kontak"
        >
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              {getStatusBadge(selectedReport.status)}
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> {new Date(selectedReport.created_at).toLocaleString('id-ID')}
              </span>
            </div>

            <div>
              <h3 className="text-lg font-bold text-foreground leading-tight">{selectedReport.judul}</h3>
              <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                <span>{selectedReport.lokasi}</span>
              </div>
            </div>

            {/* Photo preview */}
            {selectedReport.foto_pengaduan && selectedReport.foto_pengaduan.length > 0 ? (
              <div className="rounded-lg overflow-hidden border border-border">
                <img
                  src={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/foto-laporan/${selectedReport.foto_pengaduan[0].path_foto}`}
                  alt={selectedReport.judul}
                  className="w-full object-cover max-h-60"
                />
              </div>
            ) : (
              <div className="h-32 w-full rounded-lg bg-muted/40 flex items-center justify-center text-muted-foreground text-xs font-semibold">
                Tidak ada foto bukti terlampir
              </div>
            )}

            {/* Reporter details */}
            <div className="bg-muted/30 p-3 rounded-lg border border-border space-y-2">
              <h4 className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-1"><User className="w-3 h-3 text-primary" /> Detail Pengirim:</h4>
              <div className="text-xs space-y-1 text-muted-foreground">
                <p>Nama Lengkap: <strong className="text-foreground">{selectedReport.profiles?.nama_lengkap}</strong></p>
                <p>No Telepon: <strong className="text-foreground">{selectedReport.profiles?.no_telepon || '-'}</strong></p>
              </div>
            </div>

            <div className="space-y-1.5 bg-muted/10 p-3 rounded-lg border border-border">
              <h4 className="text-xs font-bold text-foreground uppercase tracking-wider">Isi Laporan Pengaduan:</h4>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
                {selectedReport.deskripsi}
              </p>
            </div>

            {/* Timeline Histori */}
            <div className="space-y-3 pt-3 border-t border-border">
              <h4 className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-primary" /> Histori Tindak Lanjut Petugas:
              </h4>

              {selectedReport.histori_status && selectedReport.histori_status.length > 0 ? (
                <div className="relative border-l border-border pl-4 space-y-4 ml-2 pt-1">
                  {selectedReport.histori_status.map((history) => (
                    <div key={history.id} className="relative space-y-1">
                      <span className="absolute left-[-21px] top-1.5 w-2.5 h-2.5 rounded-full bg-primary border-2 border-background" />

                      <div className="flex items-center gap-2">
                        <span className="capitalize text-xs font-bold text-foreground">{getStatusBadge(history.status)}</span>
                        <span className="text-[10px] text-muted-foreground">
                          {new Date(history.created_at).toLocaleDateString('id-ID')}
                        </span>
                      </div>
                      {history.catatan && (
                        <p className="text-xs text-muted-foreground bg-muted/40 p-2 rounded-md border border-border/40 mt-1 whitespace-pre-wrap">
                          {history.catatan}
                        </p>
                      )}
                      <p className="text-[10px] text-muted-foreground/85 italic">
                        Diubah oleh: {history.profiles?.nama_lengkap || 'Petugas Admin'}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground italic pl-1">
                  Belum ada tindakan yang diambil.
                </p>
              )}
            </div>

            <div className="flex justify-end pt-3 border-t border-border">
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

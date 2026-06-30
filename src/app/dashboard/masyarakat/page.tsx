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
  Plus,
  Search,
  MapPin,
  Calendar,
  Edit3,
  Trash2,
  LogOut,
  Image as ImageIcon,
  Loader2,
  FileText,
  AlertCircle,
  Clock,
  CheckCircle,
  HelpCircle,
  MessageSquare
} from 'lucide-react'

// Define interfaces
interface Pengaduan {
  id: string
  judul: string
  deskripsi: string
  lokasi: string
  status: string
  created_at: string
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

export default function MasyarakatDashboard() {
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
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)

  // Selected Data
  const [selectedReport, setSelectedReport] = useState<Pengaduan | null>(null)
  const [reportToDelete, setReportToDelete] = useState<string | null>(null)

  // Form States (Create/Edit)
  const [judul, setJudul] = useState('')
  const [deskripsi, setDeskripsi] = useState('')
  const [lokasi, setLokasi] = useState('')
  const [fotoFile, setFotoFile] = useState<File | null>(null)
  const [formLoading, setFormLoading] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isDraggingEdit, setIsDraggingEdit] = useState(false)

  useEffect(() => {
    const getSession = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        router.push('/auth/login')
        return
      }
      setUser(session.user)

      // Fetch Profile
      const { data: prof } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single()
      setProfile(prof)

      // Fetch User's reports
      await fetchReports(session.user.id)
      setLoading(false)
    }

    getSession()
  }, [])

  const fetchReports = async (userId: string) => {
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
          foto_pengaduan ( path_foto ),
          histori_status (
            id,
            status,
            catatan,
            created_at,
            profiles ( nama_lengkap )
          )
        `)
        .eq('user_id', userId)
        .is('deleted_at', null)
        .order('created_at', { ascending: false })

      if (error) throw error

      const formattedReports: Pengaduan[] = (data || []).map((item: any) => ({
        ...item,
        foto_pengaduan: item.foto_pengaduan || [],
        histori_status: (item.histori_status || []).map((h: any) => ({
          ...h,
          profiles: Array.isArray(h.profiles) ? h.profiles[0] : h.profiles
        }))
      }))
      setReports(formattedReports)
    } catch (err) {
      console.error('Error fetching reports:', err)
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/')
    router.refresh()
  }

  // Drag & Drop Handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setFotoFile(e.dataTransfer.files[0])
    }
  }

  const handleDragOverEdit = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDraggingEdit(true)
  }

  const handleDragLeaveEdit = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDraggingEdit(false)
  }

  const handleDropEdit = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDraggingEdit(false)
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setFotoFile(e.dataTransfer.files[0])
    }
  }

  // File Upload Helper
  const uploadFoto = async (file: File, userUuid: string): Promise<string | null> => {
    try {
      const fileExt = file.name.split('.').pop()
      const fileName = `${userUuid}-${Date.now()}.${fileExt}`
      const filePath = `laporan/${fileName}`

      const { error: uploadError } = await supabase.storage
        .from('foto-laporan')
        .upload(filePath, file)

      if (uploadError) throw uploadError
      return filePath
    } catch (err) {
      console.error('Error uploading photo:', err)
      return null
    }
  }

  // Create Report Handler
  const handleCreateReport = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormLoading(true)
    setFormError(null)

    try {
      // 1. Insert report details
      const { data: newReport, error: insertError } = await supabase
        .from('pengaduan')
        .insert({
          user_id: user.id,
          judul,
          deskripsi,
          lokasi,
          status: 'pending'
        })
        .select()
        .single()

      if (insertError) throw insertError

      // 2. Upload photo if present
      if (fotoFile && newReport) {
        const photoPath = await uploadFoto(fotoFile, user.id)
        if (photoPath) {
          const { error: photoInsertError } = await supabase
            .from('foto_pengaduan')
            .insert({
              pengaduan_id: newReport.id,
              path_foto: photoPath
            })
          if (photoInsertError) console.error('Error linking photo:', photoInsertError)
        } else {
          throw new Error('Gagal mengunggah foto bukti.')
        }
      }

      // 3. Log Activity
      await supabase.from('log_aktivitas').insert({
        user_id: user.id,
        aksi: 'Membuat Laporan',
        keterangan: `Laporan baru dibuat: "${judul}"`
      })

      // Reset & Refresh
      setJudul('')
      setDeskripsi('')
      setLokasi('')
      setFotoFile(null)
      setIsCreateOpen(false)
      await fetchReports(user.id)
      showToast('Laporan pengaduan berhasil dibuat.', 'success')
    } catch (err: any) {
      setFormError(err.message || 'Terjadi kesalahan saat membuat laporan.')
      showToast(err.message || 'Terjadi kesalahan saat membuat laporan.', 'error')
    } finally {
      setFormLoading(false)
    }
  }

  // Edit Report Handler
  const handleEditReport = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedReport) return
    setFormLoading(true)
    setFormError(null)

    try {
      // 1. Update report
      const { error: updateError } = await supabase
        .from('pengaduan')
        .update({
          judul,
          deskripsi,
          lokasi,
          updated_at: new Date().toISOString()
        })
        .eq('id', selectedReport.id)
        .eq('status', 'pending') // Double check client permission matching RLS

      if (updateError) throw updateError

      // 2. Handle photo update if a new photo is selected
      if (fotoFile) {
        const photoPath = await uploadFoto(fotoFile, user.id)
        if (photoPath) {
          // Delete old photo references first if they exist
          await supabase.from('foto_pengaduan').delete().eq('pengaduan_id', selectedReport.id)
          // Insert new photo reference
          await supabase.from('foto_pengaduan').insert({
            pengaduan_id: selectedReport.id,
            path_foto: photoPath
          })
        }
      }

      // 3. Log Activity
      await supabase.from('log_aktivitas').insert({
        user_id: user.id,
        aksi: 'Mengedit Laporan',
        keterangan: `Laporan diedit: "${judul}"`
      })

      setIsEditOpen(false)
      setSelectedReport(null)
      setFotoFile(null)
      await fetchReports(user.id)
      showToast('Laporan pengaduan berhasil diperbarui.', 'success')
    } catch (err: any) {
      setFormError(err.message || 'Terjadi kesalahan saat memperbarui laporan.')
      showToast(err.message || 'Terjadi kesalahan saat memperbarui laporan.', 'error')
    } finally {
      setFormLoading(false)
    }
  }

  // Delete Report Handler
  const handleDeleteReport = async () => {
    if (!reportToDelete) return
    setFormLoading(true)

    try {
      // We will perform a Soft Delete using the deleted_at column
      const { error: deleteError } = await supabase
        .from('pengaduan')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', reportToDelete)
        .eq('status', 'pending')

      if (deleteError) throw deleteError

      // Log Activity
      await supabase.from('log_aktivitas').insert({
        user_id: user.id,
        aksi: 'Menghapus Laporan',
        keterangan: `Laporan di-soft-delete dengan ID: ${reportToDelete}`
      })

      setIsDeleteOpen(false)
      setReportToDelete(null)
      await fetchReports(user.id)
      showToast('Laporan pengaduan berhasil dihapus.', 'success')
    } catch (err: any) {
      console.error('Error deleting report:', err)
      showToast(err.message || 'Terjadi kesalahan saat menghapus laporan.', 'error')
    } finally {
      setFormLoading(false)
    }
  }

  const openEditModal = (report: Pengaduan) => {
    setSelectedReport(report)
    setJudul(report.judul)
    setDeskripsi(report.deskripsi)
    setLokasi(report.lokasi)
    setFotoFile(null)
    setIsEditOpen(true)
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
    const matchesSearch =
      report.judul.toLowerCase().includes(searchQuery.toLowerCase()) ||
      report.deskripsi.toLowerCase().includes(searchQuery.toLowerCase())

    if (statusFilter === 'semua') return matchesSearch
    return report.status === statusFilter && matchesSearch
  })

  // Count Statistics
  const totalOwn = reports.length
  const pendingOwn = reports.filter(r => r.status === 'pending').length
  const diprosesOwn = reports.filter(r => r.status === 'diproses').length
  const selesaiOwn = reports.filter(r => r.status === 'selesai').length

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
          <p className="text-sm text-muted-foreground font-semibold">Memuat dashboard Anda...</p>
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
            <span className="h-4 w-px bg-border mx-2 hidden sm:inline" />
            <span className="text-xs font-semibold text-muted-foreground hidden sm:inline bg-muted px-2.5 py-1 rounded-md">
              Dashboard Pelapor
            </span>
          </div>

          <div className="flex items-center gap-4">
            <NotificationBell />
            <ThemeToggle />
            <div className="flex items-center gap-3">
              <span className="text-sm font-semibold text-foreground hidden sm:inline">
                {profile?.nama_lengkap || 'Pengguna'}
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
        {/* Welcome Section */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">Halo, {profile?.nama_lengkap}!</h1>
            <p className="text-muted-foreground text-sm mt-1">Sampaikan keluhan Anda dengan bijak dan pantau terus status tindak lanjutnya.</p>
          </div>
          <Button onClick={() => setIsCreateOpen(true)} className="sm:w-auto w-full gap-1.5 font-bold cursor-pointer">
            <Plus className="w-5 h-5" /> Buat Pengaduan Baru
          </Button>
        </div>

        {/* Dashboard Statistics Counters */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-border shadow-xs bg-background p-4 flex items-center gap-3">
            <div className="p-3 rounded-lg bg-primary/10 text-primary shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-extrabold text-foreground">{totalOwn}</p>
              <p className="text-xs text-muted-foreground">Total Pengaduan Anda</p>
            </div>
          </Card>

          <Card className="border-border shadow-xs bg-background p-4 flex items-center gap-3">
            <div className="p-3 rounded-lg bg-yellow-500/10 text-yellow-600 shrink-0">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-extrabold text-foreground">{pendingOwn}</p>
              <p className="text-xs text-muted-foreground">Menunggu Verifikasi</p>
            </div>
          </Card>

          <Card className="border-border shadow-xs bg-background p-4 flex items-center gap-3">
            <div className="p-3 rounded-lg bg-blue-500/10 text-blue-600 shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-extrabold text-foreground">{diprosesOwn}</p>
              <p className="text-xs text-muted-foreground">Sedang Diproses</p>
            </div>
          </Card>

          <Card className="border-border shadow-xs bg-background p-4 flex items-center gap-3">
            <div className="p-3 rounded-lg bg-emerald-500/10 text-emerald-600 shrink-0">
              <CheckCircle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-extrabold text-foreground">{selesaiOwn}</p>
              <p className="text-xs text-muted-foreground">Selesai Ditangani</p>
            </div>
          </Card>
        </div>

        {/* Filters and List */}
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

            {/* Search Bar */}
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Cari laporan..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 border-border bg-background"
              />
            </div>
          </div>

          {/* Reports Grid */}
          {filteredReports.length > 0 ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredReports.map((report) => (
                <Card key={report.id} className="flex flex-col justify-between overflow-hidden bg-background hover:shadow-md transition-all border-border">
                  <div className="p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      {getStatusBadge(report.status)}
                      <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" /> {new Date(report.created_at).toLocaleDateString('id-ID')}
                      </span>
                    </div>

                    <div className="space-y-2">
                      <h3 className="font-bold text-base line-clamp-1 text-foreground" title={report.judul}>
                        {report.judul}
                      </h3>
                      <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed">
                        {report.deskripsi}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                      <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                      <span className="truncate">{report.lokasi}</span>
                    </div>
                  </div>

                  <div className="px-5 py-4 border-t border-border bg-muted/10 flex items-center justify-between gap-2 mt-auto">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openDetailModal(report)}
                      className="text-xs cursor-pointer flex-1"
                    >
                      Detail
                    </Button>

                    {/* Edit/Delete only allowed if status is pending */}
                    {report.status === 'pending' && (
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditModal(report)}
                          className="px-2 cursor-pointer border-amber-300 text-amber-600 hover:bg-amber-50 dark:border-amber-900/50 dark:hover:bg-amber-950/20"
                        >
                          <Edit3 className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openDeleteModal(report.id)}
                          className="px-2 cursor-pointer border-red-300 text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/20"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <div className="text-center py-16 bg-background rounded-xl border border-border border-dashed space-y-4">
              <FileText className="w-12 h-12 mx-auto text-muted-foreground/60 stroke-1" />
              <div className="space-y-1">
                <h3 className="font-bold text-lg">Belum Ada Pengaduan</h3>
                <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                  Anda belum pernah membuat laporan atau tidak ada laporan yang cocok dengan filter pencarian Anda.
                </p>
              </div>
              <Button onClick={() => setIsCreateOpen(true)} size="sm" className="font-bold cursor-pointer">
                Buat Pengaduan Pertama Anda
              </Button>
            </div>
          )}
        </div>
      </main>

      {/* CREATE REPORT MODAL */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => {
          setIsCreateOpen(false)
          setJudul('')
          setDeskripsi('')
          setLokasi('')
          setFotoFile(null)
          setFormError(null)
        }}
        title="Buat Pengaduan Baru"
      >
        <form onSubmit={handleCreateReport} className="space-y-4">
          {formError && (
            <div className="flex items-center gap-2 p-3 text-xs rounded-lg bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Judul Pengaduan</label>
            <Input
              placeholder="Contoh: Lampu Jalan Padam di RT 03"
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              required
              disabled={formLoading}
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Lokasi Kejadian</label>
            <Input
              placeholder="Contoh: Jl. Merdeka No. 12, Bandung Barat"
              value={lokasi}
              onChange={(e) => setLokasi(e.target.value)}
              required
              disabled={formLoading}
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Deskripsi Lengkap Kejadian</label>
            <Textarea
              placeholder="Deskripsikan dengan detail kronologi atau keluhan Anda..."
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              required
              rows={4}
              disabled={formLoading}
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">Foto Bukti Pendukung</label>
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-dashed rounded-lg transition-colors cursor-pointer ${isDragging
                ? 'border-primary bg-primary/5'
                : 'border-border bg-muted/10 hover:bg-muted/20'
                }`}
            >
              <div className="space-y-1 text-center pointer-events-none">
                <ImageIcon className="mx-auto h-8 w-8 text-muted-foreground" />
                <div className="flex text-xs text-muted-foreground justify-center">
                  <label htmlFor="file-upload" className="relative cursor-pointer rounded-md font-semibold text-primary hover:underline pointer-events-auto">
                    <span>Pilih file foto</span>
                    <input
                      id="file-upload"
                      name="file-upload"
                      type="file"
                      accept="image/*"
                      onChange={(e) => setFotoFile(e.target.files ? e.target.files[0] : null)}
                      className="sr-only"
                      disabled={formLoading}
                    />
                  </label>
                  <span className="pl-1">atau seret & lepas berkas ke sini</span>
                </div>
                <p className="text-[10px] text-muted-foreground">PNG, JPG up to 5MB</p>
                {fotoFile && (
                  <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-2 truncate max-w-xs">
                    Terpilih: {fotoFile.name}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsCreateOpen(false)}
              disabled={formLoading}
            >
              Batal
            </Button>
            <Button type="submit" disabled={formLoading}>
              {formLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> Menyimpan...
                </>
              ) : 'Kirim Pengaduan'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* EDIT REPORT MODAL */}
      <Modal
        isOpen={isEditOpen}
        onClose={() => {
          setIsEditOpen(false)
          setSelectedReport(null)
          setFotoFile(null)
          setFormError(null)
        }}
        title="Edit Pengaduan"
      >
        <form onSubmit={handleEditReport} className="space-y-4">
          {formError && (
            <div className="flex items-center gap-2 p-3 text-xs rounded-lg bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Judul Pengaduan</label>
            <Input
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              required
              disabled={formLoading}
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Lokasi Kejadian</label>
            <Input
              value={lokasi}
              onChange={(e) => setLokasi(e.target.value)}
              required
              disabled={formLoading}
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Deskripsi Lengkap Kejadian</label>
            <Textarea
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              required
              rows={4}
              disabled={formLoading}
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">Ganti Foto Bukti (Opsional)</label>
            <div
              onDragOver={handleDragOverEdit}
              onDragLeave={handleDragLeaveEdit}
              onDrop={handleDropEdit}
              className={`mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-dashed rounded-lg transition-colors cursor-pointer ${isDraggingEdit
                ? 'border-primary bg-primary/5'
                : 'border-border bg-muted/10 hover:bg-muted/20'
                }`}
            >
              <div className="space-y-1 text-center pointer-events-none">
                <ImageIcon className="mx-auto h-8 w-8 text-muted-foreground" />
                <div className="flex text-xs text-muted-foreground justify-center">
                  <label htmlFor="edit-file-upload" className="relative cursor-pointer rounded-md font-semibold text-primary hover:underline pointer-events-auto">
                    <span>Pilih file foto baru</span>
                    <input
                      id="edit-file-upload"
                      name="edit-file-upload"
                      type="file"
                      accept="image/*"
                      onChange={(e) => setFotoFile(e.target.files ? e.target.files[0] : null)}
                      className="sr-only"
                      disabled={formLoading}
                    />
                  </label>
                  <span className="pl-1">atau seret & lepas berkas ke sini</span>
                </div>
                <p className="text-[10px] text-muted-foreground">Format gambar, maks. 5MB</p>
                {fotoFile && (
                  <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-2 truncate max-w-xs">
                    Terpilih: {fotoFile.name}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsEditOpen(false)}
              disabled={formLoading}
            >
              Batal
            </Button>
            <Button type="submit" disabled={formLoading}>
              {formLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> Memperbarui...
                </>
              ) : 'Simpan Perubahan'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* CONFIRM DELETE MODAL */}
      <Modal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        title="Hapus Pengaduan"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-3 text-sm rounded-lg bg-red-500/10 text-red-600">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">Apakah Anda yakin?</p>
              <p className="text-xs">Tindakan ini akan menghapus laporan pengaduan Anda secara permanen dari daftar Anda.</p>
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

      {/* DETAIL MODAL WITH ADMIN RESPONSE HISTORY */}
      {selectedReport && (
        <Modal
          isOpen={isDetailOpen}
          onClose={() => {
            setIsDetailOpen(false)
            setSelectedReport(null)
          }}
          title="Detail Pengaduan & Tindak Lanjut"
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

            <div className="space-y-1.5 bg-muted/10 p-3 rounded-lg border border-border">
              <h4 className="text-xs font-bold text-foreground uppercase tracking-wider">Deskripsi Laporan:</h4>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
                {selectedReport.deskripsi}
              </p>
            </div>

            {/* Admin Response Tracking Timeline */}
            <div className="space-y-3 pt-3 border-t border-border">
              <h4 className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-primary" /> Histori Tindak Lanjut:
              </h4>

              {selectedReport.histori_status && selectedReport.histori_status.length > 0 ? (
                <div className="relative border-l border-border pl-4 space-y-4 ml-2 pt-1">
                  {selectedReport.histori_status.map((history) => (
                    <div key={history.id} className="relative space-y-1">
                      {/* Timeline Dot */}
                      <span className="absolute left-[-21px] top-1.5 w-2.5 h-2.5 rounded-full bg-primary border-2 border-background" />

                      <div className="flex items-center gap-2">
                        <span className="capitalize text-xs font-bold text-foreground">{getStatusBadge(history.status)}</span>
                        <span className="text-[10px] text-muted-foreground">
                          {new Date(history.created_at).toLocaleDateString('id-ID')}
                        </span>
                      </div>
                      {history.catatan && (
                        <p className="text-xs text-muted-foreground bg-muted/40 p-2.5 rounded-md border border-border/40 mt-1 whitespace-pre-wrap">
                          {history.catatan}
                        </p>
                      )}
                      <p className="text-[10px] text-muted-foreground/80 italic">
                        Diubah oleh: {history.profiles?.nama_lengkap || 'Petugas Admin'}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground italic pl-1">
                  Belum ada catatan tindak lanjut dari petugas admin. Laporan Anda sedang antre dalam status pending.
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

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
  Users,
  Settings,
  Database,
  Download,
  Shield,
  Activity,
  UserCheck,
  UserX,
  Plus,
  Key,
  Edit3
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

interface Profile {
  id: string
  nama_lengkap: string
  no_telepon: string | null
  role_id: number
  status_akun: string
  created_at: string
  roles?: {
    nama_role: string
  }
}

interface LogAktivitas {
  id: number
  aksi: string
  keterangan: string
  created_at: string
  user_id: string
  profiles?: {
    nama_lengkap: string
  }
}

export default function SuperAdminDashboard() {
  const router = useRouter()
  const supabase = createClient()
  const { showToast } = useToast()
  const [user, setUser] = useState<any>(null)
  const [currentProfile, setCurrentProfile] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  // Tabs: 'reports' | 'users' | 'logs' | 'export'
  const [activeTab, setActiveTab] = useState<'reports' | 'users' | 'logs' | 'export'>('reports')

  // Reports State
  const [reports, setReports] = useState<Pengaduan[]>([])
  const [searchReportQuery, setSearchReportQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('semua')

  // Users State
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [searchUserQuery, setSearchUserQuery] = useState('')

  // Logs State
  const [logs, setLogs] = useState<LogAktivitas[]>([])
  const [searchLogQuery, setSearchLogQuery] = useState('')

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

  // User CRUD States
  const [isCreateUserOpen, setIsCreateUserOpen] = useState(false)
  const [isEditUserOpen, setIsEditUserOpen] = useState(false)
  const [isResetPasswordOpen, setIsResetPasswordOpen] = useState(false)
  const [isDeleteUserOpen, setIsDeleteUserOpen] = useState(false)

  const [userFullName, setUserFullName] = useState('')
  const [userPhone, setUserPhone] = useState('')
  const [userEmail, setUserEmail] = useState('')
  const [userPassword, setUserPassword] = useState('')
  const [userRoleId, setUserRoleId] = useState(3)
  const [userStatus, setUserStatus] = useState('aktif')
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null)
  const [profileToDelete, setProfileToDelete] = useState<string | null>(null)

  // CRUD function handlers
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormLoading(true)
    setFormError(null)

    try {
      const { data: newUserId, error } = await supabase.rpc('create_user_admin', {
        p_email: userEmail,
        p_password: userPassword,
        p_nama_lengkap: userFullName,
        p_no_telepon: userPhone,
        p_role_id: userRoleId
      })

      if (error) throw error

      await supabase.from('log_aktivitas').insert({
        user_id: user.id,
        aksi: 'Tambah Pengguna Baru',
        keterangan: `Super Admin membuat akun baru: "${userFullName}" (${userEmail})`
      })

      setIsCreateUserOpen(false)
      setUserFullName('')
      setUserPhone('')
      setUserEmail('')
      setUserPassword('')
      setUserRoleId(3)
      await fetchUsersData()
      await fetchLogsData()
      showToast('Pengguna baru berhasil ditambahkan.', 'success')
    } catch (err: any) {
      setFormError(err.message || 'Terjadi kesalahan saat menambahkan pengguna.')
      showToast(err.message || 'Gagal menambahkan pengguna.', 'error')
    } finally {
      setFormLoading(false)
    }
  }

  const handleEditUser = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedProfile) return
    setFormLoading(true)
    setFormError(null)

    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          nama_lengkap: userFullName,
          no_telepon: userPhone,
          role_id: userRoleId,
          status_akun: userStatus
        })
        .eq('id', selectedProfile.id)

      if (error) throw error

      await supabase.from('log_aktivitas').insert({
        user_id: user.id,
        aksi: 'Perbarui Pengguna',
        keterangan: `Super Admin memperbarui profil user: "${userFullName}" (${selectedProfile.id})`
      })

      setIsEditUserOpen(false)
      setSelectedProfile(null)
      setUserFullName('')
      setUserPhone('')
      setUserRoleId(3)
      setUserStatus('aktif')
      await fetchUsersData()
      await fetchLogsData()
      showToast('Data pengguna berhasil diperbarui.', 'success')
    } catch (err: any) {
      setFormError(err.message || 'Terjadi kesalahan saat memperbarui pengguna.')
      showToast(err.message || 'Gagal memperbarui data pengguna.', 'error')
    } finally {
      setFormLoading(false)
    }
  }

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedProfile) return
    setFormLoading(true)
    setFormError(null)

    try {
      const { error } = await supabase.rpc('update_user_password_admin', {
        p_user_id: selectedProfile.id,
        p_new_password: userPassword
      })

      if (error) throw error

      await supabase.from('log_aktivitas').insert({
        user_id: user.id,
        aksi: 'Reset Sandi Pengguna',
        keterangan: `Super Admin mereset kata sandi user: "${selectedProfile.nama_lengkap}"`
      })

      setIsResetPasswordOpen(false)
      setSelectedProfile(null)
      setUserPassword('')
      showToast('Kata sandi pengguna berhasil direset.', 'success')
    } catch (err: any) {
      setFormError(err.message || 'Terjadi kesalahan saat mereset kata sandi.')
      showToast(err.message || 'Gagal mereset kata sandi.', 'error')
    } finally {
      setFormLoading(false)
    }
  }

  const handleDeleteUser = async () => {
    if (!profileToDelete) return
    setFormLoading(true)

    try {
      const { error } = await supabase.rpc('delete_user_admin', {
        p_user_id: profileToDelete
      })

      if (error) throw error

      await supabase.from('log_aktivitas').insert({
        user_id: user.id,
        aksi: 'Hapus Pengguna',
        keterangan: `Super Admin menghapus pengguna dengan ID: ${profileToDelete}`
      })

      setIsDeleteUserOpen(false)
      setProfileToDelete(null)
      await fetchUsersData()
      await fetchLogsData()
      showToast('Pengguna berhasil dihapus.', 'success')
    } catch (err: any) {
      console.error('Error deleting user:', err)
      showToast(err.message || 'Gagal menghapus pengguna.', 'error')
    } finally {
      setFormLoading(false)
    }
  }

  const openEditUserModal = (prof: Profile) => {
    setSelectedProfile(prof)
    setUserFullName(prof.nama_lengkap)
    setUserPhone(prof.no_telepon || '')
    setUserRoleId(prof.role_id)
    setUserStatus(prof.status_akun)
    setFormError(null)
    setIsEditUserOpen(true)
  }

  const openResetPasswordModal = (prof: Profile) => {
    setSelectedProfile(prof)
    setUserPassword('')
    setFormError(null)
    setIsResetPasswordOpen(true)
  }

  const openDeleteUserModal = (userId: string) => {
    setProfileToDelete(userId)
    setIsDeleteUserOpen(true)
  }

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

      if (!prof || prof.role_id !== 1) {
        router.push('/')
        return
      }
      setCurrentProfile(prof)

      // Load initial tab data
      await fetchReportsData()
      await fetchUsersData()
      await fetchLogsData()

      setLoading(false)
    }

    getSession()
  }, [])

  const fetchReportsData = async () => {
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

      const formattedReports: Pengaduan[] = (data || []).map((item: any) => ({
        ...item,
        profiles: Array.isArray(item.profiles)
          ? item.profiles[0]
          : item.profiles,
        histori_status: (item.histori_status || []).map((h: any) => ({
          ...h,
          profiles: Array.isArray(h.profiles) ? h.profiles[0] : h.profiles
        }))
      }))
      setReports(formattedReports)
    } catch (err) {
      console.error('Error fetching superadmin reports:', err)
    }
  }

  const fetchUsersData = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select(`
          id,
          nama_lengkap,
          no_telepon,
          role_id,
          status_akun,
          created_at,
          roles ( nama_role )
        `)
        .order('created_at', { ascending: false })

      if (error) throw error

      const formattedProfiles: Profile[] = (data || []).map((item: any) => ({
        ...item,
        roles: Array.isArray(item.roles) ? item.roles[0] : item.roles
      }))
      setProfiles(formattedProfiles)
    } catch (err) {
      console.error('Error fetching profiles:', err)
    }
  }

  const fetchLogsData = async () => {
    try {
      const { data, error } = await supabase
        .from('log_aktivitas')
        .select(`
          id,
          aksi,
          keterangan,
          created_at,
          user_id,
          profiles ( nama_lengkap )
        `)
        .order('created_at', { ascending: false })

      if (error) throw error

      const formattedLogs: LogAktivitas[] = (data || []).map((item: any) => ({
        ...item,
        profiles: Array.isArray(item.profiles) ? item.profiles[0] : item.profiles
      }))
      setLogs(formattedLogs)
    } catch (err) {
      console.error('Error fetching logs:', err)
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/')
    router.refresh()
  }

  // Update User Role Handler
  const handleUpdateRole = async (userId: string, newRoleId: number) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ role_id: newRoleId })
        .eq('id', userId)

      if (error) throw error

      // Log Activity
      await supabase.from('log_aktivitas').insert({
        user_id: user.id,
        aksi: 'Ubah Peran Pengguna',
        keterangan: `Mengubah role_id user ${userId} menjadi ${newRoleId}`
      })

      await fetchUsersData()
      await fetchLogsData()
      showToast('Peran pengguna berhasil diperbarui.', 'success')
    } catch (err: any) {
      console.error('Error updating role:', err)
      showToast(err.message || 'Gagal mengubah peran pengguna.', 'error')
    }
  }

  // Toggle Account Status Handler (Active / Inactive)
  const handleToggleStatus = async (userId: string, currentStatus: string) => {
    try {
      const newStatus = currentStatus === 'aktif' ? 'nonaktif' : 'aktif'
      const { error } = await supabase
        .from('profiles')
        .update({ status_akun: newStatus })
        .eq('id', userId)

      if (error) throw error

      // Log Activity
      await supabase.from('log_aktivitas').insert({
        user_id: user.id,
        aksi: newStatus === 'aktif' ? 'Aktivasi Akun' : 'Deaktivasi Akun',
        keterangan: `Mengubah status akun user ${userId} menjadi ${newStatus}`
      })

      await fetchUsersData()
      await fetchLogsData()
      showToast(`Status akun berhasil diubah menjadi ${newStatus}.`, 'success')
    } catch (err: any) {
      console.error('Error toggling status:', err)
      showToast(err.message || 'Gagal mengubah status akun.', 'error')
    }
  }

  // Update Report Status Handler
  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedReport) return
    setFormLoading(true)
    setFormError(null)

    try {
      // 1. Update report status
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
          catatan: catatan || 'Status diubah oleh Super Admin.'
        })

      if (historyError) throw historyError

      // 3. Log Activity
      await supabase.from('log_aktivitas').insert({
        user_id: user.id,
        aksi: 'Ubah Status Laporan (Super Admin)',
        keterangan: `Super Admin mengubah status laporan ID ${selectedReport.id} menjadi "${statusToChange}". Catatan: "${catatan}"`
      })

      // Reset & Refresh
      setIsStatusOpen(false)
      setSelectedReport(null)
      setCatatan('')
      await fetchReportsData()
      await fetchLogsData()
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
        aksi: 'Hapus Laporan Spam (Super Admin)',
        keterangan: `Super Admin me-soft-delete laporan spam ID: ${reportToDelete}`
      })

      setIsDeleteOpen(false)
      setReportToDelete(null)
      await fetchReportsData()
      await fetchLogsData()
      showToast('Laporan spam berhasil dihapus.', 'success')
    } catch (err: any) {
      console.error('Error soft-deleting report:', err)
      showToast(err.message || 'Terjadi kesalahan saat menghapus laporan.', 'error')
    } finally {
      setFormLoading(false)
    }
  }

  // Export Data to CSV Helper
  const handleExportCSV = () => {
    try {
      const headers = ['ID Laporan', 'Pelapor', 'No Telepon', 'Judul Laporan', 'Deskripsi Laporan', 'Lokasi', 'Status', 'Tanggal Dibuat']

      const csvRows = [headers.join(';')] // Use semicolon for Indonesian Excel compatibility

      reports.forEach((r) => {
        const reporterName = r.profiles?.nama_lengkap || 'Anonim'
        const reporterPhone = r.profiles?.no_telepon || ''
        const title = r.judul.replace(/"/g, '""').replace(/\r?\n|\r/g, ' ')
        const desc = r.deskripsi.replace(/"/g, '""').replace(/\r?\n|\r/g, ' ')
        const location = r.lokasi.replace(/"/g, '""').replace(/\r?\n|\r/g, ' ')
        const date = new Date(r.created_at).toLocaleString('id-ID')

        const row = [
          r.id,
          `"${reporterName}"`,
          `"${reporterPhone}"`,
          `"${title}"`,
          `"${desc}"`,
          `"${location}"`,
          r.status,
          `"${date}"`
        ]
        csvRows.push(row.join(';'))
      })

      const csvContent = csvRows.join('\n')
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)

      const link = document.createElement('a')
      link.setAttribute('href', url)
      link.setAttribute('download', `Laporan_Pengaduan_LaporID_${Date.now()}.csv`)
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)

      // Log export action
      supabase.from('log_aktivitas').insert({
        user_id: user.id,
        aksi: 'Ekspor CSV',
        keterangan: 'Super Admin melakukan ekspor data seluruh laporan ke format CSV'
      }).then(() => fetchLogsData())

    } catch (err) {
      console.error('Gagal mengekspor data:', err)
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

  // Filters Logic
  const filteredReports = reports.filter((report) => {
    const reporterName = report.profiles?.nama_lengkap || 'anonim'
    const matchesSearch =
      report.judul.toLowerCase().includes(searchReportQuery.toLowerCase()) ||
      report.deskripsi.toLowerCase().includes(searchReportQuery.toLowerCase()) ||
      reporterName.toLowerCase().includes(searchReportQuery.toLowerCase())

    if (statusFilter === 'semua') return matchesSearch
    return report.status === statusFilter && matchesSearch
  })

  const filteredUsers = profiles.filter((prof) => {
    const matchesSearch =
      prof.nama_lengkap.toLowerCase().includes(searchUserQuery.toLowerCase()) ||
      (prof.no_telepon && prof.no_telepon.includes(searchUserQuery)) ||
      prof.id.toLowerCase().includes(searchUserQuery.toLowerCase())
    return matchesSearch
  })

  const filteredLogs = logs.filter((log) => {
    const userName = log.profiles?.nama_lengkap || 'sistem'
    const matchesSearch =
      log.aksi.toLowerCase().includes(searchLogQuery.toLowerCase()) ||
      log.keterangan.toLowerCase().includes(searchLogQuery.toLowerCase()) ||
      userName.toLowerCase().includes(searchLogQuery.toLowerCase())
    return matchesSearch
  })

  // Counters
  const totalReports = reports.length
  const pendingCount = reports.filter(r => r.status === 'pending').length
  const diprosesCount = reports.filter(r => r.status === 'diproses').length
  const selesaiCount = reports.filter(r => r.status === 'selesai').length
  const activeUsersCount = profiles.filter(p => p.status_akun === 'aktif').length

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
          <p className="text-sm text-muted-foreground font-semibold">Memuat dashboard Super Admin...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-muted/20 pb-12">
      {/* Navbar */}
      <header className="sticky top-0 z-30 w-full border-b border-border bg-background/95 backdrop-blur-xs">
        <div className="container mx-auto px-4 md:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl font-bold tracking-tight text-primary">
              LAPOR<span className="text-foreground">.ID</span>
            </span>
            <span className="h-4 w-px bg-border mx-2" />
            <span className="text-xs font-semibold text-primary bg-primary/10 px-2.5 py-1 rounded-md flex items-center gap-1.5 border border-primary/20">
              <Shield className="w-3.5 h-3.5" />
              Super Admin Panel
            </span>
          </div>

          <div className="flex items-center gap-4">
            <NotificationBell />
            <ThemeToggle />
            <div className="flex items-center gap-3">
              <span className="text-sm font-semibold text-foreground hidden sm:inline">
                {currentProfile?.nama_lengkap} (Super)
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
        {/* Welcome Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">Super Admin Panel</h1>
            <p className="text-muted-foreground text-sm mt-1">Akses penuh terhadap data pelaporan, akun pengguna, audit sistem, dan ekspor data.</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={async () => {
              await fetchReportsData()
              await fetchUsersData()
              await fetchLogsData()
            }} className="cursor-pointer gap-1.5 bg-background">
              <RefreshCw className="w-4 h-4" /> Segarkan
            </Button>
            <Button size="sm" onClick={handleExportCSV} className="cursor-pointer gap-1.5">
              <Download className="w-4 h-4" /> Ekspor CSV
            </Button>
          </div>
        </div>

        {/* Super Admin Statistics Widgets */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-6">
          <Card className="border-border shadow-md bg-background p-6 flex items-center gap-4">
            <div className="p-3.5 rounded-xl bg-primary/10 text-primary shrink-0">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <p className="text-2xl font-extrabold leading-none text-foreground">{totalReports}</p>
              <p className="text-[11px] text-muted-foreground font-bold mt-1.5 uppercase tracking-wide">Total Laporan</p>
            </div>
          </Card>

          <Card className="border-border shadow-md bg-background p-6 flex items-center gap-4">
            <div className="p-3.5 rounded-xl bg-yellow-500/10 text-yellow-600 shrink-0">
              <HelpCircle className="w-6 h-6" />
            </div>
            <div>
              <p className="text-2xl font-extrabold leading-none text-foreground">{pendingCount}</p>
              <p className="text-[11px] text-muted-foreground font-bold mt-1.5 uppercase tracking-wide">Laporan Pending</p>
            </div>
          </Card>

          <Card className="border-border shadow-md bg-background p-6 flex items-center gap-4">
            <div className="p-3.5 rounded-xl bg-blue-500/10 text-blue-600 shrink-0">
              <Clock className="w-6 h-6" />
            </div>
            <div>
              <p className="text-2xl font-extrabold leading-none text-foreground">{diprosesCount}</p>
              <p className="text-[11px] text-muted-foreground font-bold mt-1.5 uppercase tracking-wide">Diproses</p>
            </div>
          </Card>

          <Card className="border-border shadow-md bg-background p-6 flex items-center gap-4">
            <div className="p-3.5 rounded-xl bg-emerald-500/10 text-emerald-600 shrink-0">
              <CheckCircle className="w-6 h-6" />
            </div>
            <div>
              <p className="text-2xl font-extrabold leading-none text-foreground">{selesaiCount}</p>
              <p className="text-[11px] text-muted-foreground font-bold mt-1.5 uppercase tracking-wide">Selesai</p>
            </div>
          </Card>

          <Card className="border-border shadow-md bg-background p-6 flex items-center gap-4">
            <div className="p-3.5 rounded-xl bg-violet-500/10 text-violet-600 shrink-0">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <p className="text-2xl font-extrabold leading-none text-foreground">{activeUsersCount}</p>
              <p className="text-[11px] text-muted-foreground font-bold mt-1.5 uppercase tracking-wide">User Aktif</p>
            </div>
          </Card>
        </div>

        {/* Tab Navigation Controls */}
        <div className="flex border-b border-border overflow-x-auto flex-nowrap whitespace-nowrap -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-none [&::-webkit-scrollbar]:hidden">
          <button
            onClick={() => setActiveTab('reports')}
            className={`px-4 py-2 text-sm font-semibold transition-all border-b-2 cursor-pointer flex items-center gap-1.5 shrink-0 ${activeTab === 'reports'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
          >
            <FileText className="w-4 h-4" /> Monitoring Laporan
          </button>
          <button
            onClick={() => setActiveTab('users')}
            className={`px-4 py-2 text-sm font-semibold transition-all border-b-2 cursor-pointer flex items-center gap-1.5 shrink-0 ${activeTab === 'users'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
          >
            <Users className="w-4 h-4" /> Manajemen Pengguna
          </button>
          <button
            onClick={() => setActiveTab('logs')}
            className={`px-4 py-2 text-sm font-semibold transition-all border-b-2 cursor-pointer flex items-center gap-1.5 shrink-0 ${activeTab === 'logs'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
          >
            <Activity className="w-4 h-4" /> Log Aktivitas Sistem
          </button>
          <button
            onClick={() => setActiveTab('export')}
            className={`px-4 py-2 text-sm font-semibold transition-all border-b-2 cursor-pointer flex items-center gap-1.5 shrink-0 ${activeTab === 'export'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
          >
            <Database className="w-4 h-4" /> Ekspor Data
          </button>
        </div>

        {/* TAB CONTENT: 1. REPORTS */}
        {activeTab === 'reports' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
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

              <div className="relative w-full sm:w-80">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Cari judul, deskripsi, atau nama pelapor..."
                  value={searchReportQuery}
                  onChange={(e) => setSearchReportQuery(e.target.value)}
                  className="pl-9 h-9 border-border bg-background"
                />
              </div>
            </div>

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
                              <div className="text-[10px] text-muted-foreground">
                                {new Date(report.created_at).toLocaleDateString('id-ID')}
                              </div>
                            </td>
                            <td className="px-6 py-4 max-w-xs sm:max-w-md">
                              <div className="font-bold text-foreground truncate">{report.judul}</div>
                              <div className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{report.deskripsi}</div>
                            </td>
                            <td className="px-6 py-4 text-muted-foreground">
                              <div className="flex items-center gap-1 text-xs">
                                <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                                <span className="truncate max-w-[150px]">{report.lokasi}</span>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-center whitespace-nowrap">
                              {getStatusBadge(report.status)}
                            </td>
                            <td className="px-6 py-4 text-right whitespace-nowrap space-x-1">
                              <Button variant="outline" size="sm" onClick={() => openDetailModal(report)} className="text-xs cursor-pointer">
                                Detail
                              </Button>
                              <Button variant="primary" size="sm" onClick={() => openStatusModal(report)} className="text-xs cursor-pointer">
                                Tindak Lanjut
                              </Button>
                              <Button variant="outline" size="sm" onClick={() => openDeleteModal(report.id)} className="px-2 text-xs border-red-200 text-red-600 hover:bg-red-50 cursor-pointer">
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
                        <span className="text-[10px] text-muted-foreground">
                          {new Date(report.created_at).toLocaleDateString('id-ID')}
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
                          <Button variant="outline" size="sm" onClick={() => openDetailModal(report)} className="text-xs px-2.5 py-1">
                            Detail
                          </Button>
                          <Button variant="primary" size="sm" onClick={() => openStatusModal(report)} className="text-xs px-2.5 py-1">
                            Tindak Lanjut
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => openDeleteModal(report.id)} className="p-1.5 border-red-200 text-red-600 hover:bg-red-50">
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </>
            ) : (
              <div className="text-center py-16 bg-background rounded-xl border border-dashed border-border space-y-2">
                <FileText className="w-12 h-12 mx-auto text-muted-foreground/60" />
                <h4 className="font-bold text-base">Tidak ada pengaduan</h4>
              </div>
            )}
          </div>
        )}

        {/* TAB CONTENT: 2. USERS MANAGEMENT */}
        {activeTab === 'users' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <h2 className="text-lg font-bold text-foreground">Kelola Akun & Hak Akses</h2>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:flex-none">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Cari nama, telepon, atau UUID..."
                    value={searchUserQuery}
                    onChange={(e) => setSearchUserQuery(e.target.value)}
                    className="pl-9 h-9 border-border bg-background w-full sm:w-64"
                  />
                </div>
                <Button size="sm" onClick={() => setIsCreateUserOpen(true)} className="gap-1.5 font-bold cursor-pointer shrink-0">
                  <Plus className="w-4 h-4" /> Tambah User
                </Button>
              </div>
            </div>

            {filteredUsers.length > 0 ? (
              <>
                {/* Desktop View (Table) */}
                <div className="hidden md:block border border-border bg-background rounded-xl overflow-hidden shadow-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-muted/50 border-b border-border text-muted-foreground font-bold uppercase text-[10px] tracking-wider">
                        <tr>
                          <th className="px-6 py-4">Nama & Informasi Kontak</th>
                          <th className="px-6 py-4">UUID Pengguna</th>
                          <th className="px-6 py-4">Peran Akses (Role)</th>
                          <th className="px-6 py-4 text-center">Status Akun</th>
                          <th className="px-6 py-4 text-right">Tindakan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {filteredUsers.map((profileItem) => (
                          <tr key={profileItem.id} className="hover:bg-muted/10 transition-colors">
                            <td className="px-6 py-4 whitespace-nowrap space-y-1">
                              <div className="font-bold text-foreground">{profileItem.nama_lengkap}</div>
                              <div className="text-xs text-muted-foreground">{profileItem.no_telepon || 'No Telepon -'}</div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-xs font-mono text-muted-foreground">
                              {profileItem.id}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <select
                                value={profileItem.role_id}
                                onChange={(e) => handleUpdateRole(profileItem.id, parseInt(e.target.value))}
                                disabled={profileItem.id === user.id} // Don't let superadmin self-change role
                                className="text-xs font-semibold bg-muted hover:bg-border px-2.5 py-1.5 rounded-md border border-border focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer disabled:opacity-50"
                              >
                                <option value="3">Masyarakat (Pelapor)</option>
                                <option value="2">Petugas Admin</option>
                                <option value="1">Super Admin</option>
                              </select>
                            </td>
                            <td className="px-6 py-4 text-center whitespace-nowrap">
                              {profileItem.status_akun === 'aktif' ? (
                                <Badge variant="selesai">Aktif</Badge>
                              ) : (
                                <Badge variant="ditolak">Nonaktif</Badge>
                              )}
                            </td>
                            <td className="px-6 py-4 text-right whitespace-nowrap space-x-1">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openEditUserModal(profileItem)}
                                className="px-2 text-xs border-blue-200 text-blue-600 hover:bg-blue-50 dark:border-blue-900/50 dark:hover:bg-blue-950/20 cursor-pointer"
                                title="Edit Pengguna"
                              >
                                <Edit3 className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openResetPasswordModal(profileItem)}
                                className="px-2 text-xs border-amber-200 text-amber-600 hover:bg-amber-50 dark:border-amber-900/50 dark:hover:bg-amber-950/20 cursor-pointer"
                                title="Reset Sandi"
                              >
                                <Key className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={profileItem.id === user.id}
                                onClick={() => handleToggleStatus(profileItem.id, profileItem.status_akun)}
                                className={`px-2 text-xs cursor-pointer ${profileItem.status_akun === 'aktif'
                                  ? 'border-red-300 text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/20'
                                  : 'border-green-300 text-green-600 hover:bg-green-50 dark:border-green-900/50 dark:hover:bg-green-950/20'
                                  }`}
                                title={profileItem.status_akun === 'aktif' ? 'Deaktivasi Akun' : 'Aktivasi Akun'}
                              >
                                {profileItem.status_akun === 'aktif' ? (
                                  <UserX className="w-4 h-4" />
                                ) : (
                                  <UserCheck className="w-4 h-4" />
                                )}
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={profileItem.id === user.id}
                                onClick={() => openDeleteUserModal(profileItem.id)}
                                className="px-2 text-xs border-red-300 text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/20 cursor-pointer"
                                title="Hapus Pengguna"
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
                  {filteredUsers.map((profileItem) => (
                    <Card key={profileItem.id} className="p-4 bg-background border border-border shadow-xs space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="space-y-1">
                          <h4 className="font-bold text-sm text-foreground">{profileItem.nama_lengkap}</h4>
                          <p className="text-xs text-muted-foreground">{profileItem.no_telepon || 'No Telepon -'}</p>
                        </div>
                        {profileItem.status_akun === 'aktif' ? (
                          <Badge variant="selesai">Aktif</Badge>
                        ) : (
                          <Badge variant="ditolak">Nonaktif</Badge>
                        )}
                      </div>

                      <div className="space-y-1 border-t border-border/40 pt-2 text-xs">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                          <span className="font-semibold">UUID:</span>
                          <span className="font-mono text-[10px] break-all">{profileItem.id}</span>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1.5">
                          <span className="font-semibold text-muted-foreground">Peran:</span>
                          <select
                            value={profileItem.role_id}
                            onChange={(e) => handleUpdateRole(profileItem.id, parseInt(e.target.value))}
                            disabled={profileItem.id === user.id}
                            className="text-[11px] font-semibold bg-muted hover:bg-border px-2 py-1 rounded-md border border-border cursor-pointer disabled:opacity-50"
                          >
                            <option value="3">Masyarakat (Pelapor)</option>
                            <option value="2">Petugas Admin</option>
                            <option value="1">Super Admin</option>
                          </select>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-1.5 pt-2.5 border-t border-border/60">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditUserModal(profileItem)}
                          className="p-2 text-xs border-blue-200 text-blue-600 hover:bg-blue-50"
                          title="Edit Pengguna"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openResetPasswordModal(profileItem)}
                          className="p-2 text-xs border-amber-200 text-amber-600 hover:bg-amber-50"
                          title="Reset Sandi"
                        >
                          <Key className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={profileItem.id === user.id}
                          onClick={() => handleToggleStatus(profileItem.id, profileItem.status_akun)}
                          className={`p-2 text-xs ${profileItem.status_akun === 'aktif'
                            ? 'border-red-300 text-red-600 hover:bg-red-50'
                            : 'border-green-300 text-green-600 hover:bg-green-50'
                            }`}
                          title={profileItem.status_akun === 'aktif' ? 'Deaktivasi Akun' : 'Aktivasi Akun'}
                        >
                          {profileItem.status_akun === 'aktif' ? (
                            <UserX className="w-3.5 h-3.5" />
                          ) : (
                            <UserCheck className="w-3.5 h-3.5" />
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={profileItem.id === user.id}
                          onClick={() => openDeleteUserModal(profileItem.id)}
                          className="p-2 text-xs border-red-300 text-red-600 hover:bg-red-50"
                          title="Hapus Pengguna"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              </>
            ) : (
              <div className="text-center py-16 bg-background rounded-xl border border-dashed border-border text-muted-foreground text-sm">
                Tidak ada pengguna yang cocok.
              </div>
            )}
          </div>
        )}

        {/* TAB CONTENT: 3. AUDIT LOGS */}
        {activeTab === 'logs' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-lg font-bold text-foreground">Log Aktivitas Sistem</h2>
              <div className="relative w-72">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Cari aksi, user, keterangan..."
                  value={searchLogQuery}
                  onChange={(e) => setSearchLogQuery(e.target.value)}
                  className="pl-9 h-9 border-border bg-background"
                />
              </div>
            </div>

            {filteredLogs.length > 0 ? (
              <>
                {/* Desktop View (Table) */}
                <div className="hidden md:block border border-border bg-background rounded-xl overflow-hidden shadow-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-muted/50 border-b border-border text-muted-foreground font-bold uppercase text-[10px] tracking-wider">
                        <tr>
                          <th className="px-6 py-4">Waktu</th>
                          <th className="px-6 py-4">Pelaku (User)</th>
                          <th className="px-6 py-4">Aksi / Event</th>
                          <th className="px-6 py-4">Keterangan Tambahan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {filteredLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-muted/10 transition-colors">
                            <td className="px-6 py-4 whitespace-nowrap text-xs text-muted-foreground">
                              {new Date(log.created_at).toLocaleString('id-ID')}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap font-bold text-foreground">
                              {log.profiles?.nama_lengkap || 'Sistem'}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className="bg-primary/5 text-primary text-xs font-bold border border-primary/20 px-2.5 py-1 rounded-md">
                                {log.aksi}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-xs text-muted-foreground max-w-sm truncate" title={log.keterangan}>
                              {log.keterangan}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Mobile View (Cards) */}
                <div className="md:hidden space-y-4">
                  {filteredLogs.map((log) => (
                    <Card key={log.id} className="p-4 bg-background border border-border shadow-xs space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-muted-foreground">
                          {new Date(log.created_at).toLocaleString('id-ID')}
                        </span>
                        <span className="bg-primary/5 text-primary text-[10px] font-bold border border-primary/20 px-2.5 py-0.5 rounded-md">
                          {log.aksi}
                        </span>
                      </div>
                      <div className="text-xs">
                        <span className="font-semibold text-foreground">Pelaku: </span>
                        <span className="text-muted-foreground">{log.profiles?.nama_lengkap || 'Sistem'}</span>
                      </div>
                      <div className="text-xs border-t border-border/40 pt-2 text-muted-foreground leading-relaxed">
                        {log.keterangan}
                      </div>
                    </Card>
                  ))}
                </div>
              </>
            ) : (
              <div className="text-center py-16 bg-background rounded-xl border border-dashed border-border text-muted-foreground text-sm">
                Belum ada log aktivitas terekam.
              </div>
            )}
          </div>
        )}

        {/* TAB CONTENT: 4. EXPORT DATABASE */}
        {activeTab === 'export' && (
          <div className="max-w-2xl mx-auto animate-in fade-in duration-200">
            <Card className="border-border bg-background shadow-xs">
              <CardContent className="p-8 text-center space-y-6">
                <Database className="w-16 h-16 mx-auto text-primary stroke-1 animate-pulse" />
                <div className="space-y-2">
                  <h2 className="text-xl font-extrabold">Ekspor Seluruh Data Laporan</h2>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
                    Unduh data pengaduan masyarakat lengkap dalam format **CSV** (.csv). File ekspor akan mencakup nama pelapor, nomor kontak, lokasi, isi laporan, status, dan waktu laporan dibuat.
                  </p>
                </div>

                <div className="bg-muted/20 p-4 rounded-lg border border-border max-w-md mx-auto flex items-center justify-between text-left text-xs">
                  <div>
                    <span className="font-bold block text-foreground">Jumlah Data Siap Ekspor:</span>
                    <span className="text-muted-foreground">{reports.length} Baris Pengaduan</span>
                  </div>
                  <Badge variant="selesai">Siap</Badge>
                </div>

                <div className="pt-4">
                  <Button onClick={handleExportCSV} size="lg" className="w-full max-w-sm gap-1.5 font-bold cursor-pointer">
                    <Download className="w-5 h-5" /> Mulai Unduh Data (.CSV)
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </main>

      {/* ADMIN STATUS CHANGE MODAL */}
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
                className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-hidden focus:ring-2 focus:ring-primary cursor-pointer"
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
                placeholder="Tuliskan respon penyelesaian..."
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
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={formLoading}>
              Batal
            </Button>
            <Button variant="danger" onClick={handleDeleteReport} disabled={formLoading}>
              {formLoading ? 'Menghapus...' : 'Ya, Hapus Laporan'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* DETAIL MODAL */}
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

            {/* Timeline */}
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

      {/* CREATE USER MODAL */}
      <Modal
        isOpen={isCreateUserOpen}
        onClose={() => {
          setIsCreateUserOpen(false)
          setFormError(null)
        }}
        title="Tambah Pengguna Baru"
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          {formError && (
            <div className="flex items-center gap-2 p-3 text-xs rounded-lg bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Nama Lengkap</label>
            <Input
              type="text"
              placeholder="Masukkan nama lengkap..."
              value={userFullName}
              onChange={(e) => setUserFullName(e.target.value)}
              required
              disabled={formLoading}
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Nomor Kontak (Telepon)</label>
            <Input
              type="text"
              placeholder="Contoh: 08123456789"
              value={userPhone}
              onChange={(e) => setUserPhone(e.target.value)}
              disabled={formLoading}
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Email</label>
            <Input
              type="email"
              placeholder="Masukkan alamat email..."
              value={userEmail}
              onChange={(e) => setUserEmail(e.target.value)}
              required
              disabled={formLoading}
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Kata Sandi Pertama</label>
            <Input
              type="password"
              placeholder="Masukkan kata sandi..."
              value={userPassword}
              onChange={(e) => setUserPassword(e.target.value)}
              required
              disabled={formLoading}
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Peran Akses (Role)</label>
            <select
              value={userRoleId}
              onChange={(e) => setUserRoleId(parseInt(e.target.value))}
              className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-hidden focus:ring-2 focus:ring-primary cursor-pointer"
              required
              disabled={formLoading}
            >
              <option value="3">Masyarakat (Pelapor)</option>
              <option value="2">Petugas Admin</option>
              <option value="1">Super Admin</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsCreateUserOpen(false)}
              disabled={formLoading}
            >
              Batal
            </Button>
            <Button type="submit" disabled={formLoading}>
              {formLoading ? 'Memproses...' : 'Tambah Pengguna'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* EDIT USER MODAL */}
      {selectedProfile && (
        <Modal
          isOpen={isEditUserOpen}
          onClose={() => {
            setIsEditUserOpen(false)
            setSelectedProfile(null)
            setFormError(null)
          }}
          title="Edit Pengguna"
        >
          <form onSubmit={handleEditUser} className="space-y-4">
            {formError && (
              <div className="flex items-center gap-2 p-3 text-xs rounded-lg bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="space-y-1 bg-muted/20 p-3 rounded-lg border border-border">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">ID Pengguna (UUID):</span>
              <p className="text-xs font-mono text-foreground truncate">{selectedProfile.id}</p>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Nama Lengkap</label>
              <Input
                type="text"
                placeholder="Masukkan nama lengkap..."
                value={userFullName}
                onChange={(e) => setUserFullName(e.target.value)}
                required
                disabled={formLoading}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Nomor Kontak (Telepon)</label>
              <Input
                type="text"
                placeholder="Contoh: 08123456789"
                value={userPhone}
                onChange={(e) => setUserPhone(e.target.value)}
                disabled={formLoading}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Peran Akses (Role)</label>
              <select
                value={userRoleId}
                onChange={(e) => setUserRoleId(parseInt(e.target.value))}
                disabled={selectedProfile.id === user.id || formLoading} // Don't let superadmin self-change role
                className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-hidden focus:ring-2 focus:ring-primary cursor-pointer disabled:opacity-50"
                required
              >
                <option value="3">Masyarakat (Pelapor)</option>
                <option value="2">Petugas Admin</option>
                <option value="1">Super Admin</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Status Akun</label>
              <select
                value={userStatus}
                onChange={(e) => setUserStatus(e.target.value)}
                disabled={selectedProfile.id === user.id || formLoading} // Don't let superadmin self-change status
                className="flex h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-hidden focus:ring-2 focus:ring-primary cursor-pointer disabled:opacity-50"
                required
              >
                <option value="aktif">Aktif</option>
                <option value="nonaktif">Nonaktif</option>
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-border">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsEditUserOpen(false)}
                disabled={formLoading}
              >
                Batal
              </Button>
              <Button type="submit" disabled={formLoading}>
                {formLoading ? 'Memproses...' : 'Simpan Perubahan'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* RESET PASSWORD MODAL */}
      {selectedProfile && (
        <Modal
          isOpen={isResetPasswordOpen}
          onClose={() => {
            setIsResetPasswordOpen(false)
            setSelectedProfile(null)
            setFormError(null)
          }}
          title="Reset Kata Sandi"
        >
          <form onSubmit={handleResetPassword} className="space-y-4">
            {formError && (
              <div className="flex items-center gap-2 p-3 text-xs rounded-lg bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="space-y-1 bg-muted/20 p-3 rounded-lg border border-border">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">Pengguna:</span>
              <p className="text-sm font-bold text-foreground">{selectedProfile.nama_lengkap}</p>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Kata Sandi Baru</label>
              <Input
                type="password"
                placeholder="Masukkan kata sandi baru..."
                value={userPassword}
                onChange={(e) => setUserPassword(e.target.value)}
                required
                disabled={formLoading}
              />
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-border">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsResetPasswordOpen(false)}
                disabled={formLoading}
              >
                Batal
              </Button>
              <Button type="submit" disabled={formLoading}>
                {formLoading ? 'Memproses...' : 'Perbarui Kata Sandi'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* CONFIRM DELETE USER MODAL */}
      <Modal
        isOpen={isDeleteUserOpen}
        onClose={() => {
          setIsDeleteUserOpen(false)
          setProfileToDelete(null)
        }}
        title="Hapus Pengguna"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-3 text-sm rounded-lg bg-red-500/10 text-red-600">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">Hapus pengguna ini secara permanen?</p>
              <p className="text-xs">
                Tindakan ini akan menghapus akun pengguna dari database autentikasi (`auth.users`) beserta profil publiknya secara permanen. Pengguna ini tidak akan bisa masuk ke sistem lagi.
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setIsDeleteUserOpen(false)} disabled={formLoading}>
              Batal
            </Button>
            <Button variant="danger" onClick={handleDeleteUser} disabled={formLoading}>
              {formLoading ? 'Menghapus...' : 'Ya, Hapus Permanen'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

'use client'

import { useEffect, useState, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { Bell, Check, Trash2, Loader2, Calendar } from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import { useToast } from '@/components/ui/Toast'

interface Notification {
  id: string
  user_id: string
  judul: string
  pesan: string
  tautan: string | null
  is_read: boolean
  created_at: string
}

export default function NotificationBell() {
  const router = useRouter()
  const supabase = createClient()
  const { showToast } = useToast()
  
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [isOpen, setIsOpen] = useState(false)
  const [user, setUser] = useState<any>(null)
  const [roleId, setRoleId] = useState<number | null>(null)
  const [mounted, setMounted] = useState(false)
  const [isMobile, setIsMobile] = useState(true)
  
  const dropdownRef = useRef<HTMLDivElement>(null)

  // Fetch notifications
  const fetchNotifications = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('notifikasi')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(10)

      if (error) throw error
      setNotifications(data || [])
    } catch (err) {
      console.error('Error fetching notifications:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    setMounted(true)
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768)
    }
    checkMobile()
    window.addEventListener('resize', checkMobile)

    const getSession = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (session) {
        setUser(session.user)
        await fetchNotifications(session.user.id)
        
        // Fetch user role
        const { data: profile } = await supabase
          .from('profiles')
          .select('role_id')
          .eq('id', session.user.id)
          .single()
        if (profile) {
          setRoleId(profile.role_id)
        }
      }
    }

    getSession()
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  useEffect(() => {
    if (!user) return

    const channel = supabase
      .channel(`notif_user_${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifikasi',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const newNotif = payload.new as Notification
          setNotifications((prev) => [newNotif, ...prev.slice(0, 9)])
          showToast(`${newNotif.judul}: ${newNotif.pesan}`, 'info', 4000)
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [user])

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const unreadCount = notifications.filter((n) => !n.is_read).length

  const handleMarkAllAsRead = async () => {
    if (!user) return
    try {
      const { error } = await supabase
        .from('notifikasi')
        .update({ is_read: true })
        .eq('user_id', user.id)
        .eq('is_read', false)

      if (error) throw error
      
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
      showToast('Semua notifikasi ditandai telah dibaca', 'success')
    } catch (err) {
      console.error('Error marking notifications as read:', err)
    }
  }

  const handleNotificationClick = async (notif: Notification) => {
    setIsOpen(false)
    if (!notif.is_read) {
      try {
        const { error } = await supabase
          .from('notifikasi')
          .update({ is_read: true })
          .eq('id', notif.id)

        if (error) throw error
        setNotifications((prev) =>
          prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n))
        )
      } catch (err) {
        console.error('Error marking single notification as read:', err)
      }
    }

    if (notif.tautan) {
      let targetTautan = notif.tautan
      // Redirect Super Admin (role_id === 1) to superadmin dashboard instead of regular admin dashboard
      if (roleId === 1 && targetTautan.startsWith('/dashboard/admin')) {
        targetTautan = targetTautan.replace('/dashboard/admin', '/dashboard/superadmin')
      }
      router.push(targetTautan)
      router.refresh()
    }
  }

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative rounded-lg p-2 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer flex items-center justify-center"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-primary text-[9px] font-extrabold text-primary-foreground ring-2 ring-background">
            {unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Card */}
      {isOpen && (() => {
        const dropdownContent = (
          <div className={`${isMobile ? 'fixed top-16 left-4 right-4' : 'absolute top-full right-0 w-96'} mt-2 z-50 rounded-xl border border-border bg-card shadow-lg text-card-foreground animate-in fade-in slide-in-from-top-2 duration-200`}>
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-border bg-muted/40 rounded-t-xl">
              <h3 className="font-bold text-sm text-foreground flex items-center gap-1.5">
                Notifikasi {unreadCount > 0 && <span className="bg-primary/10 text-primary text-xs px-2 py-0.5 rounded-full">{unreadCount} baru</span>}
              </h3>
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllAsRead}
                  className="text-xs font-bold text-primary hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" /> Tandai dibaca
                </button>
              )}
            </div>

            {/* List */}
            <div className="max-h-[350px] overflow-y-auto divide-y divide-border">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-12 gap-2 text-muted-foreground">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                  <span className="text-xs font-semibold">Memuat notifikasi...</span>
                </div>
              ) : notifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center px-4 gap-2">
                  <Bell className="w-10 h-10 text-muted-foreground/45 stroke-1" />
                  <span className="text-sm font-bold text-foreground">Tidak ada notifikasi</span>
                  <span className="text-xs text-muted-foreground max-w-[200px]">Pemberitahuan aktivitas laporan dan akun Anda akan muncul di sini.</span>
                </div>
              ) : (
                notifications.map((notif) => (
                  <div
                    key={notif.id}
                    onClick={() => handleNotificationClick(notif)}
                    className={`p-4 transition-colors cursor-pointer text-left flex items-start gap-3 hover:bg-muted/30 ${
                      !notif.is_read ? 'bg-primary/5 hover:bg-primary/10' : ''
                    }`}
                  >
                    <div className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${!notif.is_read ? 'bg-primary' : 'bg-transparent'}`} />
                    <div className="space-y-1 overflow-hidden">
                      <p className={`text-xs font-bold text-foreground truncate ${!notif.is_read ? 'text-primary' : ''}`}>
                        {notif.judul}
                      </p>
                      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                        {notif.pesan}
                      </p>
                      <p className="text-[10px] text-muted-foreground/80 flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> {new Date(notif.created_at).toLocaleString('id-ID')}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )

        return isMobile && mounted ? createPortal(dropdownContent, document.body) : dropdownContent
      })()}
    </div>
  )
}

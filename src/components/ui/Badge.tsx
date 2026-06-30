import React from 'react'

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'pending' | 'diproses' | 'selesai' | 'ditolak' | 'default'
}

export function Badge({ className = '', variant = 'default', ...props }: BadgeProps) {
  const baseStyles = 'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors'
  
  const variants = {
    default: 'bg-zinc-200 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-700',
    pending: 'bg-amber-500 text-white dark:bg-amber-600 border border-amber-600 dark:border-amber-700 shadow-xs',
    diproses: 'bg-blue-600 text-white dark:bg-blue-700 border border-blue-700 dark:border-blue-800 shadow-xs',
    selesai: 'bg-emerald-600 text-white dark:bg-emerald-700 border border-emerald-700 dark:border-emerald-800 shadow-xs',
    ditolak: 'bg-red-600 text-white dark:bg-red-700 border border-red-700 dark:border-red-800 shadow-xs'
  }

  return (
    <span
      className={`${baseStyles} ${variants[variant]} ${className}`}
      {...props}
    />
  )
}

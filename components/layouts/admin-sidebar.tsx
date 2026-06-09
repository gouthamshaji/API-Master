'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  LayoutDashboard,
  Code2,
  Users,
  BarChart3,
  Settings,
  LogOut,
  ShieldCheck,
  X,
  FileText,
  UserCheck,
} from 'lucide-react';

const NAV_ITEMS = [
  { href: '/admin/dashboard',   label: 'Dashboard',    icon: LayoutDashboard },
  { href: '/admin/apis',        label: 'Manage APIs',  icon: Code2 },
  { href: '/admin/users',       label: 'All Users',    icon: UserCheck },
  { href: '/admin/subscribers', label: 'Subscribers',  icon: Users },
  { href: '/admin/logs',        label: 'System Logs',  icon: FileText },
  { href: '/admin/analytics',   label: 'Analytics',    icon: BarChart3 },
  { href: '/admin/settings',    label: 'Settings',     icon: Settings },
];

interface AdminSidebarProps {
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

export function AdminSidebar({ mobileOpen = false, onMobileClose }: AdminSidebarProps) {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out');
  };

  const content = (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="flex items-center justify-between px-4 py-5 border-b border-white/8">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#6C5CE7] to-[#00B894] flex items-center justify-center">
            <ShieldCheck className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="text-sm font-bold text-white leading-none">APIMaster</div>
            <div className="text-[10px] text-[#6C5CE7] font-medium leading-none mt-0.5">Admin Portal</div>
          </div>
        </div>
        {onMobileClose && (
          <button onClick={onMobileClose} className="lg:hidden text-[#666] hover:text-white p-1 rounded">
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + '/');
          return (
            <Link
              key={label}
              href={href}
              onClick={onMobileClose}
              className={cn(
                'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all',
                active
                  ? 'bg-[#6C5CE7]/15 text-white border border-[#6C5CE7]/20'
                  : 'text-[#B0B0B0] hover:text-white hover:bg-[#1A1A1A]'
              )}
            >
              <Icon className={cn('w-4 h-4 shrink-0', active ? 'text-[#A78BFA]' : 'text-[#666]')} strokeWidth={active ? 2 : 1.5} />
              {label}
              {active && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[#6C5CE7]" />}
            </Link>
          );
        })}
      </nav>

      {/* Bottom */}
      <div className="px-3 py-4 border-t border-white/8 space-y-1">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-[#B0B0B0] hover:text-[#D63031] hover:bg-[#D63031]/8 transition-all"
        >
          <LogOut className="w-4 h-4 shrink-0 text-[#666]" strokeWidth={1.5} />
          Logout
        </button>
        {user && (
          <div className="mt-3 px-3 py-2.5 rounded-lg bg-[#1A1A1A] border border-white/8">
            <div className="flex items-center gap-1.5 mb-0.5">
              <ShieldCheck className="w-3 h-3 text-[#6C5CE7]" />
              <p className="text-xs font-semibold text-white leading-none">{user.name}</p>
            </div>
            <p className="text-[11px] text-[#666] truncate">{user.email}</p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex flex-col w-[240px] shrink-0 fixed left-0 top-0 h-screen bg-[#121212] border-r border-white/8 z-40">
        {content}
      </aside>
      {mobileOpen && (
        <>
          <div className="fixed inset-0 bg-black/70 z-40 lg:hidden" onClick={onMobileClose} />
          <aside className="fixed left-0 top-0 h-screen w-[240px] bg-[#121212] border-r border-white/8 z-50 lg:hidden flex flex-col shadow-[4px_0_24px_rgba(0,0,0,0.6)]">
            {content}
          </aside>
        </>
      )}
    </>
  );
}

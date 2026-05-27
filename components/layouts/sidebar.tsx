'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  LayoutDashboard,
  Key,
  Terminal,
  ScrollText,
  Settings,
  HelpCircle,
  LogOut,
  Zap,
  ShoppingBag,
  X,
} from 'lucide-react';

interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/marketplace', label: 'Marketplace', icon: ShoppingBag },
  { href: '/api-keys', label: 'API Keys', icon: Key },
  { href: '/playground', label: 'Playground', icon: Terminal },
  { href: '/logs', label: 'Logs', icon: ScrollText },
];

const BOTTOM_ITEMS: NavItem[] = [
  { href: '/settings', label: 'Settings', icon: Settings },
  { href: '/help', label: 'Help', icon: HelpCircle },
];

interface SidebarProps {
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

function NavLink({ item, active, onClick }: { item: NavItem; active: boolean; onClick?: () => void }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onClick}
      className={cn(
        'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150',
        active
          ? 'bg-[#6C5CE7]/15 text-white border border-[#6C5CE7]/20'
          : 'text-[#B0B0B0] hover:text-white hover:bg-[#1A1A1A]'
      )}
    >
      <Icon
        className={cn('w-4 h-4 shrink-0', active ? 'text-[#A78BFA]' : 'text-[#666]')}
        strokeWidth={active ? 2 : 1.5}
      />
      {item.label}
      {active && (
        <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[#6C5CE7]" />
      )}
    </Link>
  );
}

export function Sidebar({ mobileOpen = false, onMobileClose }: SidebarProps) {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out successfully');
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="flex items-center justify-between px-4 py-5 border-b border-white/8">
        <Link href="/dashboard" className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#6C5CE7] flex items-center justify-center shadow-[0_0_12px_rgba(108,92,231,0.4)]">
            <Zap className="w-4 h-4 text-white" fill="white" />
          </div>
          <span className="font-bold text-white text-sm tracking-tight">APIMaster</span>
        </Link>
        {onMobileClose && (
          <button
            onClick={onMobileClose}
            className="lg:hidden text-[#666] hover:text-white p-1 rounded transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.href}
            item={item}
            active={pathname === item.href || pathname.startsWith(item.href + '/')}
            onClick={onMobileClose}
          />
        ))}
      </nav>

      {/* Bottom section */}
      <div className="px-3 py-4 border-t border-white/8 space-y-1">
        {BOTTOM_ITEMS.map((item) => (
          <NavLink
            key={item.href}
            item={item}
            active={pathname === item.href}
            onClick={onMobileClose}
          />
        ))}

        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-[#B0B0B0] hover:text-[#D63031] hover:bg-[#D63031]/8 transition-all duration-150"
        >
          <LogOut className="w-4 h-4 shrink-0 text-[#666]" strokeWidth={1.5} />
          Logout
        </button>

        {/* User pill */}
        {user && (
          <div className="mt-3 px-3 py-2.5 rounded-lg bg-[#1A1A1A] border border-white/8">
            <p className="text-xs font-semibold text-white leading-none">{user.name}</p>
            <p className="text-[11px] text-[#666] mt-0.5 truncate">{user.email}</p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex flex-col w-[240px] shrink-0 fixed left-0 top-0 h-screen bg-[#121212] border-r border-white/8 z-40">
        {sidebarContent}
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <>
          <div
            className="fixed inset-0 bg-black/70 z-40 lg:hidden"
            onClick={onMobileClose}
          />
          <aside className="fixed left-0 top-0 h-screen w-[240px] bg-[#121212] border-r border-white/8 z-50 lg:hidden flex flex-col shadow-[4px_0_24px_rgba(0,0,0,0.6)]">
            {sidebarContent}
          </aside>
        </>
      )}
    </>
  );
}

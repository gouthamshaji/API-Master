'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { Zap, Search, User, LogOut, LayoutDashboard, ChevronDown, Menu, X } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';

const NAV_LINKS = [
  { href: '/marketplace', label: 'Marketplace' },
  { href: '/dashboard',   label: 'Dashboard' },
];

interface HeaderProps {
  onMenuClick?: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
  const pathname    = usePathname();
  const router      = useRouter();
  const { user, logout } = useAuth();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [searchValue, setSearchValue]   = useState('');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMarketplace = pathname === '/marketplace';

  // On mount + when path changes, sync the header search with the URL param
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setSearchValue(params.get('search') ?? '');
  }, [pathname]);

  const handleLogout = async () => {
    setUserMenuOpen(false);
    await logout();
    toast.success('Logged out');
  };

  const handleSearchChange = (val: string) => {
    setSearchValue(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      const encoded = encodeURIComponent(val);
      if (isMarketplace) {
        // Update URL in-place so the ApiGrid picks up the change
        router.replace(val ? `/marketplace?search=${encoded}` : '/marketplace', { scroll: false } as never);
      }
    }, 300);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && searchValue.trim()) {
      e.preventDefault();
      router.push(`/marketplace?search=${encodeURIComponent(searchValue.trim())}`);
    }
  };

  const clearSearch = () => {
    setSearchValue('');
    if (isMarketplace) router.replace('/marketplace', { scroll: false } as never);
  };

  return (
    <header className="fixed top-0 left-0 right-0 h-16 bg-[#121212]/95 backdrop-blur-sm border-b border-white/8 z-30 flex items-center px-4 gap-4">
      {/* Mobile menu button */}
      {onMenuClick && (
        <button
          onClick={onMenuClick}
          className="lg:hidden text-[#666] hover:text-white p-1.5 rounded-lg hover:bg-white/5 transition-colors"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>
      )}

      {/* Logo */}
      <Link href="/" className="flex items-center gap-2 shrink-0">
        <div className="w-7 h-7 rounded-lg bg-[#6C5CE7] flex items-center justify-center shadow-[0_0_12px_rgba(108,92,231,0.4)]">
          <Zap className="w-4 h-4 text-white" fill="white" />
        </div>
        <span className="font-bold text-white text-sm tracking-tight hidden sm:block">APIMaster</span>
      </Link>

      {/* Search */}
      <div className="flex-1 max-w-sm mx-auto hidden md:block">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#666]" />
          <input
            type="search"
            value={searchValue}
            onChange={(e) => handleSearchChange(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder="Search APIs..."
            aria-label="Search APIs"
            className="w-full bg-[#1A1A1A] border border-white/10 rounded-full pl-9 pr-8 py-1.5 text-sm text-white placeholder:text-[#666] focus:outline-none focus:border-[#6C5CE7]/50 focus:ring-1 focus:ring-[#6C5CE7]/20 transition-all"
          />
          {searchValue && (
            <button
              onClick={clearSearch}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#555] hover:text-[#B0B0B0] transition-colors"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Nav links */}
      <nav className="hidden lg:flex items-center gap-1">
        {NAV_LINKS.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors',
              pathname === href || pathname.startsWith(href + '/')
                ? 'text-white bg-white/8'
                : 'text-[#B0B0B0] hover:text-white hover:bg-white/5'
            )}
          >
            {label}
          </Link>
        ))}
      </nav>

      {/* User menu */}
      <div className="ml-auto relative">
        {user ? (
          <>
            <button
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm text-[#B0B0B0] hover:text-white hover:bg-white/5 transition-colors"
            >
              <div className="w-6 h-6 rounded-full bg-[#6C5CE7]/20 border border-[#6C5CE7]/30 flex items-center justify-center">
                <span className="text-[10px] font-bold text-[#A78BFA]">
                  {user.name.charAt(0).toUpperCase()}
                </span>
              </div>
              <span className="hidden sm:block max-w-[100px] truncate">{user.name}</span>
              <ChevronDown className={cn('w-3.5 h-3.5 transition-transform', userMenuOpen && 'rotate-180')} />
            </button>

            {userMenuOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setUserMenuOpen(false)} />
                <div className="absolute right-0 top-full mt-1.5 w-52 bg-[#1A1A1A] border border-white/10 rounded-xl shadow-[0_8px_24px_rgba(0,0,0,0.5)] z-20 py-1 overflow-hidden">
                  <div className="px-3 py-2.5 border-b border-white/8">
                    <p className="text-xs font-semibold text-white">{user.name}</p>
                    <p className="text-[11px] text-[#666] truncate">{user.email}</p>
                  </div>
                  <Link
                    href="/dashboard"
                    onClick={() => setUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 text-sm text-[#B0B0B0] hover:text-white hover:bg-white/5 transition-colors"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    Dashboard
                  </Link>
                  {user.role === 'ADMIN' && (
                    <Link
                      href="/admin/dashboard"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 text-sm text-[#B0B0B0] hover:text-white hover:bg-white/5 transition-colors"
                    >
                      <User className="w-4 h-4" />
                      Admin Portal
                    </Link>
                  )}
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-[#B0B0B0] hover:text-[#D63031] hover:bg-[#D63031]/8 transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    Logout
                  </button>
                </div>
              </>
            )}
          </>
        ) : (
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="px-3 py-1.5 text-sm font-medium text-[#B0B0B0] hover:text-white transition-colors"
            >
              Login
            </Link>
            <Link
              href="/register"
              className="px-3 py-1.5 text-sm font-semibold bg-[#6C5CE7] hover:bg-[#5649C0] text-white rounded-lg transition-colors"
            >
              Sign up
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}

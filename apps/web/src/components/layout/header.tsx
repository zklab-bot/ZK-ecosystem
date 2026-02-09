'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Search, Bell, ChevronDown, User, Settings, LogOut } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';

interface HeaderProps {
  title: string;
  subtitle?: string;
  user?: {
    name: string;
    email: string;
  } | null;
  onLogout?: () => void;
}

export function Header({ title, subtitle, user, onLogout }: HeaderProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifications] = useState(3);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="flex items-center justify-between h-16 px-6 bg-zk-card/50 border-b border-zk-border backdrop-blur-sm">
      {/* Left: Title */}
      <div className="flex flex-col">
        <h1 className="text-lg font-semibold text-zk-text">{title}</h1>
        {subtitle && (
          <p className="text-xs text-zk-muted">{subtitle}</p>
        )}
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-3">
        {/* Search */}
        <div className="relative">
          {searchOpen ? (
            <div className="animate-fade-in">
              <Input
                placeholder="Search..."
                className="w-64 h-9 text-sm"
                icon={<Search className="w-4 h-4" />}
                autoFocus
                onBlur={() => setSearchOpen(false)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setSearchOpen(false);
                }}
              />
            </div>
          ) : (
            <button
              onClick={() => setSearchOpen(true)}
              className={cn(
                'flex items-center justify-center w-9 h-9 rounded-lg',
                'text-zk-muted hover:text-zk-text',
                'hover:bg-zk-dark border border-transparent hover:border-zk-border',
                'transition-all duration-200'
              )}
              aria-label="Search"
            >
              <Search className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Notifications */}
        <button
          className={cn(
            'relative flex items-center justify-center w-9 h-9 rounded-lg',
            'text-zk-muted hover:text-zk-text',
            'hover:bg-zk-dark border border-transparent hover:border-zk-border',
            'transition-all duration-200'
          )}
          aria-label="Notifications"
        >
          <Bell className="w-4 h-4" />
          {notifications > 0 && (
            <span
              className={cn(
                'absolute -top-0.5 -right-0.5',
                'flex items-center justify-center w-4 h-4 rounded-full',
                'bg-zk-accent text-[10px] font-bold text-zk-darker',
                'shadow-[0_0_6px_rgba(6,182,212,0.4)]'
              )}
            >
              {notifications}
            </span>
          )}
        </button>

        {/* Divider */}
        <div className="w-px h-6 bg-zk-border" />

        {/* User menu */}
        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className={cn(
              'flex items-center gap-2 px-2 py-1.5 rounded-lg',
              'hover:bg-zk-dark border border-transparent hover:border-zk-border',
              'transition-all duration-200'
            )}
          >
            <div className="w-8 h-8 rounded-full bg-zk-accent/20 border border-zk-accent/30 flex items-center justify-center">
              <span className="text-xs font-semibold text-zk-accent uppercase">
                {user?.name?.charAt(0) || 'U'}
              </span>
            </div>
            <div className="hidden sm:flex flex-col items-start">
              <span className="text-sm font-medium text-zk-text">
                {user?.name || 'User'}
              </span>
            </div>
            <ChevronDown
              className={cn(
                'w-3.5 h-3.5 text-zk-muted transition-transform duration-200',
                menuOpen && 'rotate-180'
              )}
            />
          </button>

          {/* Dropdown menu */}
          {menuOpen && (
            <div
              className={cn(
                'absolute right-0 top-full mt-2 w-56',
                'bg-zk-card border border-zk-border rounded-xl',
                'shadow-xl shadow-black/30',
                'animate-fade-in z-50',
                'overflow-hidden'
              )}
            >
              {/* User info in dropdown */}
              <div className="px-4 py-3 border-b border-zk-border">
                <p className="text-sm font-medium text-zk-text">
                  {user?.name || 'User'}
                </p>
                <p className="text-xs text-zk-muted truncate">
                  {user?.email || 'user@example.com'}
                </p>
              </div>

              <div className="py-1">
                <button
                  className={cn(
                    'flex items-center gap-3 w-full px-4 py-2.5 text-sm',
                    'text-zk-muted hover:text-zk-text hover:bg-zk-dark',
                    'transition-colors duration-150'
                  )}
                >
                  <User className="w-4 h-4" />
                  Profile
                </button>
                <button
                  className={cn(
                    'flex items-center gap-3 w-full px-4 py-2.5 text-sm',
                    'text-zk-muted hover:text-zk-text hover:bg-zk-dark',
                    'transition-colors duration-150'
                  )}
                >
                  <Settings className="w-4 h-4" />
                  Settings
                </button>
              </div>

              <div className="border-t border-zk-border py-1">
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onLogout?.();
                  }}
                  className={cn(
                    'flex items-center gap-3 w-full px-4 py-2.5 text-sm',
                    'text-zk-muted hover:text-zk-error hover:bg-zk-error/5',
                    'transition-colors duration-150'
                  )}
                >
                  <LogOut className="w-4 h-4" />
                  Logout
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

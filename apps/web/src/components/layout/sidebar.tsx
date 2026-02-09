'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Bot,
  Play,
  Users,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Zap,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
}

const navItems: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Workers', href: '/workers', icon: Bot },
  { label: 'Executions', href: '/executions', icon: Play },
  { label: 'Leads', href: '/leads', icon: Users },
];

interface SidebarProps {
  user?: {
    name: string;
    email: string;
  } | null;
  onLogout?: () => void;
}

export function Sidebar({ user, onLogout }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname();

  return (
    <aside
      className={cn(
        'relative flex flex-col h-full bg-zk-card border-r border-zk-border',
        'transition-all duration-300 ease-in-out',
        collapsed ? 'w-[68px]' : 'w-[240px]'
      )}
    >
      {/* Logo */}
      <div className="flex items-center h-16 px-4 border-b border-zk-border">
        <Link href="/dashboard" className="flex items-center gap-3 group">
          <div
            className={cn(
              'flex items-center justify-center w-9 h-9 rounded-lg',
              'bg-zk-accent/10 border border-zk-accent/20',
              'group-hover:bg-zk-accent/20 group-hover:border-zk-accent/30',
              'transition-all duration-200',
              'shadow-[0_0_10px_rgba(6,182,212,0.15)]'
            )}
          >
            <Zap className="w-5 h-5 text-zk-accent" />
          </div>
          {!collapsed && (
            <div className="flex flex-col animate-fade-in">
              <span className="text-sm font-bold text-zk-text tracking-wider">
                ZK <span className="text-zk-accent">Lab</span>
              </span>
              <span className="text-[10px] text-zk-muted font-mono tracking-widest uppercase">
                AI Platform
              </span>
            </div>
          )}
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive =
            pathname === item.href || pathname?.startsWith(item.href + '/');
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg',
                'transition-all duration-200 group relative',
                isActive
                  ? [
                      'bg-zk-accent/10 text-zk-accent border border-zk-accent/20',
                      'shadow-[0_0_10px_rgba(6,182,212,0.08)]',
                    ].join(' ')
                  : [
                      'text-zk-muted hover:text-zk-text hover:bg-zk-dark',
                      'border border-transparent',
                    ].join(' '),
                collapsed && 'justify-center px-2'
              )}
              title={collapsed ? item.label : undefined}
            >
              {/* Active indicator bar */}
              {isActive && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-zk-accent rounded-r-full" />
              )}

              <Icon
                className={cn(
                  'w-5 h-5 flex-shrink-0',
                  isActive
                    ? 'text-zk-accent'
                    : 'text-zk-muted group-hover:text-zk-text'
                )}
              />

              {!collapsed && (
                <span
                  className={cn(
                    'text-sm font-medium animate-fade-in',
                    isActive ? 'text-zk-accent' : ''
                  )}
                >
                  {item.label}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* User info + Logout */}
      <div className="border-t border-zk-border p-3">
        {user && !collapsed && (
          <div className="flex items-center gap-3 px-3 py-2 mb-2 animate-fade-in">
            <div className="w-8 h-8 rounded-full bg-zk-accent/20 border border-zk-accent/30 flex items-center justify-center">
              <span className="text-xs font-semibold text-zk-accent uppercase">
                {user.name?.charAt(0) || 'U'}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-zk-text truncate">
                {user.name}
              </p>
              <p className="text-xs text-zk-muted truncate">{user.email}</p>
            </div>
          </div>
        )}

        {user && collapsed && (
          <div className="flex justify-center mb-2">
            <div className="w-8 h-8 rounded-full bg-zk-accent/20 border border-zk-accent/30 flex items-center justify-center">
              <span className="text-xs font-semibold text-zk-accent uppercase">
                {user.name?.charAt(0) || 'U'}
              </span>
            </div>
          </div>
        )}

        {onLogout && (
          <button
            onClick={onLogout}
            className={cn(
              'flex items-center gap-3 w-full px-3 py-2 rounded-lg',
              'text-zk-muted hover:text-zk-error hover:bg-zk-error/5',
              'transition-all duration-200 border border-transparent',
              'hover:border-zk-error/10',
              collapsed && 'justify-center px-2'
            )}
            title={collapsed ? 'Logout' : undefined}
          >
            <LogOut className="w-4 h-4 flex-shrink-0" />
            {!collapsed && (
              <span className="text-sm font-medium">Logout</span>
            )}
          </button>
        )}
      </div>

      {/* Collapse toggle */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className={cn(
          'absolute -right-3 top-20 z-10',
          'flex items-center justify-center w-6 h-6 rounded-full',
          'bg-zk-card border border-zk-border',
          'text-zk-muted hover:text-zk-accent hover:border-zk-accent/30',
          'transition-all duration-200',
          'shadow-md'
        )}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {collapsed ? (
          <ChevronRight className="w-3.5 h-3.5" />
        ) : (
          <ChevronLeft className="w-3.5 h-3.5" />
        )}
      </button>
    </aside>
  );
}

'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Sidebar } from '@/components/layout/sidebar';
import { Header } from '@/components/layout/header';
import { api } from '@/lib/api';

/**
 * Map pathnames to page titles for the header.
 */
function getPageTitle(pathname: string): { title: string; subtitle?: string } {
  const routes: Record<string, { title: string; subtitle?: string }> = {
    '/dashboard': {
      title: 'Dashboard',
      subtitle: 'Overview of your AI automation platform',
    },
    '/workers': {
      title: 'Workers',
      subtitle: 'Manage your AI worker agents',
    },
    '/executions': {
      title: 'Executions',
      subtitle: 'Monitor worker execution history',
    },
    '/leads': {
      title: 'Leads',
      subtitle: 'View and manage collected leads',
    },
  };

  // Check for exact match first
  if (routes[pathname]) {
    return routes[pathname];
  }

  // Check for prefix match (e.g., /workers/123)
  for (const [route, meta] of Object.entries(routes)) {
    if (pathname.startsWith(route + '/')) {
      return { title: meta.title, subtitle: 'Detail view' };
    }
  }

  return { title: 'ZK Lab' };
}

interface UserInfo {
  name: string;
  email: string;
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loading, setLoading] = useState(true);

  const { title, subtitle } = getPageTitle(pathname);

  useEffect(() => {
    // Check for stored auth token
    const token =
      typeof window !== 'undefined'
        ? localStorage.getItem('zk_token')
        : null;

    if (!token) {
      router.push('/login');
      return;
    }

    api.setToken(token);

    // Fetch current user
    api
      .getMe()
      .then((userData) => {
        setUser({ name: userData.name, email: userData.email });
        setLoading(false);
      })
      .catch(() => {
        // Token invalid or expired
        localStorage.removeItem('zk_token');
        api.setToken(null);
        router.push('/login');
      });
  }, [router]);

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Ignore logout errors
    } finally {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('zk_token');
      }
      router.push('/login');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-zk-darker">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-2 border-zk-accent/30 border-t-zk-accent rounded-full animate-spin" />
          <p className="text-sm text-zk-muted font-mono">Initializing...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-[auto_1fr] grid-rows-[auto_1fr] h-screen bg-zk-darker overflow-hidden">
      {/* Sidebar — spans full height */}
      <div className="row-span-2">
        <Sidebar user={user} onLogout={handleLogout} />
      </div>

      {/* Header — top right */}
      <Header
        title={title}
        subtitle={subtitle}
        user={user}
        onLogout={handleLogout}
      />

      {/* Main content — bottom right */}
      <main className="overflow-y-auto bg-zk-darker">
        <div className="p-6 max-w-[1400px] mx-auto">{children}</div>
      </main>
    </div>
  );
}

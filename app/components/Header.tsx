'use client';

import { useParams, usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { platformName } from '../lib/api';
import { useApi } from '../lib/cache';
import { SidebarTrigger } from '../../components/ui/sidebar';
import { Breadcrumb, type BreadcrumbEntry } from '../../components/ui/breadcrumb';

function useCrumbs(): BreadcrumbEntry[] {
      const path = usePathname();
      const params = useParams<{ src?: string; id?: string }>();
      const search = useSearchParams();
      const src = params.src ?? search.get('src') ?? undefined;
      const jobId = params.id ?? search.get('job') ?? undefined;
      const jobs = useApi<{ jobs: { id: string; title: string }[] }>(
            src && jobId ? `platforms/${src}/jobs` : null,
            { revalidateOnFocus: false, revalidateIfStale: false },
      );
      const apps = useApi<{ job: string | null }[]>(
            src && jobId ? `platforms/${src}/jobs/${jobId}/applications` : null,
            { revalidateOnFocus: false },
      );
      const jobTitle =
            search.get('t') ||
            jobs.data?.jobs.find((job) => job.id === jobId)?.title ||
            apps.data?.find((app) => app.job)?.job ||
            (jobId ? `آگهی ${jobId}` : '');
      const home: BreadcrumbEntry = { label: 'داشبورد', href: '/' };

      if (path.startsWith('/settings')) return [home, { label: 'تنظیمات و اتصال‌ها' }];
      if (path.startsWith('/tasks')) return [home, { label: 'وظایف' }];
      if (path.startsWith('/assistant')) return [home, { label: 'دستیار استخدام' }];
      if (path.startsWith('/report')) {
            const crumbs: BreadcrumbEntry[] = [home];
            if (src) crumbs.push({ label: `آگهی‌های ${platformName(src)}`, href: `/p/${src}` });
            if (jobId && src) crumbs.push({ label: jobTitle, href: `/p/${src}/jobs/${jobId}` });
            crumbs.push({ label: 'گزارش‌ها' });
            return crumbs;
      }
      if (src && params.id && path.endsWith('/chat'))
            return [
                  home,
                  { label: `آگهی‌های ${platformName(src)}`, href: `/p/${src}` },
                  { label: jobTitle, href: `/p/${src}/jobs/${params.id}` },
                  { label: 'گفت‌وگو' },
            ];
      if (src && params.id)
            return [
                  home,
                  { label: `آگهی‌های ${platformName(src)}`, href: `/p/${src}` },
                  { label: jobTitle },
            ];
      if (src) return [home, { label: `آگهی‌های ${platformName(src)}` }];
      return [{ label: 'داشبورد' }];
}

function ThemeToggle() {
      const [theme, setTheme] = useState<'light' | 'dark'>('light');
      useEffect(
            () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'),
            [],
      );
      const flip = () => {
            const next = theme === 'dark' ? 'light' : 'dark';
            setTheme(next);
            document.documentElement.dataset.theme = next;
            try {
                  localStorage.setItem('ats-theme', next);
            } catch {
                  /* Storage may be unavailable. */
            }
      };
      return (
            <button
                  className="btn sm theme-btn"
                  onClick={flip}
                  title="تغییر حالت نمایش"
                  aria-label="تغییر حالت نمایش"
            >
                  <span aria-hidden>{theme === 'dark' ? '☀' : '☾'}</span>
                  <span className="l">{theme === 'dark' ? 'حالت روشن' : 'حالت تیره'}</span>
            </button>
      );
}

function Logout() {
      const me = useApi<{ enabled: boolean; user: string | null }>('auth/me', {
            revalidateOnFocus: false,
      });
      if (!me.data?.enabled || !me.data.user) return null;
      const out = async () => {
            await fetch('/api/auth/logout', { method: 'POST' });
            try {
                  localStorage.setItem('ats-cache-v1', '[]');
            } catch {
                  /* Storage may be unavailable. */
            }
            location.href = '/login';
      };
      return (
            <button className="btn sm ghost" onClick={out} title={me.data.user}>
                  خروج ({me.data.user})
            </button>
      );
}

function HeaderInner() {
      const crumbs = useCrumbs();
      const path = usePathname();
      if (path.startsWith('/login')) return null;
      return (
            <header className="app-header">
                  <SidebarTrigger className="mobile-sidebar-trigger" />
                  <Breadcrumb items={crumbs} />
                  <Logout />
                  <ThemeToggle />
            </header>
      );
}

export default function Header() {
      return (
            <Suspense fallback={<header className="app-header" />}>
                  <HeaderInner />
            </Suspense>
      );
}

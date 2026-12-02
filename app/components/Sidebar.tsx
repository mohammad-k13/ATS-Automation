'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
      BriefcaseBusiness,
      ChartNoAxesCombined,
      ClipboardList,
      House,
      Settings2,
      Bot,
} from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { platformName, type Status } from '../lib/api';
import { refresh, useApi } from '../lib/cache';
import {
      Sidebar as SidebarRoot,
      SidebarContent,
      SidebarFooter,
      SidebarGroup,
      SidebarGroupLabel,
      SidebarHeader,
      SidebarMenu,
      SidebarMenuItem,
      SidebarTrigger,
      useSidebar,
} from '../../components/ui/sidebar';

export function tokenState(t: Status['platforms'][number]['token']) {
      if (!t.hasToken) return { cls: 'bad', label: 'بدون توکن' };
      if (!t.valid) return { cls: 'bad', label: 'توکن نامعتبر' };
      const mins = Math.round((new Date(t.expiresAt!).getTime() - Date.now()) / 60000);
      const label =
            mins >= 60
                  ? `${Math.floor(mins / 60).toLocaleString('fa-IR')} ساعت`
                  : `${mins.toLocaleString('fa-IR')} دقیقه`;
      return { cls: mins < 30 ? 'warn' : 'ok', label };
}

function NavLink({
      href,
      label,
      icon,
      active,
      status,
}: {
      href: string;
      label: string;
      icon: ReactNode;
      active: boolean;
      status?: ReactNode;
}) {
      const { setMobileOpen } = useSidebar();
      return (
            <SidebarMenuItem>
                  <Link
                        href={href}
                        onClick={() => setMobileOpen(false)}
                        className={`nav-item ${active ? 'active' : ''}`}
                        aria-current={active ? 'page' : undefined}
                        title={label}
                  >
                        <span className="sidebar-nav-icon" aria-hidden="true">
                              {icon}
                        </span>
                        <span className="sidebar-label">{label}</span>
                        {status && <span className="sidebar-status">{status}</span>}
                  </Link>
            </SidebarMenuItem>
      );
}

export default function AppSidebar() {
      const path = usePathname();
      const onLogin = path.startsWith('/login');
      const { data: st } = useApi<Status>(onLogin ? null : 'status', { refreshInterval: 60_000 });
      useEffect(() => {
            const load = () => refresh('status');
            window.addEventListener('ats:status', load);
            return () => window.removeEventListener('ats:status', load);
      }, []);
      if (onLogin) return null;
      return (
            <SidebarRoot>
                  <SidebarHeader>
                        <div className="sidebar-brand">
                              <span className="sidebar-brand-mark">A</span>
                              <span className="sidebar-label">فضای کار ATS</span>
                        </div>
                        <SidebarTrigger />
                  </SidebarHeader>
                  <SidebarContent>
                        <SidebarGroup>
                              <SidebarGroupLabel>فضای کار</SidebarGroupLabel>
                              <SidebarMenu>
                                    <NavLink
                                          href="/"
                                          label="نمای کلی"
                                          icon={<House size={18} />}
                                          active={path === '/'}
                                    />
                                    {st?.platforms.map((p) => {
                                          const ts = tokenState(p.token);
                                          return (
                                                <NavLink
                                                      key={p.name}
                                                      href={`/p/${p.name}`}
                                                      label={platformName(p.name)}
                                                      icon={<BriefcaseBusiness size={18} />}
                                                      active={path.startsWith(`/p/${p.name}`)}
                                                      status={
                                                            <span
                                                                  className={`dot ${ts.cls}`}
                                                                  title={`توکن: ${ts.label}`}
                                                            />
                                                      }
                                                />
                                          );
                                    })}
                                    {st && !st.platforms.length && (
                                          <div className="sidebar-empty">هنوز منبعی متصل نیست</div>
                                    )}
                              </SidebarMenu>
                        </SidebarGroup>
                        <SidebarGroup>
                              <SidebarGroupLabel>مدیریت</SidebarGroupLabel>
                              <SidebarMenu>
                                    <NavLink
                                          href="/tasks"
                                          label="وظایف"
                                          icon={<ClipboardList size={18} />}
                                          active={path.startsWith('/tasks')}
                                    />
                                    <NavLink
                                          href="/assistant"
                                          label="دستیار استخدام"
                                          icon={<Bot size={18} />}
                                          active={
                                                path.startsWith('/assistant') ||
                                                path.endsWith('/chat')
                                          }
                                    />
                                    <NavLink
                                          href="/report"
                                          label="گزارش‌ها"
                                          icon={<ChartNoAxesCombined size={18} />}
                                          active={path.startsWith('/report')}
                                    />
                                    <NavLink
                                          href="/settings"
                                          label="تنظیمات"
                                          icon={<Settings2 size={18} />}
                                          active={path.startsWith('/settings')}
                                    />
                              </SidebarMenu>
                        </SidebarGroup>
                  </SidebarContent>
                  <SidebarFooter>
                        {st &&
                              (st.ai.provider === 'keyword' ? (
                                    <span className="badge warn sidebar-label">
                                          حالت بدون هوش مصنوعی
                                    </span>
                              ) : (
                                    <span className="sidebar-label ltr">AI · {st.ai.model}</span>
                              ))}
                  </SidebarFooter>
            </SidebarRoot>
      );
}

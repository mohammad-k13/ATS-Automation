'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { PanelLeft, X } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

type SidebarContextValue = {
      open: boolean;
      mobileOpen: boolean;
      setMobileOpen: (open: boolean) => void;
      toggle: () => void;
};
const SidebarContext = createContext<SidebarContextValue | null>(null);

export function useSidebar() {
      const context = useContext(SidebarContext);
      if (!context) throw new Error('Sidebar components require SidebarProvider');
      return context;
}

export function SidebarProvider({ children }: { children: ReactNode }) {
      const [open, setOpen] = useState(true);
      const [mobileOpen, setMobileOpen] = useState(false);
      const toggle = useCallback(() => {
            if (window.matchMedia('(max-width: 760px)').matches) setMobileOpen((value) => !value);
            else setOpen((value) => !value);
      }, []);
      useEffect(() => {
            const onKeyDown = (event: KeyboardEvent) => {
                  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'b') {
                        event.preventDefault();
                        toggle();
                  }
            };
            window.addEventListener('keydown', onKeyDown);
            return () => window.removeEventListener('keydown', onKeyDown);
      }, [toggle]);
      return (
            <SidebarContext.Provider value={{ open, mobileOpen, setMobileOpen, toggle }}>
                  <div className="shell" data-sidebar-state={open ? 'expanded' : 'collapsed'}>
                        {children}
                  </div>
            </SidebarContext.Provider>
      );
}

export function SidebarTrigger({ className = '' }: { className?: string }) {
      const { toggle } = useSidebar();
      return (
            <button
                  type="button"
                  className={`sidebar-trigger ${className}`}
                  onClick={toggle}
                  aria-label="باز و بسته کردن منو"
                  title="باز و بسته کردن منو"
            >
                  <PanelLeft size={19} aria-hidden="true" />
            </button>
      );
}

export function Sidebar({ children }: { children: ReactNode }) {
      const { mobileOpen, setMobileOpen } = useSidebar();
      return (
            <>
                  <aside className="sidebar app-sidebar" dir="rtl" aria-label="ناوبری اصلی">
                        {children}
                  </aside>
                  <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
                        <Dialog.Portal>
                              <Dialog.Overlay className="sidebar-overlay" />
                              <Dialog.Content
                                    className="sidebar-mobile"
                                    dir="rtl"
                                    aria-describedby={undefined}
                              >
                                    <Dialog.Title className="sr-only">منوی اصلی</Dialog.Title>
                                    <Dialog.Close
                                          className="sidebar-mobile-close"
                                          aria-label="بستن منو"
                                    >
                                          <X size={20} />
                                    </Dialog.Close>
                                    {children}
                              </Dialog.Content>
                        </Dialog.Portal>
                  </Dialog.Root>
            </>
      );
}

export function SidebarHeader({ children }: { children: ReactNode }) {
      return <div className="sidebar-header">{children}</div>;
}
export function SidebarContent({ children }: { children: ReactNode }) {
      return <div className="sidebar-content">{children}</div>;
}
export function SidebarFooter({ children }: { children: ReactNode }) {
      return <div className="sidebar-footer">{children}</div>;
}
export function SidebarGroup({ children }: { children: ReactNode }) {
      return <div className="sidebar-group">{children}</div>;
}
export function SidebarGroupLabel({ children }: { children: ReactNode }) {
      return <div className="nav-title">{children}</div>;
}
export function SidebarMenu({ children }: { children: ReactNode }) {
      return <div className="sidebar-menu">{children}</div>;
}
export function SidebarMenuItem({ children }: { children: ReactNode }) {
      return <div className="sidebar-menu-item">{children}</div>;
}

import type { Metadata } from 'next';
import './globals.css';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import { CacheProvider } from './lib/cache';
import { SidebarProvider } from '../components/ui/sidebar';

export const metadata: Metadata = { title: 'سامانه جذب', description: 'غربالگری هوشمند رزومه‌ها' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
      return (
            <html lang="fa" dir="rtl" suppressHydrationWarning>
                  <head>
                        {/* apply the saved theme before first paint */}
                        <script
                              dangerouslySetInnerHTML={{
                                    __html: `try{var t=localStorage.getItem("ats-theme");if(t)document.documentElement.dataset.theme=t}catch(e){}`,
                              }}
                        />
                  </head>
                  <body>
                        <CacheProvider>
                              <SidebarProvider>
                                    <Sidebar />
                                    <div className="main-col">
                                          <Header />
                                          <main className="content">{children}</main>
                                    </div>
                              </SidebarProvider>
                        </CacheProvider>
                  </body>
            </html>
      );
}

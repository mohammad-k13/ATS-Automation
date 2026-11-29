import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';

export type BreadcrumbEntry = { label: string; href?: string };

export function Breadcrumb({ items }: { items: BreadcrumbEntry[] }) {
      return (
            <nav className="crumbs grow" aria-label="مسیر صفحه">
                  <ol className="breadcrumb-list">
                        {items.map((item, index) => (
                              <li
                                    className="breadcrumb-item"
                                    key={`${item.href ?? 'current'}-${index}`}
                              >
                                    {index > 0 && (
                                          <ChevronLeft
                                                className="breadcrumb-separator"
                                                size={15}
                                                aria-hidden="true"
                                          />
                                    )}
                                    {item.href && index < items.length - 1 ? (
                                          <Link href={item.href}>{item.label}</Link>
                                    ) : (
                                          <span
                                                className="cur"
                                                aria-current="page"
                                                title={item.label}
                                          >
                                                {item.label}
                                          </span>
                                    )}
                              </li>
                        ))}
                  </ol>
            </nav>
      );
}

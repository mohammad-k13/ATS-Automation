'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import ChatView from '../components/chat/ChatView';
import ThreadList from '../components/chat/ThreadList';
import { platformName } from '../lib/api';
import { useApi } from '../lib/cache';

const GLOBAL = '__global__';

export default function AssistantPage() {
      const [threadId, setThreadId] = useState<string | null>(null);
      const contexts = useApi<{
            sources: string[];
            jobs: { source: string; id: string; title: string }[];
      }>('assistant/context');
      const [source, setSource] = useState('');
      const selected = source || contexts.data?.sources[0] || '';
      const jobs = contexts.data?.jobs.filter((job) => job.source === selected) ?? [];
      return (
            <div className="assistant-page">
                  <header className="page-head">
                        <div>
                              <h1>دستیار استخدام</h1>
                              <p>
                                    در حالت سراسری، دربارهٔ همهٔ داده‌های ذخیره‌شده بپرسید؛ برای تمرکز
                                    بیشتر یک موقعیت را باز کنید.
                              </p>
                        </div>
                  </header>
                  <div className="assistant-context-picker">
                        <span className="badge accent">محدوده فعلی: سراسری</span>
                        <label htmlFor="assistant-source">تغییر به موقعیت شغلی</label>
                        <select
                              id="assistant-source"
                              className="input"
                              value={selected}
                              onChange={(event) => setSource(event.target.value)}
                        >
                              {(contexts.data?.sources ?? []).map((name) => (
                                    <option key={name} value={name}>
                                          {platformName(name)}
                                    </option>
                              ))}
                        </select>
                        {jobs.length ? (
                              <div className="assistant-job-links">
                                    {jobs.map((job) => (
                                          <Button key={job.id} asChild variant="outline" size="sm">
                                                <Link href={`/p/${selected}/jobs/${job.id}/chat`}>
                                                      {job.title}
                                                </Link>
                                          </Button>
                                    ))}
                              </div>
                        ) : (
                              <span className="small muted">
                                    {contexts.firstLoad
                                          ? 'در حال دریافت موقعیت‌ها…'
                                          : 'موقعیتی برای این منبع پیدا نشد.'}
                              </span>
                        )}
                  </div>
                  <div className="chat-page">
                        <aside className="panel chat-threads">
                              <ThreadList
                                    src={GLOBAL}
                                    jobId={GLOBAL}
                                    current={threadId}
                                    onSelect={setThreadId}
                              />
                        </aside>
                        <section className="panel chat-main">
                              <ChatView
                                    key={threadId ?? 'new'}
                                    src={GLOBAL}
                                    jobId={GLOBAL}
                                    threadId={threadId}
                                    onThreadChange={setThreadId}
                                    large
                              />
                        </section>
                  </div>
            </div>
      );
}

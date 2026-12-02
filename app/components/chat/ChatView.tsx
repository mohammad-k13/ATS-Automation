'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Check, CircleAlert, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { downloadXlsx } from '@/core/ats/infra/xlsx';
import { fa } from '../../lib/api';
import { mutate, useApi } from '../../lib/cache';
import Markdown from './Markdown';

export interface ExportTable {
      id: string;
      title: string;
      columns: string[];
      rows: (string | number)[][];
}
export interface Msg {
      role: 'user' | 'assistant';
      content: string;
      exports?: ExportTable[];
      at?: string;
      steps?: string[];
      controls?: { label: string; action: 'reply' | 'navigate'; value: string }[];
}
export interface Thread {
      id: string;
      title: string;
      updatedAt: string;
      count: number;
      messages: Msg[];
}

const SUGGEST = [
      'سه نفر برتر را مقایسه کن',
      'چرا بیشتر رزومه‌ها رد شدند؟',
      'اکسل افراد قبول و تایید نسبی با تلفن، امتیاز و هشدارها',
      'چه کسی را برای مصاحبه پیشنهاد می‌کنی؟',
];
const GLOBAL_SUGGEST = [
      'در همهٔ منابع چند کارجوی تایید شده داریم؟',
      'موقعیت‌های شغلی ذخیره‌شده را خلاصه کن',
      'کدام واحد بیشترین رزومه را دریافت کرده است؟',
];

function stepLabel(step: string, running = false) {
      if (step === 'request') return 'درخواست در سرور دریافت شد';
      if (step === 'context') return 'داده‌های محدوده بارگذاری شد';
      if (step === 'model')
            return running ? 'در حال دریافت پاسخ هوش مصنوعی' : 'پاسخ هوش مصنوعی دریافت شد';
      return 'پاسخ در گفتگو ذخیره شد';
}

function ProgressSteps({ steps, busy, error }: { steps: string[]; busy: boolean; error?: string }) {
      return (
            <details className="chat-progress" open={busy || undefined}>
                  <summary>
                        {busy ? (
                              <LoaderCircle className="chat-progress-spin" size={16} />
                        ) : error ? (
                              <CircleAlert size={16} />
                        ) : (
                              <Check size={16} />
                        )}
                        <span>
                              {busy
                                    ? 'در حال پاسخ‌گویی…'
                                    : error
                                      ? 'درخواست کامل نشد'
                                      : 'مراحل انجام پاسخ'}
                        </span>
                  </summary>
                  <ol>
                        {steps.map((step, index) => {
                              const running =
                                    busy && index === steps.length - 1 && step === 'model';
                              return (
                                    <li key={`${step}-${index}`}>
                                          {running ? (
                                                <LoaderCircle
                                                      className="chat-progress-spin"
                                                      size={14}
                                                />
                                          ) : (
                                                <Check size={14} />
                                          )}
                                          <span>{stepLabel(step, running)}</span>
                                    </li>
                              );
                        })}
                        {busy && steps.length === 0 && (
                              <li>
                                    <LoaderCircle className="chat-progress-spin" size={14} />
                                    در حال ارسال درخواست…
                              </li>
                        )}
                  </ol>
            </details>
      );
}

function ExportCard({ t }: { t: ExportTable }) {
      const [open, setOpen] = useState(false);
      const shown = open ? t.rows : t.rows.slice(0, 4);
      return (
            <div className="export-card">
                  <div className="row between">
                        <div>
                              <b>📊 {t.title}</b>
                              <div className="small muted">
                                    {fa(t.rows.length)} ردیف · {fa(t.columns.length - 1)} ستون
                              </div>
                        </div>
                        <button
                              className="btn sm primary"
                              onClick={() => downloadXlsx(t.title, t.columns, t.rows)}
                        >
                              دانلود اکسل
                        </button>
                  </div>
                  {t.rows.length > 0 && (
                        <div className="md-table" style={{ marginTop: 8 }}>
                              <table>
                                    <thead>
                                          <tr>
                                                {t.columns.map((c) => (
                                                      <th key={c}>{c}</th>
                                                ))}
                                          </tr>
                                    </thead>
                                    <tbody>
                                          {shown.map((r, i) => (
                                                <tr key={i}>
                                                      {r.map((v, j) => (
                                                            <td key={j}>
                                                                  {typeof v === 'number'
                                                                        ? fa(v)
                                                                        : v}
                                                            </td>
                                                      ))}
                                                </tr>
                                          ))}
                                    </tbody>
                              </table>
                        </div>
                  )}
                  {t.rows.length > 4 && (
                        <button className="btn sm ghost" onClick={() => setOpen(!open)}>
                              {open ? 'نمایش کمتر' : `نمایش همهٔ ${fa(t.rows.length)} ردیف`}
                        </button>
                  )}
            </div>
      );
}

/**
 * One conversation. threadId = null means "new conversation": the first message creates it.
 */
export default function ChatView({
      src,
      jobId,
      threadId,
      onThreadChange,
      focusIds = [],
      pending,
      onPendingUsed,
      large,
}: {
      src: string;
      jobId: string;
      threadId: string | null;
      onThreadChange: (id: string) => void;
      focusIds?: string[];
      pending?: { text: string; id?: string } | null;
      onPendingUsed?: () => void;
      large?: boolean;
}) {
      const base = `platforms/${src}/jobs/${jobId}`;
      const q = useApi<Thread>(threadId ? `${base}/threads/${threadId}` : null, {
            revalidateOnFocus: false,
      });
      const [optimistic, setOptimistic] = useState<Msg | null>(null);
      const msgs: Msg[] = [
            ...(threadId ? (q.data?.messages ?? []) : []),
            ...(optimistic ? [optimistic] : []),
      ];
      const [text, setText] = useState('');
      const [busy, setBusy] = useState(false);
      const [err, setErr] = useState('');
      const [steps, setSteps] = useState<string[]>([]);
      const box = useRef<HTMLDivElement>(null);

      useEffect(() => {
            box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' });
      }, [msgs.length, busy]);

      const send = async (message: string, extraFocus: string[] = []) => {
            if (!message.trim() || busy) return;
            setErr('');
            setBusy(true);
            setOptimistic({ role: 'user', content: message });
            setText('');
            setSteps([]);
            try {
                  const response = await fetch('/api/assistant/stream', {
                        method: 'POST',
                        headers: { 'content-type': 'application/json' },
                        body: JSON.stringify({
                              src,
                              jobId,
                              threadId,
                              message,
                              focusIds: [...new Set([...focusIds, ...extraFocus])],
                        }),
                  });
                  if (!response.ok) throw new Error((await response.json()).error ?? 'خطای گفتگو');
                  if (!response.body) throw new Error('پاسخ گفتگو دریافت نشد');
                  const reader = response.body.getReader();
                  const decoder = new TextDecoder();
                  let buffer = '';
                  const received: { thread: Thread | null } = { thread: null };
                  const handle = (line: string) => {
                        if (!line.trim()) return;
                        const event = JSON.parse(line);
                        if (event.type === 'step')
                              setSteps((previous) => [...previous, event.step]);
                        if (event.type === 'error') throw new Error(event.error);
                        if (event.type === 'thread') received.thread = event.thread;
                  };
                  while (true) {
                        const { done, value } = await reader.read();
                        if (done) break;
                        buffer += decoder.decode(value, { stream: true });
                        const lines = buffer.split('\n');
                        buffer = lines.pop() ?? '';
                        lines.forEach(handle);
                  }
                  if (buffer) handle(buffer);
                  const t = received.thread;
                  if (!t) throw new Error('گفتگو کامل نشد');
                  await mutate(`${base}/threads/${t.id}`, t, { revalidate: false });
                  mutate(`${base}/threads`);
                  if (t.id !== threadId) onThreadChange(t.id);
            } catch (e: any) {
                  setErr(e.message);
                  setText(message);
            } finally {
                  setOptimistic(null);
                  setBusy(false);
            }
      };

      useEffect(() => {
            if (pending) {
                  send(pending.text, pending.id ? [pending.id] : []);
                  onPendingUsed?.();
            }
            // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [pending]);

      return (
            <div className={`chat-view ${large ? 'large' : ''}`}>
                  <div className="chat-context-bar">
                        <span className="badge accent">
                              {src === '__global__'
                                    ? 'همه منابع و موقعیت‌ها'
                                    : `موقعیت فعلی · ${src}`}
                        </span>
                        {src !== '__global__' && (
                              <Button asChild variant="outline" size="sm">
                                    <Link href="/assistant">رفتن به دستیار سراسری</Link>
                              </Button>
                        )}
                  </div>
                  <div className="chat-msgs" ref={box}>
                        {!msgs.length && !busy && (
                              <div className="msg assistant">
                                    <p>
                                          {src === '__global__'
                                                ? 'من داده‌های ذخیره‌شدهٔ همهٔ منابع را در این محدوده بررسی می‌کنم. از اینجا شروع کنید:'
                                                : 'در این گفتگو روی همین موقعیت شغلی تمرکز می‌کنم. از اینجا شروع کنید:'}
                                    </p>
                                    <div className="chat-controls">
                                          {(src === '__global__' ? GLOBAL_SUGGEST : SUGGEST).map(
                                                (suggestion) => (
                                                      <Button
                                                            key={suggestion}
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() => send(suggestion)}
                                                      >
                                                            {suggestion}
                                                      </Button>
                                                ),
                                          )}
                                    </div>
                              </div>
                        )}
                        {threadId && q.firstLoad && (
                              <div className="skeleton" style={{ height: 80 }} />
                        )}
                        {msgs.map((m, i) => (
                              <div key={i} className="chat-message-group">
                                    <div className={`msg ${m.role}`}>
                                          {m.role === 'assistant' ? (
                                                <Markdown text={m.content} />
                                          ) : (
                                                m.content
                                          )}
                                          {m.exports?.map((t) => (
                                                <ExportCard key={t.id} t={t} />
                                          ))}
                                          {m.controls?.map((control, index) =>
                                                control.action === 'navigate' ? (
                                                      <Button
                                                            key={index}
                                                            asChild
                                                            variant="outline"
                                                            size="sm"
                                                      >
                                                            <Link href={control.value}>
                                                                  {control.label}
                                                            </Link>
                                                      </Button>
                                                ) : (
                                                      <Button
                                                            key={index}
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() => send(control.value)}
                                                      >
                                                            {control.label}
                                                      </Button>
                                                ),
                                          )}
                                    </div>
                                    {m.steps?.length ? (
                                          <ProgressSteps steps={m.steps} busy={false} />
                                    ) : null}
                              </div>
                        ))}
                  </div>
                  {(busy || (steps.length > 0 && (err || !threadId))) && (
                        <ProgressSteps steps={steps} busy={busy} error={err} />
                  )}
                  <form
                        className="chat-form"
                        onSubmit={(e) => {
                              e.preventDefault();
                              send(text);
                        }}
                  >
                        {focusIds.length > 0 && (
                              <div className="small">
                                    <span className="badge accent">
                                          {fa(focusIds.length)} رزومهٔ انتخاب‌شده با جزئیات کامل
                                          بررسی می‌شود
                                    </span>
                              </div>
                        )}
                        {err && <div className="error-text">{err}</div>}
                        {err && (
                              <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => send(text)}
                              >
                                    تلاش مجدد
                              </Button>
                        )}
                        <textarea
                              className="textarea"
                              rows={large ? 3 : 2}
                              value={text}
                              placeholder="سؤال یا درخواست گزارش خود را بنویسید…"
                              onChange={(e) => setText(e.target.value)}
                              onKeyDown={(e) => {
                                    if (e.key === 'Enter' && !e.shiftKey) {
                                          e.preventDefault();
                                          send(text);
                                    }
                              }}
                        />
                        <div className="row between">
                              <span className="small faint">Enter ارسال · Shift+Enter خط جدید</span>
                              <button className="btn primary sm" disabled={busy || !text.trim()}>
                                    ارسال
                              </button>
                        </div>
                  </form>
            </div>
      );
}

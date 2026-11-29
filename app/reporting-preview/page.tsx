'use client';

import { useMemo, useState } from 'react';
import {
      ArrowDownToLine,
      Bot,
      Check,
      ChevronDown,
      FileSpreadsheet,
      MessageSquareText,
      Search,
      Send,
      Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

const samples = [
      'گزارش رزومه‌های تایید شده این ماه به تفکیک شغل',
      'میانگین امتیاز داوطلب‌ها در هر واحد',
      'گزارش همه منابع در بازه اخیر',
];
type ReportRow = {
      id: string;
      source: string;
      name: string;
      job: string | null;
      unit: string | null;
      status: string;
      score: number | null;
      receivedAt: string | null;
};
type ReportResult = {
      counts: { total: number; accepted: number };
      averageScore: number | null;
      rows: ReportRow[];
};
const labels: Record<string, string> = {
      accepted: 'تایید شده',
      partial: 'تایید نسبی',
      rejected: 'رد شده',
      pending: 'در انتظار',
      error: 'خطا',
};

export default function ReportingPreview() {
      const [query, setQuery] = useState(samples[0]);
      const [active, setActive] = useState(samples[0]);
      const [search, setSearch] = useState('');
      const [sent, setSent] = useState(false);
      const [result, setResult] = useState<ReportResult | null>(null);
      const [error, setError] = useState('');
      const [busy, setBusy] = useState(false);
      const run = async () => {
            setBusy(true);
            setError('');
            try {
                  const response = await fetch('/api/report-engine', {
                        method: 'POST',
                        headers: { 'content-type': 'application/json' },
                        body: JSON.stringify({ prompt: query }),
                  });
                  const data = await response.json();
                  if (!response.ok) throw new Error(data.error);
                  setResult(data);
                  setActive(query);
                  setSent(true);
            } catch (e) {
                  setError(e instanceof Error ? e.message : 'خطا در گزارش');
            } finally {
                  setBusy(false);
            }
      };
      const filtered = useMemo(
            () =>
                  (result?.rows ?? []).filter((r) =>
                        `${r.name} ${r.job ?? '—'} ${r.unit ?? '—'} ${labels[r.status]}`.includes(
                              search,
                        ),
                  ),
            [search, result],
      );

      return (
            <section className="rp-page" dir="rtl">
                  <div className="rp-heading">
                        <div>
                              <span className="rp-eyebrow">
                                    <Sparkles size={14} /> گزارش‌گیری هوشمند
                              </span>
                              <h1>گزارش‌هات رو ساده بساز</h1>
                              <p>درخواستت رو بنویس؛ گزارش دقیق رو همین‌جا ببین و خروجی بگیر.</p>
                        </div>
                        <button className="rp-scope">
                              <span className="rp-green" /> همه منابع <ChevronDown size={16} />
                        </button>
                  </div>
                  <div className="rp-chat">
                        <div className="rp-chat-title">
                              <span className="rp-bot">
                                    <Bot size={19} />
                              </span>
                              <div>
                                    <b>دستیار گزارش</b>
                                    <small>گزارش بر پایه داده‌های سامانه ساخته می‌شود</small>
                              </div>
                              <span className="rp-live">
                                    <i /> آماده
                              </span>
                        </div>
                        <div className="rp-suggestions">
                              <span>پیشنهادها</span>
                              {samples.map((s) => (
                                    <button key={s} onClick={() => setQuery(s)}>
                                          {s}
                                    </button>
                              ))}
                        </div>
                        <div className="rp-prompt">
                              <MessageSquareText size={18} />
                              <textarea
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    aria-label="درخواست گزارش"
                              />
                              <Button
                                    size="icon"
                                    aria-label="ساخت گزارش"
                                    onClick={run}
                                    disabled={busy}
                              >
                                    <Send size={17} />
                              </Button>
                        </div>
                        <div className="rp-hint">
                              مثلاً بنویس: «رزومه‌های تایید شده این ماه برای تهران، به تفکیک موقعیت
                              شغلی»
                        </div>
                  </div>
                  {error && (
                        <div className="notice bad" role="alert">
                              {error}
                        </div>
                  )}
                  {result && (
                        <div className="rp-answer">
                              <div className="rp-answer-icon">
                                    <Check size={17} />
                              </div>
                              <div>
                                    <b>گزارش آماده است</b>
                                    <p>بر اساس درخواست: «{active}»</p>
                              </div>
                              <span className="rp-filter">دامنه: همه منابع</span>
                        </div>
                  )}
                  {result && sent && (
                        <div className="rp-toast">
                              این گزارش از داده‌های ذخیره‌شده‌ی سامانه ساخته شده است.
                        </div>
                  )}
                  {result && (
                        <div className="rp-stats">
                              <div>
                                    <span>کل رزومه‌ها</span>
                                    <b>{result.counts.total.toLocaleString('fa-IR')}</b>
                                    <small>در بازه انتخاب‌شده</small>
                              </div>
                              <div>
                                    <span>تایید شده</span>
                                    <b>{result.counts.accepted.toLocaleString('fa-IR')}</b>
                                    <small>تایید شده</small>
                              </div>
                              <div>
                                    <span>میانگین امتیاز</span>
                                    <b>{result.averageScore?.toLocaleString('fa-IR') ?? '—'}</b>
                                    <small>از ۱۰۰</small>
                              </div>
                              <div>
                                    <span>موقعیت شغلی</span>
                                    <b>
                                          {new Set(
                                                result.rows.map((r) => r.job).filter(Boolean),
                                          ).size.toLocaleString('fa-IR')}
                                    </b>
                                    <small>موقعیت یکتا</small>
                              </div>
                        </div>
                  )}
                  {result && (
                        <div className="rp-table-card">
                              <div className="rp-table-head">
                                    <div>
                                          <h2>پیش‌نمایش گزارش</h2>
                                          <p>
                                                {result.rows.length.toLocaleString('fa-IR')} ردیف
                                                واقعی
                                          </p>
                                    </div>
                                    <div className="rp-tools">
                                          <label>
                                                <Search size={16} />
                                                <input
                                                      value={search}
                                                      onChange={(e) => setSearch(e.target.value)}
                                                      placeholder="جستجو در گزارش"
                                                />
                                          </label>
                                          <button
                                                className="rp-export"
                                                disabled
                                                title="خروجی در مرحله بعد فعال می‌شود"
                                          >
                                                <FileSpreadsheet size={16} /> خروجی Excel{' '}
                                                <ArrowDownToLine size={15} />
                                          </button>
                                    </div>
                              </div>
                              <div className="rp-overflow">
                                    <table>
                                          <thead>
                                                <tr>
                                                      <th>داوطلب</th>
                                                      <th>موقعیت شغلی</th>
                                                      <th>واحد</th>
                                                      <th>وضعیت</th>
                                                      <th>امتیاز</th>
                                                      <th>تاریخ دریافت</th>
                                                </tr>
                                          </thead>
                                          <tbody>
                                                {filtered.map((r) => (
                                                      <tr key={`${r.source}-${r.id}`}>
                                                            <td>
                                                                  <strong>{r.name}</strong>
                                                                  <small>{r.source}</small>
                                                            </td>
                                                            <td>{r.job ?? '—'}</td>
                                                            <td>{r.unit ?? '—'}</td>
                                                            <td>
                                                                  <span
                                                                        className={`rp-status ${r.status === 'accepted' ? 'good' : r.status === 'partial' ? 'partial' : 'pending'}`}
                                                                  >
                                                                        <i />
                                                                        {labels[r.status] ??
                                                                              r.status}
                                                                  </span>
                                                            </td>
                                                            <td>
                                                                  <b>{r.score ?? '—'}</b>
                                                                  <span className="rp-meter">
                                                                        <i
                                                                              style={{
                                                                                    width: `${r.score}%`,
                                                                              }}
                                                                        />
                                                                  </span>
                                                            </td>
                                                            <td>
                                                                  {r.receivedAt
                                                                        ? new Date(
                                                                                r.receivedAt,
                                                                          ).toLocaleDateString(
                                                                                'fa-IR',
                                                                          )
                                                                        : '—'}
                                                            </td>
                                                      </tr>
                                                ))}
                                          </tbody>
                                    </table>
                                    {!filtered.length && (
                                          <div className="rp-empty">
                                                نتیجه‌ای برای جستجوی شما پیدا نشد.
                                          </div>
                                    )}
                              </div>
                              <footer>
                                    <span>نمایش {filtered.length} ردیف نمونه</span>
                                    <div>
                                          <button disabled>قبلی</button>
                                          <b>۱</b>
                                          <button>بعدی</button>
                                    </div>
                              </footer>
                        </div>
                  )}
                  <div className="rp-next">
                        <span>اتصال Google Sheets</span>
                        <p>ارسال گزارش به شیت در مرحله بعدی فعال می‌شود.</p>
                        <Button variant="outline" disabled>
                              ارسال به Google Sheets
                        </Button>
                  </div>
            </section>
      );
}

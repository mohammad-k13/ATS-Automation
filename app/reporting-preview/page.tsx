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
import { downloadXlsx } from '@/core/ats/infra/xlsx';
import TasksPage from '../tasks/page';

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
type SheetInfo = {
      title: string;
      sheet: string;
      sheets: string[];
      headers: string[];
      sample?: string[][];
      validations?: ({ type: string; values: string[]; strict: boolean } | null)[];
      warnings?: string[];
};
type SheetPreview = {
      mapping: (string | null)[];
      valueMaps: Record<string, Record<string, string>>;
      choices: { column: number; values: string[]; allowed: string[] }[];
      count: number;
      preview: string[][];
      issues: string[];
      token: string;
};
type ReportResult = {
      request: { sources?: string[] };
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
      const [mode, setMode] = useState<'report' | 'advanced'>('report');
      const [query, setQuery] = useState(samples[0]);
      const [active, setActive] = useState(samples[0]);
      const [search, setSearch] = useState('');
      const [sent, setSent] = useState(false);
      const [result, setResult] = useState<ReportResult | null>(null);
      const [error, setError] = useState('');
      const [busy, setBusy] = useState(false);
      const [sheetInfo, setSheetInfo] = useState<SheetInfo | null>(null);
      const [sheetError, setSheetError] = useState('');
      const [sheetPreview, setSheetPreview] = useState<SheetPreview | null>(null);
      const [sheetMessage, setSheetMessage] = useState('');
      const [sheetBusy, setSheetBusy] = useState(false);
      const sheetCall = async (payload: unknown) => {
            const response = await fetch('/api/report-sheet', {
                  method: 'POST',
                  headers: { 'content-type': 'application/json' },
                  body: JSON.stringify(payload),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error);
            return data;
      };
      const inspectSheet = async (sheet?: string) => {
            setSheetError('');
            setSheetPreview(null);
            setSheetMessage('');
            try {
                  const response = await fetch(
                        `/api/report-sheet${sheet ? `?sheet=${encodeURIComponent(sheet)}` : ''}`,
                  );
                  const data = await response.json();
                  if (!response.ok) throw new Error(data.error);
                  setSheetInfo(data);
            } catch (e) {
                  setSheetError(e instanceof Error ? e.message : 'خطای شیت');
            }
      };
      const previewSheet = async (
            mapping?: (string | null)[],
            valueMaps?: SheetPreview['valueMaps'],
      ) => {
            if (!result || !sheetInfo) return;
            setSheetBusy(true);
            setSheetError('');
            setSheetMessage('');
            try {
                  setSheetPreview(
                        await sheetCall({
                              request: result.request,
                              sheet: sheetInfo.sheet,
                              mapping,
                              valueMaps,
                        }),
                  );
            } catch (e) {
                  setSheetError(e instanceof Error ? e.message : 'خطای پیش‌نمایش');
            } finally {
                  setSheetBusy(false);
            }
      };
      const sendSheet = async () => {
            if (!sheetPreview) return;
            setSheetBusy(true);
            setSheetError('');
            try {
                  const data = await sheetCall({ token: sheetPreview.token });
                  setSheetMessage(`${data.added} ردیف به Google Sheets افزوده شد.`);
                  setSheetPreview(null);
            } catch (e) {
                  setSheetError(e instanceof Error ? e.message : 'خطای ارسال');
            } finally {
                  setSheetBusy(false);
            }
      };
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
                  setSheetPreview(null);
                  setActive(query);
                  setSent(true);
                  void inspectSheet();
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
      const exportHeaders = [
            'نام کارجو',
            'منبع',
            'عنوان شغلی',
            'واحد',
            'وضعیت',
            'امتیاز',
            'تاریخ دریافت',
      ];
      const exportRows = () =>
            (result?.rows ?? []).map((row) => [
                  row.name,
                  row.source,
                  row.job ?? '',
                  row.unit ?? '',
                  labels[row.status] ?? row.status,
                  row.score ?? '',
                  row.receivedAt ?? '',
            ]);
      const downloadCsv = () => {
            const csv = [exportHeaders, ...exportRows()]
                  .map((row) =>
                        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','),
                  )
                  .join('\r\n');
            const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' });
            const anchor = document.createElement('a');
            anchor.href = URL.createObjectURL(blob);
            anchor.download = 'گزارش رزومه.csv';
            anchor.click();
            setTimeout(() => URL.revokeObjectURL(anchor.href), 5000);
      };

      return (
            <section className="rp-page" dir="rtl">
                  <div className="row wrap" style={{ gap: 8, marginBottom: 16 }}>
                        <Button
                              variant={mode === 'report' ? 'default' : 'outline'}
                              onClick={() => setMode('report')}
                        >
                              گزارش سریع
                        </Button>
                        <Button
                              variant={mode === 'advanced' ? 'default' : 'outline'}
                              onClick={() => setMode('advanced')}
                        >
                              خروجی‌ها و گزارش‌های ذخیره‌شده
                        </Button>
                  </div>
                  {mode === 'advanced' ? (
                        <TasksPage />
                  ) : (
                        <>
                              <div className="rp-heading">
                                    <div>
                                          <span className="rp-eyebrow">
                                                <Sparkles size={14} /> گزارش‌گیری هوشمند
                                          </span>
                                          <h1>گزارش‌هات رو ساده بساز</h1>
                                          <p>
                                                درخواستت رو بنویس؛ گزارش دقیق رو همین‌جا ببین و
                                                خروجی بگیر.
                                          </p>
                                    </div>
                                    <span className="rp-scope">
                                          <span className="rp-green" />{' '}
                                          {result?.request.sources?.length
                                                ? result.request.sources.join('، ')
                                                : 'همه منابع'}
                                    </span>
                              </div>
                              <div className="rp-chat">
                                    <div className="rp-chat-title">
                                          <span className="rp-bot">
                                                <Bot size={19} />
                                          </span>
                                          <div>
                                                <b>دستیار گزارش</b>
                                                <small>
                                                      گزارش بر پایه داده‌های سامانه ساخته می‌شود
                                                </small>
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
                                          مثلاً بنویس: «رزومه‌های تایید شده این ماه برای تهران، به
                                          تفکیک موقعیت شغلی»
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
                                          <span className="rp-filter">
                                                دامنه:{' '}
                                                {result.request.sources?.length
                                                      ? result.request.sources.join('، ')
                                                      : 'همه منابع'}
                                          </span>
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
                                                <b>
                                                      {result.counts.accepted.toLocaleString(
                                                            'fa-IR',
                                                      )}
                                                </b>
                                                <small>تایید شده</small>
                                          </div>
                                          <div>
                                                <span>میانگین امتیاز</span>
                                                <b>
                                                      {result.averageScore?.toLocaleString(
                                                            'fa-IR',
                                                      ) ?? '—'}
                                                </b>
                                                <small>از ۱۰۰</small>
                                          </div>
                                          <div>
                                                <span>موقعیت شغلی</span>
                                                <b>
                                                      {new Set(
                                                            result.rows
                                                                  .map((r) => r.job)
                                                                  .filter(Boolean),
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
                                                            {result.rows.length.toLocaleString(
                                                                  'fa-IR',
                                                            )}{' '}
                                                            ردیف واقعی
                                                      </p>
                                                </div>
                                                <div className="rp-tools">
                                                      <label>
                                                            <Search size={16} />
                                                            <input
                                                                  value={search}
                                                                  onChange={(e) =>
                                                                        setSearch(e.target.value)
                                                                  }
                                                                  placeholder="جستجو در گزارش"
                                                            />
                                                      </label>
                                                      <button
                                                            className="rp-export"
                                                            onClick={() =>
                                                                  downloadXlsx(
                                                                        'گزارش رزومه',
                                                                        exportHeaders,
                                                                        exportRows(),
                                                                  )
                                                            }
                                                      >
                                                            <FileSpreadsheet size={16} /> Excel{' '}
                                                            <ArrowDownToLine size={15} />
                                                      </button>
                                                      <button
                                                            className="rp-export"
                                                            onClick={downloadCsv}
                                                      >
                                                            CSV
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
                                                                              <strong>
                                                                                    {r.name}
                                                                              </strong>
                                                                              <small>
                                                                                    {r.source}
                                                                              </small>
                                                                        </td>
                                                                        <td>{r.job ?? '—'}</td>
                                                                        <td>{r.unit ?? '—'}</td>
                                                                        <td>
                                                                              <span
                                                                                    className={`rp-status ${r.status === 'accepted' ? 'good' : r.status === 'partial' ? 'partial' : 'pending'}`}
                                                                              >
                                                                                    <i />
                                                                                    {labels[
                                                                                          r.status
                                                                                    ] ?? r.status}
                                                                              </span>
                                                                        </td>
                                                                        <td>
                                                                              <b>
                                                                                    {r.score ?? '—'}
                                                                              </b>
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
                                                <span>نمایش {filtered.length} ردیف</span>
                                                <div>
                                                      <button disabled>قبلی</button>
                                                      <b>۱</b>
                                                      <button disabled>بعدی</button>
                                                </div>
                                          </footer>
                                    </div>
                              )}
                              <div className="rp-next">
                                    <span>اتصال Google Sheets</span>
                                    <p>قالب و مقادیر مجاز ستون‌ها را پیش از ارسال بررسی کنید.</p>
                                    <Button variant="outline" onClick={() => inspectSheet()}>
                                          بررسی Google Sheets
                                    </Button>
                              </div>
                              {sheetError && (
                                    <div className="notice bad" role="alert">
                                          {sheetError}
                                    </div>
                              )}
                              {sheetInfo && (
                                    <div
                                          className="rp-table-card"
                                          style={{ padding: 20, marginTop: 16 }}
                                    >
                                          <h2>قالب {sheetInfo.title}</h2>
                                          <label>
                                                برگه:{' '}
                                                <select
                                                      value={sheetInfo.sheet}
                                                      onChange={(e) => inspectSheet(e.target.value)}
                                                >
                                                      {sheetInfo.sheets.map((name) => (
                                                            <option key={name}>{name}</option>
                                                      ))}
                                                </select>
                                          </label>
                                          {!!sheetInfo.warnings?.length && (
                                                <div className="notice bad">
                                                      مقادیر مجاز این ستون‌ها از گوگل خوانده نشد:{' '}
                                                      {sheetInfo.warnings
                                                            .map((warning) => {
                                                                  const index = Number(
                                                                        warning.match(
                                                                              /^validation\[(\d+)\]/,
                                                                        )?.[1],
                                                                  );
                                                                  return Number.isInteger(index) &&
                                                                        sheetInfo.headers[index]
                                                                        ? sheetInfo.headers[index]
                                                                        : warning;
                                                            })
                                                            .join('، ')}
                                                      . منبع فهرست دراپ‌داون این ستون‌ها را در
                                                      Google Sheets بررسی کنید.
                                                </div>
                                          )}
                                          <Button
                                                disabled={!result || sheetBusy}
                                                onClick={() => previewSheet()}
                                          >
                                                پیش‌نمایش ارسال گزارش
                                          </Button>
                                          {sheetPreview && (
                                                <div style={{ marginTop: 16 }}>
                                                      <p>
                                                            {sheetPreview.count} ردیف آمادهٔ افزودن
                                                            است. نگاشت ستون‌ها را بررسی کنید:
                                                      </p>
                                                      {sheetInfo.headers.map((header, index) => (
                                                            <label
                                                                  key={index}
                                                                  style={{
                                                                        display: 'block',
                                                                        margin: 8,
                                                                  }}
                                                            >
                                                                  {header}:{' '}
                                                                  <select
                                                                        value={
                                                                              sheetPreview.mapping[
                                                                                    index
                                                                              ] ?? ''
                                                                        }
                                                                        onChange={(e) =>
                                                                              previewSheet(
                                                                                    sheetPreview.mapping.map(
                                                                                          (
                                                                                                value,
                                                                                                i,
                                                                                          ) =>
                                                                                                i ===
                                                                                                index
                                                                                                      ? e
                                                                                                              .target
                                                                                                              .value ||
                                                                                                        null
                                                                                                      : value,
                                                                                    ),
                                                                                    sheetPreview.valueMaps,
                                                                              )
                                                                        }
                                                                  >
                                                                        <option value="">
                                                                              خالی بماند
                                                                        </option>
                                                                        <option value="name">
                                                                              نام کارجو
                                                                        </option>
                                                                        <option value="source">
                                                                              منبع
                                                                        </option>
                                                                        <option value="job">
                                                                              شغل
                                                                        </option>
                                                                        <option value="unit">
                                                                              واحد
                                                                        </option>
                                                                        <option value="status">
                                                                              وضعیت
                                                                        </option>
                                                                        <option value="score">
                                                                              امتیاز
                                                                        </option>
                                                                        <option value="receivedAt">
                                                                              تاریخ دریافت
                                                                        </option>
                                                                  </select>
                                                            </label>
                                                      ))}
                                                      {sheetPreview.choices.map(
                                                            ({ column, values, allowed }) => (
                                                                  <div
                                                                        key={column}
                                                                        style={{
                                                                              margin: '16px 8px',
                                                                        }}
                                                                  >
                                                                        <b>
                                                                              {
                                                                                    sheetInfo
                                                                                          .headers[
                                                                                          column
                                                                                    ]
                                                                              }{' '}
                                                                              — مقادیر مجاز:{' '}
                                                                              {allowed.join('، ')}
                                                                        </b>
                                                                        {values.map((value) => (
                                                                              <label
                                                                                    key={value}
                                                                                    style={{
                                                                                          display: 'block',
                                                                                          margin: 8,
                                                                                    }}
                                                                              >
                                                                                    {value} ←{' '}
                                                                                    <select
                                                                                          value={
                                                                                                sheetPreview
                                                                                                      .valueMaps[
                                                                                                      String(
                                                                                                            column,
                                                                                                      )
                                                                                                ]?.[
                                                                                                      value
                                                                                                ] ||
                                                                                                (allowed.includes(
                                                                                                      value,
                                                                                                )
                                                                                                      ? value
                                                                                                      : '')
                                                                                          }
                                                                                          onChange={(
                                                                                                e,
                                                                                          ) =>
                                                                                                previewSheet(
                                                                                                      sheetPreview.mapping,
                                                                                                      {
                                                                                                            ...sheetPreview.valueMaps,
                                                                                                            [column]: {
                                                                                                                  ...sheetPreview
                                                                                                                        .valueMaps[
                                                                                                                        String(
                                                                                                                              column,
                                                                                                                        )
                                                                                                                  ],
                                                                                                                  [value]: e
                                                                                                                        .target
                                                                                                                        .value,
                                                                                                            },
                                                                                                      },
                                                                                                )
                                                                                          }
                                                                                    >
                                                                                          <option value="">
                                                                                                انتخاب
                                                                                                مقدار
                                                                                                مجاز
                                                                                          </option>
                                                                                          {allowed.map(
                                                                                                (
                                                                                                      option,
                                                                                                ) => (
                                                                                                      <option
                                                                                                            key={
                                                                                                                  option
                                                                                                            }
                                                                                                            value={
                                                                                                                  option
                                                                                                            }
                                                                                                      >
                                                                                                            {
                                                                                                                  option
                                                                                                            }
                                                                                                      </option>
                                                                                                ),
                                                                                          )}
                                                                                    </select>
                                                                              </label>
                                                                        ))}
                                                                  </div>
                                                            ),
                                                      )}
                                                      {!!sheetPreview.preview.length && (
                                                            <div style={{ overflowX: 'auto' }}>
                                                                  <table>
                                                                        <thead>
                                                                              <tr>
                                                                                    {sheetInfo.headers.map(
                                                                                          (
                                                                                                header,
                                                                                                i,
                                                                                          ) => (
                                                                                                <th
                                                                                                      key={
                                                                                                            i
                                                                                                      }
                                                                                                >
                                                                                                      {
                                                                                                            header
                                                                                                      }
                                                                                                </th>
                                                                                          ),
                                                                                    )}
                                                                              </tr>
                                                                        </thead>
                                                                        <tbody>
                                                                              {sheetPreview.preview.map(
                                                                                    (row, i) => (
                                                                                          <tr
                                                                                                key={
                                                                                                      i
                                                                                                }
                                                                                          >
                                                                                                {row.map(
                                                                                                      (
                                                                                                            value,
                                                                                                            j,
                                                                                                      ) => (
                                                                                                            <td
                                                                                                                  key={
                                                                                                                        j
                                                                                                                  }
                                                                                                            >
                                                                                                                  {value ||
                                                                                                                        '—'}
                                                                                                            </td>
                                                                                                      ),
                                                                                                )}
                                                                                          </tr>
                                                                                    ),
                                                                              )}
                                                                        </tbody>
                                                                  </table>
                                                            </div>
                                                      )}
                                                      {!!sheetPreview.issues.length && (
                                                            <div
                                                                  className="notice bad"
                                                                  role="alert"
                                                            >
                                                                  {sheetPreview.issues.join(' ')}
                                                            </div>
                                                      )}
                                                      <Button
                                                            disabled={
                                                                  sheetBusy ||
                                                                  !sheetPreview.count ||
                                                                  !!sheetPreview.issues.length
                                                            }
                                                            onClick={sendSheet}
                                                      >
                                                            تأیید و افزودن به شیت
                                                      </Button>
                                                </div>
                                          )}
                                    </div>
                              )}
                              {sheetMessage && (
                                    <div className="notice" role="status">
                                          {sheetMessage}
                                    </div>
                              )}
                        </>
                  )}
            </section>
      );
}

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
const rows = [
  {
    name: 'نگار احمدی',
    job: 'مدیر تولید',
    unit: 'عملیات',
    status: 'تایید شده',
    score: 92,
    date: '۱۴۰۵/۰۸/۲۵',
  },
  {
    name: 'علی رضایی',
    job: 'مدیر تولید',
    unit: 'عملیات',
    status: 'تایید نسبی',
    score: 74,
    date: '۱۴۰۵/۰۸/۲۴',
  },
  {
    name: 'سارا محمدی',
    job: 'کارشناس فروش',
    unit: 'فروش',
    status: 'تایید شده',
    score: 88,
    date: '۱۴۰۵/۰۸/۲۲',
  },
  {
    name: 'آرمان کریمی',
    job: 'کارشناس فروش',
    unit: 'فروش',
    status: 'در انتظار',
    score: 61,
    date: '۱۴۰۵/۰۸/۲۰',
  },
  {
    name: 'مریم صالحی',
    job: 'تحلیلگر داده',
    unit: 'فناوری',
    status: 'تایید شده',
    score: 95,
    date: '۱۴۰۵/۰۸/۱۸',
  },
];

export default function ReportingPreview() {
  const [query, setQuery] = useState(samples[0]);
  const [active, setActive] = useState(samples[0]);
  const [search, setSearch] = useState('');
  const [sent, setSent] = useState(false);
  const filtered = useMemo(
    () => rows.filter((r) => `${r.name} ${r.job} ${r.unit} ${r.status}`.includes(search)),
    [search],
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
            onClick={() => {
              setActive(query);
              setSent(true);
            }}
          >
            <Send size={17} />
          </Button>
        </div>
        <div className="rp-hint">
          مثلاً بنویس: «رزومه‌های تایید شده این ماه برای تهران، به تفکیک موقعیت شغلی»
        </div>
      </div>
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
      {sent && (
        <div className="rp-toast">
          در نسخه‌ی متصل به داده، درخواست روی گزارش واقعی اعمال می‌شود.
        </div>
      )}
      <div className="rp-stats">
        <div>
          <span>کل رزومه‌ها</span>
          <b>۱۲۸</b>
          <small>در بازه انتخاب‌شده</small>
        </div>
        <div>
          <span>تایید شده</span>
          <b>۸۴</b>
          <small>۶۵٪ از کل</small>
        </div>
        <div>
          <span>میانگین امتیاز</span>
          <b>۷۸٫۴</b>
          <small>از ۱۰۰</small>
        </div>
        <div>
          <span>موقعیت شغلی</span>
          <b>۱۲</b>
          <small>در ۴ واحد</small>
        </div>
      </div>
      <div className="rp-table-card">
        <div className="rp-table-head">
          <div>
            <h2>پیش‌نمایش گزارش</h2>
            <p>نمونه نمایشی · ۵ ردیف از ۱۲۸ رزومه</p>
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
            <button className="rp-export">
              <FileSpreadsheet size={16} /> خروجی Excel <ArrowDownToLine size={15} />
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
                <tr key={r.name}>
                  <td>
                    <strong>{r.name}</strong>
                    <small>جاب‌ویژن</small>
                  </td>
                  <td>{r.job}</td>
                  <td>{r.unit}</td>
                  <td>
                    <span
                      className={`rp-status ${r.status === 'تایید شده' ? 'good' : r.status === 'تایید نسبی' ? 'partial' : 'pending'}`}
                    >
                      <i />
                      {r.status}
                    </span>
                  </td>
                  <td>
                    <b>{r.score}</b>
                    <span className="rp-meter">
                      <i style={{ width: `${r.score}%` }} />
                    </span>
                  </td>
                  <td>{r.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filtered.length && <div className="rp-empty">نتیجه‌ای برای جستجوی شما پیدا نشد.</div>}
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

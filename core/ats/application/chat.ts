/** The "hiring assistant" chat: per-job conversation threads, with the job + resumes as context. */
import { getChat } from '../infra/ai';
import type { ChatMessage } from '../domain/score';
import type { Row, ThreadRow } from '../infra/db';
import { EXPORT_INSTRUCTIONS, extractExports, type ExportTable } from '../infra/exports';
import { jobContext, jobContextText } from './job-settings';
import { db, parse, sources, STATUS_FA, UserError } from './state';

export const GLOBAL_CONTEXT = '__global__';
export type ChatStep = 'context' | 'model' | 'saved';
export type ChatProgress = (step: ChatStep) => void;

/** Known contexts from configured sources, cached jobs, and stored candidates. */
export function assistantContexts() {
      const allowed = sources().map((source) => source.name);
      const jobs = new Map<string, { source: string; id: string; title: string; unit: string }>();
      for (const source of allowed) {
            for (const job of db().getKv<{ id: string; title: string }[]>(`jobs:${source}`)
                  ?.value ?? [])
                  jobs.set(`${source}:${job.id}`, {
                        source,
                        id: job.id,
                        title: job.title,
                        unit: db().getUnit(source, job.id),
                  });
            for (const row of db().report(source, {})) {
                  if (!row.job_id) continue;
                  const key = `${source}:${row.job_id}`;
                  if (!jobs.has(key))
                        jobs.set(key, {
                              source,
                              id: row.job_id,
                              title: row.job ?? row.job_id,
                              unit: row.unit ?? '',
                        });
            }
      }
      return { sources: allowed, jobs: [...jobs.values()] };
}

function candidateLine(r: Row) {
      const res = parse(r.result_json);
      const ex = parse(r.extra_json) ?? {};
      const base = `- ${r.name} | وضعیت: ${STATUS_FA[r.decision] ?? r.decision}${r.score != null ? ` | امتیاز: ${r.score}` : ''} | سابقه: ${ex.totalWorkExperienceYears ?? '?'} سال | آخرین شغل: ${ex.lastJob ?? '-'} | شهر: ${ex.city ?? '-'} | حقوق درخواستی: ${ex.requestedSalary ?? '-'}`;
      if (!res) return base;
      return `${base}\n  خلاصه: ${res.summary}\n  نقاط قوت: ${(res.matched ?? []).join('، ')}\n  نقاط ضعف: ${(res.missing ?? []).join('، ')}${res.redFlags?.length ? `\n  هشدارها: ${res.redFlags.join('، ')}` : ''}`;
}

// ---- conversations (threads). Messages may carry Excel exports built by the server.
export interface ChatMsg {
      role: 'user' | 'assistant';
      content: string;
      exports?: ExportTable[];
      at?: string;
      steps?: ChatStep[];
}
const threadOut = (t: ThreadRow) => {
      const messages: ChatMsg[] = JSON.parse(t.messages_json);
      return {
            id: t.id,
            title: t.title,
            updatedAt: t.updated_at,
            count: messages.length,
            messages,
      };
};
function ownThread(src: string, jobId: string, id: string) {
      const t = db().getThread(id);
      if (!t || t.source !== src || t.job_id !== jobId) throw new UserError('گفتگو پیدا نشد', 404);
      return t;
}

export function listThreads(src: string, jobId: string) {
      return db()
            .listThreads(src, jobId)
            .map((t) => {
                  const { messages, ...rest } = threadOut(t);
                  const last = [...messages].reverse().find((m) => m.role === 'assistant');
                  return {
                        ...rest,
                        preview: (last?.content ?? messages[0]?.content ?? '')
                              .replace(/[#*|`>-]/g, ' ')
                              .replace(/\s+/g, ' ')
                              .slice(0, 90),
                  };
            });
}
export function getThread(src: string, jobId: string, id: string) {
      return threadOut(ownThread(src, jobId, id));
}
export function createThread(src: string, jobId: string, title?: string) {
      return threadOut(db().createThread(src, jobId, title?.trim() || 'گفتگوی جدید'));
}
export function renameThread(src: string, jobId: string, id: string, title: string) {
      ownThread(src, jobId, id);
      if (!title.trim()) throw new UserError('عنوان خالی است');
      db().saveThread(id, { title: title.trim().slice(0, 80) });
      return getThread(src, jobId, id);
}
export function deleteThread(src: string, jobId: string, id: string) {
      ownThread(src, jobId, id);
      db().deleteThread(id);
      return { ok: true };
}

/** What the AI should know from the job's other conversations (titles + recent turns). */
function otherThreadsText(src: string, jobId: string, exceptId: string | null): string {
      let budget = 10_000;
      const parts: string[] = [];
      for (const t of db()
            .listThreads(src, jobId)
            .filter((x) => x.id !== exceptId)
            .slice(0, 12)) {
            const msgs: ChatMsg[] = JSON.parse(t.messages_json);
            if (!msgs.length) continue;
            const lines = msgs
                  .slice(-6)
                  .map(
                        (m) =>
                              `${m.role === 'user' ? 'کارفرما' : 'دستیار'}: ${m.content.replace(/\s+/g, ' ').slice(0, 350)}${m.exports?.length ? ` [اکسل: ${m.exports.map((e) => e.title).join('، ')}]` : ''}`,
                  );
            const block = `### «${t.title}»\n${lines.join('\n')}`;
            if (block.length > budget) break;
            budget -= block.length;
            parts.push(block);
      }
      return parts.join('\n\n');
}

export async function chatInThread(
      src: string,
      jobId: string,
      threadId: string | null,
      message: string,
      focusIds: string[] = [],
      onProgress?: ChatProgress,
) {
      if (src === GLOBAL_CONTEXT && jobId === GLOBAL_CONTEXT)
            return chatGlobally(threadId, message, onProgress);
      const chat = getChat();
      if (!chat) throw new UserError('هوش مصنوعی تنظیم نشده (OMNIROUTE_* در .env)');
      if (!message.trim()) throw new UserError('پیام خالی است');
      const thread = threadId
            ? ownThread(src, jobId, threadId)
            : db().createThread(src, jobId, message.trim().replace(/\s+/g, ' ').slice(0, 48));
      const history: ChatMsg[] = JSON.parse(thread.messages_json);

      const ctx = await jobContext(src, jobId);
      onProgress?.('context');
      const rows = ctx.rows;
      // full resumes for selected candidates and anyone named in the message
      const named = rows.filter(
            (r) =>
                  focusIds.includes(r.id) ||
                  (r.name && r.name.split(/\s+/).some((p) => p.length > 2 && message.includes(p))),
      );
      let budget = 60_000;
      const resumes: string[] = [];
      for (const r of named) {
            if (!r.resume_text || budget <= 0) continue;
            const t = r.resume_text.slice(0, Math.min(12_000, budget));
            budget -= t.length;
            resumes.push(`### رزومهٔ کامل ${r.name} (id ${r.id})\n${t}`);
      }
      const n = (d: string) => rows.filter((r) => r.decision === d).length;
      const scored = rows.filter(
            (r) =>
                  r.decision === 'accepted' ||
                  r.decision === 'partial' ||
                  r.decision === 'rejected',
      );
      const avg = scored.length
            ? Math.round(scored.reduce((x, r) => x + (r.score ?? 0), 0) / scored.length)
            : null;
      const others = otherThreadsText(src, jobId, thread.id);

      const system = `تو دستیار استخدام یک کارفرما هستی و دربارهٔ یک آگهی شغلی و رزومه‌های دریافتی آن با او گفتگو می‌کنی.
همهٔ اطلاعات آگهی، خلاصهٔ همهٔ رزومه‌ها و گفتگوهای دیگرِ همین آگهی در ادامه آمده است؛ این‌ها را از قبل می‌دانی، پس از کارفرما نخواه چیزی را دوباره توضیح دهد.
همیشه به فارسی، دقیق و کاربردی جواب بده و از مارک‌داون استفاده کن (تیتر کوتاه، فهرست، **پررنگ**، جدول برای مقایسه). فقط بر اساس همین اطلاعات حرف بزن و اگر چیزی را نمی‌دانی صادقانه بگو.
وقتی می‌پرسد چرا کسی پذیرفته یا رد شده، به نقاط قوت/ضعف، هشدارها و شرایط آگهی استناد کن.
جنسیت، سن، مذهب، قومیت و وضعیت تأهل را در قضاوت دخالت نده.

## آگهی
${jobContextText(ctx)}

## رزومه‌ها (هر خط با [id:...] شروع می‌شود)
تعداد کل: ${rows.length} · قبول: ${n('accepted')} · تایید نسبی: ${n('partial')} · رد: ${n('rejected')} · بررسی‌نشده: ${n('pending')} · خطا: ${n('error')}${avg != null ? ` · میانگین امتیاز: ${avg}` : ''}
${rows
      .slice(0, 200)
      .map((r) => `[id:${r.id}] ${candidateLine(r).replace(/^- /, '')}`)
      .join('\n')}
${resumes.length ? `\n## جزئیات رزومه‌های مورد بحث\n${resumes.join('\n\n')}` : ''}
${others ? `\n## گفتگوهای دیگر کارفرما دربارهٔ همین آگهی (برای آگاهی؛ اگر لازم شد به آن‌ها اشاره کن)\n${others}` : ''}

${EXPORT_INSTRUCTIONS}`;

      const asText = (m: ChatMsg) =>
            m.exports?.length
                  ? `${m.content}\n[فایل اکسل ساخته شد: ${m.exports.map((e) => `${e.title} (${e.rows.length} ردیف)`).join('، ')}]`
                  : m.content;
      const turns: ChatMessage[] = [
            ...history.slice(-20).map((m) => ({ role: m.role, content: asText(m) })),
            { role: 'user', content: message },
      ];
      onProgress?.('model');
      const raw = await chat(system, turns, 3000);
      const { text, exports, errors } = extractExports(raw, rows, ctx.meta.unit);
      const answer = [
            text || (exports.length ? 'فایل اکسل آماده است.' : ''),
            errors.length ? `\n> ساخت اکسل ناموفق بود: ${errors.join('؛ ')}` : '',
      ]
            .join('')
            .trim();
      const now = new Date().toISOString();
      const saved: ChatMsg[] = [
            ...history,
            { role: 'user', content: message, at: now },
            {
                  role: 'assistant',
                  content: answer,
                  exports: exports.length ? exports : undefined,
                  steps: ['context', 'model', 'saved'],
                  at: now,
            },
      ];
      db().saveThread(thread.id, { messages: saved });
      onProgress?.('saved');
      return getThread(src, jobId, thread.id);
}

async function chatGlobally(threadId: string | null, message: string, onProgress?: ChatProgress) {
      if (!message.trim()) throw new UserError('پیام خالی است');
      const chat = getChat();
      if (!chat) throw new UserError('هوش مصنوعی تنظیم نشده (OMNIROUTE_* در .env)');
      const thread = threadId
            ? ownThread(GLOBAL_CONTEXT, GLOBAL_CONTEXT, threadId)
            : db().createThread(
                    GLOBAL_CONTEXT,
                    GLOBAL_CONTEXT,
                    message.trim().replace(/\s+/g, ' ').slice(0, 48),
              );
      const history: ChatMsg[] = JSON.parse(thread.messages_json);
      const available = sources().map((source) => source.name);
      const rows = available.flatMap((source) => db().report(source, {}));
      const jobs = assistantContexts().jobs;
      onProgress?.('context');
      const counts = Object.fromEntries(
            available.map((source) => [source, rows.filter((row) => row.source === source).length]),
      );
      const byStatus = Object.fromEntries(
            ['accepted', 'partial', 'rejected', 'pending', 'error'].map((status) => [
                  status,
                  rows.filter((row) => row.decision === status).length,
            ]),
      );
      const byUnit = Object.fromEntries(
            [...new Set(rows.map((row) => row.unit || 'نامشخص'))].map((unit) => [
                  unit,
                  rows.filter((row) => (row.unit || 'نامشخص') === unit).length,
            ]),
      );
      const system = `تو دستیار سراسری سامانه جذب هستی. فقط از داده‌های زیر پاسخ بده و اطلاعاتی را که نداری حدس نزن. به فارسی و کوتاه جواب بده. داده‌ها ممکن است خلاصه و محدود باشند؛ برای شمارش دقیق فقط از تعدادهای محاسبه‌شدهٔ Backend استفاده کن، نه از تعداد ردیف‌های نمونه. درخواست‌های اجرای گزارش، خروجی فایل یا نوشتن در Google Sheets را خودت اجراشده اعلام نکن؛ این عملیات در مراحل بعد به ابزارهای Backend وصل می‌شوند.\nمنابع: ${JSON.stringify(available)}\nتعداد کل: ${rows.length}\nتعداد هر منبع: ${JSON.stringify(counts)}\nتعداد هر وضعیت: ${JSON.stringify(byStatus)}\nتعداد هر واحد: ${JSON.stringify(byUnit)}\nموقعیت‌های شغلی: ${JSON.stringify(jobs.slice(0, 100))}\nنمونه کارجویان (حداکثر ۱۰۰ نفر): ${JSON.stringify(rows.slice(0, 100).map((row) => ({ source: row.source, name: row.name, job: row.job, unit: row.unit, status: STATUS_FA[row.decision], score: row.score })))}`;
      const turns: ChatMessage[] = [
            ...history.slice(-20).map((item) => ({ role: item.role, content: item.content })),
            { role: 'user', content: message },
      ];
      onProgress?.('model');
      const answer = await chat(system, turns, 3000);
      const now = new Date().toISOString();
      db().saveThread(thread.id, {
            messages: [
                  ...history,
                  { role: 'user', content: message, at: now },
                  {
                        role: 'assistant',
                        content: answer,
                        steps: ['context', 'model', 'saved'],
                        at: now,
                  },
            ],
      });
      onProgress?.('saved');
      return getThread(GLOBAL_CONTEXT, GLOBAL_CONTEXT, thread.id);
}

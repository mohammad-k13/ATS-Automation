import { createHmac, timingSafeEqual } from 'node:crypto';
import { generateReport } from './report-engine';
import { sheetConfig, sheetSecret } from './sheet-sync';
import { callSheet } from '../infra/gsheet';
import { db } from './state';

type Validation = { type: string; values: string[]; strict: boolean } | null;
type SheetInfo = {
      title: string;
      sheet: string;
      sheets: string[];
      headers: string[];
      sample: string[][];
      validations: Validation[];
      rows: number;
      warnings?: string[];
};
type ValueMaps = Record<string, Record<string, string>>;
type SavedMapping = {
      sheet: string;
      headers: string[];
      mapping: (string | null)[];
      valueMaps: ValueMaps;
};

const fields = ['name', 'source', 'job', 'unit', 'status', 'score', 'receivedAt'] as const;
const aliases: Record<string, string[]> = {
      name: ['نام', 'نام کارجو', 'نام داوطلب'],
      source: ['منبع', 'سایت'],
      job: ['شغل', 'عنوان شغلی', 'موقعیت'],
      unit: ['واحد', 'دپارتمان'],
      status: ['وضعیت', 'نتیجه'],
      score: ['امتیاز', 'نمره'],
      receivedAt: ['تاریخ دریافت', 'تاریخ درخواست'],
};
const statusLabels: Record<string, string> = {
      accepted: 'تایید شده',
      partial: 'تایید نسبی',
      rejected: 'رد شده',
      pending: 'در انتظار',
      error: 'خطا',
};

export async function inspectReportSheet(sheet?: string): Promise<SheetInfo> {
      const config = sheetConfig();
      if (!config.url) throw new Error('ابتدا اتصال Google Sheets را در تنظیمات کامل کنید.');
      const info = await callSheet<SheetInfo>(config.url, {
            secret: sheetSecret(),
            action: 'info',
            sheet: sheet || config.sheet,
      });
      if (!Array.isArray(info.validations) || !Array.isArray(info.sample))
            throw new Error(
                  'نسخه اتصال شیت قدیمی است. کد Apps Script را از تنظیمات دوباره منتشر کنید.',
            );
      return info;
}

function suggest(header: string) {
      const normalized = header.replace(/\s+/g, ' ').trim();
      return fields.find((field) => aliases[field].some((alias) => normalized === alias)) ?? null;
}

function rowsFor(
      request: unknown,
      mapping: (string | null)[],
      info: SheetInfo,
      valueMaps: ValueMaps,
) {
      const report = generateReport(request);
      if (report.rows.length > 1000)
            throw new Error('برای ارسال به شیت، گزارش را به حداکثر ۱۰۰۰ ردیف محدود کنید.');
      const issues: string[] = [];
      if (
            info.warnings?.some(
                  (warning) =>
                        warning.startsWith('nextRules') || warning.startsWith('templateRules'),
            )
      )
            issues.push(
                  'خواندن قوانین بعضی ستون‌ها کامل نشد؛ پیش از ارسال، قالب شیت را بررسی کنید.',
            );
      const resolvedMaps: ValueMaps = structuredClone(valueMaps);
      const choices: { column: number; values: string[]; allowed: string[] }[] = [];
      const rawValue = (row: (typeof report.rows)[number], field: string | null) => {
            const raw = field && field in row ? row[field as keyof typeof row] : '';
            return field === 'status'
                  ? (statusLabels[String(raw)] ?? String(raw))
                  : String(raw ?? '');
      };
      mapping.forEach((field, column) => {
            const rule = info.validations[column];
            if (!field || !rule?.values.length) return;
            choices.push({
                  column,
                  values: [
                        ...new Set(report.rows.map((row) => rawValue(row, field)).filter(Boolean)),
                  ],
                  allowed: rule.values,
            });
      });
      for (const choice of choices) {
            if (mapping[choice.column] !== 'source') continue;
            for (const source of choice.values) {
                  if (resolvedMaps[String(choice.column)]?.[source]) continue;
                  const normalized = source.toLowerCase().replace(/[\s‌_-]/g, '');
                  const code = /jobinja|جابینجا|جابانجا/.test(normalized)
                        ? 'J'
                        : /quera|کوئرا|کویرا/.test(normalized)
                          ? 'Q'
                          : /jobvision|جابویژن/.test(normalized)
                            ? 'JI'
                            : null;
                  if (code && choice.allowed.includes(code)) {
                        resolvedMaps[String(choice.column)] ??= {};
                        resolvedMaps[String(choice.column)][source] = code;
                  }
            }
      }
      const rows = report.rows.map((row) =>
            mapping.map((field, columnIndex) => {
                  const original = rawValue(row, field);
                  const value = resolvedMaps[String(columnIndex)]?.[original] || original;
                  const rule = info.validations[columnIndex];
                  if (rule?.strict && !rule.values.length && value)
                        issues.push(
                              `مقادیر مجاز ستون «${info.headers[columnIndex]}» قابل خواندن نیست.`,
                        );
                  if (rule?.strict && rule.values.length && value && !rule.values.includes(value))
                        issues.push(`ستون «${info.headers[columnIndex]}»: «${value}» مجاز نیست.`);
                  if (rule?.strict && rule.type !== 'list' && rule.type !== 'range' && value)
                        issues.push(
                              `قانون ستون «${info.headers[columnIndex]}» نیاز به بررسی دستی دارد.`,
                        );
                  return value;
            }),
      );
      return {
            report,
            rows,
            choices,
            valueMaps: resolvedMaps,
            issues: [...new Set(issues)].slice(0, 20),
      };
}

function signature(value: string) {
      return createHmac('sha256', sheetSecret()).update(value).digest('hex');
}

export async function previewReportSheet(
      request: unknown,
      sheet?: string,
      selected?: (string | null)[],
      valueMaps: ValueMaps = {},
) {
      const info = await inspectReportSheet(sheet);
      const saved = db().getKv<SavedMapping>(`report-sheet-mapping:${info.sheet}`)?.value;
      const reusable =
            saved?.sheet === info.sheet &&
            JSON.stringify(saved.headers) === JSON.stringify(info.headers);
      const mapping = selected ?? (reusable ? saved.mapping : info.headers.map(suggest));
      if (!selected && reusable && !Object.keys(valueMaps).length) valueMaps = saved.valueMaps;
      if (
            mapping.length !== info.headers.length ||
            mapping.some(
                  (field) => field !== null && !fields.includes(field as (typeof fields)[number]),
            )
      )
            throw new Error('نگاشت ستون‌ها معتبر نیست.');
      if (!mapping.some(Boolean)) throw new Error('حداقل یک ستون گزارش را به شیت وصل کنید.');
      const {
            report,
            rows,
            choices,
            issues,
            valueMaps: resolvedMaps,
      } = rowsFor(request, mapping, info, valueMaps);
      const expires = Date.now() + 5 * 60_000;
      const payload = JSON.stringify({
            request: report.request,
            sheet: info.sheet,
            headers: info.headers,
            mapping,
            valueMaps: resolvedMaps,
            expires,
      });
      return {
            info,
            mapping,
            valueMaps: resolvedMaps,
            choices,
            count: rows.length,
            preview: rows.slice(0, 3),
            issues,
            token: Buffer.from(payload).toString('base64url') + '.' + signature(payload),
      };
}

export async function sendReportSheet(token: string) {
      const [encoded, mac] = token.split('.');
      if (!encoded || !mac) throw new Error('پیش‌نمایش معتبر نیست.');
      const payload = Buffer.from(encoded, 'base64url').toString('utf8');
      const expected = Buffer.from(signature(payload), 'hex');
      const supplied = Buffer.from(mac, 'hex');
      if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied))
            throw new Error('پیش‌نمایش معتبر نیست.');
      const { request, sheet, headers, mapping, valueMaps, expires } = JSON.parse(payload);
      if (Date.now() > expires) throw new Error('پیش‌نمایش منقضی شد؛ دوباره بررسی کنید.');
      const info = await inspectReportSheet(sheet);
      if (JSON.stringify(info.headers) !== JSON.stringify(headers))
            throw new Error('ستون‌های شیت تغییر کرده‌اند؛ دوباره بررسی کنید.');
      const { rows, issues } = rowsFor(request, mapping, info, valueMaps);
      if (issues.length) throw new Error(issues.join(' '));
      if (!rows.length) return { added: 0 };
      const config = sheetConfig();
      const result = await callSheet<{ added: number }>(config.url, {
            secret: sheetSecret(),
            action: 'append',
            sheet,
            rows,
            receipt: signature(payload),
      });
      db().setKv(`report-sheet-mapping:${sheet}`, {
            sheet,
            headers,
            mapping,
            valueMaps,
      } satisfies SavedMapping);
      return result;
}

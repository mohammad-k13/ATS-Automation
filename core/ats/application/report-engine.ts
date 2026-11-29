import { db, sources, UserError } from './state';
import { parseReportRequest, type ReportRequest } from './report-request';

export function interpretReportPrompt(prompt: string, available: string[]): ReportRequest {
      const text = prompt.trim();
      if (!text) throw new UserError('درخواست گزارش را بنویسید.');
      const normalized = text.toLowerCase();
      const matched = available.filter((name) => normalized.includes(name.toLowerCase()));
      const statuses = normalized.includes('تایید نسبی')
            ? ['partial' as const]
            : normalized.includes('تایید') || normalized.includes('قبول')
              ? ['accepted' as const]
              : normalized.includes('رد شده') || normalized.includes('ردشده')
                ? ['rejected' as const]
                : undefined;
      const groupBy =
            normalized.includes('تفکیک شغل') || normalized.includes('تفکیک موقعیت')
                  ? ('job' as const)
                  : normalized.includes('تفکیک واحد')
                    ? ('unit' as const)
                    : undefined;
      if (!statuses && !groupBy && !matched.length && !normalized.includes('همه'))
            throw new UserError('درخواست مبهم است. وضعیت، منبع یا نوع تفکیک را مشخص کنید.');
      return parseReportRequest({
            sources: matched.length ? matched : undefined,
            statuses,
            groupBy,
      });
}

export function generateReport(input: unknown) {
      const request = parseReportRequest(input);
      const allowed = sources().map((source) => source.name);
      const selected = request.sources ?? allowed;
      if (selected.some((source) => !allowed.includes(source)))
            throw new UserError('منبع گزارش معتبر نیست.');
      const rows = selected
            .flatMap((source) => db().report(source, {}))
            .filter((row) => !request.jobIds || request.jobIds.includes(row.job_id ?? ''))
            .filter((row) => !request.units || request.units.includes(row.unit ?? ''))
            .filter((row) => !request.statuses || request.statuses.includes(row.decision))
            .filter(
                  (row) =>
                        request.minScore == null ||
                        (row.score != null && row.score >= request.minScore),
            )
            .filter(
                  (row) =>
                        request.maxScore == null ||
                        (row.score != null && row.score <= request.maxScore),
            )
            .filter(
                  (row) =>
                        !request.from || (row.applied_at != null && row.applied_at >= request.from),
            )
            .filter(
                  (row) => !request.to || (row.applied_at != null && row.applied_at <= request.to),
            );
      const counts = {
            total: rows.length,
            accepted: 0,
            partial: 0,
            rejected: 0,
            pending: 0,
            error: 0,
      };
      for (const row of rows) counts[row.decision]++;
      const scores = rows.map((row) => row.score).filter((score): score is number => score != null);
      return {
            request,
            counts,
            averageScore: scores.length
                  ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
                  : null,
            rows: rows.map((row) => ({
                  id: row.id,
                  source: row.source,
                  name: row.name,
                  job: row.job,
                  unit: row.unit,
                  status: row.decision,
                  score: row.score,
                  receivedAt: row.applied_at,
            })),
      };
}

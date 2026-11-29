import { z } from 'zod';

const date = z.iso.datetime({ offset: true });

/** Validated input for the future database-backed report engine. */
export const ReportRequest = z
  .strictObject({
    sources: z.array(z.string().trim().min(1)).min(1).optional(),
    jobIds: z.array(z.string().trim().min(1)).min(1).optional(),
    units: z.array(z.string().trim().min(1)).min(1).optional(),
    from: date.optional(),
    to: date.optional(),
    statuses: z
      .array(z.enum(['accepted', 'partial', 'rejected', 'pending', 'error']))
      .min(1)
      .optional(),
    minScore: z.number().finite().min(0).max(100).optional(),
    maxScore: z.number().finite().min(0).max(100).optional(),
    groupBy: z.enum(['source', 'job', 'unit', 'status', 'day']).optional(),
  })
  .refine((r) => !r.from || !r.to || r.from <= r.to, {
    message: 'Invalid date range',
    path: ['to'],
  })
  .refine((r) => r.minScore == null || r.maxScore == null || r.minScore <= r.maxScore, {
    message: 'Invalid score range',
    path: ['maxScore'],
  });

export type ReportRequest = z.infer<typeof ReportRequest>;
export const parseReportRequest = (input: unknown): ReportRequest => ReportRequest.parse(input);

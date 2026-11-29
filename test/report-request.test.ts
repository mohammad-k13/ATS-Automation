import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { parseReportRequest } from '../core/ats/application/report-request';

test('accepts global and filtered report requests', () => {
  assert.deepEqual(parseReportRequest({}), {});
  const input = {
    sources: ['jobvision'],
    jobIds: ['42'],
    units: ['Sales'],
    from: '2026-01-01T00:00:00Z',
    to: '2026-01-31T23:59:59Z',
    statuses: ['accepted'] as const,
    minScore: 60,
    maxScore: 90,
    groupBy: 'unit',
  };
  assert.equal(parseReportRequest(input).groupBy, 'unit');
});

test('rejects invalid ranges and unsupported filters', () => {
  for (const input of [
    { from: '2026-02-01T00:00:00Z', to: '2026-01-01T00:00:00Z' },
    { minScore: 90, maxScore: 40 },
    { minScore: -1 },
    { sources: [] },
    { statuses: ['unknown'] },
    { groupBy: 'name' },
    { extra: true },
  ])
    assert.throws(() => parseReportRequest(input));
});

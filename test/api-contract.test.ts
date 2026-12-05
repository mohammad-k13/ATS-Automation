import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import type { NextRequest } from 'next/server';

test('public endpoints and protected API routes keep their HTTP contract', async () => {
      const dir = mkdtempSync(path.join(tmpdir(), 'ats-api-contract-'));
      const previous = Object.fromEntries(
            ['DB_PATH', 'ATS_USER', 'ATS_SECRET', 'ATS_PASSWORD_HASH'].map((key) => [
                  key,
                  process.env[key],
            ]),
      );
      try {
            process.env.DB_PATH = path.join(dir, 'ats.db');
            process.env.ATS_USER = 'admin';
            process.env.ATS_SECRET = 'contract-test-secret';
            const { hashPassword } = await import('../core/platform/auth/session');
            process.env.ATS_PASSWORD_HASH = hashPassword('contract-test-password');
            const api = await import('../app/api/[...path]/route');
            const report = await import('../app/api/report-engine/route');
            const sheet = await import('../app/api/report-sheet/route');
            const assistant = await import('../app/api/assistant/stream/route');
            const route = (name: string, init?: RequestInit) =>
                  new Request(`http://localhost/api/${name}`, init);
            const context = (name: string) => ({
                  params: Promise.resolve({ path: name.split('/') }),
            });

            const health = await api.GET(route('health'), context('health'));
            assert.equal(health.status, 200);
            assert.equal((await health.json()).ok, true);
            const me = await api.GET(route('auth/me'), context('auth/me'));
            assert.deepEqual(
                  { enabled: (await me.json()).enabled, status: me.status },
                  { enabled: true, status: 200 },
            );

            const protectedRoutes = [
                  report.POST(route('report-engine', { method: 'POST' }) as NextRequest),
                  sheet.GET(route('report-sheet') as NextRequest),
                  assistant.POST(route('assistant/stream', { method: 'POST' })),
            ];
            const unauthorized = await api.GET(route('status'), context('status'));
            assert.equal(unauthorized.status, 401);
            assert.equal((await unauthorized.json()).login, true);
            for (const response of await Promise.all(protectedRoutes))
                  assert.equal(response.status, 401);

            const login = await api.POST(
                  route('auth/login', {
                        method: 'POST',
                        headers: { 'content-type': 'application/json' },
                        body: JSON.stringify({ user: 'admin', password: 'contract-test-password' }),
                  }),
                  context('auth/login'),
            );
            assert.equal(login.status, 200);
            const cookie = login.headers.get('set-cookie');
            assert.match(cookie ?? '', /ats_session=.*HttpOnly/);
            const status = await api.GET(
                  route('status', { headers: { cookie: cookie!.split(';')[0] } }),
                  context('status'),
            );
            assert.equal(status.status, 200);
            const tampered = await api.GET(
                  route('status', { headers: { cookie: `${cookie!.split(';')[0]}x` } }),
                  context('status'),
            );
            assert.equal(tampered.status, 401);
      } finally {
            for (const [key, value] of Object.entries(previous)) {
                  if (value === undefined) delete process.env[key];
                  else process.env[key] = value;
            }
            // Db has no close() yet; Windows holds its file open until this test process exits.
            if (process.platform !== 'win32') rmSync(dir, { recursive: true, force: true });
      }
});

import { strict as assert } from 'node:assert';
import { createServer } from 'node:http';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

test('global chat uses configured sources, persists progress, and keeps job threads isolated', async () => {
      const dir = mkdtempSync(path.join(tmpdir(), 'ats-assistant-'));
      process.env.DB_PATH = path.join(dir, 'ats.db');
      process.env.SOURCES_FILE = path.join(dir, 'sources.yaml');
      writeFileSync(
            process.env.SOURCES_FILE,
            `sources:\n  - name: samples\n    type: folder\n    enabled: true\n    dir: ${JSON.stringify(dir)}\n`,
      );

      let system = '';
      const server = createServer(async (req, res) => {
            let body = '';
            for await (const chunk of req) body += chunk;
            system = JSON.parse(body).messages[0].content;
            res.setHeader('content-type', 'application/json');
            res.end(JSON.stringify({ choices: [{ message: { content: 'پاسخ آزمایشی' } }] }));
      });
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
      try {
            const address = server.address();
            assert.ok(address && typeof address !== 'string');
            process.env.AI_PROVIDER = 'omniroute';
            process.env.OMNIROUTE_BASE_URL = `http://127.0.0.1:${address.port}/v1`;
            process.env.OMNIROUTE_MODEL = 'test-model';
            const { db } = await import('../core/ats/application/state');
            const { assistantContexts, chatInThread, getThread, GLOBAL_CONTEXT } =
                  await import('../core/ats/application/chat');
            db().upsertListed({
                  source: 'samples',
                  id: 'candidate-1',
                  name: 'کارجوی نمونه',
                  jobId: 'job-1',
                  job: 'طراح',
            });
            db().setJobMeta('samples', 'job-1', {
                  title: 'طراح',
                  ad_fetched_at: new Date().toISOString(),
            });
            const contexts = assistantContexts();
            assert.deepEqual(contexts.sources, ['samples']);
            assert.equal(contexts.jobs[0].title, 'طراح');
            const steps: string[] = [];
            const thread = await chatInThread(
                  GLOBAL_CONTEXT,
                  GLOBAL_CONTEXT,
                  null,
                  'چه موقعیت‌هایی داریم؟',
                  [],
                  (step) => steps.push(step),
            );
            assert.deepEqual(steps, ['context', 'model', 'saved']);
            assert.match(system, /کارجوی نمونه/);
            assert.equal(thread.messages.at(-1)?.content, 'پاسخ آزمایشی');
            assert.deepEqual(thread.messages.at(-1)?.steps, ['context', 'model', 'saved']);
            assert.throws(() => getThread('samples', 'job-1', thread.id));
            const jobSteps: string[] = [];
            const jobThread = await chatInThread(
                  'samples',
                  'job-1',
                  null,
                  'این کارجو را توضیح بده',
                  [],
                  (step) => jobSteps.push(step),
            );
            assert.deepEqual(jobSteps, ['context', 'model', 'saved']);
            assert.match(system, /عنوان شغل: طراح/);
            assert.equal(jobThread.messages.at(-1)?.content, 'پاسخ آزمایشی');
            assert.throws(() => getThread(GLOBAL_CONTEXT, GLOBAL_CONTEXT, jobThread.id));
      } finally {
            server.close();
      }
});

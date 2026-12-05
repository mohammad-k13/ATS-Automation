import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { Db } from '../core/ats/infra/db';

test('opening a legacy database twice preserves applicants and migrates chat history once', () => {
      const dir = mkdtempSync(path.join(tmpdir(), 'ats-legacy-db-'));
      const file = path.join(dir, 'ats.db');
      try {
            const legacy = new DatabaseSync(file);
            legacy.exec(`CREATE TABLE applications (
                  source TEXT NOT NULL, id TEXT NOT NULL, name TEXT, job TEXT,
                  decision TEXT NOT NULL, score REAL, error TEXT, result_json TEXT,
                  attempts INTEGER NOT NULL DEFAULT 1, notified INTEGER NOT NULL DEFAULT 0,
                  processed_at TEXT NOT NULL, PRIMARY KEY (source, id));
                  CREATE TABLE jobs_meta (
                  source TEXT NOT NULL, job_id TEXT NOT NULL, unit TEXT,
                  PRIMARY KEY (source, job_id));
                  CREATE TABLE chats (
                  source TEXT NOT NULL, job_id TEXT NOT NULL, messages_json TEXT NOT NULL,
                  updated_at TEXT NOT NULL, PRIMARY KEY (source, job_id));`);
            legacy.prepare(
                  `INSERT INTO applications
                  (source,id,name,job,decision,score,processed_at) VALUES (?,?,?,?,?,?,?)`,
            ).run('jobvision', 'candidate-1', 'کارجوی قدیمی', 'طراح', 'accepted', 81, '2025-01-01');
            legacy.prepare('INSERT INTO jobs_meta VALUES (?,?,?)').run(
                  'jobvision',
                  'job-1',
                  'فناوری',
            );
            const oldMessages = [{ role: 'user', content: 'گفت‌وگوی قدیمی' }];
            legacy.prepare(`INSERT INTO chats VALUES (?,?,?,?)`).run(
                  'jobvision',
                  'job-1',
                  JSON.stringify(oldMessages),
                  '2025-01-01',
            );
            legacy.close();

            const db = new Db(file);
            assert.equal(db.get('jobvision', 'candidate-1')?.name, 'کارجوی قدیمی');
            assert.equal(db.get('jobvision', 'candidate-1')?.decision, 'accepted');
            assert.equal(db.get('jobvision', 'candidate-1')?.score, 81);
            assert.equal(db.get('jobvision', 'candidate-1')?.job_id, null);
            assert.equal(db.getJobMeta('jobvision', 'job-1').unit, 'فناوری');
            const threads = db.listThreads('jobvision', 'job-1');
            assert.equal(threads.length, 1);
            assert.deepEqual(JSON.parse(threads[0].messages_json), oldMessages);
            assert.equal(db.listThreads('jobvision', 'job-1').length, 1);

            const reopened = new Db(file);
            assert.equal(reopened.get('jobvision', 'candidate-1')?.name, 'کارجوی قدیمی');
            assert.equal(reopened.listThreads('jobvision', 'job-1').length, 1);
            const verify = new DatabaseSync(file);
            const tables = verify
                  .prepare(`SELECT name FROM sqlite_master WHERE type='table'`)
                  .all() as { name: string }[];
            assert.deepEqual(
                  new Set(tables.map((table) => table.name)),
                  new Set(['applications', 'jobs_meta', 'kv', 'chat_threads', 'chats']),
            );
            verify.close();
      } finally {
            // Db has no close() yet; Windows holds its file open until this test process exits.
            if (process.platform !== 'win32') rmSync(dir, { recursive: true, force: true });
      }
});

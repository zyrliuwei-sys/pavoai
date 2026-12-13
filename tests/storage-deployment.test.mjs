import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

function generate(env = {}) {
  const cwd = mkdtempSync(join(tmpdir(), 'pavo-storage-'));
  try {
    copyFileSync(
      new URL('../wrangler.example.jsonc', import.meta.url),
      join(cwd, 'wrangler.example.jsonc')
    );
    const run = spawnSync(
      process.execPath,
      [fileURLToPath(new URL('../scripts/ci-wrangler.mjs', import.meta.url))],
      {
        cwd,
        encoding: 'utf8',
        env: {
          WORKER_NAME: 'pavo-test',
          ACCOUNT_ID: 'test-account',
          D1_DATABASE_NAME: 'test-db',
          D1_DATABASE_ID: 'test-database',
          VITE_APP_URL: 'https://pavoai.net',
          VITE_APP_NAME: 'Pavo test',
          ...env,
        },
      }
    );
    assert.equal(run.status, 0, run.stderr);
    return JSON.parse(readFileSync(join(cwd, 'wrangler.jsonc'), 'utf8'));
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

test('CI generation binds the generation storage bucket', () => {
  const config = generate({ WORKS_BUCKET_NAME: 'test-works' });
  assert.deepEqual(
    config.r2_buckets.filter((b) => b.binding === 'WORKS_BUCKET'),
    [{ binding: 'WORKS_BUCKET', bucket_name: 'test-works' }]
  );
  assert.equal(config.d1_databases[0].binding, 'DB');
});

test('no storage binding is written when no bucket is configured', () => {
  const buckets = generate().r2_buckets ?? [];
  assert.ok(!buckets.some((b) => b.binding === 'WORKS_BUCKET'));
});

test('the deployment workflow names the storage bucket', () => {
  const workflow = readFileSync(
    new URL('../.github/workflows/deploy.yml', import.meta.url),
    'utf8'
  );
  assert.match(workflow, /^\s+WORKS_BUCKET_NAME: \S+$/m);
});

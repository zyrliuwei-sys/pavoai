import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { checkPlausible } from '../scripts/check-plausible.mjs';

const site = 'https://pavoai.net';
const host = 'stats.cadcraft.org';
const src = `https://${host}/js/test.js`;
const markup = `<script async id="plausible-loader" src="${src}"></script>`;

function server({
  html = markup,
  configuredSrc = src,
  scriptStatus = 200,
} = {}) {
  const requests = [];
  return {
    requests,
    fetch: async (url) => {
      requests.push(url.href);
      if (url.href === `${site}/api/config/public`) {
        return Response.json({
          code: 0,
          data: { plausible_src: configuredSrc },
        });
      }
      if (url.href === `${site}/`) return new Response(html);
      if (url.href === src) {
        return new Response('window.plausible = function() {};', {
          status: scriptStatus,
          headers: { 'Content-Type': 'application/javascript' },
        });
      }
      throw new Error(`Unexpected request: ${url.href}`);
    },
  };
}

test('CI generation retains the self-hosted analytics allow-list', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'pavo-analytics-'));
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
          VITE_APP_URL: site,
          VITE_APP_NAME: 'Pavo test',
          PLAUSIBLE_SCRIPT_HOSTS: host,
        },
      }
    );
    assert.equal(run.status, 0, run.stderr);
    const config = JSON.parse(
      readFileSync(join(cwd, 'wrangler.jsonc'), 'utf8')
    );
    assert.equal(config.vars.PLAUSIBLE_SCRIPT_HOSTS, host);
    assert.equal(config.vars.DATABASE_PROVIDER, 'd1');
    assert.equal(config.d1_databases[0].database_id, 'test-database');
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test('deployment check accepts the tracker without recording pageviews', async () => {
  const mock = server();
  assert.deepEqual(await checkPlausible(site, host, mock.fetch), { host });
  assert.deepEqual(
    mock.requests.sort(),
    [site + '/', site + '/api/config/public', src].sort()
  );
});

test('HTTP 200 config and homepage still fail when the tracker is stripped', async () => {
  const mock = server({ html: '<html><body>Healthy page</body></html>' });
  await assert.rejects(
    checkPlausible(site, host, mock.fetch),
    /missing from homepage/
  );
});

test('a wrong tracker URL in HTML fails the check', async () => {
  const mock = server({ html: markup.replace('/js/test.js', '/js/old.js') });
  await assert.rejects(
    checkPlausible(site, host, mock.fetch),
    /missing from homepage/
  );
});

test('missing config or an unexpected script host fails the check', async () => {
  for (const configuredSrc of ['', 'https://other.example/js/test.js']) {
    const mock = server({ configuredSrc });
    await assert.rejects(checkPlausible(site, host, mock.fetch));
    assert.equal(mock.requests.length, 2);
  }
});

test('an unavailable tracker fails the check', async () => {
  const mock = server({ scriptStatus: 503 });
  await assert.rejects(checkPlausible(site, host, mock.fetch), /HTTP 503/);
});

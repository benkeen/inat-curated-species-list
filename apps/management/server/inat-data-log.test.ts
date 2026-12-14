import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { getInatDataLog, writeInatDataLog, type InatDataLogEntry } from './inat-data-log.js';

test('download metadata is written and read from the backup root', (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'inat-data-log-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  const oldEntry: InatDataLogEntry = {
    lastRun: '2025-01-01T00:00:00Z',
    totalObservations: 2,
    totalPackets: 1,
    durationSeconds: 1,
    success: true,
  };
  const newEntry = { ...oldEntry, lastRun: '2026-01-01T00:00:00Z', totalObservations: 10 };

  assert.equal(getInatDataLog(folder), null);
  fs.mkdirSync(path.join(folder, 'logs'));
  fs.writeFileSync(path.join(folder, 'logs/inat-curated-observations-download.json'), JSON.stringify(oldEntry));
  assert.deepEqual(getInatDataLog(folder), oldEntry);

  writeInatDataLog(folder, newEntry);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(folder, 'inat-data-log.json'), 'utf-8')), newEntry);
  assert.deepEqual(getInatDataLog(folder), newEntry);
});

test('invalid current metadata does not silently fall back to the legacy file', (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'inat-data-log-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  fs.mkdirSync(path.join(folder, 'logs'));
  fs.writeFileSync(path.join(folder, 'logs/inat-curated-observations-download.json'), '{}');
  fs.writeFileSync(path.join(folder, 'inat-data-log.json'), 'invalid');
  assert.throws(() => getInatDataLog(folder), SyntaxError);
});

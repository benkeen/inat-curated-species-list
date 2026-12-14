import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { generateCuratedSpeciesFromBackup } from './curated-species.js';
import { refreshInatData } from './refresh-inat-data.js';

test('full update refreshes and persists curated species; test mode leaves it unchanged', (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'inat-refresh-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  const packets = path.join(folder, 'temp/inat-curated-observation-data');
  fs.mkdirSync(packets, { recursive: true });
  const ident = {
    user: { login: 'curator' },
    current: true,
    hidden: false,
    taxon: { id: 123, name: 'Example species', rank: 'species', ancestors: [{ rank: 'genus', name: 'Example' }] },
    taxon_id: 123,
  };
  fs.writeFileSync(path.join(packets, 'packet-1.json'), JSON.stringify({ results: [{ identifications: [ident] }] }));
  let summaryRuns = 0;
  const deps = {
    generateSummary: () => {
      summaryRuns++;
      return { generatedAt: '2026-01-01', fileCount: 1, counts: { '123': 1 } };
    },
    generateSpecies: () => generateCuratedSpeciesFromBackup(folder, { curators: 'curator' }),
    log: () => {},
  };

  assert.deepEqual(refreshInatData(true, deps), {});
  assert.equal(summaryRuns, 0);
  assert.equal(fs.existsSync(path.join(folder, 'curated-species.json')), false);

  assert.deepEqual(refreshInatData(false, deps), {
    curatorPatch: { taxaCount: 1, totalIdents: 1 },
    curatedSpecies: { count: 1 },
  });
  const saved = JSON.parse(fs.readFileSync(path.join(folder, 'curated-species.json'), 'utf8'));
  assert.equal(saved.data[0].name, 'Example species');
  assert.equal(saved.data[0].curatorReviewCount, 1);
  assert.equal(summaryRuns, 1);

  fs.writeFileSync(path.join(packets, 'packet-1.json'), JSON.stringify({ results: [] }));
  refreshInatData(true, deps);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(folder, 'curated-species.json'), 'utf8')), saved);
  refreshInatData(false, deps);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(folder, 'curated-species.json'), 'utf8')).data, []);
});

test('refresh failures are reported independently', () => {
  const messages: string[] = [];
  const result = refreshInatData(false, {
    generateSummary: () => { throw new Error('summary failed'); },
    generateSpecies: () => { throw new Error('species failed'); },
    log: (_level, message) => { messages.push(message); },
  });
  assert.deepEqual(result, {
    curatorPatch: { error: 'summary failed' },
    curatedSpecies: { error: 'species failed' },
  });
  assert.equal(messages.length, 2);
});

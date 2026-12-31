import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { mergeChecklistHistory, readChecklistHistory, type ChecklistHistory } from './checklist-history.js';

test('preserves historical events while adding only new events for new species', (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'checklist-history-'));
  const file = path.join(folder, 'checklist-history.json');
  t.after(() => {
    fs.rmSync(file, { force: true });
    fs.rmdirSync(folder);
  });
  assert.equal(readChecklistHistory(folder), null);
  const addition = (taxonId: number, confirmationDate: string) => ({
    taxonId, speciesName: `Species ${taxonId}`, observationId: taxonId, confirmationDate,
    confirmationDateUnix: Date.parse(confirmationDate), curator: 'curator', dateObserved: '2024-01-01',
    observer: { id: 1, name: 'Observer', username: 'observer' }, user: undefined, taxonomy: {},
  });
  const change = (id: number, taxonChangeObsCreatedAt: string) => ({
    observationId: id, previousSpeciesName: 'Old', previousSpeciesTaxonId: id,
    newSpeciesName: 'New', newSpeciesTaxonId: id + 100, taxonChangeObsCreatedAt,
    taxonChangeId: id, taxonChangeType: 'TaxonSwap' as const, active: true,
  });
  const historicalAddition = addition(1, '2025-01-01T00:00:00Z');
  const historicalChange = change(1, '2025-01-01T00:00:00Z');
  const history: ChecklistHistory = {
    through: '2026-03-31T05:36:05Z',
    speciesIds: ['1', '2'],
    newAdditions: [historicalAddition],
    taxonChanges: { '2025': [historicalChange] },
  };
  fs.writeFileSync(file, JSON.stringify(history));
  const loaded = readChecklistHistory(folder)!;
  const generated = {
    newAdditionsArray: [
      addition(1, '2026-05-01T00:00:00Z'),
      addition(2, '2026-05-01T00:00:00Z'),
      addition(3, '2026-05-01T00:00:00Z'),
      addition(4, '2026-05-01T00:00:00Z'),
      addition(5, '2026-03-01T00:00:00Z'),
    ],
    taxonChangeDataGroupedByYear: {
      2025: [historicalChange],
      2026: [change(2, '2026-03-01T00:00:00Z'), change(3, '2026-04-01T00:00:00Z')],
    },
  };
  const result = mergeChecklistHistory(generated, loaded, new Set(['3']));
  assert.deepEqual(result.newAdditionsArray.map((entry) => entry.taxonId), [1, 4]);
  assert.deepEqual(result.taxonChangeDataGroupedByYear[2025], [historicalChange]);
  assert.deepEqual(result.taxonChangeDataGroupedByYear[2026], [generated.taxonChangeDataGroupedByYear[2026][1]]);
  fs.writeFileSync(file, JSON.stringify({ ...history, through: 'invalid' }));
  assert.throws(() => readChecklistHistory(folder), /Invalid historical checklist data/);
});

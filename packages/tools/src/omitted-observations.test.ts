import { afterEach, expect, test } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { getDataFilesContent } from './generation-utils';
import type { GeneratorConfig } from '../types/generator.types';

let folder = '';
afterEach(() => {
  if (folder) fs.rmSync(folder, { recursive: true });
  folder = '';
});

test('excluded observers do not produce additions or taxon changes', () => {
  folder = fs.mkdtempSync(path.join(os.tmpdir(), 'omitted-observations-'));
  const identification = {
    taxon_id: 2,
    current: true,
    created_at: '2025-01-02T00:00:00Z',
    user: { login: 'curator' },
    taxon: { id: 2, name: 'X beta', rank: 'species', ancestors: [] },
    taxon_change: { id: 50, type: 'TaxonSwap' },
  };
  const historical = {
    ...identification,
    taxon_id: 1,
    current: false,
    created_at: '2025-01-01T00:00:00Z',
    taxon: { id: 1, name: 'X alpha', rank: 'species', ancestors: [] },
    taxon_change: undefined,
  };
  const observation = {
    id: 1,
    observed_on_details: { date: '2025-01-01' },
    created_at_details: { date: '2025-01-01' },
    user: { login: 'Synthetic', id: 1, name: 'Synthetic' },
    identifications: [historical, identification],
  };
  fs.writeFileSync(path.join(folder, 'packet-1.json'), JSON.stringify({ results: [observation] }));
  const config: GeneratorConfig = {
    curators: ['curator'],
    taxonId: 1,
    placeId: 1,
    speciesDataFilename: '',
    trackNewAdditions: true,
    newAdditionsFilename: '',
    showLastGeneratedDate: false,
    trackTaxonChanges: true,
    tempFolder: folder,
    baselineEndDate: '2024-01-01',
  };
  const included = getDataFilesContent(config, 1, folder);
  expect(included.newAdditionsArray).toHaveLength(1);
  expect(Object.values(included.taxonChangeDataGroupedByYear).flat()).toHaveLength(1);
  const excluded = getDataFilesContent({ ...config, omitObservationsByUsers: [' SYNTHETIC '] }, 1, folder);
  expect(excluded.newAdditionsArray).toEqual([]);
  expect(Object.values(excluded.taxonChangeDataGroupedByYear).flat()).toEqual([]);
});

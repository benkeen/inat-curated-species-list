import { describe, expect, test } from 'vitest';
import { CuratedSpeciesData, TaxonomyMap } from '@ecophilia/inat-curated-species-list-common';
import { additionsByYear, buildSpeciesStats } from './speciesStats';

const taxonomy = (values: Partial<TaxonomyMap>): TaxonomyMap => ({
  kingdom: '',
  phylum: '',
  subphylum: '',
  class: '',
  subclass: '',
  order: '',
  superfamily: '',
  family: '',
  subfamily: '',
  tribe: '',
  subtribe: '',
  genus: '',
  subgenus: '',
  section: '',
  species: '',
  ...values,
});
const data: CuratedSpeciesData = {
  '1': { data: taxonomy({ family: 'A', genus: 'X', species: 'X alpha' }), count: 99 },
  '2': { data: taxonomy({ family: 'A', genus: 'X', species: 'X beta' }), count: 0 },
  '3': { data: taxonomy({ family: 'A', genus: 'Y', species: 'Y alpha' }), count: 1 },
  '4': { data: taxonomy({ family: 'B', genus: 'X', species: 'X gamma' }), count: 2 },
  '5': { data: taxonomy({ family: 'B', species: 'Unknown' }), count: 2 },
  '6': { data: taxonomy({ genus: 'Z', species: 'Z alpha' }), count: 1 },
};

describe('species statistics', () => {
  test('counts species and classified groups, distinguishing matching names in different families', () => {
    const stats = buildSpeciesStats(data, ['family', 'genus', 'species'], 'family');
    expect(stats.species).toBe(6);
    expect(stats.rankCounts).toEqual([
      { rank: 'family', count: 2 },
      { rank: 'genus', count: 4 },
    ]);
    expect(stats.groups.map(({ name, species }) => [name, species])).toEqual([
      ['A', 3],
      ['B', 2],
      ['Unclassified', 1],
    ]);
    expect(stats.groups[0]!.children.map(({ name, species }) => [name, species])).toEqual([
      ['X', 2],
      ['Y', 1],
    ]);
    expect(stats.genera.map(({ name, species }) => [name, species])).toEqual([
      ['X (family: A)', 2],
      ['X (family: B)', 1],
      ['Y', 1],
      ['Z', 1],
    ]);
  });

  test('uses only supplied species and handles missing ranks and an empty selection', () => {
    const filtered = { '1': data['1']!, '2': data['2']! };
    const stats = buildSpeciesStats(filtered, ['genus', 'species'], 'genus');
    expect(stats.rankCounts).toEqual([{ rank: 'genus', count: 1 }]);
    expect(stats.groups.map(({ name, species }) => [name, species])).toEqual([['X', 2]]);
    expect(stats.childRank).toBeUndefined();
    expect(buildSpeciesStats({}, ['family', 'species'], 'family').groups).toEqual([]);
  });

  test('counts matching numeric and string IDs once by their earliest confirmation year', () => {
    const additions = [
      { taxonId: '1', confirmationDate: '2024-01-11T21:08:17-08:00' },
      { taxonId: 1, confirmationDate: '2025-03-10T12:00:00Z' },
      { taxonId: 2, confirmationDate: '2025-05-10T12:00:00Z' },
      { taxonId: '3', confirmationDate: '2024-06-01T12:00:00Z' },
    ];
    expect(additionsByYear(additions, data)).toEqual([
      { year: 2025, count: 1 },
      { year: 2024, count: 2 },
    ]);
    expect(additionsByYear(additions, { '2': data['2']! })).toEqual([{ year: 2025, count: 1 }]);
    expect(additionsByYear([], data)).toEqual([]);
    expect(additionsByYear(additions, {})).toEqual([]);
  });

  test('reports invalid additions rather than treating them as empty', () => {
    expect(() => additionsByYear(null, data)).toThrow('Expected an array');
    expect(() => additionsByYear([null], data)).toThrow('Invalid addition record');
    for (const entry of [
      { taxonId: 'abc', confirmationDate: '2024-01-01' },
      { taxonId: 0, confirmationDate: '2024-01-01' },
      { taxonId: '1', confirmationDate: 'bad' },
      { taxonId: '1', confirmationDate: '2024-99-99' },
    ]) {
      expect(() => additionsByYear([entry], data)).toThrow('Invalid');
    }
  });
});

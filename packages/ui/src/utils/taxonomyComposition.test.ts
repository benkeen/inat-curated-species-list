import { describe, expect, test } from 'vitest';
import { TaxonomyMap } from '@ecophilia/inat-curated-species-list-common';
import { buildTaxonomyTree } from './taxonomyTree';
import { compositionPath, compositionSlices } from './taxonomyComposition';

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

const ranks = ['superfamily', 'family', 'tribe', 'genus', 'species'] as const;
const data = {
  '1': { data: taxonomy({ superfamily: 'A', family: 'A1', tribe: 'T', genus: 'G', species: 'G alpha' }), count: 1 },
  '2': { data: taxonomy({ superfamily: 'A', family: 'A1', tribe: 'T', genus: 'G', species: 'G beta' }), count: 2 },
  '3': { data: taxonomy({ superfamily: 'A', family: 'A2', species: 'Unknown' }), count: 1 },
  '4': { data: taxonomy({ superfamily: 'B', family: 'B1', species: 'Other' }), count: 1 },
};

describe('taxonomic composition', () => {
  test('shows proportions and drills through configured ranks including missing ranks to species', () => {
    const root = buildTaxonomyTree(data, [...ranks]);
    const slices = compositionSlices(root);
    expect(slices.map(({ node, fraction }) => [node.name, fraction])).toEqual([
      ['A', 0.75],
      ['B', 0.25],
    ]);
    expect(slices[0]!.path).toContain('A 96 96 0 1 1');
    const superfamily = slices[0]!.node;
    expect(compositionSlices(superfamily).map(({ node, fraction }) => [node.name, fraction])).toEqual([
      ['A1', 2 / 3],
      ['A2', 1 / 3],
    ]);
    const family = superfamily.children.find((child) => child.name === 'A2')!;
    const missingTribe = family.children[0]!;
    expect(missingTribe.isUnclassified).toBe(true);
    expect(compositionPath(root, missingTribe.id).map((node) => node.rank)).toEqual([
      null,
      'superfamily',
      'family',
      'tribe',
    ]);
    const genus = missingTribe.children[0]!;
    expect(compositionSlices(genus)[0]!.node.name).toBe('Unknown');
    expect(compositionSlices(genus)[0]!.path).toContain('A 96 96 0 1 1');
    expect(compositionPath(root, genus.children[0]!.id).at(-1)?.id).toBe(genus.id);
  });

  test('falls back to the closest existing ancestor when filtering removes a branch', () => {
    const root = buildTaxonomyTree(data, [...ranks]);
    const branch = root.children.find((child) => child.name === 'A')!.children.find((child) => child.name === 'A2')!;
    const filtered = buildTaxonomyTree({ '1': data['1']! }, [...ranks]);
    expect(compositionPath(filtered, branch.id).map((node) => node.name)).toEqual(['All species', 'A']);
    expect(compositionPath(buildTaxonomyTree({}, [...ranks]), branch.id)).toHaveLength(1);
    expect(compositionSlices(buildTaxonomyTree({}, [...ranks]))).toEqual([]);
  });
});

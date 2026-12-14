import { expect, test } from 'vitest';
import { pluralTaxon } from './taxonNames';

test('pluralizes regular and irregular taxonomic ranks', () => {
  expect([
    pluralTaxon('phylum'),
    pluralTaxon('subphylum'),
    pluralTaxon('class'),
    pluralTaxon('subclass'),
    pluralTaxon('superfamily'),
    pluralTaxon('family'),
    pluralTaxon('subfamily'),
    pluralTaxon('tribe'),
    pluralTaxon('genus'),
    pluralTaxon('subgenus'),
    pluralTaxon('species'),
  ]).toEqual([
    'phyla',
    'subphyla',
    'classes',
    'subclasses',
    'superfamilies',
    'families',
    'subfamilies',
    'tribes',
    'genera',
    'subgenera',
    'species',
  ]);
});

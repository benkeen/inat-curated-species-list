import { Taxon } from '@ecophilia/inat-curated-species-list-common';

const pluralRanks: Record<Taxon, string> = {
  kingdom: 'kingdoms',
  phylum: 'phyla',
  subphylum: 'subphyla',
  class: 'classes',
  subclass: 'subclasses',
  order: 'orders',
  superfamily: 'superfamilies',
  family: 'families',
  subfamily: 'subfamilies',
  tribe: 'tribes',
  subtribe: 'subtribes',
  genus: 'genera',
  subgenus: 'subgenera',
  section: 'sections',
  species: 'species',
};

export const pluralTaxon = (rank: Taxon): string => pluralRanks[rank];

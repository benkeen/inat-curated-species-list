import { CuratedSpeciesData, Taxon } from '@ecophilia/inat-curated-species-list-common';
import { buildTaxonomyTree, TaxonomyTreeNode } from './taxonomyTree';

export type StatsGroup = {
  id: string;
  name: string;
  species: number;
  children: StatsGroup[];
};

const nodesAtRank = (root: TaxonomyTreeNode, rank: Taxon): TaxonomyTreeNode[] => {
  if (root.rank === rank) return [root];
  return root.children.flatMap((child) => nodesAtRank(child, rank));
};

const labelGroups = (nodes: TaxonomyTreeNode[]): StatsGroup[] => {
  const names = new Map<string, number>();
  nodes.forEach((node) => names.set(node.name, (names.get(node.name) ?? 0) + 1));
  return nodes.map((node) => {
    const name = node.isUnclassified ? 'Unclassified' : node.name;
    const ancestors = node.id
      .split('/')
      .slice(1, -1)
      .map((part) => {
        const [rank, ancestorName] = JSON.parse(decodeURIComponent(part)) as [string, string | null];
        return `${rank}: ${ancestorName ?? 'Unclassified'}`;
      });
    return {
      id: node.id,
      name: (names.get(node.name) ?? 0) > 1 && ancestors.length ? `${name} (${ancestors.join(', ')})` : name,
      species: node.speciesCount,
      children: [],
    };
  });
};

const sortGroups = (groups: StatsGroup[]) =>
  groups.sort((a, b) => b.species - a.species || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));

export const buildSpeciesStats = (data: CuratedSpeciesData, taxons: Taxon[], rank: Taxon) => {
  const tree = buildTaxonomyTree(data, taxons);
  const ranks: Taxon[] = taxons.filter((item) => item !== 'species');
  const selectedIndex = ranks.indexOf(rank);
  const childRank = selectedIndex < 0 ? undefined : ranks[selectedIndex + 1];
  const groupNodes = nodesAtRank(tree, rank);
  const groups = labelGroups(groupNodes);
  groups.forEach((group, index) => {
    const node = groupNodes[index]!;
    if (childRank) group.children = sortGroups(labelGroups(nodesAtRank(node, childRank)));
  });

  const genusGroups = labelGroups(nodesAtRank(tree, 'genus').filter((node) => !node.isUnclassified));

  return {
    species: Object.keys(data).length,
    rankCounts: ranks.map((item) => ({
      rank: item,
      count: nodesAtRank(tree, item).filter((node) => !node.isUnclassified).length,
    })),
    groups: sortGroups(groups),
    childRank,
    genera: sortGroups(genusGroups),
  };
};

export const additionsByYear = (additions: unknown, species: CuratedSpeciesData) => {
  if (!Array.isArray(additions)) throw new Error('Expected an array of additions.');
  const firstConfirmation = new Map<string, number>();
  for (const item of additions) {
    const entry: unknown = item;
    if (!entry || typeof entry !== 'object' || !('taxonId' in entry) || !('confirmationDate' in entry)) {
      throw new Error('Invalid addition record.');
    }
    const { taxonId, confirmationDate } = entry;
    if (
      !(
        (typeof taxonId === 'string' && /^[1-9]\d*$/.test(taxonId)) ||
        (typeof taxonId === 'number' && Number.isSafeInteger(taxonId) && taxonId > 0)
      ) ||
      typeof confirmationDate !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}/.test(confirmationDate)
    ) {
      throw new Error('Invalid species ID or confirmation date in additions data.');
    }
    const date = new Date(confirmationDate);
    if (Number.isNaN(date.getTime())) throw new Error('Invalid confirmation date in additions data.');
    const id = String(taxonId);
    if (!Object.prototype.hasOwnProperty.call(species, id)) continue;
    const previous = firstConfirmation.get(id);
    if (previous === undefined || date.getTime() < previous) firstConfirmation.set(id, date.getTime());
  }
  const counts = new Map<number, number>();
  for (const timestamp of firstConfirmation.values()) {
    const year = new Date(timestamp).getFullYear();
    counts.set(year, (counts.get(year) ?? 0) + 1);
  }
  return [...counts].sort(([a], [b]) => b - a).map(([year, count]) => ({ year, count }));
};

import { TaxonomyTreeNode } from './taxonomyTree';

export const compositionPath = (root: TaxonomyTreeNode, selectedId: string): TaxonomyTreeNode[] => {
  const path = [root];
  let node = root;
  while (selectedId !== node.id && selectedId.startsWith(`${node.id}/`)) {
    const child = node.children.find((item) => selectedId === item.id || selectedId.startsWith(`${item.id}/`));
    if (!child || !child.children.length) break;
    path.push(child);
    node = child;
  }
  return path;
};

export const compositionSlices = (node: TaxonomyTreeNode) => {
  const children = [...node.children].sort(
    (a, b) => b.speciesCount - a.speciesCount || a.name.localeCompare(b.name) || a.id.localeCompare(b.id),
  );
  const total = children.reduce((sum, child) => sum + child.speciesCount, 0);
  let start = 0;
  return children.map((child) => {
    const fraction = child.speciesCount / total;
    const end = start + fraction;
    const point = (angle: number) => {
      const radians = angle * 2 * Math.PI - Math.PI / 2;
      return `${100 + 96 * Math.cos(radians)} ${100 + 96 * Math.sin(radians)}`;
    };
    const path =
      children.length === 1
        ? 'M 100 4 A 96 96 0 1 1 100 196 A 96 96 0 1 1 100 4 Z'
        : `M 100 100 L ${point(start)} A 96 96 0 ${fraction > 0.5 ? 1 : 0} 1 ${point(end)} Z`;
    start = end;
    return { node: child, fraction, path };
  });
};

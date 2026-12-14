import { useId, useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import { constants, CuratedSpeciesData, Taxon } from '@ecophilia/inat-curated-species-list-common';
import { buildTaxonomyTree, TaxonomyTreeNode } from '../utils/taxonomyTree';
import { compositionPath, compositionSlices } from '../utils/taxonomyComposition';
import { pluralTaxon } from '../utils/taxonNames';
import { chartColor, chartColorCount } from '../utils/chartColors';

const nameOf = (node: TaxonomyTreeNode) => (node.isUnclassified ? 'Unclassified' : node.name);
export const TaxonomyComposition = ({ data, taxons }: { data: CuratedSpeciesData; taxons: Taxon[] }) => {
  const tree = useMemo(() => buildTaxonomyTree(data, taxons), [data, taxons]);
  const patternPrefix = useId().replace(/:/g, '');
  const [selectedId, setSelectedId] = useState('root');
  const path = compositionPath(tree, selectedId);
  const current = path[path.length - 1]!;
  const slices = compositionSlices(current);
  const rank = slices[0]?.node.rank;

  if (!slices.length) return <p>No species in the current selection.</p>;

  return (
    <>
      {rank !== 'species' && (
        <p>Each slice shows its share of species. Select a group to explore the next taxonomic rank.</p>
      )}
      <Box component="nav" aria-label="Taxonomic composition path" sx={{ mb: 1.5, fontSize: 13 }}>
        {path.map((node, index) => (
          <span key={node.id}>
            {index > 0 && ' / '}
            <button
              type="button"
              onClick={() => setSelectedId(node.id)}
              disabled={index === path.length - 1}
              aria-current={index === path.length - 1 ? 'location' : undefined}
              style={{ cursor: index === path.length - 1 ? 'default' : 'pointer' }}
            >
              {index === 0 ? 'All species' : nameOf(node)}
            </button>
          </span>
        ))}
      </Box>
      <p>
        Showing {rank ? pluralTaxon(rank) : 'taxa'} within {current.id === 'root' ? 'all species' : nameOf(current)} (
        {current.speciesCount} species).
      </p>
      {rank === 'species' ? (
        <Box
          component="ul"
          aria-label="Species"
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
            columnGap: 2,
            rowGap: 0.5,
            m: 0,
            p: 0,
            listStyle: 'none',
            maxHeight: 300,
            overflowY: 'auto',
            fontSize: 13,
            '& a': {
              color: 'var(--icsl-species-link-color, #257c49)',
              display: 'inline-flex',
              alignItems: 'baseline',
              gap: 0.5,
              fontStyle: 'italic',
              textDecoration: 'underline',
              textDecorationColor: 'currentColor',
              textUnderlineOffset: '3px',
              borderRadius: '2px',
              '&:hover': { textDecorationThickness: '2px' },
              '&:focus-visible': { outline: '2px solid currentColor', outlineOffset: '2px' },
            },
          }}
        >
          {slices.map(({ node }) => {
            if (!node.taxonId) throw new Error('Species node is missing its taxon ID.');
            return (
              <Box component="li" key={node.id} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                <a
                  href={`${constants.INAT_TAXON_URL}/${encodeURIComponent(node.taxonId)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {nameOf(node)}
                  <span aria-hidden="true" style={{ fontStyle: 'normal', fontSize: '0.85em' }}>
                    ↗
                  </span>
                  <span
                    style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }}
                  >
                    {' '}
                    (opens in a new tab)
                  </span>
                </a>
              </Box>
            );
          })}
        </Box>
      ) : (
        <>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'flex-start' }}>
            <Box sx={{ width: 220, maxWidth: '100%', flexShrink: 0 }}>
              <svg
                viewBox="0 0 200 200"
                role="img"
                aria-label={`Species by ${rank ?? 'taxon'}; use the list to explore`}
              >
                <defs>
                  {slices.map(({ node }, index) => {
                    const { color, pattern } = chartColor(index);
                    if (!pattern) return null;
                    const spacing = pattern % 2 ? 6 : 3;
                    return (
                      <pattern
                        key={node.id}
                        id={`${patternPrefix}-${index}`}
                        width={spacing}
                        height={spacing}
                        patternUnits="userSpaceOnUse"
                        patternTransform={`rotate(${pattern % 2 ? 45 : -45})`}
                      >
                        <rect width={spacing} height={spacing} fill={color} />
                        <path d={`M 0 0 V ${spacing}`} stroke="white" strokeOpacity="0.8" strokeWidth="1.5" />
                      </pattern>
                    );
                  })}
                </defs>
                {slices.map(({ node, path: slicePath }, index) => (
                  <path
                    key={node.id}
                    d={slicePath}
                    fill={chartColor(index).pattern ? `url(#${patternPrefix}-${index})` : chartColor(index).color}
                    stroke="white"
                    strokeWidth="0.5"
                    onClick={node.children.length ? () => setSelectedId(node.id) : undefined}
                    style={{ cursor: node.children.length ? 'pointer' : 'default' }}
                  >
                    <title>{`${nameOf(node)}: ${node.speciesCount} species`}</title>
                  </path>
                ))}
              </svg>
            </Box>
            <Box
              component="ul"
              aria-label={`${rank ?? 'Taxon'} breakdown`}
              sx={{ flex: '1 1 180px', listStyle: 'none', m: 0, p: 0, maxHeight: 300, overflowY: 'auto' }}
            >
              {slices.map(({ node, fraction }, index) => {
                const { color, pattern } = chartColor(index);
                return (
                  <Box component="li" key={node.id} sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 0.5 }}>
                    <Box
                      aria-hidden="true"
                      sx={{
                        width: 12,
                        height: 12,
                        flexShrink: 0,
                        bgcolor: color,
                        backgroundImage: pattern
                          ? `repeating-linear-gradient(${pattern % 2 ? 45 : -45}deg, transparent 0, transparent ${pattern % 2 ? 4.5 : 1.5}px, rgba(255,255,255,0.8) ${pattern % 2 ? 4.5 : 1.5}px, rgba(255,255,255,0.8) ${pattern % 2 ? 6 : 3}px)`
                          : undefined,
                        borderRadius: '2px',
                      }}
                    />
                    <Box sx={{ minWidth: 0, fontSize: 13 }}>
                      {node.children.length ? (
                        <button type="button" onClick={() => setSelectedId(node.id)} style={{ cursor: 'pointer' }}>
                          {nameOf(node)}
                        </button>
                      ) : (
                        <span>{nameOf(node)}</span>
                      )}{' '}
                      — {node.speciesCount} ({fraction * 100 < 0.05 ? '<0.1' : (fraction * 100).toFixed(1)}%)
                    </Box>
                  </Box>
                );
              })}
            </Box>
          </Box>
          {slices.length > chartColorCount && (
            <p>Striped keys distinguish additional groups that share a base colour.</p>
          )}
        </>
      )}
    </>
  );
};

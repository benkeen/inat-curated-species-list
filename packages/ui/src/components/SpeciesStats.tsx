import { useEffect, useId, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import { CuratedSpeciesData, Taxon } from '@ecophilia/inat-curated-species-list-common';
import { NewAddition } from '@ecophilia/inat-curated-species-list-tools';
import { additionsByYear, buildSpeciesStats, StatsGroup } from '../utils/speciesStats';
import { capitalizeFirstLetter } from '../utils/helpers';
import { pluralTaxon } from '../utils/taxonNames';
import { TaxonomyComposition } from './TaxonomyComposition';

type Props = {
  data: CuratedSpeciesData;
  taxons: Taxon[];
  additionsDataUrl?: string;
  initialAdditionsData?: NewAddition[];
};

const colors = [
  'var(--icsl-species-link-color, #257c49)',
  '#4f7191',
  '#a16b46',
  '#79689b',
  '#a07e37',
  '#508989',
  '#a35f68',
];

const sectionStyle = {
  border: '1px solid #d6ddd8',
  borderRadius: 2,
  p: 2,
  minWidth: 0,
  '& h3': { mt: 0, mb: 1 },
  '& p': { mt: 0, color: 'text.secondary' },
};

const BarChart = ({ groups, colorByGroup = false }: { groups: StatsGroup[]; colorByGroup?: boolean }) => {
  const max = Math.max(1, ...groups.map((group) => group.species));
  if (!groups.length) return <p>No classified groups in the current selection.</p>;
  return (
    <Box sx={{ maxHeight: 420, overflowY: 'auto', pr: 1 }} aria-label="Chart data">
      {groups.map((group, index) => (
        <Box key={group.id} sx={{ mb: 1.5 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, fontSize: 13 }}>
            <span>{group.name}</span>
            <span style={{ whiteSpace: 'nowrap' }}>{group.species} species</span>
          </Box>
          <Box aria-hidden="true" sx={{ height: 12, bgcolor: '#edf2ee', borderRadius: 1, overflow: 'hidden' }}>
            <Box
              sx={{
                width: `${(group.species / max) * 100}%`,
                height: '100%',
                bgcolor: colors[colorByGroup ? index % colors.length : 0],
              }}
            />
          </Box>
        </Box>
      ))}
    </Box>
  );
};

const AdditionsChart = ({
  data,
  dataUrl,
  initialData,
}: {
  data: CuratedSpeciesData;
  dataUrl?: string;
  initialData?: NewAddition[];
}) => {
  const [result, setResult] = useState<{ data?: unknown; error?: string }>({});
  useEffect(() => {
    if (initialData || !dataUrl) return;
    const controller = new AbortController();
    setResult({});
    fetch(dataUrl, { headers: { Accept: 'application/json' }, signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Request failed (${response.status}).`);
        return response.json();
      })
      .then((value: unknown) => setResult({ data: value }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setResult({ error: error instanceof Error ? error.message : String(error) });
      });
    return () => controller.abort();
  }, [dataUrl, initialData]);

  const additions = initialData ?? result.data;
  const stats = useMemo(() => {
    if (additions === undefined) return null;
    try {
      return { years: additionsByYear(additions, data), error: null };
    } catch (error) {
      return { years: [], error: error instanceof Error ? error.message : String(error) };
    }
  }, [additions, data]);
  const error = (initialData ? undefined : result.error) ?? stats?.error;
  return (
    <Box component="section" sx={sectionStyle}>
      <h3>New additions by year</h3>
      <p>Matching species by confirmation year. This is not a history of the entire checklist.</p>
      {error ? (
        <Alert severity="error">Could not load additions statistics: {error}</Alert>
      ) : !stats ? (
        <p>Loading additions...</p>
      ) : stats.years.length ? (
        <BarChart
          colorByGroup
          groups={stats.years.map(({ year, count }) => ({
            id: String(year),
            name: String(year),
            species: count,
            children: [],
          }))}
        />
      ) : (
        <p>No additions match the current selection.</p>
      )}
    </Box>
  );
};

export const SpeciesStats = ({ data, taxons, additionsDataUrl, initialAdditionsData }: Props) => {
  const ranks: Taxon[] = taxons.filter((rank) => rank !== 'species');
  const rankId = useId();
  const compositionRank = ranks.includes('family') ? 'family' : (ranks[0] ?? 'species');
  const [selectedRank, setSelectedRank] = useState<Taxon>(compositionRank);
  const rank = ranks.includes(selectedRank) ? selectedRank : (ranks[0] ?? 'species');
  const stats = useMemo(() => buildSpeciesStats(data, taxons, compositionRank), [data, taxons, compositionRank]);
  const chartStats = useMemo(
    () => (rank === compositionRank ? stats : buildSpeciesStats(data, taxons, rank)),
    [data, taxons, rank, compositionRank, stats],
  );

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Box component="section" sx={sectionStyle}>
        <h3>Species summary</h3>
        <p>Counts reflect the current filter. Unclassified ranks are excluded from group totals.</p>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
          <span>
            <strong>{stats.species}</strong> species
          </span>
          {stats.rankCounts.map(({ rank: item, count }) => (
            <span key={item}>
              <strong>{count}</strong> {pluralTaxon(item)}
            </span>
          ))}
        </Box>
      </Box>
      {ranks.length > 0 && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }, gap: 2 }}>
          <Box component="section" sx={sectionStyle}>
            <h3>
              <label htmlFor={rankId}>Species by </label>
              <select
                id={rankId}
                value={rank}
                onChange={(event) => {
                  const next = ranks.find((item) => item === event.target.value);
                  if (next) setSelectedRank(next);
                }}
                style={{ font: 'inherit', cursor: 'pointer' }}
              >
                {ranks.map((item) => (
                  <option key={item} value={item}>
                    {capitalizeFirstLetter(item)}
                  </option>
                ))}
              </select>
            </h3>
            <p>Number of species in each group, including unclassified species.</p>
            <BarChart groups={chartStats.groups} />
          </Box>
          <Box component="section" sx={sectionStyle}>
            <h3>Taxonomic composition</h3>
            <TaxonomyComposition data={data} taxons={taxons} />
          </Box>
        </Box>
      )}
      {(ranks.includes('genus') || additionsDataUrl || initialAdditionsData) && (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: '1fr',
              sm:
                ranks.includes('genus') && (additionsDataUrl || initialAdditionsData)
                  ? 'repeat(2, minmax(0, 1fr))'
                  : '1fr',
            },
            gap: 2,
          }}
        >
          {ranks.includes('genus') && (
            <Box component="section" sx={sectionStyle}>
              <h3>Species per genus</h3>
              <p>Unclassified genera are excluded.</p>
              <BarChart groups={stats.genera} />
            </Box>
          )}
          {(additionsDataUrl || initialAdditionsData) && (
            <AdditionsChart data={data} dataUrl={additionsDataUrl} initialData={initialAdditionsData} />
          )}
        </Box>
      )}
    </Box>
  );
};

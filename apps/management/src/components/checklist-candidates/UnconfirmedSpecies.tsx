import { useEffect, useMemo, useState } from 'react';
import { useDispatch } from 'react-redux';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { IconButton } from '@mui/material';
import ArrowDropUpIcon from '@mui/icons-material/ArrowDropUp';
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';
import DriveFileMoveOutlinedIcon from '@mui/icons-material/DriveFileMoveOutlined';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import {
  getMainSettings,
  getTaxaWithCandidateNotes,
  getUnconfirmedSpecies,
  removeUnconfirmedSpecies,
} from '../../api/api';
import { addAndSaveBaselineSpecies } from '../../store/baselineData/baselineData.actions';
import type { MainSettings } from '../../types';
import { CheckUnconfirmedSpeciesDialog } from './CheckUnconfirmedSpeciesDialog';
import { CandidateNotesDialog } from './CandidateNotesDialog';
import { INAT_SPECIES_URL } from '../../constants';
import classes from '../baseline/baseline.module.css';

type UnconfirmedSpeciesEntry = {
  name: string;
  taxonId: string;
  count: number;
  researchGradeCount?: number;
};

type UnconfirmedSpeciesData = {
  dateGenerated: string;
  totalReported: number;
  totalUnconfirmed: number;
  species: UnconfirmedSpeciesEntry[];
};

type SortCol = 'taxonId' | 'name' | 'count' | 'researchGradeCount';
type SortDir = 'asc' | 'desc';

type SortButtonProps = {
  sortCol: SortCol;
  currentSortCol: SortCol;
  currentSortDir: SortDir;
  onSort: (col: SortCol, dir: SortDir) => void;
};

const SortButton = ({ sortCol, currentSortCol, currentSortDir, onSort }: SortButtonProps) => {
  const SortDirComponent =
    sortCol === currentSortCol && currentSortDir === 'desc' ? ArrowDropDownIcon : ArrowDropUpIcon;
  const style: React.CSSProperties = {
    marginLeft: 5,
    visibility: sortCol !== currentSortCol ? 'hidden' : undefined,
  };
  const nextDir: SortDir = sortCol === currentSortCol ? (currentSortDir === 'asc' ? 'desc' : 'asc') : 'desc';
  return (
    <IconButton size="small" style={style} onClick={() => onSort(sortCol, nextDir)} className="sortIcon">
      <SortDirComponent />
    </IconButton>
  );
};

const Th = ({
  col,
  label,
  style,
  sortCol,
  sortDir,
  onSort,
}: {
  col: SortCol;
  label: string;
  style?: React.CSSProperties;
  sortCol: SortCol;
  sortDir: SortDir;
  onSort: (col: SortCol, dir: SortDir) => void;
}) => (
  <th style={style}>
    {label}
    <SortButton sortCol={col} currentSortCol={sortCol} currentSortDir={sortDir} onSort={onSort} />
  </th>
);

export const UnconfirmedSpecies = () => {
  const dispatch = useDispatch();
  const [data, setData] = useState<UnconfirmedSpeciesData | null>(null);
  const [fileExists, setFileExists] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [sortCol, setSortCol] = useState<SortCol>('count');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [currentTab, setCurrentTab] = useState(0);
  const [moveTarget, setMoveTarget] = useState<UnconfirmedSpeciesEntry | null>(null);
  const [notesTarget, setNotesTarget] = useState<UnconfirmedSpeciesEntry | null>(null);
  const [moving, setMoving] = useState(false);
  const [placeId, setPlaceId] = useState<number | null>(null);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [taxaWithNotes, setTaxaWithNotes] = useState<Set<string> | null>(null);
  const [notesStatusError, setNotesStatusError] = useState<string | null>(null);

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const resp = await getUnconfirmedSpecies();
      const body = await resp.json();
      setFileExists(body.exists);
      setData(body.data ?? null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    let active = true;
    getTaxaWithCandidateNotes()
      .then(async (response) => {
        if (!response.ok) throw new Error(`Server returned ${response.status}`);
        const body = (await response.json()) as { taxonIds: string[] };
        if (active) {
          setTaxaWithNotes((previous) => new Set([...body.taxonIds, ...(previous ?? [])]));
        }
      })
      .catch((e: unknown) => {
        if (active) {
          setNotesStatusError(`Could not load note indicators: ${e instanceof Error ? e.message : String(e)}`);
        }
      });
    getMainSettings()
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Could not load project settings (server returned ${response.status}).`);
        }
        const { settings } = (await response.json()) as { settings: MainSettings };
        if (!settings?.placeId) {
          throw new Error('Set a place ID in Project settings to open regional observations.');
        }
        setPlaceId(settings.placeId);
      })
      .catch((e: unknown) => setSettingsError(e instanceof Error ? e.message : String(e)));
    return () => {
      active = false;
    };
  }, []);

  const handleDialogClose = (didComplete: boolean) => {
    setDialogOpen(false);
    if (didComplete) {
      loadData();
    }
  };

  const handleSort = (col: SortCol) => {
    if (col === sortCol) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(col);
      setSortDir(col === 'count' ? 'desc' : 'asc');
    }
  };

  const handleConfirmMove = async () => {
    if (!moveTarget) return;
    setMoving(true);
    await (dispatch as any)(
      addAndSaveBaselineSpecies({
        id: parseInt(moveTarget.taxonId, 10),
        name: moveTarget.name,
        isActive: true,
        researchGradeReviewCount: 0,
      }),
    );
    await removeUnconfirmedSpecies(moveTarget.taxonId);
    setMoving(false);
    setMoveTarget(null);
    // Remove from local data so the table updates immediately
    setData((prev) =>
      prev
        ? {
            ...prev,
            totalUnconfirmed: prev.totalUnconfirmed - 1,
            species: prev.species.filter((s) => s.taxonId !== moveTarget.taxonId),
          }
        : prev,
    );
  };

  const sortedSpecies = useMemo(() => {
    if (!data?.species) return [];
    return [...data.species].sort((a, b) => {
      let cmp = 0;
      if (sortCol === 'taxonId') {
        cmp = parseInt(a.taxonId) - parseInt(b.taxonId);
      } else if (sortCol === 'name') {
        cmp = a.name.toLowerCase() < b.name.toLowerCase() ? -1 : a.name.toLowerCase() > b.name.toLowerCase() ? 1 : 0;
      } else if (sortCol === 'researchGradeCount') {
        cmp = (a.researchGradeCount ?? -1) - (b.researchGradeCount ?? -1);
      } else {
        cmp = a.count - b.count;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [data, sortCol, sortDir]);

  return (
    <>
      <div style={{ flex: '0 0 auto' }}>
        <h2 style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          Checklist candidates
          {data && data.totalUnconfirmed > 0 && <Chip label={data.totalUnconfirmed} size="small" />}
          <Box sx={{ ml: 'auto' }}>
            <Button variant="outlined" size="small" onClick={() => setDialogOpen(true)}>
              Check for candidates
            </Button>
          </Box>
        </h2>
        <p>
          These species have been reported in the region but are not included in the last generated checklist or the
          baseline species list. They are available for consideration as potential additions to the checklist.
        </p>
        <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: '10px' }}>
          <Tabs
            value={currentTab}
            onChange={(_, newValue) => setCurrentTab(newValue)}
            aria-label="checklist candidates tabs"
          >
            <Tab label="Species" />
            <Tab label="Notes" />
          </Tabs>
        </Box>
      </div>

      <Box sx={{ display: currentTab !== 0 ? 'none' : 'block' }}>
        {isLoading && <Typography variant="body2">Loading…</Typography>}

        {!isLoading && error && <Alert severity="error">{error}</Alert>}

        {!isLoading && !error && fileExists === false && (
          <Alert severity="info">
            Checklist candidates haven't been checked yet. Click <b>Check for candidates</b> to run the check.
          </Alert>
        )}
        {settingsError && <Alert severity="error">{settingsError}</Alert>}
        {notesStatusError && <Alert severity="error">{notesStatusError}</Alert>}

        {!isLoading && !error && fileExists && data && (
          <>
            {data.species.length === 0 ? (
              <Alert severity="success">All reported species are already in the curated checklist.</Alert>
            ) : (
              <Box flex="0 1 auto">
                <table cellSpacing={0} cellPadding={0} className={classes.baselineTable}>
                  <thead>
                    <tr>
                      <th></th>
                      <Th
                        col="taxonId"
                        label="Taxon ID"
                        style={{ width: 120 }}
                        sortCol={sortCol}
                        sortDir={sortDir}
                        onSort={handleSort}
                      />
                      <Th col="name" label="Species" sortCol={sortCol} sortDir={sortDir} onSort={handleSort} />
                      <Th
                        col="count"
                        label="Observations"
                        style={{ width: 160 }}
                        sortCol={sortCol}
                        sortDir={sortDir}
                        onSort={handleSort}
                      />
                      <Th
                        col="researchGradeCount"
                        label="Research Grade"
                        style={{ width: 160, whiteSpace: 'nowrap' }}
                        sortCol={sortCol}
                        sortDir={sortDir}
                        onSort={handleSort}
                      />
                      <th>Notes</th>
                      <th style={{ width: 60 }}>Move</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedSpecies.map((row, index) => (
                      <tr key={row.taxonId}>
                        <td className={classes.rowNum}>{index + 1}</td>
                        <td>{row.taxonId}</td>
                        <td>
                          <a href={`${INAT_SPECIES_URL}/${row.taxonId}`} target="_blank" rel="noopener noreferrer">
                            {row.name}
                          </a>
                        </td>
                        <td>
                          {placeId ? (
                            <a
                              href={`https://www.inaturalist.org/observations?verifiable=true&taxon_id=${encodeURIComponent(row.taxonId)}&place_id=${placeId}`}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {row.count.toLocaleString()}
                            </a>
                          ) : (
                            row.count.toLocaleString()
                          )}
                        </td>
                        <td>
                          {placeId && row.researchGradeCount !== undefined ? (
                            <a
                              href={`https://www.inaturalist.org/observations?verifiable=true&taxon_id=${encodeURIComponent(row.taxonId)}&place_id=${placeId}&quality_grade=research`}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {row.researchGradeCount.toLocaleString()}
                            </a>
                          ) : (
                            (row.researchGradeCount?.toLocaleString() ?? '—')
                          )}
                        </td>
                        <td>
                          <IconButton
                            size="small"
                            onClick={() => setNotesTarget(row)}
                            aria-label={`Notes for ${row.name}${taxaWithNotes?.has(row.taxonId) ? ' (has notes)' : ''}`}
                            title={
                              taxaWithNotes?.has(row.taxonId) ? 'View or add notes (has notes)' : 'View or add notes'
                            }
                            sx={{ color: taxaWithNotes?.has(row.taxonId) ? 'info.main' : 'grey.400' }}
                          >
                            <InfoOutlinedIcon fontSize="small" />
                          </IconButton>
                        </td>
                        <td>
                          <IconButton size="small" onClick={() => setMoveTarget(row)} title="Move to baseline species">
                            <DriveFileMoveOutlinedIcon fontSize="small" />
                          </IconButton>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Box>
            )}
          </>
        )}
      </Box>

      <Box sx={{ display: currentTab !== 1 ? 'none' : 'block', p: 2 }}>
        <div style={{ marginBottom: 15 }}>
          <b>Recommendation:</b> if you see a species on this page that should be on the checklist, first see if you can
          find an observation that you can confirm as a curator on iNaturalist. This is the preferred way to add a
          species to the checklist since it will require no further work. Taxon changes will be handled automatically by
          iNaturalist.
        </div>
        <div>
          If you can't confirm any of the observations but still agree it should be on the checklist, move it to the
          Baseline Species page.
        </div>
      </Box>

      <CheckUnconfirmedSpeciesDialog open={dialogOpen} onClose={handleDialogClose} />

      {notesTarget && (
        <CandidateNotesDialog
          taxonId={notesTarget.taxonId}
          name={notesTarget.name}
          onClose={() => setNotesTarget(null)}
          onSaved={() => setTaxaWithNotes((previous) => new Set([...(previous ?? []), notesTarget.taxonId]))}
        />
      )}

      <Dialog open={moveTarget !== null} onClose={() => !moving && setMoveTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Move to Baseline Species</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            Add <b>{moveTarget?.name}</b> (taxon ID: {moveTarget?.taxonId}) to the baseline species list?
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button size="small" onClick={() => setMoveTarget(null)} disabled={moving}>
            No
          </Button>
          <Button size="small" variant="contained" onClick={handleConfirmMove} disabled={moving}>
            {moving ? 'Adding…' : 'Yes'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

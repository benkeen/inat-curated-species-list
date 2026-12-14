import { useEffect } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import LinearProgress from '@mui/material/LinearProgress';
import { Link } from 'react-router';
import { useInatDownloadStatus } from '../../hooks/useInatDownloadStatus';
import { useCuratedSpeciesData } from './hooks/useCuratedSpeciesData';
import { CuratedSpeciesTable } from './CuratedSpeciesTable';

export const CuratedSpecies = () => {
  const { fileData, loadData, isLoading, error } = useCuratedSpeciesData();
  const { status } = useInatDownloadStatus();

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (status === 'done') {
      void loadData();
    }
  }, [status, loadData]);

  return (
    <Box sx={{ p: 2 }}>
      <h2 style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        Curated Species
        {fileData && fileData.data.length > 0 && <Chip label={fileData.data.length} size="small" />}
      </h2>

      <p>
        This page lists species with iNaturalist observations in the region identified by one or more of the configured{' '}
        <Link to="/settings/main">curators</Link>. Curator-identified species are one source for the curated checklist;
        the other is the <Link to="/baseline-species">baseline species list</Link>.
      </p>
      <p>
        This list is refreshed after a successful <Link to="/update-inat-data">iNat data update</Link>.
      </p>

      {isLoading && <LinearProgress />}
      {error && (
        <Alert severity="error" sx={{ mt: 2 }}>
          {error}
        </Alert>
      )}
      {!isLoading && !error && !fileData && (
        <Alert severity="info">No curated species list is available yet. Update iNat data to generate it.</Alert>
      )}
      {!isLoading && !error && fileData && fileData.data.length === 0 && (
        <Alert severity="info">No curated species were found in the last update.</Alert>
      )}

      {fileData && fileData.data.length > 0 && (
        <Box sx={{ mt: 3 }}>
          <CuratedSpeciesTable data={fileData.data} />
        </Box>
      )}
    </Box>
  );
};

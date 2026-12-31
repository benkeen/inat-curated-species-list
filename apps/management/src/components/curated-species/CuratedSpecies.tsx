import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import LinearProgress from '@mui/material/LinearProgress';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import ClearIcon from '@mui/icons-material/Clear';
import { Link } from 'react-router';
import { useInatDownloadStatus } from '../../hooks/useInatDownloadStatus';
import { useCuratedSpeciesData } from './hooks/useCuratedSpeciesData';
import { CuratedSpeciesTable } from './CuratedSpeciesTable';
import { formatNumber } from '../../utils';

export const CuratedSpecies = () => {
  const { fileData, loadData, isLoading, error } = useCuratedSpeciesData();
  const { status } = useInatDownloadStatus();
  const [currentTab, setCurrentTab] = useState(0);
  const [filterInput, setFilterInput] = useState('');
  const [filterText, setFilterText] = useState('');

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (status === 'done') {
      void loadData();
    }
  }, [status, loadData]);

  useEffect(() => {
    const t = setTimeout(() => setFilterText(filterInput), 300);
    return () => clearTimeout(t);
  }, [filterInput]);

  const getContent = () => {
    if (isLoading) {
      return <LinearProgress />;
    }

    if (error) {
      return (
        <Alert severity="error" sx={{ mt: 2 }}>
          {error}
        </Alert>
      );
    }

    if (!fileData) {
      return <Alert severity="info">No curated species list is available yet. Run Update checklist to generate it.</Alert>;
    }

    if (fileData.data.length === 0) {
      return <Alert severity="info">No curated species were found in the last update.</Alert>;
    }

    return (
      <>
        <Box sx={{ mb: 2 }}>
          <TextField
            size="small"
            sx={{ width: 300 }}
            placeholder="Filter by species name…"
            value={filterInput}
            onChange={(e) => setFilterInput(e.target.value)}
            slotProps={{
              input: {
                endAdornment: filterInput && (
                  <InputAdornment position="end">
                    <IconButton
                      size="small"
                      onClick={() => {
                        setFilterInput('');
                        setFilterText('');
                      }}
                    >
                      <ClearIcon fontSize="small" />
                    </IconButton>
                  </InputAdornment>
                ),
              },
            }}
          />
        </Box>
        <CuratedSpeciesTable data={fileData.data} filterText={filterText} />
      </>
    );
  };

  return (
    <>
      <div style={{ flex: '0 0 auto' }}>
        <h2 style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          Curated species
          {fileData && fileData.data.length > 0 && <Chip label={formatNumber(fileData.data.length)} size="small" />}
        </h2>
        <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: '10px' }}>
          <Tabs
            value={currentTab}
            onChange={(_, newValue) => setCurrentTab(newValue)}
            aria-label="curated species tabs"
          >
            <Tab label="Species" />
            <Tab label="Notes" />
          </Tabs>
        </Box>
      </div>

      <Box sx={{ display: currentTab !== 0 ? 'none' : 'block' }}>{getContent()}</Box>

      <Box sx={{ display: currentTab !== 1 ? 'none' : 'block', p: 2 }}>
        <p>
          This page lists species with iNaturalist observations in the region identified by one or more of the
          configured <Link to="/settings/main">curators</Link>. Curator-identified species are one source for the
          curated checklist; the other is the <Link to="/baseline-species">baseline species list</Link>.
        </p>
        <p>
          This list is refreshed as part of running <Link to="/management/checklist">Update checklist</Link>.
        </p>
      </Box>
    </>
  );
};

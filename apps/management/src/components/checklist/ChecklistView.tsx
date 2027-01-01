import { useEffect } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { CuratedSpeciesTable } from '@ecophilia/inat-curated-species-list-ui';
import { Spinner } from '../loading/spinner';
import { Styles } from './Styles';
import { useChecklistData } from './hooks/useChecklistData';
import { useQueuedChanges } from './hooks/useQueuedChanges';

export const ChecklistView = () => {
  const navigate = useNavigate();
  const {
    isLoading,
    error,
    speciesData,
    newAdditionsData,
    taxonChangesData,
    settings,
    newAdditionsEnabled,
    taxonChangesEnabled,
    loadData,
  } = useChecklistData();
  const { data: queuedChanges, loadData: loadQueuedChanges } = useQueuedChanges();

  useEffect(() => {
    loadData();
    loadQueuedChanges();
  }, [loadData, loadQueuedChanges]);

  if (isLoading) return <Spinner />;
  if (error) return <Alert severity="error">{error}</Alert>;
  if (!speciesData || !settings) {
    return (
      <Alert
        severity="info"
        action={
          <Button component={RouterLink} to="/management/checklist" color="inherit" size="small">
            Update checklist
          </Button>
        }
      >
        No checklist data found. Update the checklist first.
      </Alert>
    );
  }

  return (
    <Box className="checklist-view">
      <h2 style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        Curated Checklist
        {queuedChanges?.hasPendingChanges && (
          <Button
            onClick={() => navigate('/management/checklist')}
            variant="outlined"
            size="small"
            color="warning"
            sx={{ ml: '10px', fontSize: '0.7rem', py: 0.25, px: 1 }}
          >
            Has Pending Changes
          </Button>
        )}
      </h2>
      <Styles />
      <CuratedSpeciesTable
        initialSpeciesData={speciesData}
        curatorUsernames={settings.curatorUsernames}
        placeId={settings.placeId}
        showLastGeneratedDate={true}
        showRowNumbers={true}
        showReviewerCount={true}
        showNewAdditions={newAdditionsEnabled}
        initialNewAdditionsData={newAdditionsData ?? undefined}
        showTaxonChanges={taxonChangesEnabled}
        initialTaxonChangesData={taxonChangesData ?? undefined}
      />
    </Box>
  );
};

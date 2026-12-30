import { useEffect } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { Link as RouterLink } from 'react-router-dom';
import { CuratedSpeciesTable } from '@ecophilia/inat-curated-species-list-ui';
import { Spinner } from '../loading/spinner';
import { Styles } from './Styles';
import { useChecklistData } from './hooks/useChecklistData';

export const ChecklistView = () => {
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

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (isLoading) return <Spinner />;
  if (error) return <Alert severity="error">{error}</Alert>;
  if (!speciesData || !settings) {
    return (
      <Alert
        severity="info"
        action={
          <Button component={RouterLink} to="/management/checklist" color="inherit" size="small">
            Generate checklist
          </Button>
        }
      >
        No checklist data found. Generate the checklist first.
      </Alert>
    );
  }

  return (
    <Box className="checklist-view">
      <h2>Curated Checklist</h2>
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

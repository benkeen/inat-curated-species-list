import { useEffect } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { CuratedSpeciesTable } from '@ecophilia/inat-curated-species-list-ui';
import { Spinner } from '../loading/spinner';
import { Styles } from './Styles';
import { useChecklistData } from './hooks/useChecklistData';

export const ChecklistView = () => {
  const { isLoading, error, speciesData, newAdditionsData, taxonChangesData, settings, newAdditionsEnabled, loadData } =
    useChecklistData();
  const { hash } = useLocation();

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
          <Button component={RouterLink} to={{ pathname: '/management/checklist', hash }} color="inherit" size="small">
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
        showTaxonChanges={!!taxonChangesData}
        initialTaxonChangesData={taxonChangesData ?? undefined}
      />
    </Box>
  );
};

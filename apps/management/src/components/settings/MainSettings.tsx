import { useEffect, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Grid from '@mui/material/Grid2';
import TextField from '@mui/material/TextField';
import { getMainSettings, updateMainSettings } from '../../api/api';
import { Spinner } from '../loading/spinner';
import type { ProjectSettingsData } from '../../types';

export const MainSettingsPage = () => {
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [settings, setSettings] = useState<ProjectSettingsData>({
    curators: '',
    taxonId: null,
    placeId: null,
    omitObservationsByUsers: '',
    baselineCompletionDate: '',
    newAdditionsEnabled: false,
    taxonChangesEnabled: false,
  });

  useEffect(() => {
    (async () => {
      const resp = await getMainSettings();
      const { settings } = await resp.json();

      setSettings((current) => ({ ...current, ...settings }));
      setLoading(false);
    })();
  }, []);

  const updateData = <K extends keyof ProjectSettingsData>(key: K, value: ProjectSettingsData[K]) => {
    setSettings({
      ...settings,
      [key]: value,
    });
  };

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaved(false);
    setLoading(true);

    const resp = await updateMainSettings(settings);
    const { success, error: updateSettingsError } = await resp.json();
    if (success) {
      setError('');
      setSaved(true);
    } else {
      setError(updateSettingsError);
    }

    setLoading(false);
  };

  const loader = loading ? <Spinner /> : null;

  const getAlert = () => {
    if (error) {
      return <Alert severity="error">{error}</Alert>;
    }
    if (saved) {
      return (
        <Alert severity="success" style={{ marginBottom: 15 }}>
          The settings have been saved.
        </Alert>
      );
    }

    return null;
  };

  return (
    <>
      <h2>Project settings</h2>

      {loader}
      {getAlert()}

      <form onSubmit={onSubmit}>
        <Grid container spacing={2}>
          <Grid size={3}>Curators</Grid>
          <Grid size={9}>
            <TextField
              size="small"
              fullWidth
              value={settings.curators || ''}
              onChange={(e) => updateData('curators', e.target.value)}
              helperText="Comma-delimited list of curator iNaturalist usernames, e.g. username1,username2"
            />
          </Grid>
          <Grid size={3}>Taxon ID</Grid>
          <Grid size={9}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <TextField
                size="small"
                type="number"
                sx={{ width: 120 }}
                value={settings.taxonId || ''}
                onChange={(e) => updateData('taxonId', e.target.value ? Number(e.target.value) : null)}
              />
              {settings.taxonId && (
                <Button
                  variant="outlined"
                  size="small"
                  href={`https://www.inaturalist.org/taxa/${settings.taxonId}`}
                  target="_blank"
                  rel="noreferrer"
                  component="a"
                >
                  Confirm »
                </Button>
              )}
            </Box>
          </Grid>
          <Grid size={3}>Place ID</Grid>
          <Grid size={9}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <TextField
                size="small"
                type="number"
                sx={{ width: 120 }}
                value={settings.placeId || ''}
                onChange={(e) => updateData('placeId', e.target.value ? Number(e.target.value) : null)}
              />
              {settings.placeId && (
                <Button
                  variant="outlined"
                  size="small"
                  href={`https://www.inaturalist.org/observations?place_id=${settings.placeId}&subview=map`}
                  target="_blank"
                  rel="noreferrer"
                  component="a"
                >
                  Confirm »
                </Button>
              )}
            </Box>
          </Grid>
          <Grid size={3}>Omit observations by users</Grid>
          <Grid size={9}>
            <TextField
              size="small"
              fullWidth
              value={settings.omitObservationsByUsers || ''}
              onChange={(e) => updateData('omitObservationsByUsers', e.target.value)}
              helperText="Comma-delimited list of iNaturalist usernames whose observations should be ignored"
            />
          </Grid>
          <Grid size={3}>Baseline completion date</Grid>
          <Grid size={9}>
            <TextField
              size="small"
              type="date"
              value={settings.baselineCompletionDate || ''}
              onChange={(e) => updateData('baselineCompletionDate', e.target.value)}
            />
          </Grid>
          <Grid size={3}>New Additions</Grid>
          <Grid size={9}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={settings.newAdditionsEnabled}
                  onChange={(e) => updateData('newAdditionsEnabled', e.target.checked)}
                  size="small"
                />
              }
              label="Enabled"
            />
          </Grid>
          <Grid size={3}>Taxon Changes</Grid>
          <Grid size={9}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={settings.taxonChangesEnabled}
                  onChange={(e) => updateData('taxonChangesEnabled', e.target.checked)}
                  size="small"
                />
              }
              label="Enabled"
            />
          </Grid>
        </Grid>

        <p>
          <Button variant="outlined" type="submit" size="small">
            Save
          </Button>
        </p>
      </form>
    </>
  );
};

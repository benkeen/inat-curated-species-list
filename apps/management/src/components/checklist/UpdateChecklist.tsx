import { useEffect } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import LinearProgress from '@mui/material/LinearProgress';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useUpdateChecklist } from './hooks/useUpdateChecklist';
import { useQueuedChanges, type ChangeReason, type SpeciesChange } from './hooks/useQueuedChanges';
import { usePublishChecklist } from './hooks/usePublishChecklist';

const REASON_LABEL: Record<ChangeReason, string> = {
  baseline: 'Baseline change',
  'taxon-change': 'Taxon change',
  'curator-review': 'Curator review',
};

const REASON_COLOR: Record<ChangeReason, 'info' | 'warning' | 'success'> = {
  baseline: 'info',
  'taxon-change': 'warning',
  'curator-review': 'success',
};

function SpeciesChangeList({ species }: { species: SpeciesChange[] }) {
  return (
    <Stack spacing={0.5} sx={{ pl: 2 }}>
      {species.map((s) => (
        <Box key={s.name} sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Typography variant="body2">{s.name}</Typography>
          <Chip
            label={REASON_LABEL[s.reason]}
            color={REASON_COLOR[s.reason]}
            size="small"
            variant="outlined"
            {...(s.link && {
              component: 'a',
              href: s.link,
              target: '_blank',
              rel: 'noopener noreferrer',
              clickable: true,
            })}
          />
          {s.detail && (
            <Typography variant="caption" color="text.secondary">
              ({s.detail})
            </Typography>
          )}
        </Box>
      ))}
    </Stack>
  );
}

const formatDuration = (ms: number): string => {
  if (ms < 60_000) return `~${Math.round(ms / 1000)}s`;
  const mins = Math.floor(ms / 60_000);
  const secs = Math.round((ms % 60_000) / 1000);
  return secs > 0 ? `~${mins}m ${secs}s` : `~${mins}m`;
};

export const UpdateChecklist = () => {
  const { status, startedAt, progress, result, error, lastRun, lastRunError, startSync } = useUpdateChecklist();
  const { data: queuedChanges, loadData: loadQueuedChanges } = useQueuedChanges();
  const { status: publishStatus, result: publishResult, error: publishError, publish } = usePublishChecklist();

  useEffect(() => {
    loadQueuedChanges();
  }, [loadQueuedChanges]);

  useEffect(() => {
    if (status === 'done') {
      loadQueuedChanges();
    }
  }, [status, loadQueuedChanges]);

  const onPublish = async () => {
    await publish();
    loadQueuedChanges();
  };

  const eta =
    progress && startedAt && progress.packetNum > 1
      ? (() => {
          const elapsed = Date.now() - new Date(startedAt).getTime();
          const msPerPacket = elapsed / progress.packetNum;
          const remaining = (progress.totalPackets - progress.packetNum) * msPerPacket;
          return formatDuration(remaining);
        })()
      : null;

  return (
    <div>
      <h2>Update checklist</h2>

      <p>
        Clicking <b>Start</b> below regenerates the checklist. It:
      </p>
      <ul>
        <li>downloads the latest observation data from iNaturalist</li>
        <li>applies any baseline species changes that have been made</li>
      </ul>
      <p>
        This takes a while to run. Once it's done, if there are any changes, they'll be listed below under{' '}
        <b>Pending Changes</b>, where you can publish the new version.
      </p>

      {status === 'done' && result && (
        <Alert severity="success" sx={{ mb: 2 }}>
          {`Download complete: ${result.totalObservations.toLocaleString()} observations in ${result.totalPackets} ${result.totalPackets === 1 ? 'packet' : 'packets'}.`}
          {result.curatorPatch && 'taxaCount' in result.curatorPatch && (
            <> Curator summary regenerated ({result.curatorPatch.taxaCount} taxa).</>
          )}
          {result.curatedSpecies && 'count' in result.curatedSpecies && (
            <> Curated species regenerated ({result.curatedSpecies.count} species).</>
          )}
          {result.checklistGenerated && 'filesGenerated' in result.checklistGenerated && (
            <>
              {' '}
              Checklist files regenerated in {result.checklistGenerated.durationSeconds}s (
              {result.checklistGenerated.filesGenerated} files).
            </>
          )}
        </Alert>
      )}
      {status === 'done' && result?.curatorPatch && 'error' in result.curatorPatch && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          The download was saved, but the curator review summary could not be refreshed: {result.curatorPatch.error}
        </Alert>
      )}
      {status === 'done' && result?.curatedSpecies && 'error' in result.curatedSpecies && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          The download was saved, but the curated species list could not be refreshed: {result.curatedSpecies.error}
        </Alert>
      )}
      {status === 'done' && result?.checklistGenerated && 'error' in result.checklistGenerated && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          The download was saved, but the checklist files could not be regenerated: {result.checklistGenerated.error}
        </Alert>
      )}

      {lastRunError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {lastRunError}
        </Alert>
      )}

      {lastRun?.success && (
        <Paper variant="outlined" sx={{ p: 2, mb: 3, maxWidth: 480 }}>
          <Typography variant="subtitle2" gutterBottom>
            Last successful update
          </Typography>
          <Typography variant="body2">
            <b>Date:</b>{' '}
            {new Date(lastRun.lastRun).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
            })}
          </Typography>
          <Typography variant="body2">
            <b>Observations:</b> {lastRun.totalObservations.toLocaleString()}
          </Typography>
          <Typography variant="body2">
            <b>Packets:</b> {lastRun.totalPackets}
          </Typography>
          {lastRun.durationSeconds != null && (
            <Typography variant="body2">
              <b>Duration:</b>{' '}
              {lastRun.durationSeconds < 60
                ? `${lastRun.durationSeconds}s`
                : `${Math.floor(lastRun.durationSeconds / 60)}m ${lastRun.durationSeconds % 60}s`}
            </Typography>
          )}
        </Paper>
      )}

      {status !== 'running' && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Button variant="outlined" size="small" onClick={() => startSync()}>
            {status === 'idle' ? 'Start' : 'Run Again'}
          </Button>
        </Box>
      )}

      {status === 'running' && (
        <Box sx={{ mt: 2 }}>
          {progress ? (
            <>
              <Typography variant="body2" sx={{ mb: 1 }}>
                Downloading packet {progress.packetNum} of {progress.totalPackets} &mdash;{' '}
                {progress.totalResults.toLocaleString()} total observations
                {eta && <> &mdash; {eta} remaining</>}
              </Typography>
              <LinearProgress variant="determinate" value={(progress.packetNum / progress.totalPackets) * 100} />
            </>
          ) : (
            <>
              <Typography variant="body2" sx={{ mb: 1 }}>
                Connecting...
              </Typography>
              <LinearProgress />
            </>
          )}
        </Box>
      )}

      {status === 'error' && (
        <Alert severity="error" sx={{ mt: 2 }}>
          {error}
        </Alert>
      )}

      {queuedChanges && (
        <Box sx={{ mt: 3 }}>
          <h3 style={{ marginBottom: 8 }}>Pending Changes</h3>
          <Typography variant="body2" sx={{ mb: 1 }}>
            <strong>Total species:</strong> {queuedChanges.currentSpeciesCount}
            {queuedChanges.speciesCountDiff !== null && (
              <span
                style={{
                  marginLeft: 8,
                  color:
                    queuedChanges.speciesCountDiff > 0
                      ? 'green'
                      : queuedChanges.speciesCountDiff < 0
                        ? 'red'
                        : 'inherit',
                }}
              >
                ({queuedChanges.speciesCountDiff > 0 ? '+' : ''}
                {queuedChanges.speciesCountDiff})
              </span>
            )}
          </Typography>

          {queuedChanges.addedSpecies.length > 0 && (
            <Box sx={{ mb: 1 }}>
              <Typography variant="body2">
                <strong>New Species ({queuedChanges.addedSpecies.length}):</strong>
              </Typography>
              <SpeciesChangeList species={queuedChanges.addedSpecies} />
            </Box>
          )}

          {queuedChanges.removedSpecies.length > 0 && (
            <Box sx={{ mb: 1 }}>
              <Typography variant="body2">
                <strong>Removed Species ({queuedChanges.removedSpecies.length}):</strong>
              </Typography>
              <SpeciesChangeList species={queuedChanges.removedSpecies} />
            </Box>
          )}

          {queuedChanges.addedBaselineSpecies.length > 0 && (
            <Box sx={{ mb: 1 }}>
              <Typography variant="body2">
                <strong>Added Baseline Species ({queuedChanges.addedBaselineSpecies.length}):</strong>
              </Typography>
              <Typography variant="body2" sx={{ pl: 2 }}>
                {queuedChanges.addedBaselineSpecies.join(', ')}
              </Typography>
            </Box>
          )}

          {queuedChanges.removedBaselineSpecies.length > 0 && (
            <Box sx={{ mb: 1 }}>
              <Typography variant="body2">
                <strong>Removed Baseline Species ({queuedChanges.removedBaselineSpecies.length}):</strong>
              </Typography>
              <Typography variant="body2" sx={{ pl: 2 }}>
                {queuedChanges.removedBaselineSpecies.join(', ')}
              </Typography>
            </Box>
          )}

          {!queuedChanges.hasPendingChanges && (
            <Typography variant="body2" color="text.secondary">
              No changes since last publish.
            </Typography>
          )}

          <Box sx={{ mt: 2 }}>
            {publishStatus === 'done' && publishResult && (
              <Alert severity="success" sx={{ mb: 2 }}>
                Published{publishResult.filesChanged ? ` ${publishResult.filesChanged} file(s)` : ''}
                {publishResult.commitHash && ` (commit ${publishResult.commitHash.slice(0, 7)})`}.
              </Alert>
            )}
            {publishStatus === 'error' && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {publishError}
              </Alert>
            )}
            {queuedChanges.hasPendingChanges && (
              <Button variant="contained" size="small" disabled={publishStatus === 'running'} onClick={onPublish}>
                {publishStatus === 'running' ? 'Publishing…' : 'Publish Checklist'}
              </Button>
            )}
          </Box>
        </Box>
      )}
    </div>
  );
};

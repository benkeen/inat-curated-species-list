import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { getBackupSettings, updateBackupSettings } from './backup-settings.js';
import {
  getMainSettings,
  updateMainSettings,
} from './project-settings.js';
import {
  changeOwnPassword,
  createAccount,
  getCurrentAccount,
  isAccountSetupRequired,
  listAccounts,
  login,
  logout,
  requireAdmin,
  requireAuthenticated,
  setAccountPassword,
  updateAccount,
  updateOwnAccount,
} from './accounts.js';
import { getBaselineSpecies, updateBaselineSpecies, appendBaselineSpecies } from './baseline-species.js';
import { startInatDataDownload } from './observation-data.js';
import { getInatDataLog } from './inat-data-log.js';
import { getDownloadState, setDownloadState, subscribeToDownload, type DownloadResult } from './inat-download-state.js';
import { generateCuratorSummary, getCuratorReviewCount } from './curator-summary.js';
import { generateChecklistFiles, getIsGenerating } from './generate-checklist.js';
import { generateQueuedChanges } from './queued-changes.js';
import { publishChecklist, getIsPublishing } from './publish-checklist.js';
import { generateCuratedSpecies, getCuratedSpecies } from './curated-species.js';
import { refreshInatData } from './refresh-inat-data.js';
import { appendCandidateNote, getTaxaWithCandidateNotes, readCandidateNotes } from './candidate-notes.js';
import {
  startUnconfirmedSpeciesCheck,
  getUnconfirmedSpecies,
  removeUnconfirmedSpecies,
} from './unconfirmed-species.js';
import {
  getUnconfirmedCheckState,
  setUnconfirmedCheckState,
  subscribeToUnconfirmedCheck,
} from './unconfirmed-species-state.js';
import cors from 'cors';
import nocache from 'nocache';
import bodyParser from 'body-parser';

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.set('trust proxy', process.env.TRUST_PROXY === '1' ? 1 : false);
app.use(
  cors({
    credentials: true,
    origin: (origin, callback) => {
      const isLocalDevelopmentOrigin = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin ?? '');
      callback(null, process.env.NODE_ENV !== 'production' && isLocalDevelopmentOrigin);
    },
  }),
);
app.use(bodyParser.json({ limit: '50mb' }));
app.use(nocache());

app.use((req: Request, _res: Response, next) => {
  if (req.url === '/api') {
    req.url = '/';
  } else if (req.url.startsWith('/api/')) {
    req.url = req.url.slice(4);
  }
  next();
});

app.use((req: Request, res: Response, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }
  const origin = req.get('origin');
  const requestOrigin = `${req.protocol}://${req.get('host')}`;
  const localDevelopmentOrigin = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin ?? '');
  if (origin && (origin === requestOrigin || (process.env.NODE_ENV !== 'production' && localDevelopmentOrigin))) {
    next();
    return;
  }
  res.status(403).json({ error: 'Request origin is not allowed.' });
});

app.get('/auth/status', (_req: Request, res: Response) => {
  res.json({ setupRequired: isAccountSetupRequired() });
});

app.post('/auth/login', async (req: Request, res: Response) => {
  try {
    const result = await login(req, res);
    res.status(result.status).json(result.body);
  } catch (error) {
    console.error('Login failed:', error);
    res.status(500).json({ error: 'Unable to log in right now.' });
  }
});

app.post('/auth/logout', logout);

app.get('/auth/me', (req: Request, res: Response) => {
  res.json({ account: getCurrentAccount(req) ?? null });
});

app.use(requireAuthenticated);

app.patch('/auth/me', (req: Request, res: Response) => {
  try {
    const result = updateOwnAccount((res.locals.account as { id: string }).id, req.body);
    res.status(result.status).json(result);
  } catch (error) {
    console.error('Account update failed:', error);
    res.status(500).json({ error: 'Unable to update your account.' });
  }
});

app.post('/auth/password', async (req: Request, res: Response) => {
  try {
    await changeOwnPassword(req, res);
  } catch (error) {
    console.error('Password change failed:', error);
    res.status(500).json({ error: 'Unable to change your password right now.' });
  }
});

app.get('/accounts', requireAdmin, (_req: Request, res: Response) => {
  res.json({ accounts: listAccounts() });
});

app.post('/accounts', requireAdmin, async (req: Request, res: Response) => {
  try {
    const result = await createAccount(req.body);
    res.status(result.status).json(result);
  } catch (error) {
    console.error('Account creation failed:', error);
    res.status(500).json({ error: 'Unable to create account.' });
  }
});

app.patch('/accounts/:accountId', requireAdmin, (req: Request, res: Response) => {
  try {
    const result = updateAccount(req.params['accountId']!, req.body);
    res.status(result.status).json(result);
  } catch (error) {
    console.error('Account update failed:', error);
    res.status(500).json({ error: 'Unable to update account.' });
  }
});

app.post('/accounts/:accountId/password', requireAdmin, async (req: Request, res: Response) => {
  try {
    const result = await setAccountPassword(req.params['accountId']!, req.body);
    res.status(result.status).json(result);
  } catch (error) {
    console.error('Account password reset failed:', error);
    res.status(500).json({ error: 'Unable to reset account password.' });
  }
});

app.get('/backup-settings', (_req: Request, res: Response) => {
  const { exists, backupSettings } = getBackupSettings();
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ exists, backupSettings }));
});

app.post('/backup-settings', (req: Request, res: Response) => {
  const { success, error } = updateBackupSettings(req.body as { backupFolder: string });
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ success, error }));
});

app.get('/project-settings', (_req: Request, res: Response) => {
  const settings = getMainSettings();
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ settings }));
});

app.post('/project-settings', (req: Request, res: Response) => {
  const { success } = updateMainSettings(req.body as Record<string, unknown>);
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ success }));
});

app.get('/baseline-species', (_req: Request, res: Response) => {
  const data = getBaselineSpecies();
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
});

app.post('/baseline-species', (req: Request, res: Response) => {
  const { success, error } = updateBaselineSpecies(req.body);
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ success, error }));
});

app.post('/baseline-species/append', (req: Request, res: Response) => {
  const { success, error } = appendBaselineSpecies(req.body);
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ success, error }));
});

app.post('/species-counts', (_req: Request, _res: Response) => {});

app.get('/inat-data-log', (_req: Request, res: Response) => {
  const { backupSettings } = getBackupSettings();
  if (!backupSettings) {
    return res.status(500).json({ error: 'Backup settings not configured.' });
  }
  const data = getInatDataLog(backupSettings.backupFolder);
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
});

// POST /start-inat-download — fires the download in the background and returns immediately.
// Progress is tracked in inat-download-state.ts so any SSE subscriber can follow along.
app.post('/start-inat-download', (req: Request, res: Response) => {
  const current = getDownloadState();
  if (current.status === 'running') {
    return res.json({ success: false, error: 'A download is already in progress.' });
  }

  const maxPackets = req.query['maxPackets'] ? parseInt(req.query['maxPackets'] as string, 10) : null;

  setDownloadState({
    status: 'running',
    startedAt: new Date().toISOString(),
    progress: null,
    result: null,
    error: null,
  });

  // Run without awaiting so the request returns immediately
  startInatDataDownload((progress) => setDownloadState({ status: 'running', progress }), { maxPackets })
    .then((result) => {
      const refreshed = refreshInatData(result.testMode);

      let checklistGenerated: NonNullable<DownloadResult['checklistGenerated']> | undefined;
      if (!result.testMode) {
        try {
          const generated = generateChecklistFiles();
          checklistGenerated = { filesGenerated: generated.filesGenerated.length, durationSeconds: generated.durationSeconds };
        } catch (e) {
          checklistGenerated = { error: (e as Error).message };
        }
      }

      setDownloadState({
        status: 'done',
        result: { ...result, ...refreshed, ...(checklistGenerated ? { checklistGenerated } : {}) },
        progress: null,
      });
    })
    .catch((e: Error) => setDownloadState({ status: 'error', error: e.message, progress: null }));

  res.json({ success: true });
});

// GET /inat-download-progress — SSE stream of the current download state.
// Sends the current state immediately on connect, then pushes updates as they happen.
// Clients can disconnect and reconnect freely without affecting the download.
app.get('/inat-download-progress', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const sendState = (state: ReturnType<typeof getDownloadState>): void => {
    res.write(`data: ${JSON.stringify(state)}\n\n`);
  };

  // Immediately send the current state so reconnecting clients are up to date
  sendState(getDownloadState());

  const unsubscribe = subscribeToDownload(sendState);
  req.on('close', unsubscribe);
});

// POST /generate-checklist — runs checklist file generation using already-downloaded raw iNat data.
// Synchronous (awaited inline) since generation is local I/O and completes quickly.
app.post('/generate-checklist', async (_req: Request, res: Response) => {
  if (getIsGenerating()) {
    return res.json({ success: false, error: 'Checklist generation is already in progress.' });
  }
  try {
    const result = generateChecklistFiles();
    res.json({ success: true, ...result });
  } catch (e) {
    res.json({ success: false, error: (e as Error).message });
  }
});

// GET /queued-changes — computes the diff between the working-tree checklist files and the last git commit.
app.get('/queued-changes', (_req: Request, res: Response) => {
  try {
    const data = generateQueuedChanges();
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(data));
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// POST /publish-checklist — commits every pending change in the backup folder and pushes it
// to the git remote. The publisher's name is derived from the authenticated session only;
// it is never taken from the request body, so clients cannot forge the commit message.
app.post('/publish-checklist', (req: Request, res: Response) => {
  if (getIsGenerating()) {
    return res.json({ success: false, error: 'Checklist generation is already in progress.' });
  }
  if (getIsPublishing()) {
    return res.json({ success: false, error: 'A publish is already in progress.' });
  }
  const account = getCurrentAccount(req);
  const publishedBy = account ? `${account.firstName ?? ''} ${account.lastName ?? ''}`.trim() || account.email : 'an unknown user';
  const result = publishChecklist(publishedBy);
  res.json(result);
});

// POST /generate-curated-species — generates curated-species.json from the raw iNat observation data.
app.post('/generate-curated-species', (_req: Request, res: Response) => {
  try {
    const result = generateCuratedSpecies();
    res.json({ success: true, count: result.data.length });
  } catch (e) {
    res.json({ success: false, error: (e as Error).message });
  }
});

// GET /curated-species — returns the pre-generated curated-species.json from the backup folder.
app.get('/curated-species', (_req: Request, res: Response) => {
  const data = getCuratedSpecies();
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
});

// GET /curator-review-count/:taxonId — returns the number of current curator identifications for a taxon.
// Returns { count: null } if the summary file hasn't been generated yet.
app.get('/curator-review-count/:taxonId', (req: Request, res: Response) => {
  const count = getCuratorReviewCount(String(req.params['taxonId']));
  res.json({ count });
});

// POST /generate-curator-summary — builds the curator-review-summary.json from temp/inat-curated-observation-data/.
// This is called automatically after each full iNat download, and can also be triggered manually.
app.post('/generate-curator-summary', (_req: Request, res: Response) => {
  try {
    const summary = generateCuratorSummary();
    res.json({
      success: true,
      fileCount: summary.fileCount,
      speciesCount: Object.keys(summary.counts).length,
    });
  } catch (e) {
    res.json({ success: false, error: (e as Error).message });
  }
});

// GET /new-additions-data — returns the contents of new-additions-data.json from the backup folder.
app.get('/new-additions-data', (_req: Request, res: Response) => {
  const { exists, backupSettings } = getBackupSettings();
  if (!exists || !backupSettings) {
    return res.status(404).json({ error: 'Backup settings not configured.' });
  }
  const filePath = path.join(backupSettings.backupFolder, 'new-additions-data.json');
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'new-additions-data.json not found. Run checklist generation first.' });
  }
  try {
    const content = fs.readFileSync(filePath, { encoding: 'utf8' });
    res.setHeader('Content-Type', 'application/json');
    res.end(content);
  } catch (e) {
    res.status(500).json({ error: 'Failed to read new-additions-data.json.' });
  }
});

// GET /species-data — returns the contents of species-data.json from the backup folder
app.get('/species-data', (_req: Request, res: Response) => {
  const { exists, backupSettings } = getBackupSettings();
  if (!exists || !backupSettings) {
    return res.status(404).json({ error: 'Backup settings not configured.' });
  }
  const filePath = path.join(backupSettings.backupFolder, 'species-data.json');
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'species-data.json not found. Run checklist generation first.' });
  }
  try {
    const content = fs.readFileSync(filePath, { encoding: 'utf8' });
    res.setHeader('Content-Type', 'application/json');
    res.end(content);
  } catch (e) {
    res.status(500).json({ error: 'Failed to read species-data.json.' });
  }
});

// GET /taxon-changes-data — returns the contents of taxon-changes-data.json from the backup folder.
app.get('/taxon-changes-data', (_req: Request, res: Response) => {
  const { exists, backupSettings } = getBackupSettings();
  if (!exists || !backupSettings) {
    return res.status(404).json({ error: 'Backup settings not configured.' });
  }
  const filePath = path.join(backupSettings.backupFolder, 'taxon-changes-data.json');
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'taxon-changes-data.json not found. Run checklist generation first.' });
  }
  try {
    const content = fs.readFileSync(filePath, { encoding: 'utf8' });
    res.setHeader('Content-Type', 'application/json');
    res.end(content);
  } catch (e) {
    res.status(500).json({ error: 'Failed to read taxon-changes-data.json.' });
  }
});

app.get('/checklist-candidate-notes', (_req: Request, res: Response) => {
  const { backupSettings } = getBackupSettings();
  if (!backupSettings) return res.status(500).json({ error: 'Backup settings not configured.' });
  try {
    return res.json({ taxonIds: getTaxaWithCandidateNotes(backupSettings.backupFolder) });
  } catch (error) {
    console.error('Failed to read checklist candidate notes:', error);
    return res.status(500).json({ error: 'Failed to read checklist candidate notes.' });
  }
});

app.get('/checklist-candidate-notes/:taxonId', (req: Request, res: Response) => {
  const { taxonId } = req.params;
  if (typeof taxonId !== 'string' || !/^[1-9]\d*$/.test(taxonId)) {
    return res.status(400).json({ error: 'Invalid taxon ID.' });
  }
  const { backupSettings } = getBackupSettings();
  if (!backupSettings) return res.status(500).json({ error: 'Backup settings not configured.' });
  try {
    return res.json({ notes: readCandidateNotes(backupSettings.backupFolder)[taxonId] ?? [] });
  } catch (error) {
    console.error('Failed to read checklist candidate notes:', error);
    return res.status(500).json({ error: 'Failed to read checklist candidate notes.' });
  }
});

app.post('/checklist-candidate-notes/:taxonId', (req: Request, res: Response) => {
  const { taxonId } = req.params;
  const text: unknown = req.body?.text;
  if (
    typeof taxonId !== 'string' ||
    !/^[1-9]\d*$/.test(taxonId) ||
    typeof text !== 'string' ||
    !text.trim() ||
    text.length > 10000
  ) {
    return res.status(400).json({ error: 'Enter a note of up to 10,000 characters for a valid taxon.' });
  }
  const { backupSettings } = getBackupSettings();
  if (!backupSettings) return res.status(500).json({ error: 'Backup settings not configured.' });
  try {
    return res.json({ notes: appendCandidateNote(backupSettings.backupFolder, taxonId, text) });
  } catch (error) {
    console.error('Failed to save checklist candidate note:', error);
    return res.status(500).json({ error: 'Failed to save checklist candidate note.' });
  }
});

// GET /unconfirmed-species — returns the contents of unconfirmed-species.json, or { exists: false } if not yet generated.
app.get('/unconfirmed-species', (_req: Request, res: Response) => {
  const result = getUnconfirmedSpecies();
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(result));
});

// DELETE /unconfirmed-species/:taxonId — removes a single entry from unconfirmed-species.json.
app.delete('/unconfirmed-species/:taxonId', (req: Request, res: Response) => {
  const { taxonId } = req.params;
  const result = removeUnconfirmedSpecies(taxonId);
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(result));
});

// POST /start-unconfirmed-species-check — fires the check in the background and returns immediately.
// Progress is tracked in unconfirmed-species-state.ts so any SSE subscriber can follow along.
app.post('/start-unconfirmed-species-check', (_req: Request, res: Response) => {
  const current = getUnconfirmedCheckState();
  if (current.status === 'running') {
    return res.json({ success: false, error: 'A check is already in progress.' });
  }

  setUnconfirmedCheckState({ status: 'running', progress: null, result: null, error: null });

  startUnconfirmedSpeciesCheck((progress) => setUnconfirmedCheckState({ status: 'running', progress }))
    .then((result) => setUnconfirmedCheckState({ status: 'done', result, progress: null }))
    .catch((e: Error) => setUnconfirmedCheckState({ status: 'error', error: e.message, progress: null }));

  res.json({ success: true });
});

// GET /unconfirmed-species-progress — SSE stream of the current unconfirmed species check state.
app.get('/unconfirmed-species-progress', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const sendState = (state: ReturnType<typeof getUnconfirmedCheckState>): void => {
    res.write(`data: ${JSON.stringify(state)}\n\n`);
  };

  sendState(getUnconfirmedCheckState());

  const unsubscribe = subscribeToUnconfirmedCheck(sendState);
  req.on('close', unsubscribe);
});

app.listen(port, () => {
  console.log(`Example app listening on port ${port}`);
});

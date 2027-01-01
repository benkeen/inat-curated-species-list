import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { getBackupSettings } from './backup-settings.js';
import { getCuratorList } from './project-settings.js';

/**
 * Why a species was added to or removed from the checklist since the last commit:
 * - `baseline`: a manual edit to baseline-species.json added/removed this entry.
 * - `taxon-change`: an iNat taxon swap/split/merge replaced this species with another.
 * - `curator-review`: a curator's identifications on iNat newly qualified (or no longer
 *   qualify) this species for inclusion, independent of baseline or taxon changes.
 */
export type ChangeReason = 'baseline' | 'taxon-change' | 'curator-review';

export type SpeciesChange = {
  name: string;
  reason: ChangeReason;
  /** Human-readable explanation, currently only populated for `taxon-change` entries. */
  detail?: string;
  /** Link to more info on iNaturalist: the taxon change page, or the first qualifying observation. */
  link?: string;
};

export type QueuedChanges = {
  generatedAt: string;
  /** True if `git status` reports any uncommitted change anywhere in the backup folder. */
  hasPendingChanges: boolean;
  /** Relative paths of every file git reports as added/modified/deleted/untracked. */
  changedFiles: string[];
  /** Total species count in current working-tree species-data-full.json */
  currentSpeciesCount: number;
  /** Total species count in last committed species-data-full.json (null if never committed) */
  committedSpeciesCount: number | null;
  /** Net change: current - committed */
  speciesCountDiff: number | null;
  /** Species present in current but not in last commit, with the reason for each addition */
  addedSpecies: SpeciesChange[];
  /** Species present in last commit but not in current, with the reason for each removal */
  removedSpecies: SpeciesChange[];
  /** Baseline entries present in current but not in last commit */
  addedBaselineSpecies: string[];
  /** Baseline entries present in last commit but not in current */
  removedBaselineSpecies: string[];
};

/**
 * Runs `git status --porcelain` inside backupFolder and returns the relative paths of every
 * file with uncommitted changes (modified, added, deleted, or untracked). This is the
 * authoritative signal for "is there anything to publish", independent of which specific
 * files the detailed diff below happens to inspect.
 */
export function getChangedFiles(backupFolder: string): string[] {
  const result = spawnSync('git', ['status', '--porcelain'], {
    cwd: backupFolder,
    encoding: 'utf-8',
    maxBuffer: 100 * 1024 * 1024,
  });

  if (result.status !== 0 || !result.stdout) {
    return [];
  }

  return result.stdout
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.replace(/^[^ ]+\s+/, ''));
}

/**
 * Runs git show HEAD:<relPath> inside backupFolder.
 * Returns parsed JSON or null if the file was never committed or git fails.
 */
function getCommittedJson(backupFolder: string, relPath: string): unknown | null {
  const result = spawnSync('git', ['show', `HEAD:${relPath}`], {
    cwd: backupFolder,
    encoding: 'utf-8',
    maxBuffer: 100 * 1024 * 1024,
  });

  if (result.status !== 0 || !result.stdout) {
    return null;
  }

  try {
    return JSON.parse(result.stdout);
  } catch {
    return null;
  }
}

/**
 * Extracts the list of species names from a full (non-minified) species-data-full.json.
 * The file is a Record<taxonId, { data: TaxonomyMap, count: number }> where TaxonomyMap
 * is a rank→name map and the species name lives at data.species.
 */
function extractSpeciesNames(speciesData: unknown): string[] {
  if (!speciesData || typeof speciesData !== 'object' || Array.isArray(speciesData)) {
    return [];
  }

  return Object.values(speciesData as Record<string, { data?: Record<string, string> }>)
    .map((entry) => entry?.data?.['species'] ?? '')
    .filter(Boolean);
}

/**
 * Builds a species name → taxon ID map from a full (non-minified) species-data-full.json,
 * used to look up the taxon ID of a curator-review species so its raw observation data can
 * be searched for the first qualifying identification.
 */
function extractSpeciesNameToTaxonId(speciesData: unknown): Map<string, number> {
  const map = new Map<string, number>();
  if (!speciesData || typeof speciesData !== 'object' || Array.isArray(speciesData)) {
    return map;
  }

  for (const [taxonId, entry] of Object.entries(speciesData as Record<string, { data?: Record<string, string> }>)) {
    const name = entry?.data?.['species'];
    if (name) map.set(name, Number(taxonId));
  }
  return map;
}

/**
 * Extracts baseline species names from baseline-species.json `data` array.
 */
function extractBaselineNames(baselineData: unknown): string[] {
  if (
    !baselineData ||
    typeof baselineData !== 'object' ||
    !Array.isArray((baselineData as Record<string, unknown>)['data'])
  ) {
    return [];
  }

  return (baselineData as { data: { name?: string }[] }).data.map((e) => e.name ?? '').filter(Boolean);
}

type TaxonChangeType = 'TaxonSwap' | 'TaxonSplit' | 'TaxonMerge';

type TaxonChangeEntry = {
  previousSpeciesName: string;
  newSpeciesName: string;
  taxonChangeId: number;
  taxonChangeType: TaxonChangeType;
};

const TAXON_CHANGE_TYPE_LABEL: Record<TaxonChangeType, string> = {
  TaxonSwap: 'Renamed',
  TaxonSplit: 'Split',
  TaxonMerge: 'Merged',
};

const taxonChangeUrl = (taxonChangeId: number): string => `https://www.inaturalist.org/taxon_changes/${taxonChangeId}`;
const observationUrl = (observationId: number): string => `https://www.inaturalist.org/observations/${observationId}`;

/**
 * Flattens taxon-changes-data.json (a Record<year, TaxonChangeEntry[]>) into a single array.
 */
function flattenTaxonChanges(taxonChangesData: unknown): TaxonChangeEntry[] {
  if (!taxonChangesData || typeof taxonChangesData !== 'object' || Array.isArray(taxonChangesData)) {
    return [];
  }

  return Object.values(taxonChangesData as Record<string, unknown>)
    .flatMap((entries) => (Array.isArray(entries) ? entries : []))
    .filter(
      (entry): entry is TaxonChangeEntry =>
        !!entry &&
        typeof entry === 'object' &&
        typeof (entry as TaxonChangeEntry).previousSpeciesName === 'string' &&
        typeof (entry as TaxonChangeEntry).newSpeciesName === 'string' &&
        typeof (entry as TaxonChangeEntry).taxonChangeId === 'number',
    );
}

type PacketIdentification = {
  user?: { login?: string };
  current?: boolean;
  hidden?: boolean;
  taxon_id?: number;
  taxon?: { rank?: string };
};

type PacketObservation = {
  id?: number;
  user?: { login?: string };
  identifications?: PacketIdentification[];
};

type PacketContent = {
  results?: PacketObservation[];
};

/**
 * Scans the raw iNat packet files (temp/inat-curated-observation-data/) once, in order, and returns
 * a map of taxon ID → the ID of the first observation with a current, non-hidden species-level
 * identification by one of the configured curators for that taxon — i.e. the observation that first
 * qualified each species for curator-review inclusion. Only taxon IDs in `taxonIds` are tracked, and
 * only the first (oldest) qualifying observation per taxon is kept. Returns an empty map if the raw
 * data folder is missing (e.g. it hasn't been downloaded yet).
 *
 * This does a single pass over all packet files (which can total several GB) rather than one pass
 * per species, since re-scanning per species was prohibitively slow.
 */
function findFirstCuratorObservationIds(
  backupFolder: string,
  taxonIds: Set<number>,
  curators: string[],
): Map<number, number> {
  const result = new Map<number, number>();
  if (taxonIds.size === 0) {
    return result;
  }

  const rawDataFolder = path.join(backupFolder, 'temp', 'inat-curated-observation-data');
  if (!fs.existsSync(rawDataFolder)) {
    return result;
  }

  const curatorSet = new Set(curators);
  const remaining = new Set(taxonIds);
  const files = fs
    .readdirSync(rawDataFolder)
    .filter((f) => /^packet-\d+\.json$/.test(f))
    .sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]));

  for (const file of files) {
    if (remaining.size === 0) break;

    let content: PacketContent;
    try {
      content = JSON.parse(fs.readFileSync(path.join(rawDataFolder, file), 'utf-8'));
    } catch {
      continue;
    }

    for (const obs of content.results ?? []) {
      for (const ident of obs.identifications ?? []) {
        if (
          ident.current === true &&
          !ident.hidden &&
          ident.taxon?.rank === 'species' &&
          ident.taxon_id !== undefined &&
          remaining.has(ident.taxon_id) &&
          curatorSet.has(ident.user?.login ?? '') &&
          obs.id !== undefined
        ) {
          result.set(ident.taxon_id, obs.id);
          remaining.delete(ident.taxon_id);
        }
      }
    }
  }

  return result;
}

/**
 * Returns the current git HEAD commit hash (or '' if it can't be determined).
 */
function getHeadCommitHash(backupFolder: string): string {
  const result = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: backupFolder, encoding: 'utf-8' });
  return result.status === 0 ? result.stdout.trim() : '';
}

/**
 * mtime (ms since epoch) of a file, or -1 if it doesn't exist.
 */
function getMtimeMs(filePath: string): number {
  try {
    return fs.statSync(filePath).mtimeMs;
  } catch {
    return -1;
  }
}

let cachedSignature = '';
let cachedResult: QueuedChanges | null = null;

/**
 * Generating the full diff (in particular, locating curator-review links) requires a single
 * pass over the raw iNat packet files, which can total several GB and take seconds. Since the
 * frontend re-fetches this on every page load, cache the result and only recompute it when the
 * inputs that could actually change it — the git HEAD commit, or the working-tree species/
 * baseline/taxon-change files — have changed since the last call.
 */
export const generateQueuedChanges = (): QueuedChanges => {
  const { exists, backupSettings } = getBackupSettings();
  if (!exists || !backupSettings) {
    throw new Error('Backup settings not configured.');
  }

  const backupFolder = backupSettings.backupFolder;

  // Read current on-disk files
  const speciesDataPath = path.join(backupFolder, 'species-data-full.json');
  const baselinePath = path.join(backupFolder, 'baseline-species.json');
  const taxonChangesPath = path.join(backupFolder, 'taxon-changes-data.json');

  const signature = [
    getHeadCommitHash(backupFolder),
    getMtimeMs(speciesDataPath),
    getMtimeMs(baselinePath),
    getMtimeMs(taxonChangesPath),
  ].join('|');

  if (signature === cachedSignature && cachedResult) {
    return cachedResult;
  }

  const currentSpeciesRaw = fs.existsSync(speciesDataPath)
    ? JSON.parse(fs.readFileSync(speciesDataPath, 'utf-8'))
    : null;
  const currentBaselineRaw = fs.existsSync(baselinePath) ? JSON.parse(fs.readFileSync(baselinePath, 'utf-8')) : null;
  const currentTaxonChangesRaw = fs.existsSync(taxonChangesPath)
    ? JSON.parse(fs.readFileSync(taxonChangesPath, 'utf-8'))
    : null;

  // Read last-committed versions via git
  const committedSpeciesRaw = getCommittedJson(backupFolder, 'species-data-full.json');
  const committedBaselineRaw = getCommittedJson(backupFolder, 'baseline-species.json');
  const committedTaxonChangesRaw = getCommittedJson(backupFolder, 'taxon-changes-data.json');

  // Extract name lists
  const currentSpeciesNames = new Set(extractSpeciesNames(currentSpeciesRaw));
  const committedSpeciesNames = new Set(extractSpeciesNames(committedSpeciesRaw));
  const currentBaselineNames = new Set(extractBaselineNames(currentBaselineRaw));
  const committedBaselineNames = new Set(extractBaselineNames(committedBaselineRaw));
  const currentSpeciesNameToTaxonId = extractSpeciesNameToTaxonId(currentSpeciesRaw);
  const committedSpeciesNameToTaxonId = extractSpeciesNameToTaxonId(committedSpeciesRaw);
  const curators = getCuratorList();

  // Taxon changes (splits/swaps/merges) that are newly recorded since the last commit,
  // keyed by the species name they added/removed, so added/removed species can be
  // attributed to a specific taxon change rather than just "curator review".
  const committedTaxonChangeIds = new Set(flattenTaxonChanges(committedTaxonChangesRaw).map((e) => e.taxonChangeId));
  const newTaxonChanges = flattenTaxonChanges(currentTaxonChangesRaw).filter(
    (e) => !committedTaxonChangeIds.has(e.taxonChangeId),
  );
  const taxonChangeByAddedName = new Map(newTaxonChanges.map((e) => [e.newSpeciesName, e]));
  const taxonChangeByRemovedName = new Map(newTaxonChanges.map((e) => [e.previousSpeciesName, e]));

  const classifyAdded = (name: string): SpeciesChange => {
    if (currentBaselineNames.has(name) && !committedBaselineNames.has(name)) {
      return { name, reason: 'baseline' };
    }
    const change = taxonChangeByAddedName.get(name);
    if (change) {
      return {
        name,
        reason: 'taxon-change',
        detail: `${TAXON_CHANGE_TYPE_LABEL[change.taxonChangeType]} from ${change.previousSpeciesName}`,
        link: taxonChangeUrl(change.taxonChangeId),
      };
    }
    return { name, reason: 'curator-review' };
  };

  const classifyRemoved = (name: string): SpeciesChange => {
    if (committedBaselineNames.has(name) && !currentBaselineNames.has(name)) {
      return { name, reason: 'baseline' };
    }
    const change = taxonChangeByRemovedName.get(name);
    if (change) {
      return {
        name,
        reason: 'taxon-change',
        detail: `${TAXON_CHANGE_TYPE_LABEL[change.taxonChangeType]} into ${change.newSpeciesName}`,
        link: taxonChangeUrl(change.taxonChangeId),
      };
    }
    return { name, reason: 'curator-review' };
  };

  const addedSpecies = [...currentSpeciesNames]
    .filter((n) => !committedSpeciesNames.has(n))
    .sort()
    .map(classifyAdded);
  const removedSpecies = [...committedSpeciesNames]
    .filter((n) => !currentSpeciesNames.has(n))
    .sort()
    .map(classifyRemoved);

  // Curator-review species don't come from a specific baseline edit or taxon change, so their
  // "proof" is the first observation where a curator actually identified the species on iNat.
  // Finding that requires scanning the (often multi-GB) raw packet files, so we do a single pass
  // over them covering every curator-review species at once rather than one pass per species.
  const curatorReviewTaxonIds = new Set<number>();
  for (const s of [...addedSpecies, ...removedSpecies]) {
    if (s.reason !== 'curator-review') continue;
    const taxonId = currentSpeciesNameToTaxonId.get(s.name) ?? committedSpeciesNameToTaxonId.get(s.name);
    if (taxonId !== undefined) curatorReviewTaxonIds.add(taxonId);
  }
  const curatorObservationIds = findFirstCuratorObservationIds(backupFolder, curatorReviewTaxonIds, curators);

  const attachCuratorReviewLink = (species: SpeciesChange[], nameToTaxonId: Map<string, number>): SpeciesChange[] =>
    species.map((s) => {
      if (s.reason !== 'curator-review') return s;
      const taxonId = nameToTaxonId.get(s.name);
      const observationId = taxonId !== undefined ? curatorObservationIds.get(taxonId) : undefined;
      return observationId !== undefined ? { ...s, link: observationUrl(observationId) } : s;
    });

  const finalAddedSpecies = attachCuratorReviewLink(addedSpecies, currentSpeciesNameToTaxonId);
  const finalRemovedSpecies = attachCuratorReviewLink(removedSpecies, committedSpeciesNameToTaxonId);

  const addedBaselineSpecies = [...currentBaselineNames].filter((n) => !committedBaselineNames.has(n)).sort();
  const removedBaselineSpecies = [...committedBaselineNames].filter((n) => !currentBaselineNames.has(n)).sort();

  const currentSpeciesCount = currentSpeciesNames.size;
  const committedSpeciesCount = committedSpeciesRaw !== null ? committedSpeciesNames.size : null;
  const speciesCountDiff = committedSpeciesCount !== null ? currentSpeciesCount - committedSpeciesCount : null;

  const changedFiles = getChangedFiles(backupFolder);

  const resultData: QueuedChanges = {
    generatedAt: new Date().toISOString(),
    hasPendingChanges: changedFiles.length > 0,
    changedFiles,
    currentSpeciesCount,
    committedSpeciesCount,
    speciesCountDiff,
    addedSpecies: finalAddedSpecies,
    removedSpecies: finalRemovedSpecies,
    addedBaselineSpecies,
    removedBaselineSpecies,
  };

  cachedSignature = signature;
  cachedResult = resultData;
  return resultData;
};

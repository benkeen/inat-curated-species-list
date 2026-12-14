import { generateCuratorSummary } from './curator-summary.js';
import { generateCuratedSpecies } from './curated-species.js';
import { log } from './inat-download-logger.js';

type RefreshResult = {
  curatorPatch?: { taxaCount: number; totalIdents: number } | { error: string };
  curatedSpecies?: { count: number } | { error: string };
};

type RefreshDependencies = {
  generateSummary: typeof generateCuratorSummary;
  generateSpecies: typeof generateCuratedSpecies;
  log: typeof log;
};

const dependencies: RefreshDependencies = {
  generateSummary: generateCuratorSummary,
  generateSpecies: generateCuratedSpecies,
  log,
};

export const refreshInatData = (
  testMode: boolean,
  { generateSummary, generateSpecies, log: writeLog }: RefreshDependencies = dependencies,
): RefreshResult => {
  if (testMode) return {};

  let curatorPatch: NonNullable<RefreshResult['curatorPatch']>;
  try {
    const summary = generateSummary();
    const taxaCount = Object.keys(summary.counts).length;
    const totalIdents = Object.values(summary.counts).reduce((a, b) => a + b, 0);
    writeLog('info', `[curator-summary] Generated: ${taxaCount} taxa, ${totalIdents} total curator identifications.`);
    curatorPatch = { taxaCount, totalIdents };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    writeLog('error', `[curator-summary] Failed: ${error}`);
    curatorPatch = { error };
  }

  let curatedSpecies: NonNullable<RefreshResult['curatedSpecies']>;
  try {
    const species = generateSpecies();
    curatedSpecies = { count: species.data.length };
    writeLog('info', `[curated-species] Generated: ${curatedSpecies.count} species.`);
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    writeLog('error', `[curated-species] Failed: ${error}`);
    curatedSpecies = { error };
  }

  return { curatorPatch, curatedSpecies };
};

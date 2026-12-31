import fs from 'node:fs';
import path from 'node:path';
import { getDataFilesContent } from '@ecophilia/inat-curated-species-list-tools/generation-utils';

type GeneratedEvents = ReturnType<typeof getDataFilesContent>;
type Addition = GeneratedEvents['newAdditionsArray'][number];
type TaxonChange = GeneratedEvents['taxonChangeDataGroupedByYear'][number][number];

export type ChecklistHistory = {
  through: string;
  speciesIds: string[];
  newAdditions: Addition[];
  taxonChanges: Record<string, TaxonChange[]>;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isDate = (value: unknown): value is string =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value));

export const readChecklistHistory = (backupFolder: string): ChecklistHistory | null => {
  const file = path.join(backupFolder, 'checklist-history.json');
  if (!fs.existsSync(file)) return null;
  const data: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!isRecord(data) || !isDate(data.through) || !Array.isArray(data.speciesIds) ||
      !data.speciesIds.every((id: unknown) => typeof id === 'string' && /^[1-9]\d*$/.test(id)) ||
      !Array.isArray(data.newAdditions) ||
      !data.newAdditions.every((entry: unknown) => isRecord(entry) && /^[1-9]\d*$/.test(String(entry.taxonId)) && isDate(entry.confirmationDate)) ||
      !isRecord(data.taxonChanges) ||
      !Object.entries(data.taxonChanges).every(([year, entries]) =>
        /^\d{4}$/.test(year) && Array.isArray(entries) && entries.every((entry: unknown) =>
          isRecord(entry) && isDate(entry.taxonChangeObsCreatedAt) &&
          Number.isInteger(entry.taxonChangeId) && Number.isInteger(entry.previousSpeciesTaxonId) &&
          Number.isInteger(entry.newSpeciesTaxonId)))) {
    throw new Error(`Invalid historical checklist data in ${file}.`);
  }
  return data as ChecklistHistory;
};

const changeKey = (change: TaxonChange): string =>
  `${change.taxonChangeId}:${change.previousSpeciesTaxonId}:${change.newSpeciesTaxonId}`;

export const mergeChecklistHistory = (
  generated: GeneratedEvents,
  history: ChecklistHistory,
  baselineIds: Set<string>,
): GeneratedEvents => {
  const cutoff = Date.parse(history.through);
  if (Number.isNaN(cutoff)) throw new Error('Invalid historical checklist cutoff.');
  const knownSpecies = new Set([...history.speciesIds, ...baselineIds]);
  const newAdditionsArray = [...history.newAdditions];
  const laterAdditions: Addition[] = [];
  for (const addition of history.newAdditions) knownSpecies.add(String(addition.taxonId));
  for (const addition of generated.newAdditionsArray) {
    const date = Date.parse(addition.confirmationDate);
    if (Number.isNaN(date)) throw new Error(`Invalid confirmation date for taxon ${addition.taxonId}.`);
    const id = String(addition.taxonId);
    if (date > cutoff && !knownSpecies.has(id)) {
      laterAdditions.push(addition);
      knownSpecies.add(id);
    }
  }
  laterAdditions.sort((a, b) => Date.parse(a.confirmationDate) - Date.parse(b.confirmationDate));
  newAdditionsArray.push(...laterAdditions);

  const taxonChangeDataGroupedByYear: GeneratedEvents['taxonChangeDataGroupedByYear'] = {};
  const knownChanges = new Set<string>();
  for (const [year, changes] of Object.entries(history.taxonChanges)) {
    taxonChangeDataGroupedByYear[Number(year)] = [...changes];
    changes.forEach((change) => knownChanges.add(changeKey(change)));
  }
  for (const [year, changes] of Object.entries(generated.taxonChangeDataGroupedByYear)) {
    for (const change of changes) {
      const date = Date.parse(change.taxonChangeObsCreatedAt);
      if (Number.isNaN(date)) throw new Error(`Invalid date for taxon change ${change.taxonChangeId}.`);
      const key = changeKey(change);
      if (date <= cutoff || knownChanges.has(key)) continue;
      (taxonChangeDataGroupedByYear[Number(year)] ??= []).push(change);
      knownChanges.add(key);
    }
  }
  return { newAdditionsArray, taxonChangeDataGroupedByYear };
};

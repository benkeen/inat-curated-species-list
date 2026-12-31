import fs from 'fs';
import { getBackupSettings } from './backup-settings.js';

export const getMainSettings = (): Record<string, unknown> => {
  const { exists, backupSettings } = getBackupSettings();

  if (!exists || !backupSettings) {
    return {};
  }

  const settings = readSettingsFile(backupSettings.backupFolder);
  const main = (settings.main as Record<string, unknown> | undefined) ?? {};
  const newAdditions = settings.newAdditions as Record<string, unknown> | undefined;
  const taxonChanges = settings.taxonChanges as Record<string, unknown> | undefined;

  return {
    ...main,
    newAdditionsEnabled: newAdditions?.enabled === true,
    taxonChangesEnabled: taxonChanges?.enabled === true,
  };
};

/**
 * Returns the configured curator usernames as a clean string array, regardless of whether
 * `curators` in project-settings.json is stored as an array or a comma-separated string.
 */
export const getCuratorList = (): string[] => {
  const settings = getMainSettings();
  const rawCurators = settings['curators'] as string | string[] | undefined;
  return (
    Array.isArray(rawCurators)
      ? rawCurators
      : typeof rawCurators === 'string' && rawCurators.trim()
        ? rawCurators.split(',')
        : []
  )
    .map((s) => s.trim())
    .filter(Boolean);
};

export const updateMainSettings = (data: Record<string, unknown>): { success: boolean } => {
  const { backupSettings } = getBackupSettings();

  const settingsFile = `${backupSettings!.backupFolder}/project-settings.json`;
  const existing = readSettingsFile(backupSettings!.backupFolder);
  const { newAdditionsEnabled, taxonChangesEnabled, ...main } = data;
  const newAdditions = (existing.newAdditions as Record<string, unknown> | undefined) ?? {};
  const taxonChanges = (existing.taxonChanges as Record<string, unknown> | undefined) ?? {};

  fs.writeFileSync(
    settingsFile,
    JSON.stringify(
      {
        ...existing,
        main,
        ...(typeof newAdditionsEnabled === 'boolean' && {
          newAdditions: { ...newAdditions, enabled: newAdditionsEnabled },
        }),
        ...(typeof taxonChangesEnabled === 'boolean' && {
          taxonChanges: { ...taxonChanges, enabled: taxonChangesEnabled },
        }),
      },
      null,
      '  ',
    ),
  );

  return {
    success: true,
  };
};

const readSettingsFile = (backupFolder: string): Record<string, unknown> => {
  const settingsFile = `${backupFolder}/project-settings.json`;
  if (!fs.existsSync(settingsFile)) {
    return {};
  }
  const content = fs.readFileSync(settingsFile, { encoding: 'utf8' });
  return JSON.parse(content) as Record<string, unknown>;
};

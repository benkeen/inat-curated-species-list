import fs from 'fs';
import path from 'path';

export type InatDataLogEntry = {
  lastRun: string;
  totalObservations: number;
  totalPackets: number;
  durationSeconds: number;
  success: boolean;
  error?: string;
};

const getLogFile = (backupFolder: string): string => path.join(backupFolder, 'inat-data-log.json');

export const writeInatDataLog = (backupFolder: string, data: InatDataLogEntry): void => {
  fs.writeFileSync(getLogFile(backupFolder), JSON.stringify(data, null, '  '), 'utf-8');
};

export const getInatDataLog = (backupFolder: string): InatDataLogEntry | null => {
  const logFile = getLogFile(backupFolder);
  const legacyLogFile = path.join(backupFolder, 'logs/inat-curated-observations-download.json');
  const file = fs.existsSync(logFile) ? logFile : legacyLogFile;
  if (!fs.existsSync(file)) {
    return null;
  }
  return JSON.parse(fs.readFileSync(file, 'utf-8')) as InatDataLogEntry;
};

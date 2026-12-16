import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';

export type CandidateNote = {
  text: string;
  createdAt: string;
};

type CandidateNotes = Record<string, CandidateNote[]>;

const getNotesPath = (backupFolder: string): string => path.join(backupFolder, 'checklist-candidate-notes.json');

export const readCandidateNotes = (backupFolder: string): CandidateNotes => {
  const file = getNotesPath(backupFolder);
  if (!fs.existsSync(file)) return {};

  const parsed: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Invalid checklist candidate notes file.');
  }
  for (const [taxonId, notes] of Object.entries(parsed)) {
    if (
      !/^[1-9]\d*$/.test(taxonId) ||
      !Array.isArray(notes) ||
      !notes.every(
        (note: unknown) =>
          note !== null &&
          typeof note === 'object' &&
          'text' in note &&
          typeof note.text === 'string' &&
          'createdAt' in note &&
          typeof note.createdAt === 'string' &&
          !Number.isNaN(Date.parse(note.createdAt)),
      )
    ) {
      throw new Error('Invalid checklist candidate notes file.');
    }
  }
  return parsed as CandidateNotes;
};

export const getTaxaWithCandidateNotes = (backupFolder: string): string[] =>
  Object.entries(readCandidateNotes(backupFolder))
    .filter(([, notes]) => notes.length > 0)
    .map(([taxonId]) => taxonId);

export const appendCandidateNote = (backupFolder: string, taxonId: string, text: string): CandidateNote[] => {
  if (!/^[1-9]\d*$/.test(taxonId) || !text.trim() || text.length > 10000) {
    throw new Error('Invalid candidate note.');
  }
  const allNotes = readCandidateNotes(backupFolder);
  const notes = [...(allNotes[taxonId] ?? []), { text: text.trim(), createdAt: new Date().toISOString() }];
  allNotes[taxonId] = notes;

  const file = getNotesPath(backupFolder);
  const tempFile = `${file}.${randomUUID()}.tmp`;
  try {
    fs.writeFileSync(tempFile, JSON.stringify(allNotes, null, 2), 'utf8');
    fs.renameSync(tempFile, file);
  } catch (error) {
    if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
    throw error;
  }
  return notes;
};

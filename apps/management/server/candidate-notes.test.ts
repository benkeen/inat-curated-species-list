import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { appendCandidateNote, getTaxaWithCandidateNotes, readCandidateNotes } from './candidate-notes.js';

test('persists independent, dated notes by taxon across candidate checks', (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'candidate-notes-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  assert.deepEqual(readCandidateNotes(folder), {});
  assert.deepEqual(getTaxaWithCandidateNotes(folder), []);

  const first = appendCandidateNote(folder, '218436', '  First note  ');
  assert.equal(first[0].text, 'First note');
  assert.ok(!Number.isNaN(Date.parse(first[0].createdAt)));
  appendCandidateNote(folder, '218436', 'Second note');
  appendCandidateNote(folder, '123', 'Another species');

  fs.writeFileSync(path.join(folder, 'unconfirmed-species.json'), JSON.stringify({ species: [] }));
  const notes = readCandidateNotes(folder);
  assert.deepEqual(notes['218436'].map((note) => note.text), ['First note', 'Second note']);
  assert.equal(notes['123'][0].text, 'Another species');
  assert.deepEqual(new Set(getTaxaWithCandidateNotes(folder)), new Set(['218436', '123']));
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(folder, 'checklist-candidate-notes.json'), 'utf8')), notes);
});

test('rejects invalid notes and does not overwrite malformed saved data', (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'candidate-notes-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  assert.throws(() => appendCandidateNote(folder, 'bad', 'note'), /Invalid candidate note/);
  assert.throws(() => appendCandidateNote(folder, '123', '  '), /Invalid candidate note/);
  assert.throws(() => appendCandidateNote(folder, '123', 'x'.repeat(10001)), /Invalid candidate note/);
  const file = path.join(folder, 'checklist-candidate-notes.json');
  fs.writeFileSync(file, '{"123":"corrupt"}');
  assert.throws(() => appendCandidateNote(folder, '123', 'note'), /Invalid checklist candidate notes file/);
  assert.equal(fs.readFileSync(file, 'utf8'), '{"123":"corrupt"}');
});

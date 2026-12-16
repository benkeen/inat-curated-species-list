import { useCallback, useEffect, useState } from 'react';
import { addCandidateNote, getCandidateNotes } from '../../../api/api';

type CandidateNote = {
  text: string;
  createdAt: string;
};

const readResponse = async (response: Response): Promise<CandidateNote[]> => {
  const body = (await response.json()) as { notes?: CandidateNote[]; error?: string };
  if (!response.ok || !body.notes) {
    throw new Error(body.error ?? 'Could not load candidate notes.');
  }
  return body.notes;
};

export const useCandidateNotes = (taxonId: string) => {
  const [notes, setNotes] = useState<CandidateNote[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setNotes(await readResponse(await getCandidateNotes(taxonId)));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [taxonId]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (text: string): Promise<boolean> => {
    setSaving(true);
    setError(null);
    try {
      setNotes(await readResponse(await addCandidateNote(taxonId, text)));
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return false;
    } finally {
      setSaving(false);
    }
  };

  return { notes, loading, saving, error, load, save };
};

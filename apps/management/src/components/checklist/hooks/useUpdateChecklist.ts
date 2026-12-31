import { useEffect, useState } from 'react';
import { getApiUrl } from '../../../api/api';

type Progress = {
  packetNum: number;
  totalPackets: number;
  totalResults: number;
};

type Result = {
  totalObservations: number;
  totalPackets: number;
  completedAt: string;
  testMode: boolean;
  curatorPatch?: { taxaCount: number; totalIdents: number } | { error: string };
  curatedSpecies?: { count: number } | { error: string };
  checklistGenerated?: { filesGenerated: number; durationSeconds: number } | { error: string };
};

type LastRun = {
  lastRun: string;
  totalObservations: number;
  totalPackets: number;
  durationSeconds?: number;
  success: boolean;
};

/**
 * Drives the single "Update checklist" action: downloading the latest iNat observation data,
 * then (server-side) regenerating the curator summary, curated species list, and the public
 * checklist files — all as one chained operation. Mirrors the server's SSE download-progress
 * stream, which already carries the chained results once the whole pipeline completes.
 */
export const useUpdateChecklist = () => {
  const [status, setStatus] = useState<'idle' | 'running' | 'done' | 'error'>('idle');
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastRun, setLastRun] = useState<LastRun | null>(null);
  const [lastRunError, setLastRunError] = useState<string | null>(null);

  // Connect to the server-side state stream on mount. The server sends the current state
  // immediately, so navigating away and back (or logging out and in) will restore the
  // correct UI state without interrupting the download.
  useEffect(() => {
    let active = true;
    let requestId = 0;
    const refreshLastRun = async () => {
      const currentRequest = ++requestId;
      try {
        const response = await fetch(getApiUrl('inat-data-log'));
        if (!response.ok) throw new Error(`Server returned ${response.status}`);
        const data: LastRun | null = await response.json();
        if (active && currentRequest === requestId) {
          setLastRun(data);
          setLastRunError(null);
        }
      } catch (e) {
        if (active && currentRequest === requestId) {
          setLastRunError(`Could not load the last update: ${e instanceof Error ? e.message : String(e)}`);
        }
      }
    };

    void refreshLastRun();
    const es = new EventSource(getApiUrl('inat-download-progress'));

    es.onmessage = (event) => {
      const data = JSON.parse(event.data);
      setStatus(data.status);
      setStartedAt(data.startedAt ?? null);
      setProgress(data.progress ?? null);
      setResult(data.result ?? null);
      setError(data.error ?? null);

      // When the whole pipeline completes, refresh the persisted last-run panel
      if (data.status === 'done' && data.result) {
        void refreshLastRun();
      }
    };

    es.onerror = () => es.close();

    return () => {
      active = false;
      es.close();
    };
  }, []);

  const startSync = async (testMode = false) => {
    const url = testMode ? getApiUrl('start-inat-download') + '?maxPackets=10' : getApiUrl('start-inat-download');
    await fetch(url, { method: 'POST' });
    // State updates arrive via the SSE connection opened in useEffect above
  };

  return { status, startedAt, progress, result, error, lastRun, lastRunError, startSync };
};

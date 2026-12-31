import { useState } from 'react';
import { getApiUrl } from '../../../api/api';

type PublishStatus = 'idle' | 'running' | 'done' | 'error';

type PublishResult = {
  commitHash?: string;
  filesChanged?: number;
};

export const usePublishChecklist = () => {
  const [status, setStatus] = useState<PublishStatus>('idle');
  const [result, setResult] = useState<PublishResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const publish = async () => {
    setStatus('running');
    setResult(null);
    setError(null);

    try {
      const response = await fetch(getApiUrl('publish-checklist'), { method: 'POST' });
      const data = (await response.json()) as { success: boolean; error?: string } & PublishResult;

      if (data.success) {
        setStatus('done');
        setResult({ commitHash: data.commitHash, filesChanged: data.filesChanged });
      } else {
        setStatus('error');
        setError(data.error ?? 'Unknown error');
      }
    } catch (e) {
      setStatus('error');
      setError((e as Error).message);
    }
  };

  return { status, result, error, publish };
};

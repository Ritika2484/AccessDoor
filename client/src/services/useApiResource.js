import { useEffect, useState } from 'react';
import { apiRequest } from './api.js';

export function useApiResource(path, request = apiRequest) {
  const [attempt, setAttempt] = useState(0);
  const [snapshot, setSnapshot] = useState(null);

  useEffect(() => {
    if (!path) return undefined;
    const controller = new AbortController();
    const { signal } = controller;
    request(path, { signal }).then(
      (data) => {
        if (!signal.aborted) setSnapshot({ attempt, path, request, data });
      },
      (error) => {
        if (!signal.aborted) setSnapshot({ attempt, path, request, error });
      },
    );
    return () => controller.abort();
  }, [attempt, path, request]);

  const result =
    snapshot &&
    snapshot.path === path &&
    snapshot.attempt === attempt &&
    snapshot.request === request
      ? snapshot
      : null;
  return { result, refresh: () => setAttempt((current) => current + 1) };
}

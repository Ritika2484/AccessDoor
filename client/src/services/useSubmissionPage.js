import { useEffect, useState } from 'react';
import { useAuth } from './useAuth.js';

export function useSubmissionPage(path) {
  const { request, refreshProfile } = useAuth();
  const [query, setQuery] = useState({ page: 1 });
  const [snapshot, setSnapshot] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    request(`${path}?page=${query.page}`, { signal }).then(
      (data) => {
        if (!signal.aborted) setSnapshot({ query, data });
      },
      (error) => {
        if (signal.aborted) return;
        setSnapshot({ query, error });
        if (error.status === 403) refreshProfile(signal).catch(() => {});
      },
    );
    return () => controller.abort();
  }, [path, query, refreshProfile, request]);

  return {
    page: query.page,
    result: snapshot?.query === query ? snapshot : null,
    loadPage: (page = query.page) => setQuery({ page }),
  };
}

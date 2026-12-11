import { useEffect, useState } from 'react';
import { useAuth } from './useAuth.js';

export function useSubmissionPage(path, { cursorBased = false } = {}) {
  const { request, refreshProfile } = useAuth();
  const [query, setQuery] = useState({ page: 1, cursors: ['start'] });
  const [snapshot, setSnapshot] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const params = cursorBased
      ? { cursor: query.cursors[query.page - 1] }
      : { page: query.page };
    request(`${path}?${new URLSearchParams(params)}`, { signal }).then(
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
  }, [cursorBased, path, query, refreshProfile, request]);

  return {
    page: query.page,
    result: snapshot?.query === query ? snapshot : null,
    loadPage: (page = query.page, nextCursor) =>
      setQuery(({ cursors }) => ({
        page,
        cursors: nextCursor
          ? [...cursors.slice(0, page - 1), nextCursor]
          : cursors,
      })),
  };
}

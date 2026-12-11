import { useEffect, useState } from 'react';
import Button from '../components/ui/Button.jsx';
import { EmptyState, ErrorState } from '../components/ui/Feedback.jsx';
import { Badge, Card } from '../components/ui/Surfaces.jsx';
import { useAuth } from '../services/useAuth.js';

export default function AdminSubmissionsPage() {
  const { request, refreshProfile } = useAuth();
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [snapshot, setSnapshot] = useState(null);
  const key = page + ':' + attempt;
  const result = snapshot?.key === key ? snapshot : null;

  useEffect(() => {
    const controller = new AbortController();
    request('/admin/submissions?page=' + page, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setSnapshot({ key, data });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setSnapshot({ key, error });
        if (error.status === 403)
          refreshProfile(controller.signal).catch(() => {});
      });

    return () => controller.abort();
  }, [key, page, request, refreshProfile]);

  return (
    <section className="subpage section" aria-labelledby="moderation-title">
      <div className="container account-layout">
        <div className="page-heading">
          <h1 id="moderation-title">Moderation queue</h1>
          <p>Pending place submissions for community review.</p>
        </div>
        {!result && <p role="status">Loading pending submissions…</p>}
        {result?.error && (
          <ErrorState onRetry={() => setAttempt(attempt + 1)}>
            {result.error.status
              ? result.error.message
              : 'We could not load the queue. Please try again.'}
          </ErrorState>
        )}
        {result?.data && (
          <>
            {result.data.submissions.length ? (
              <ul className="moderation-list">
                {result.data.submissions.map((submission) => (
                  <Card
                    className="moderation-entry"
                    key={submission.id}
                    as="li"
                  >
                    <div>
                      <h2>{submission.name}</h2>
                      <p>{submission.address}</p>
                    </div>
                    <Badge tone="green">Pending</Badge>
                  </Card>
                ))}
              </ul>
            ) : (
              <EmptyState title="No pending submissions">
                New community submissions appear here when they’re ready for
                review.
              </EmptyState>
            )}
            {(page > 1 || result.data.meta.hasNextPage) && (
              <nav className="account-actions" aria-label="Moderation pages">
                <Button
                  variant="secondary"
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                >
                  Previous page
                </Button>
                <span>Page {page}</span>
                <Button
                  variant="secondary"
                  disabled={!result.data.meta.hasNextPage}
                  onClick={() => setPage(page + 1)}
                >
                  Next page
                </Button>
              </nav>
            )}
          </>
        )}
      </div>
    </section>
  );
}

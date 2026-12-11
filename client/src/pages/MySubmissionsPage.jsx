import { useRef } from 'react';
import { ClipboardList } from 'lucide-react';
import {
  SubmissionDates,
  SubmissionStatus,
} from '../components/SubmissionList.jsx';
import Button from '../components/ui/Button.jsx';
import {
  EmptyState,
  ErrorState,
  Skeleton,
} from '../components/ui/Feedback.jsx';
import { Card } from '../components/ui/Surfaces.jsx';
import Pagination from '../components/ui/Pagination.jsx';
import { categoryLabel } from '../data/placePresentation.js';
import { useSubmissionPage } from '../services/useSubmissionPage.js';
import '../styles/workflows.css';

export default function MySubmissionsPage() {
  const { page, result, loadPage } = useSubmissionPage('/me/submissions');
  const data = result?.data;
  const headingRef = useRef(null);

  function goToPage(nextPage) {
    headingRef.current?.focus();
    loadPage(nextPage);
  }

  return (
    <section className="section subpage" aria-labelledby="my-submissions-title">
      <div className="container account-layout">
        <div className="page-heading">
          <span className="step-icon">
            <ClipboardList size={24} aria-hidden="true" />
          </span>
          <h1 id="my-submissions-title" ref={headingRef} tabIndex={-1}>
            My submissions
          </h1>
          <p>Track the community review of venues you’ve contributed.</p>
        </div>
        {!result && (
          <>
            <p role="status">Loading your submissions…</p>
            <Skeleton />
          </>
        )}
        {result?.error && (
          <ErrorState onRetry={() => goToPage(page)}>
            {result.error.status
              ? result.error.message
              : 'Your submissions could not be loaded.'}
          </ErrorState>
        )}
        {data && data.submissions.length === 0 && (
          <EmptyState
            title={
              page === 1
                ? 'You haven’t submitted any places yet'
                : 'No submissions on this page'
            }
            action={
              page === 1 && <Button to="/contribute">Contribute a place</Button>
            }
          >
            {page === 1
              ? 'Your contributions will appear here after you submit them.'
              : 'Go back to see earlier pages.'}
          </EmptyState>
        )}
        {data?.submissions.length > 0 && (
          <ul className="moderation-list">
            {data.submissions.map((submission) => (
              <Card as="li" className="workflow-entry" key={submission.id}>
                <header className="workflow-entry-heading">
                  <div>
                    <p className="place-category">
                      {categoryLabel(submission.category)}
                    </p>
                    <h2>{submission.name}</h2>
                  </div>
                  <SubmissionStatus status={submission.status} />
                </header>
                <p>{submission.address}</p>
                <SubmissionDates
                  createdAt={submission.createdAt}
                  moderatedAt={submission.moderatedAt}
                />
                {submission.status === 'rejected' && (
                  <div className="submission-reason">
                    <h3>Rejection reason</h3>
                    <p>{submission.rejectionReason ?? 'Reason unavailable.'}</p>
                  </div>
                )}
                <div className="workflow-actions">
                  {submission.status === 'verified' && (
                    <Button variant="text" to={`/places/${submission.id}`}>
                      View public listing
                    </Button>
                  )}
                  {submission.status === 'rejected' && (
                    <Button
                      variant="secondary"
                      to="/contribute"
                      state={{ resubmissionOf: submission.id }}
                    >
                      Correct and resubmit
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </ul>
        )}
        {data && (
          <Pagination
            label="Submission history pages"
            page={page}
            hasNextPage={data.meta.hasNextPage}
            loadPage={goToPage}
          />
        )}
      </div>
    </section>
  );
}

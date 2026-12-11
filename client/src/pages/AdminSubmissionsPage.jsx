import { useEffect, useRef, useState } from 'react';
import { CircleCheck, CircleX, ShieldCheck } from 'lucide-react';
import { PlaceObservations } from '../components/ExplorePlace.jsx';
import PlaceLocationMap from '../components/PlaceLocationMap.jsx';
import {
  SubmissionDates,
  SubmissionStatus,
} from '../components/SubmissionList.jsx';
import Button from '../components/ui/Button.jsx';
import { Input } from '../components/ui/Fields.jsx';
import {
  EmptyState,
  ErrorState,
  Skeleton,
} from '../components/ui/Feedback.jsx';
import Modal from '../components/ui/Modal.jsx';
import Pagination from '../components/ui/Pagination.jsx';
import { Card } from '../components/ui/Surfaces.jsx';
import { categoryLabel, locationPoint } from '../data/placePresentation.js';
import { bodyFieldErrors } from '../services/apiValidation.js';
import { useAuth } from '../services/useAuth.js';
import { useSubmissionPage } from '../services/useSubmissionPage.js';
import '../styles/workflows.css';

function QueueEntry({ submission, chooseDecision }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <Card as="li" className="workflow-entry">
      <header className="workflow-entry-heading">
        <div>
          <p className="place-category">{categoryLabel(submission.category)}</p>
          <h2>{submission.name}</h2>
        </div>
        <SubmissionStatus status={submission.status} />
      </header>
      <p>{submission.address}</p>
      <SubmissionDates createdAt={submission.createdAt} />
      <details
        className="review-details"
        onToggle={(event) => setExpanded(event.currentTarget.open)}
      >
        <summary>Submission details</summary>
        {expanded && (
          <div className="review-detail-content">
            <p>{submission.description}</p>
            <div className="review-detail-grid">
              <div>
                <h3>Accessibility observations</h3>
                <PlaceObservations place={submission} />
              </div>
              <div>
                <h3>Venue location</h3>
                <PlaceLocationMap point={locationPoint(submission.location)} />
              </div>
            </div>
          </div>
        )}
      </details>
      <div className="workflow-actions">
        <Button
          onClick={() => chooseDecision(submission, 'approve')}
          aria-label={`Approve ${submission.name}`}
        >
          <CircleCheck aria-hidden="true" size={17} /> Approve
        </Button>
        <Button
          variant="secondary"
          onClick={() => chooseDecision(submission, 'reject')}
          aria-label={`Reject ${submission.name}`}
        >
          <CircleX aria-hidden="true" size={17} /> Reject
        </Button>
      </div>
    </Card>
  );
}

function DecisionDialog({
  selection,
  onClose,
  onDecide,
  busy,
  error,
  reasonError,
}) {
  const rejecting = selection.decision === 'reject';
  const reasonRef = useRef(null);

  useEffect(() => {
    if (reasonError) reasonRef.current?.focus();
  }, [reasonError]);

  return (
    <Modal
      open
      title={rejecting ? 'Reject submission' : 'Approve submission'}
      closeLabel="Close moderation dialog"
      closeDisabled={busy}
      onClose={onClose}
    >
      <p>
        {rejecting
          ? 'Explain what needs to change so the contributor can submit a correction.'
          : 'Approval makes this venue and its community observations visible in Explore.'}
      </p>
      <p className="decision-venue">{selection.submission.name}</p>
      <form
        className="form-stack"
        aria-busy={busy}
        onSubmit={(event) => {
          event.preventDefault();
          onDecide(new FormData(event.currentTarget).get('rejectionReason'));
        }}
      >
        {error && <ErrorState>{error}</ErrorState>}
        {rejecting && (
          <Input
            ref={reasonRef}
            label="Rejection reason"
            name="rejectionReason"
            multiline
            rows={4}
            required
            minLength={12}
            maxLength={1000}
            hint="Use 12 to 1,000 characters."
            error={reasonError}
            disabled={busy}
          />
        )}
        <div className="workflow-actions">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy
              ? 'Saving decision…'
              : rejecting
                ? 'Reject submission'
                : 'Approve submission'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default function AdminSubmissionsPage() {
  const { request, refreshProfile } = useAuth();
  const { page, result, loadPage } = useSubmissionPage('/admin/submissions', {
    cursorBased: true,
  });
  const [selection, setSelection] = useState(null);
  const [notice, setNotice] = useState(null);
  const [error, setError] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const headingRef = useRef(null);
  const data = result?.data;

  useEffect(() => {
    if (notice) headingRef.current?.focus();
  }, [notice]);

  function chooseDecision(submission, decision) {
    setNotice(null);
    setError('');
    setReasonError('');
    setSelection({ submission, decision });
  }

  function refreshQueue() {
    const moveBack =
      page > 1 && data.submissions.length === 1 && !data.meta.hasNextPage;
    loadPage(moveBack ? page - 1 : page);
  }

  function goToPage(nextPage) {
    headingRef.current?.focus();
    loadPage(nextPage, nextPage > page ? data?.meta.nextCursor : undefined);
  }

  async function decide(value) {
    if (sending.current) return;
    const { submission, decision } = selection;
    const rejectionReason = value?.trim() ?? '';
    setError('');
    setReasonError('');
    if (decision === 'reject' && rejectionReason.length < 12) {
      setReasonError('Provide a rejection reason with at least 12 characters.');
      return;
    }

    sending.current = true;
    setBusy(true);
    try {
      await request(`/admin/submissions/${submission.id}`, {
        method: 'PATCH',
        body:
          decision === 'reject' ? { decision, rejectionReason } : { decision },
      });
      setSelection(null);
      setNotice({
        text:
          decision === 'approve'
            ? `${submission.name} was approved and is visible in Explore.`
            : `${submission.name} was rejected. The reason is available to the contributor.`,
      });
      refreshQueue();
    } catch (failure) {
      if (failure.status === 409 || failure.status === 404) {
        setSelection(null);
        setNotice({
          text: `${failure.message} The queue has been refreshed.`,
          conflict: true,
        });
        refreshQueue();
      } else if (failure.status !== 401) {
        const fields = bodyFieldErrors(failure);
        setReasonError(fields.rejectionReason ?? '');
        if (!fields.rejectionReason) {
          setError(
            failure.status
              ? failure.message
              : 'The decision could not be saved. Try again.',
          );
        }
        if (failure.status === 403) refreshProfile().catch(() => {});
      }
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="subpage section" aria-labelledby="moderation-title">
      <div className="container moderation-layout">
        <div className="page-heading">
          <span className="step-icon">
            <ShieldCheck size={24} aria-hidden="true" />
          </span>
          <h1 id="moderation-title" ref={headingRef} tabIndex={-1}>
            Moderation queue
          </h1>
          <p>
            Review the community observations and venue location before making a
            decision.
          </p>
        </div>
        {notice && (
          <p
            role={notice.conflict ? 'alert' : 'status'}
            className="workflow-notice"
          >
            {notice.text}
          </p>
        )}
        {!result && (
          <>
            <p role="status">Loading pending submissions…</p>
            <Skeleton />
          </>
        )}
        {result?.error && (
          <ErrorState onRetry={() => goToPage(page)}>
            {result.error.status
              ? result.error.message
              : 'The moderation queue could not be loaded.'}
          </ErrorState>
        )}
        {data && (
          <>
            {data.submissions.length ? (
              <ul className="moderation-list">
                {data.submissions.map((submission) => (
                  <QueueEntry
                    key={submission.id}
                    submission={submission}
                    chooseDecision={chooseDecision}
                  />
                ))}
              </ul>
            ) : (
              <EmptyState
                title={
                  page > 1
                    ? 'No pending submissions on this page'
                    : 'No pending submissions'
                }
              >
                {page > 1
                  ? 'Go back to review earlier submissions.'
                  : 'New contributions will appear here for review.'}
              </EmptyState>
            )}
            <Pagination
              label="Moderation pages"
              page={page}
              hasNextPage={data.meta.hasNextPage}
              loadPage={goToPage}
            />
          </>
        )}
      </div>
      {selection && (
        <DecisionDialog
          selection={selection}
          onClose={() => setSelection(null)}
          onDecide={decide}
          busy={busy}
          error={error}
          reasonError={reasonError}
        />
      )}
    </section>
  );
}

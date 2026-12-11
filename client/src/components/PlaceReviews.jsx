import { useEffect, useRef, useState } from 'react';
import { reviewCommentMaxLength } from '../../../shared/reviewPolicy.js';
import { formatDate } from '../data/placePresentation.js';
import { apiRequest } from '../services/api.js';
import { bodyFieldErrors } from '../services/apiValidation.js';
import { useApiResource } from '../services/useApiResource.js';
import { useAuth } from '../services/useAuth.js';
import Button from './ui/Button.jsx';
import { Input, Select } from './ui/Fields.jsx';
import { ErrorState } from './ui/Feedback.jsx';
import Modal from './ui/Modal.jsx';
import Pagination from './ui/Pagination.jsx';

function ReviewForm({ endpoint, request, review, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});

  async function changeReview(method, body) {
    if (busy) return;
    setBusy(true);
    setError('');
    setFields({});
    try {
      await request(endpoint, { method, body });
      onChanged(
        method === 'DELETE' ? 'Review removed.' : 'Review saved.',
        method === 'PUT',
      );
    } catch (failure) {
      if (failure.status === 401) return;
      const nextFields = bodyFieldErrors(failure);
      setFields(nextFields);
      setError(
        failure.status
          ? failure.message
          : 'Your review could not be updated. Try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    changeReview('PUT', {
      rating: Number(values.get('rating')),
      comment: values.get('comment'),
    });
  }

  return (
    <>
      <form
        className="form-stack"
        onSubmit={submit}
        aria-labelledby="venue-review-form-title"
        aria-busy={busy}
      >
        <h3 id="venue-review-form-title">
          {review ? 'Edit your review' : 'Write a review'}
        </h3>
        {error && !confirm && <ErrorState>{error}</ErrorState>}
        <Select
          label="Rating"
          name="rating"
          defaultValue={review?.rating ?? ''}
          error={fields.rating}
          disabled={busy}
          required
        >
          <option value="">Choose a rating</option>
          {[1, 2, 3, 4, 5].map((rating) => (
            <option value={rating} key={rating}>
              {rating} out of 5
            </option>
          ))}
        </Select>
        <Input
          label="Comment (optional)"
          name="comment"
          multiline
          rows={3}
          maxLength={reviewCommentMaxLength}
          hint={
            review?.comment?.length > reviewCommentMaxLength
              ? `Shorten your comment to ${reviewCommentMaxLength} characters or fewer before saving.`
              : `Up to ${reviewCommentMaxLength} characters.`
          }
          defaultValue={review?.comment}
          error={fields.comment}
          disabled={busy}
        />
        <div className="workflow-actions">
          <Button type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Save review'}
          </Button>
          {review && (
            <Button
              variant="secondary"
              onClick={() => {
                setError('');
                setConfirm(true);
              }}
              disabled={busy}
            >
              Delete my review
            </Button>
          )}
        </div>
      </form>
      {confirm && (
        <Modal
          open
          title="Delete your review?"
          closeDisabled={busy}
          closeLabel="Close delete review dialog"
          onClose={() => setConfirm(false)}
        >
          <p>Your review will be removed from this place.</p>
          {error && <ErrorState>{error}</ErrorState>}
          <div className="account-actions">
            <Button
              variant="secondary"
              onClick={() => setConfirm(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button onClick={() => changeReview('DELETE')} disabled={busy}>
              {busy ? 'Deleting…' : 'Delete review'}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}

export default function PlaceReviews({ placeId }) {
  const { user, request } = useAuth();
  const headingRef = useRef(null);
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState(null);
  const endpoint = `/places/${placeId}/reviews`;
  const { result, refresh } = useApiResource(
    `${endpoint}?page=${page}&limit=5`,
    user ? request : apiRequest,
  );
  const data = result?.data;

  useEffect(() => {
    if (notice) headingRef.current?.focus();
  }, [notice]);

  function changed(message, saved) {
    setNotice({ message });
    if (
      (saved && !data.ownReview) ||
      (page > 1 &&
        !saved &&
        data.reviews.length === 1 &&
        !data.meta.hasNextPage)
    ) {
      setPage(1);
    }
    refresh();
  }

  return (
    <section className="workflow-panel" aria-labelledby="venue-reviews-title">
      <h2 id="venue-reviews-title" ref={headingRef} tabIndex={-1}>
        Community reviews
      </h2>
      {notice && <p role="status">{notice.message}</p>}
      {!result && <p role="status">Loading reviews…</p>}
      {result?.error && (
        <ErrorState onRetry={refresh}>Reviews could not be loaded.</ErrorState>
      )}
      {data && (
        <>
          {!data.reviews.length && (
            <p>
              {page === 1
                ? 'No community reviews yet.'
                : 'No reviews on this page.'}
            </p>
          )}
          {data.reviews.length > 0 && (
            <ul className="moderation-list">
              {data.reviews.map((review) => (
                <li key={review.id} className="community-review">
                  <div className="workflow-entry-heading">
                    <h3>{review.author}</h3>
                    <span>{review.rating} out of 5</span>
                  </div>
                  {review.createdAt && (
                    <time dateTime={review.createdAt}>
                      {formatDate(review.createdAt)}
                    </time>
                  )}
                  {review.comment && <p>{review.comment}</p>}
                </li>
              ))}
            </ul>
          )}
          <Pagination
            label="Review pages"
            page={page}
            hasNextPage={data.meta.hasNextPage}
            loadPage={setPage}
          />
          {user && (
            <ReviewForm
              endpoint={`${endpoint}/me`}
              request={request}
              review={data.ownReview}
              onChanged={changed}
            />
          )}
        </>
      )}
      {!user && (
        <Button
          variant="text"
          to="/sign-in"
          state={{ from: `/places/${placeId}` }}
        >
          Sign in to write a review
        </Button>
      )}
    </section>
  );
}

import { useRef, useState } from 'react';
import { Bookmark } from 'lucide-react';
import { PlaceDetailLink } from '../components/ExplorePlace.jsx';
import Button from '../components/ui/Button.jsx';
import { EmptyState, ErrorState } from '../components/ui/Feedback.jsx';
import Pagination from '../components/ui/Pagination.jsx';
import { Badge, Card } from '../components/ui/Surfaces.jsx';
import { categoryLabel, formatDate } from '../data/placePresentation.js';
import { placeAddress, placeName } from '../data/places.js';
import { useApiResource } from '../services/useApiResource.js';
import { useAuth } from '../services/useAuth.js';
import '../styles/workflows.css';

export default function SavedPlacesPage() {
  const { request } = useAuth();
  const headingRef = useRef(null);
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const { result, refresh } = useApiResource(
    `/me/favourites?page=${page}`,
    request,
  );
  const data = result?.data;

  function goToPage(nextPage) {
    headingRef.current?.focus();
    setPage(nextPage);
  }

  async function remove(place) {
    if (busyId) return;
    setBusyId(place.id);
    setNotice('');
    setError('');
    try {
      await request(`/me/favourites/${place.id}`, { method: 'DELETE' });
      setNotice(`${placeName(place)} was removed from saved places.`);
      if (page > 1 && data.favourites.length === 1 && !data.meta.hasNextPage) {
        goToPage(page - 1);
      } else {
        headingRef.current?.focus();
        refresh();
      }
    } catch (failure) {
      if (failure.status !== 401)
        setError('The place could not be removed. Try again.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="section subpage" aria-labelledby="saved-places-title">
      <div className="container account-layout">
        <div className="page-heading">
          <span className="step-icon">
            <Bookmark size={24} aria-hidden="true" />
          </span>
          <h1 id="saved-places-title" ref={headingRef} tabIndex={-1}>
            Saved places
          </h1>
        </div>
        {notice && (
          <p role="status" className="workflow-notice">
            {notice}
          </p>
        )}
        {error && <ErrorState>{error}</ErrorState>}
        {!result && <p role="status">Loading saved places…</p>}
        {result?.error && (
          <ErrorState onRetry={refresh}>
            Saved places could not be loaded.
          </ErrorState>
        )}
        {data && (
          <>
            {!data.favourites.length && (
              <EmptyState
                title={
                  page === 1
                    ? 'No saved places yet'
                    : 'No saved places on this page'
                }
                action={<Button to="/explore">Explore places</Button>}
              >
                Save a venue from its details page to find it here.
              </EmptyState>
            )}
            {data.favourites.length > 0 && (
              <ul className="moderation-list">
                {data.favourites.map(({ place, savedAt }) => (
                  <Card as="li" className="workflow-entry" key={place.id}>
                    <header className="workflow-entry-heading">
                      <div>
                        <p className="place-category">
                          {categoryLabel(place.category)}
                        </p>
                        <h2>{placeName(place)}</h2>
                      </div>
                      {place.isDemoData && <Badge>Fictional demo</Badge>}
                    </header>
                    <p>{placeAddress(place)}</p>
                    <p className="submission-dates">
                      Saved{' '}
                      <time dateTime={savedAt}>{formatDate(savedAt)}</time>
                    </p>
                    <div className="workflow-actions">
                      <PlaceDetailLink place={place} />
                      <Button
                        variant="secondary"
                        disabled={Boolean(busyId)}
                        onClick={() => remove(place)}
                        aria-label={`Remove ${placeName(place)} from saved places`}
                      >
                        {busyId === place.id ? 'Removing…' : 'Remove'}
                      </Button>
                    </div>
                  </Card>
                ))}
              </ul>
            )}
            <Pagination
              label="Saved place pages"
              page={page}
              hasNextPage={data.meta.hasNextPage}
              loadPage={goToPage}
            />
          </>
        )}
      </div>
    </section>
  );
}

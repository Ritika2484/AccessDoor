import { useEffect, useState } from 'react';
import { ArrowLeft, MapPin } from 'lucide-react';
import { useParams } from 'react-router';
import { PlaceImage, PlaceObservations } from '../components/ExplorePlace.jsx';
import PlaceLocationMap from '../components/PlaceLocationMap.jsx';
import Button from '../components/ui/Button.jsx';
import {
  EmptyState,
  ErrorState,
  Skeleton,
} from '../components/ui/Feedback.jsx';
import { Badge, Card } from '../components/ui/Surfaces.jsx';
import { placeAddress, placeName } from '../data/places.js';
import {
  categoryLabel,
  formatDate,
  locationPoint,
} from '../data/placePresentation.js';
import { apiRequest } from '../services/api.js';
import '../styles/explore.css';

export default function PlaceDetailPage() {
  const { placeId } = useParams();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest(`/places/${encodeURIComponent(placeId)}`, {
      signal: controller.signal,
    }).then(
      ({ place }) => {
        if (!controller.signal.aborted) setResult({ placeId, attempt, place });
      },
      (error) => {
        if (!controller.signal.aborted) setResult({ placeId, attempt, error });
      },
    );
    return () => controller.abort();
  }, [placeId, attempt]);

  const current =
    result?.placeId === placeId && result.attempt === attempt ? result : null;
  const place = current?.place;
  const missing =
    current?.error?.status === 400 || current?.error?.status === 404;

  return (
    <section className="section subpage">
      <div className="container place-detail">
        <Button to="/explore" variant="text">
          <ArrowLeft size={18} aria-hidden="true" /> Back to Explore
        </Button>
        {!current && (
          <>
            <p role="status">Loading place details…</p>
            <Skeleton />
          </>
        )}
        {missing && (
          <EmptyState title="Place unavailable">
            This place has no public listing.
          </EmptyState>
        )}
        {current?.error && !missing && (
          <ErrorState onRetry={() => setAttempt(attempt + 1)}>
            Place details could not be loaded.
          </ErrorState>
        )}
        {place && (
          <Card as="article" className="place-detail-card">
            <div className="place-detail-intro">
              <PlaceImage place={place} />
              <div>
                <p className="place-category">
                  {categoryLabel(place.category)}
                </p>
                <h1>{placeName(place)}</h1>
                {place.isDemoData && <Badge>Fictional demo venue</Badge>}
                <p className="place-address">
                  <MapPin size={18} aria-hidden="true" /> {placeAddress(place)}
                </p>
                {place.description && <p>{place.description}</p>}
              </div>
            </div>
            <h2>Accessibility observations</h2>
            <p>
              Accessibility conditions may change. Contact the venue to confirm
              details before visiting.
            </p>
            <p>
              These observations are community moderated. Professional
              certification is a separate process.
            </p>
            {place.moderatedAt ? (
              <p>
                Community moderation completed on{' '}
                <time dateTime={place.moderatedAt}>
                  {formatDate(place.moderatedAt)}
                </time>
                .
              </p>
            ) : (
              <p>Community moderation date unavailable.</p>
            )}
            <PlaceObservations place={place} />
            <section
              className="workflow-panel"
              aria-labelledby="venue-location-title"
            >
              <h2 id="venue-location-title">Location</h2>
              <PlaceLocationMap point={locationPoint(place.location)} />
            </section>
            <section
              className="workflow-panel"
              aria-labelledby="venue-reviews-title"
            >
              <h2 id="venue-reviews-title">Community reviews</h2>
              <p>Community reviews are currently unavailable.</p>
            </section>
            <section
              className="workflow-panel"
              aria-labelledby="venue-saved-title"
            >
              <h2 id="venue-saved-title">Saved places</h2>
              <p>Saving venues is currently unavailable.</p>
            </section>
          </Card>
        )}
      </div>
    </section>
  );
}

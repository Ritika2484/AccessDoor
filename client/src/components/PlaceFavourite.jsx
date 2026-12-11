import { useState } from 'react';
import { Bookmark } from 'lucide-react';
import { useApiResource } from '../services/useApiResource.js';
import { useAuth } from '../services/useAuth.js';
import Button from './ui/Button.jsx';
import { ErrorState } from './ui/Feedback.jsx';

export default function PlaceFavourite({ placeId }) {
  const { user, request } = useAuth();
  const endpoint = `/me/favourites/${placeId}`;
  const { result, refresh } = useApiResource(user ? endpoint : null, request);
  const [confirmed, setConfirmed] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const saved = confirmed ?? result?.data?.saved;

  async function toggle() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const data = await request(endpoint, {
        method: saved ? 'DELETE' : 'PUT',
      });
      setConfirmed(data.saved);
    } catch (failure) {
      if (failure.status !== 401)
        setError('Your saved places could not be updated. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="workflow-panel" aria-labelledby="venue-saved-title">
      <h2 id="venue-saved-title">Saved places</h2>
      {!user && (
        <Button
          variant="text"
          to="/sign-in"
          state={{ from: `/places/${placeId}` }}
        >
          Sign in to save this place
        </Button>
      )}
      {user && !result && <p role="status">Checking saved status…</p>}
      {user && result?.error && (
        <ErrorState onRetry={refresh}>
          Saved status could not be loaded.
        </ErrorState>
      )}
      {user && result?.data && (
        <>
          {error && <ErrorState>{error}</ErrorState>}
          {confirmed !== null && (
            <p role="status">
              {saved ? 'Place saved.' : 'Place removed from saved places.'}
            </p>
          )}
          <div className="workflow-actions">
            <Button variant="secondary" onClick={toggle} disabled={busy}>
              <Bookmark aria-hidden="true" size={17} />
              {busy
                ? 'Updating…'
                : saved
                  ? 'Remove from saved places'
                  : 'Save this place'}
            </Button>
            <Button variant="text" to="/saved-places">
              View saved places
            </Button>
          </div>
        </>
      )}
    </section>
  );
}

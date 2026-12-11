import { featureLabels } from '../data/places.js';
import { placeCompatibility } from '../services/compatibility.js';
import { useAuth } from '../services/useAuth.js';
import AccessibilityStatus from './ui/AccessibilityStatus.jsx';
import Button from './ui/Button.jsx';

export default function PlaceCompatibility({ place }) {
  const { user } = useAuth();
  const match = placeCompatibility(
    user?.accessibilityPreferences,
    place.accessibility,
  );

  return (
    <section
      className="workflow-panel"
      aria-labelledby="venue-compatibility-title"
    >
      <h2 id="venue-compatibility-title">Accessibility match</h2>
      {!user && (
        <Button
          variant="text"
          to="/sign-in"
          state={{ from: `/places/${place.id}` }}
        >
          Sign in to compare your preferences
        </Button>
      )}
      {user && !match && (
        <>
          <p>You haven’t set any accessibility preferences.</p>
          <Button variant="text" to="/profile#accessibility-preferences">
            Set preferences
          </Button>
        </>
      )}
      {match && (
        <>
          <p>
            <strong>{match.score}% confirmed match.</strong>{' '}
            {match.available.length} of {match.total} preferences marked
            available.
          </p>
          <dl className="place-status-list">
            {['available', 'unavailable', 'unknown'].flatMap((status) =>
              match[status].map((feature) => (
                <div key={feature}>
                  <dt>{featureLabels[feature]}</dt>
                  <dd>
                    <AccessibilityStatus status={status} />
                  </dd>
                </div>
              )),
            )}
          </dl>
        </>
      )}
    </section>
  );
}

import { featureLabels } from '../data/places.js';
import { useApiResource } from '../services/useApiResource.js';
import { useAuth } from '../services/useAuth.js';
import AccessibilityStatus from './ui/AccessibilityStatus.jsx';
import Button from './ui/Button.jsx';
import { ErrorState } from './ui/Feedback.jsx';

const observationGroups = [
  ['available', 'Confirmed available'],
  ['unavailable', 'Reported unavailable'],
  ['unknown', 'Unknown observations'],
];

function MatchBreakdown({ match }) {
  if (!match.totalSelected) {
    return (
      <>
        <p>You haven’t set any accessibility preferences.</p>
        <Button variant="text" to="/profile#accessibility-preferences">
          Set preferences
        </Button>
      </>
    );
  }

  const features = Object.entries(match.features);
  return (
    <>
      {match.scorePercent === null ? (
        <p>All your selected features are currently unknown at this place.</p>
      ) : (
        <p>
          <strong>{match.scorePercent}% confirmed match.</strong>{' '}
          {match.matchedCount} of {match.totalSelected} preferences marked
          available.
        </p>
      )}
      {observationGroups.map(([status, title]) => {
        const group = features.filter(
          ([, observation]) => observation === status,
        );
        return (
          group.length > 0 && (
            <div key={status}>
              <h3>{title}</h3>
              <dl className="place-status-list">
                {group.map(([feature]) => (
                  <div key={feature}>
                    <dt>{featureLabels[feature]}</dt>
                    <dd>
                      <AccessibilityStatus status={status} />
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )
        );
      })}
    </>
  );
}

export default function PlaceCompatibility({ place }) {
  const { user, request } = useAuth();
  const { result, refresh } = useApiResource(
    user ? `/places/${place.id}/compatibility` : null,
    request,
  );
  return (
    <section
      className="workflow-panel"
      aria-labelledby="venue-compatibility-title"
    >
      <h2 id="venue-compatibility-title">Accessibility match</h2>
      <p>
        Matches use community observations. Professional certification requires
        a separate assessment.
      </p>
      {!user && (
        <Button
          variant="text"
          to="/sign-in"
          state={{ from: `/places/${place.id}` }}
        >
          Sign in to compare your preferences
        </Button>
      )}
      {user && !result && <p role="status">Checking accessibility match…</p>}
      {user && result?.error && (
        <ErrorState onRetry={refresh}>
          The accessibility match could not be loaded.
        </ErrorState>
      )}
      {user && result?.data && <MatchBreakdown match={result.data} />}
    </section>
  );
}

import { useState } from 'react';
import { UserRound } from 'lucide-react';
import { preferredFeatureKeys } from '../../../shared/placeCatalog.js';
import Button from '../components/ui/Button.jsx';
import { ErrorState } from '../components/ui/Feedback.jsx';
import { Card } from '../components/ui/Surfaces.jsx';
import { featureOptions } from '../data/places.js';
import { useAuth } from '../services/useAuth.js';
import '../styles/workflows.css';

const preferenceOptions = featureOptions.filter(({ value }) =>
  preferredFeatureKeys.includes(value),
);

export default function ProfilePage() {
  const { user, signOut, savePreferences } = useAuth();
  const [preferences, setPreferences] = useState(() =>
    (user.preferredFeatures ?? user.accessibilityPreferences ?? []).filter(
      (feature) => preferredFeatureKeys.includes(feature),
    ),
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const profile = await savePreferences(preferences);
      setPreferences(profile.preferredFeatures);
      setMessage('Accessibility preferences saved.');
    } catch (failure) {
      if (failure.status !== 401)
        setError(
          failure.status ? failure.message : 'Preferences could not be saved.',
        );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="subpage section" aria-labelledby="profile-title">
      <div className="container account-layout">
        <div className="page-heading">
          <span className="step-icon">
            <UserRound size={24} aria-hidden="true" />
          </span>
          <h1 id="profile-title">Your profile</h1>
          <p>Manage the AccessAble session you’re using on this page.</p>
        </div>
        <Card className="form-card account-card">
          <h2>Account details</h2>
          <dl className="account-details">
            <div>
              <dt>Name</dt>
              <dd>{user.name}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{user.email}</dd>
            </div>
            <div>
              <dt>Role</dt>
              <dd>
                {user.role === 'admin' ? 'Administrator' : 'Community member'}
              </dd>
            </div>
          </dl>
          <h2 id="accessibility-preferences" tabIndex={-1}>
            Accessibility preferences
          </h2>
          <p>Choose the features you want to compare on place details.</p>
          <form
            className="form-stack"
            onSubmit={submit}
            aria-labelledby="accessibility-preferences"
            aria-busy={saving}
          >
            <fieldset className="form-grid" disabled={saving}>
              <legend className="sr-only">
                Preferred accessibility features
              </legend>
              {preferenceOptions.map(({ value, label }) => (
                <label className="preference-option" key={value}>
                  <input
                    type="checkbox"
                    value={value}
                    checked={preferences.includes(value)}
                    onChange={(event) => {
                      setMessage('');
                      setPreferences(
                        event.target.checked
                          ? [...preferences, value]
                          : preferences.filter((feature) => feature !== value),
                      );
                    }}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            {error && <ErrorState>{error}</ErrorState>}
            {message && <p role="status">{message}</p>}
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save preferences'}
            </Button>
          </form>
          <div className="account-actions">
            <Button to="/contribute">Contribute a Place</Button>
            <Button variant="secondary" to="/my-submissions">
              My submissions
            </Button>
            <Button variant="secondary" to="/saved-places">
              Saved places
            </Button>
            <Button variant="secondary" onClick={signOut}>
              Sign Out
            </Button>
          </div>
        </Card>
      </div>
    </section>
  );
}

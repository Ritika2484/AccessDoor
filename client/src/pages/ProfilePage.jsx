import { UserRound } from 'lucide-react';
import Button from '../components/ui/Button.jsx';
import { Badge, Card } from '../components/ui/Surfaces.jsx';
import { featureOptions } from '../data/places.js';
import { useAuth } from '../services/useAuth.js';

export default function ProfilePage() {
  const { user, signOut } = useAuth();
  const preferences = featureOptions.filter(({ value }) =>
    user.accessibilityPreferences?.includes(value),
  );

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
          <h2>Accessibility preferences</h2>
          {preferences.length ? (
            <ul className="preference-list">
              {preferences.map(({ value, label }) => (
                <li key={value}>
                  <Badge tone="green">{label}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p>No accessibility preferences saved yet.</p>
          )}
          <div className="account-actions">
            <Button to="/contribute">Contribute a Place</Button>
            <Button variant="secondary" to="/my-submissions">
              My submissions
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

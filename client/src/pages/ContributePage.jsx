import { useState } from 'react';
import { ArrowRight, CircleCheck, HeartHandshake } from 'lucide-react';
import Button from '../components/ui/Button.jsx';
import { ErrorState } from '../components/ui/Feedback.jsx';
import { Input, Select } from '../components/ui/Fields.jsx';
import { Badge, Card } from '../components/ui/Surfaces.jsx';
import { categoryOptions, featureOptions } from '../data/places.js';
import { apiRequest } from '../services/api.js';
import { useAuth } from '../services/useAuth.js';

export default function ContributePage() {
  const { session } = useAuth();
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const place = {
      name: form.get('name'),
      category: form.get('category'),
      address: form.get('address'),
      description: form.get('description'),
      lat: Number(form.get('latitude')),
      lng: Number(form.get('longitude')),
      accessibility: Object.fromEntries(
        featureOptions.map(({ value }) => [value, form.get(value)]),
      ),
    };
    setPending(true);
    setError('');

    try {
      setResult(
        await apiRequest('/places', {
          body: place,
          token: session.accessToken,
        }),
      );
    } catch (failure) {
      setError(
        failure.status === 401
          ? 'Sign out and sign in again to continue.'
          : failure.status
            ? failure.message
            : 'We could not connect. Please try again.',
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="subpage section" aria-labelledby="contribute-title">
      <div className="container contribution-layout">
        <div className="page-heading">
          <span className="step-icon">
            <HeartHandshake size={25} aria-hidden="true" />
          </span>
          <h1 id="contribute-title">Contribute a place</h1>
          <p>
            Share the accessibility details you observed so someone else can
            plan their visit.
          </p>
        </div>
        <Card className="form-card">
          {!session && (
            <>
              <h2>Sign in to share a place</h2>
              <p>
                New places go through community moderation before they appear on
                the map.
              </p>
              <Button to="/sign-in" state={{ from: '/contribute' }}>
                Sign In <ArrowRight size={18} aria-hidden="true" />
              </Button>
            </>
          )}
          {session && result && (
            <div className="submission-result">
              <CircleCheck size={30} aria-hidden="true" />
              <h2 role="status">Place submitted</h2>
              <p>{result.submission.name} is waiting for community review.</p>
              <Badge tone="green">Pending review</Badge>
              {result.duplicateWarnings?.length > 0 && (
                <p>
                  Similar nearby places include{' '}
                  {result.duplicateWarnings.map(({ name }) => name).join(', ')}.
                </p>
              )}
              <Button variant="secondary" onClick={() => setResult(null)}>
                Share another place
              </Button>
            </div>
          )}
          {session && !result && (
            <>
              <h2>Place details</h2>
              {error && <ErrorState>{error}</ErrorState>}
              <form
                className="form-stack"
                onSubmit={submit}
                aria-busy={pending}
              >
                <Input
                  label="Place name"
                  name="name"
                  maxLength={150}
                  required
                />
                <Select
                  label="Category"
                  name="category"
                  defaultValue=""
                  required
                >
                  <option value="" disabled>
                    Choose a category
                  </option>
                  {categoryOptions.map(({ value, label }) => (
                    <option value={value} key={value}>
                      {label}
                    </option>
                  ))}
                </Select>
                <Input
                  label="Address"
                  name="address"
                  maxLength={300}
                  required
                />
                <Input
                  label="What did you observe?"
                  name="description"
                  multiline
                  rows={3}
                  maxLength={2000}
                  required
                />
                <fieldset className="form-fieldset">
                  <legend>Map coordinates</legend>
                  <p>Use decimal degrees from a map pin.</p>
                  <div className="form-grid">
                    <Input
                      label="Latitude"
                      name="latitude"
                      type="number"
                      step="any"
                      min={-90}
                      max={90}
                      required
                    />
                    <Input
                      label="Longitude"
                      name="longitude"
                      type="number"
                      step="any"
                      min={-180}
                      max={180}
                      required
                    />
                  </div>
                </fieldset>
                <fieldset className="form-fieldset">
                  <legend>Accessibility observations</legend>
                  <p>Choose Unknown for any feature you did not check.</p>
                  <div className="form-grid">
                    {featureOptions.map(({ value, label }) => (
                      <Select
                        key={value}
                        label={label}
                        name={value}
                        defaultValue="unknown"
                      >
                        <option value="unknown">Unknown</option>
                        <option value="available">Available</option>
                        <option value="unavailable">Unavailable</option>
                      </Select>
                    ))}
                  </div>
                </fieldset>
                <Button type="submit" disabled={pending}>
                  {pending ? 'Submitting…' : 'Submit for review'}
                </Button>
              </form>
            </>
          )}
        </Card>
      </div>
    </section>
  );
}

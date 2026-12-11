import { useEffect, useRef, useState } from 'react';
import { ArrowRight, CircleCheck, HeartHandshake } from 'lucide-react';
import { useLocation } from 'react-router';
import PlaceLocationMap from '../components/PlaceLocationMap.jsx';
import Button from '../components/ui/Button.jsx';
import { ErrorState } from '../components/ui/Feedback.jsx';
import { Input, Select } from '../components/ui/Fields.jsx';
import { Badge, Card } from '../components/ui/Surfaces.jsx';
import { categoryOptions, featureOptions } from '../data/places.js';
import { submissionFieldErrors } from '../services/submissionFeedback.js';
import { useAuth } from '../services/useAuth.js';

export default function ContributePage() {
  const { user, request } = useAuth();
  const { state } = useLocation();
  const resubmissionOf = state?.resubmissionOf;
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [coordinates, setCoordinates] = useState({ lat: '', lng: '' });
  const [pin, setPin] = useState(null);
  const sending = useRef(false);
  const formRef = useRef(null);
  const successHeading = useRef(null);
  const [correctionDismissed, setCorrectionDismissed] = useState(false);
  const correcting = Boolean(resubmissionOf) && !correctionDismissed;

  useEffect(() => {
    if (result) successHeading.current?.focus();
  }, [result]);

  useEffect(() => {
    const [field] = Object.keys(fieldErrors);
    if (field)
      formRef.current?.elements.namedItem(field.split('.').at(-1))?.focus();
  }, [fieldErrors]);

  function syncPin() {
    const { lat, lng } = coordinates;
    const point = { lat: Number(lat), lng: Number(lng) };
    setPin(
      lat && lng && Math.abs(point.lat) <= 90 && Math.abs(point.lng) <= 180
        ? point
        : null,
    );
  }

  function selectPin({ lat, lng }) {
    const selected = { lat: lat.toFixed(6), lng: lng.toFixed(6) };
    setCoordinates(selected);
    setPin({ lat: Number(selected.lat), lng: Number(selected.lng) });
  }

  async function submit(event) {
    event.preventDefault();
    if (sending.current) return;
    const form = new FormData(event.currentTarget);
    const place = {
      name: form.get('name').trim(),
      category: form.get('category'),
      address: form.get('address').trim(),
      description: form.get('description').trim(),
      lat: Number(form.get('lat')),
      lng: Number(form.get('lng')),
      accessibility: Object.fromEntries(
        featureOptions.map(({ value }) => [value, form.get(value)]),
      ),
      ...(correcting && { resubmissionOf }),
    };
    const missing = {};
    if (!place.name) missing.name = 'Enter a place name.';
    if (!place.address) missing.address = 'Enter the venue address.';
    if (!place.description) missing.description = 'Describe your observations.';
    setFieldErrors(missing);
    if (Object.keys(missing).length) {
      setError('Complete the highlighted fields.');
      return;
    }
    sending.current = true;
    setPending(true);
    setError('');

    try {
      setResult(await request('/places', { body: place }));
    } catch (failure) {
      if (failure.status !== 401) {
        const fields = submissionFieldErrors(failure);
        setFieldErrors(fields);
        setError(
          Object.keys(fields).length
            ? 'Check the highlighted fields and try again.'
            : failure.status
              ? failure.message
              : 'We could not connect. Please try again.',
        );
      }
    } finally {
      sending.current = false;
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
          <h1 id="contribute-title">
            {correcting ? 'Correct a submission' : 'Contribute a place'}
          </h1>
          <p>
            {correcting
              ? 'Enter the updated venue details and observations for a new community review.'
              : 'Share the accessibility details you observed so someone else can plan their visit.'}
          </p>
        </div>
        <Card className="form-card">
          {!user && (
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
          {user && result && (
            <div className="submission-result">
              <CircleCheck size={30} aria-hidden="true" />
              <h2 ref={successHeading} tabIndex={-1}>
                Place submitted
              </h2>
              <p>{result.submission.name} is waiting for community review.</p>
              <Badge tone="green">Pending review</Badge>
              {result.duplicateWarnings?.length > 0 && (
                <p>
                  Similar nearby places include{' '}
                  {result.duplicateWarnings.map(({ name }) => name).join(', ')}.
                </p>
              )}
              <div className="workflow-actions">
                <Button to="/my-submissions">View my submissions</Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setCoordinates({ lat: '', lng: '' });
                    setPin(null);
                    setCorrectionDismissed(true);
                    setResult(null);
                  }}
                >
                  Share another place
                </Button>
              </div>
            </div>
          )}
          {user && !result && (
            <>
              <h2>Place details</h2>
              {error && <ErrorState>{error}</ErrorState>}
              <form
                ref={formRef}
                className="form-stack"
                onSubmit={submit}
                aria-busy={pending}
              >
                <Input
                  label="Place name"
                  name="name"
                  error={fieldErrors.name}
                  maxLength={150}
                  required
                />
                <Select
                  label="Category"
                  name="category"
                  error={fieldErrors.category}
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
                  error={fieldErrors.address}
                  maxLength={300}
                  required
                />
                <Input
                  label="What did you observe?"
                  name="description"
                  error={fieldErrors.description}
                  multiline
                  rows={3}
                  maxLength={2000}
                  required
                />
                <fieldset className="form-fieldset">
                  <legend>Venue location</legend>
                  <p>
                    Select a point on the map, use the map centre, or enter
                    latitude and longitude in decimal degrees.
                  </p>
                  <PlaceLocationMap
                    point={pin}
                    onSelect={selectPin}
                    disabled={pending}
                  />
                  <div className="form-grid">
                    <Input
                      label="Latitude"
                      name="lat"
                      error={fieldErrors.lat}
                      type="number"
                      step="any"
                      min={-90}
                      max={90}
                      value={coordinates.lat}
                      onChange={(event) =>
                        setCoordinates({
                          ...coordinates,
                          lat: event.target.value,
                        })
                      }
                      onBlur={syncPin}
                      required
                    />
                    <Input
                      label="Longitude"
                      name="lng"
                      error={fieldErrors.lng}
                      type="number"
                      step="any"
                      min={-180}
                      max={180}
                      value={coordinates.lng}
                      onChange={(event) =>
                        setCoordinates({
                          ...coordinates,
                          lng: event.target.value,
                        })
                      }
                      onBlur={syncPin}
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
                        error={fieldErrors[`accessibility.${value}`]}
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

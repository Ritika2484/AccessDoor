import { useId, useState } from 'react';
import { categoryOptions, featureOptions } from '../data/places.js';
import Button from './ui/Button.jsx';
import { Select } from './ui/Fields.jsx';

export default function ExploreFilters({
  filters,
  onApply,
  venueQuery,
  onVenueSearch,
  onBackToLocation,
}) {
  const [draft, setDraft] = useState(filters);
  const radiusId = useId();

  function toggleFeature(value, checked) {
    setDraft((current) => ({
      ...current,
      requiredFeatures: checked
        ? [...current.requiredFeatures, value]
        : current.requiredFeatures.filter((feature) => feature !== value),
    }));
  }

  return (
    <>
      <form
        className="explore-filter-form"
        onSubmit={(event) => {
          event.preventDefault();
          onApply(draft);
        }}
      >
        <div className="explore-radius">
          <label htmlFor={radiusId}>Search radius</label>
          <output aria-hidden="true">{draft.radiusMeters / 1000} km</output>
          <input
            id={radiusId}
            type="range"
            min={500}
            max={20000}
            step={500}
            value={draft.radiusMeters}
            disabled={Boolean(venueQuery)}
            aria-valuetext={`${draft.radiusMeters / 1000} kilometres`}
            onChange={(event) =>
              setDraft({ ...draft, radiusMeters: event.target.valueAsNumber })
            }
          />
          <span className="explore-radius-min" aria-hidden="true">
            0.5 km
          </span>
          <span className="explore-radius-max" aria-hidden="true">
            20 km
          </span>
        </div>
        <Select
          label="Place category"
          value={draft.category}
          onChange={(event) =>
            setDraft({ ...draft, category: event.target.value })
          }
        >
          <option value="">All categories</option>
          {categoryOptions.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <Select
          label="Accessibility matching"
          value={draft.matchMode}
          onChange={(event) =>
            setDraft({ ...draft, matchMode: event.target.value })
          }
        >
          <option value="all">Match all selected requirements</option>
          <option value="any">Match any selected requirement</option>
        </Select>
        <fieldset className="explore-features">
          <legend>Required accessibility features</legend>
          <p>
            {draft.matchMode === 'all'
              ? 'Every selected feature must be marked available.'
              : 'At least one selected feature must be marked available. Other observations may be unavailable or unknown.'}
          </p>
          <div className="explore-feature-grid">
            {featureOptions.map(({ value, label }) => (
              <label key={value}>
                <input
                  type="checkbox"
                  checked={draft.requiredFeatures.includes(value)}
                  onChange={(event) =>
                    toggleFeature(value, event.target.checked)
                  }
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="explore-filter-actions">
          <Button
            variant="secondary"
            onClick={() =>
              setDraft({
                radiusMeters: 5000,
                category: '',
                requiredFeatures: [],
                matchMode: 'all',
              })
            }
          >
            Reset filters
          </Button>
          <Button type="submit">Apply filters</Button>
        </div>
      </form>
      <details
        className="explore-venue-search"
        open={venueQuery ? true : undefined}
      >
        <summary>Search venues across all areas</summary>
        <form
          role="search"
          aria-label="Venue search"
          onSubmit={(event) => {
            event.preventDefault();
            const query = new FormData(event.currentTarget)
              .get('venueQuery')
              .trim();
            if (query.length >= 2) onVenueSearch(query);
          }}
        >
          <label htmlFor="explore-venue-query">Venue name or address</label>
          <div className="explore-search-row">
            <input
              id="explore-venue-query"
              name="venueQuery"
              type="search"
              minLength={2}
              maxLength={120}
              defaultValue={venueQuery}
              required
            />
            <Button type="submit" variant="secondary">
              Search venues
            </Button>
            {venueQuery && (
              <Button variant="text" onClick={onBackToLocation}>
                Back to selected area
              </Button>
            )}
          </div>
        </form>
      </details>
    </>
  );
}

import { useId, useState } from 'react';
import { categoryOptions, featureOptions } from '../data/places.js';
import Button from './ui/Button.jsx';
import { Select } from './ui/Fields.jsx';
import Modal from './ui/Modal.jsx';

export default function ExploreFilters({ filters, onClose, onApply }) {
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
    <Modal
      title="Search filters"
      open
      onClose={onClose}
      closeLabel="Close filters"
    >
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
        <fieldset className="explore-features">
          <legend>Required accessibility features</legend>
          <p>Places must have every selected feature marked available.</p>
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
              })
            }
          >
            Reset filters
          </Button>
          <Button type="submit">Apply filters</Button>
        </div>
      </form>
    </Modal>
  );
}

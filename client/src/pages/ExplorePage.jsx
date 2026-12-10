import { lazy, Suspense, useState } from 'react';
import { Map } from 'lucide-react';
import { useLocation } from 'react-router';
import PlaceCollection from '../components/PlaceCollection.jsx';
import Button from '../components/ui/Button.jsx';
import { Select } from '../components/ui/Fields.jsx';
import { categoryOptions, featureOptions } from '../data/places.js';
import { usePlaceSearch } from '../services/usePlaceSearch.js';

const MapPreview = lazy(() => import('../components/MapPreview.jsx'));

function ExploreResults({ initialFeature }) {
  const [feature, setFeature] = useState(initialFeature);
  const [category, setCategory] = useState('');
  const [revision, setRevision] = useState(0);
  const [showMap, setShowMap] = useState(false);
  const { places, source } = usePlaceSearch({ feature, category, revision });

  function resetFilters() {
    setCategory('');
    setFeature('');
  }

  return (
    <section className="subpage section" aria-labelledby="explore-title">
      <div className="container">
        <div className="page-heading">
          <h1 id="explore-title">Explore accessible places</h1>
          <p>Browse Bengaluru venues by the accessibility features you need.</p>
        </div>
        <div className="search-controls">
          <Select
            label="Accessibility feature"
            value={feature}
            onChange={(event) => setFeature(event.target.value)}
          >
            <option value="">All accessibility features</option>
            {featureOptions.map(({ value, label }) => (
              <option value={value} key={value}>
                {label}
              </option>
            ))}
          </Select>
          <Select
            label="Place category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="">All place categories</option>
            {categoryOptions.map(({ value, label }) => (
              <option value={value} key={value}>
                {label}
              </option>
            ))}
          </Select>
          <Button
            variant="text"
            onClick={resetFilters}
            disabled={!feature && !category}
          >
            Clear filters
          </Button>
        </div>
        <div className="results-toolbar">
          <p>
            {source === 'loading'
              ? 'Loading places…'
              : `${places.length} ${places.length === 1 ? 'place' : 'places'} displayed`}
          </p>
          <Button
            variant="secondary"
            aria-expanded={showMap}
            aria-controls="explore-map"
            onClick={() => setShowMap(!showMap)}
          >
            <Map size={18} aria-hidden="true" />{' '}
            {showMap ? 'Hide map preview' : 'Show map preview'}
          </Button>
        </div>
        <div id="explore-map" hidden={!showMap} className="explore-map">
          {showMap && (
            <Suspense fallback={<p role="status">Loading map preview…</p>}>
              <MapPreview />
            </Suspense>
          )}
        </div>
        {source === 'local' && (
          <div className="notice">
            <p>Showing the local collection of fictional demo places.</p>
            <Button variant="text" onClick={() => setRevision(revision + 1)}>
              Retry live search
            </Button>
          </div>
        )}
        <PlaceCollection
          places={places}
          source={source}
          selectedFeature={feature}
          emptyAction={
            <Button variant="secondary" onClick={resetFilters}>
              Clear filters
            </Button>
          }
        />
      </div>
    </section>
  );
}

export default function ExplorePage() {
  const { key, state } = useLocation();
  const feature =
    featureOptions.find(({ value }) => value === state?.feature)?.value ?? '';

  return <ExploreResults key={key} initialFeature={feature} />;
}

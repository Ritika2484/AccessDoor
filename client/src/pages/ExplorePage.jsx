import { useEffect, useRef, useState } from 'react';
import {
  LocateFixed,
  List,
  Map as MapIcon,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { useOutletContext } from 'react-router';
import ExploreFilters from '../components/ExploreFilters.jsx';
import ExploreMap from '../components/ExploreMap.jsx';
import {
  ExplorePlaceCard,
  PlaceDetailLink,
} from '../components/ExplorePlace.jsx';
import Button from '../components/ui/Button.jsx';
import {
  EmptyState,
  ErrorState,
  Skeleton,
} from '../components/ui/Feedback.jsx';
import { Badge } from '../components/ui/Surfaces.jsx';
import { placeName } from '../data/places.js';
import { categoryLabel, formatDistance } from '../data/placePresentation.js';
import { useNearbyPlaces } from '../services/useNearbyPlaces.js';
import '../styles/explore.css';

const noPlaces = [];
const locationErrors = {
  1: 'Location permission was denied. You can move the map and search that area.',
  2: 'Your location is unavailable. You can move the map and search that area.',
  3: 'Finding your location timed out. Try again or search an area on the map.',
};

export default function ExplorePage() {
  const { search, setSearch, selectedId, setSelectedId } = useOutletContext();
  const [view, setView] = useState('list');
  const [filterOpen, setFilterOpen] = useState(false);
  const [tileError, setTileError] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState('');
  const viewport = useRef(search.center);
  const locationAttempt = useRef(0);
  const listRef = useRef(null);
  const mapToggleRef = useRef(null);
  const settled = useNearbyPlaces(search);
  const places = settled?.data?.places ?? noPlaces;
  const selectedPlace = places.find((place) => place.id === selectedId);
  const truncated = settled?.data?.meta.truncated;
  const filterCount =
    search.requiredFeatures.length + Number(Boolean(search.category));

  useEffect(
    () => () => {
      locationAttempt.current += 1;
    },
    [],
  );

  useEffect(() => {
    const list = listRef.current;
    if (!selectedPlace || !list?.clientHeight) return;
    const card = document.getElementById(`result-${selectedPlace.id}`);
    if (!card) return;

    const bounds = list.getBoundingClientRect();
    const cardBounds = card.getBoundingClientRect();
    if (cardBounds.top < bounds.top || cardBounds.bottom > bounds.bottom) {
      list.scrollTop += cardBounds.top - bounds.top - 8;
    }
  }, [selectedPlace, view]);

  function searchFrom(center) {
    setSelectedId(null);
    setSearch((current) => ({ ...current, center }));
  }

  function searchThisArea() {
    locationAttempt.current += 1;
    setLocating(false);
    setLocationMessage('');
    searchFrom({ ...viewport.current });
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setLocationMessage(
        'This browser does not support location access. You can move the map and search that area.',
      );
      return;
    }

    const attempt = ++locationAttempt.current;
    setLocationMessage('Finding your location…');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (attempt !== locationAttempt.current) return;
        setLocating(false);
        setLocationMessage('Searching near your location.');
        searchFrom({ lat: coords.latitude, lng: coords.longitude });
      },
      ({ code }) => {
        if (attempt !== locationAttempt.current) return;
        setLocating(false);
        setLocationMessage(locationErrors[code] ?? locationErrors[2]);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 },
    );
  }

  function applyFilters(filters) {
    setSelectedId(null);
    setFilterOpen(false);
    setSearch((current) => ({ ...current, ...filters }));
  }

  function showOnMap(id) {
    setSelectedId(id);
    setView('map');
    if (mapToggleRef.current?.getClientRects().length) {
      mapToggleRef.current.focus();
    }
  }

  return (
    <section className="explore-page subpage" aria-labelledby="explore-title">
      <div className="container explore-container">
        <div className="explore-heading">
          <h1 id="explore-title">Explore accessible places</h1>
          <p>Find venues near you with the accessibility features you need.</p>
        </div>
        <div className="explore-toolbar">
          <div className="explore-toolbar-actions">
            <Button onClick={searchThisArea}>
              <Search size={18} aria-hidden="true" /> Search this area
            </Button>
            <Button
              variant="secondary"
              onClick={useMyLocation}
              disabled={locating}
            >
              <LocateFixed size={18} aria-hidden="true" /> Use my location
            </Button>
            <Button
              variant="secondary"
              aria-haspopup="dialog"
              onClick={() => setFilterOpen(true)}
            >
              <SlidersHorizontal size={18} aria-hidden="true" />
              Filters{filterCount ? ` (${filterCount})` : ''}
            </Button>
          </div>
          <p className="explore-filter-summary">
            {search.radiusMeters / 1000} km radius
            {search.category && ` · ${categoryLabel(search.category)}`}
          </p>
        </div>
        <p className="explore-location-status" role="status">
          {locationMessage}
        </p>

        <div
          className="explore-view-toggle"
          role="group"
          aria-label="Explore view"
        >
          <Button
            variant="secondary"
            aria-pressed={view === 'list'}
            aria-controls="explore-results"
            onClick={() => setView('list')}
          >
            <List size={18} aria-hidden="true" /> List
          </Button>
          <Button
            ref={mapToggleRef}
            variant="secondary"
            aria-pressed={view === 'map'}
            aria-controls="explore-map-panel"
            onClick={() => setView('map')}
          >
            <MapIcon size={18} aria-hidden="true" /> Map
          </Button>
        </div>

        <div className="explore-workspace" data-view={view}>
          <section
            className="explore-results"
            id="explore-results"
            aria-labelledby="explore-results-heading"
          >
            <div className="explore-panel-heading">
              <h2 id="explore-results-heading">Places nearby</h2>
              <p role="status">
                {!settled && 'Searching…'}
                {settled?.data &&
                  `${places.length} ${places.length === 1 ? 'place' : 'places'}`}
              </p>
            </div>
            {truncated && (
              <p className="explore-result-notice" role="status">
                More places match. Narrow the radius or add filters to refine
                this search.
              </p>
            )}
            <div
              className="explore-result-scroll"
              role="region"
              aria-label="Nearby place results"
              aria-busy={!settled}
              tabIndex={0}
              ref={listRef}
            >
              {!settled && (
                <>
                  <Skeleton />
                  <Skeleton />
                </>
              )}
              {settled?.error && (
                <ErrorState
                  onRetry={() => setSearch((current) => ({ ...current }))}
                >
                  {settled.error.status === 429
                    ? 'Too many searches. Wait a moment and try again.'
                    : 'Nearby places could not be loaded.'}
                </ErrorState>
              )}
              {settled?.data && !places.length && (
                <EmptyState
                  title="No places match this search"
                  action={
                    <Button
                      variant="secondary"
                      onClick={() => setFilterOpen(true)}
                    >
                      Adjust filters
                    </Button>
                  }
                >
                  Try a larger radius, remove some filters or search another
                  area.
                </EmptyState>
              )}
              {places.length > 0 && (
                <ul className="explore-result-list">
                  {places.map((place) => (
                    <li key={place.id}>
                      <ExplorePlaceCard
                        place={place}
                        selected={selectedPlace?.id === place.id}
                        requiredFeatures={search.requiredFeatures}
                        onSelect={() => showOnMap(place.id)}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section
            className="explore-map-panel"
            id="explore-map-panel"
            aria-labelledby="explore-map-heading"
          >
            <div className="explore-panel-heading">
              <h2 id="explore-map-heading">Map</h2>
              <p>Move the map, then select Search this area.</p>
            </div>
            {tileError && (
              <p className="explore-result-notice" role="status">
                Some map tiles could not load. You can still browse the results
                list.
              </p>
            )}
            <ExploreMap
              center={search.center}
              onMove={(center) => {
                viewport.current = center;
              }}
              places={places}
              selectedPlace={selectedPlace}
              onSelect={setSelectedId}
              onTileError={() => setTileError(true)}
            />
            {selectedPlace && (
              <div className="explore-map-selection">
                <div>
                  <p role="status">{placeName(selectedPlace)}</p>
                  <span>{formatDistance(selectedPlace.distanceMeters)}</span>
                  {selectedPlace.isDemoData && <Badge>Fictional demo</Badge>}
                </div>
                <PlaceDetailLink place={selectedPlace} />
              </div>
            )}
          </section>
        </div>
      </div>
      {filterOpen && (
        <ExploreFilters
          filters={{
            radiusMeters: search.radiusMeters,
            category: search.category,
            requiredFeatures: search.requiredFeatures,
          }}
          onApply={applyFilters}
          onClose={() => setFilterOpen(false)}
        />
      )}
    </section>
  );
}

import { useEffect, useRef, useState } from 'react';
import {
  LocateFixed,
  List,
  Map as MapIcon,
  MapPin,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useOutletContext } from 'react-router';
import ExploreFilters from '../components/ExploreFilters.jsx';
import ExploreMap from '../components/ExploreMap.jsx';
import ExploreSearch from '../components/ExploreSearch.jsx';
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
import Pagination from '../components/ui/Pagination.jsx';
import {
  categoryOptions,
  defaultExploreSearch,
  featureOptions,
  placeName,
} from '../data/places.js';
import { categoryLabel, formatDistance } from '../data/placePresentation.js';
import { useNearbyPlaces } from '../services/useNearbyPlaces.js';
import '../styles/explore.css';

const noPlaces = [];
const exploreTabs = [
  { id: 'location', label: 'Location', Icon: MapPin },
  { id: 'filters', label: 'Filters', Icon: SlidersHorizontal },
];
const locationErrors = {
  1: 'Location permission was denied. You can move the map and search that area.',
  2: 'Your location is unavailable. You can move the map and search that area.',
  3: 'Finding your location timed out. Try again or search an area on the map.',
};

function errorMessage(error) {
  return error.status === 503
    ? error.message
    : 'Place discovery is temporarily unavailable. Please try again.';
}

function areaLabel({ description, kind }) {
  return kind ? `${description} (${kind})` : description;
}

export default function ExplorePage() {
  const { search, setSearch, selectedId, setSelectedId } = useOutletContext();
  const [view, setView] = useState('list');
  const [resetVersion, setResetVersion] = useState(0);
  const [activeTab, setActiveTab] = useState('location');
  const [tileError, setTileError] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState('');
  const viewport = useRef(search.center);
  const locationAttempt = useRef(0);
  const listRef = useRef(null);
  const resultsHeadingRef = useRef(null);
  const tabRefs = useRef({});
  const mapToggleRef = useRef(null);
  const settled = useNearbyPlaces(search);
  const places = settled?.data?.places ?? noPlaces;
  const selectedPlace = places.find((place) => place.id === selectedId);
  const truncated = settled?.data?.meta.truncated;
  const visibleRadius = search.external
    ? settled?.data?.meta.radiusMeters
    : search.radiusMeters;
  const filters = {
    radiusMeters: search.radiusMeters,
    category: search.category,
    requiredFeatures: search.requiredFeatures,
    matchMode: search.matchMode,
  };
  const filterCount =
    search.requiredFeatures.length + Number(Boolean(search.category));
  const hasFilters =
    filterCount > 0 ||
    search.radiusMeters !== defaultExploreSearch.radiusMeters ||
    search.matchMode === 'any';
  const emptyTitle = search.external
    ? 'No OpenStreetMap venues match this search.'
    : search.query
      ? 'No venues match this search.'
      : settled?.data?.meta.hasLocalPlaces
        ? search.requiredFeatures.length && search.matchMode === 'all'
          ? 'No places match all your selected accessibility requirements.'
          : 'No places match your selected filters.'
        : 'No accessibility records are currently available in this area.';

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

  function updateSearch(changes) {
    setSelectedId(null);
    setSearch((current) => ({ ...current, page: 1, ...changes }));
  }

  function stopLocationLookup() {
    locationAttempt.current += 1;
    setLocating(false);
    setLocationMessage('');
  }

  function searchFrom(
    center,
    centerLabel,
    { external = false, cityAlternative = null } = {},
  ) {
    viewport.current = center;
    updateSearch({ center, centerLabel, cityAlternative, query: '', external });
  }

  function searchThisArea() {
    stopLocationLookup();
    searchFrom({ ...viewport.current }, 'Selected map area');
  }

  function searchByText(query) {
    stopLocationLookup();
    setView('list');
    updateSearch({ query, external: false });
  }

  function selectLocation(location, cityAlternative) {
    stopLocationLookup();
    searchFrom({ ...location.center, zoom: 12 }, areaLabel(location), {
      cityAlternative,
    });
    setActiveTab('filters');
    tabRefs.current.filters?.focus();
  }

  function searchCityCentre() {
    const city = search.cityAlternative;
    stopLocationLookup();
    resultsHeadingRef.current?.focus();
    searchFrom({ ...city.center, zoom: 12 }, areaLabel(city), {
      external: true,
    });
  }

  function resetSearch() {
    stopLocationLookup();
    setView('list');
    setResetVersion((version) => version + 1);
    const center = { ...defaultExploreSearch.center, zoom: 12 };
    viewport.current = center;
    updateSearch({ ...defaultExploreSearch, center });
    focusLocationSearch();
  }

  function focusLocationSearch() {
    setActiveTab('location');
    requestAnimationFrame(() =>
      document.getElementById('explore-query')?.focus(),
    );
  }

  function navigateTabs(event) {
    const { key } = event;
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) return;
    event.preventDefault();
    const tab =
      key === 'Home'
        ? 'location'
        : key === 'End'
          ? 'filters'
          : activeTab === 'location'
            ? 'filters'
            : 'location';
    setActiveTab(tab);
    tabRefs.current[tab]?.focus();
  }

  function clearFilters() {
    updateSearch({
      category: '',
      requiredFeatures: [],
      matchMode: 'all',
      radiusMeters: defaultExploreSearch.radiusMeters,
    });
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
        searchFrom(
          { lat: coords.latitude, lng: coords.longitude },
          'Near your location',
        );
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
    updateSearch(filters);
    setView('list');
    requestAnimationFrame(() => resultsHeadingRef.current?.focus());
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
          <p>
            Choose an area, then filter venues by the accessibility features you
            need.
          </p>
        </div>
        <div className="explore-controls">
          <div className="explore-tabs-header">
            <div
              className="explore-tabs"
              role="tablist"
              aria-label="Explore controls"
              onKeyDown={navigateTabs}
            >
              {exploreTabs.map(({ id, label, Icon }) => (
                <Button
                  key={id}
                  ref={(button) => {
                    tabRefs.current[id] = button;
                  }}
                  id={`explore-tab-${id}`}
                  role="tab"
                  variant="text"
                  aria-selected={activeTab === id}
                  aria-controls={`explore-panel-${id}`}
                  tabIndex={activeTab === id ? 0 : -1}
                  onClick={() => setActiveTab(id)}
                >
                  <Icon size={18} aria-hidden="true" />
                  {label}
                  {id === 'filters' && filterCount > 0 && (
                    <span className="explore-tab-count" aria-hidden="true">
                      {filterCount}
                    </span>
                  )}
                </Button>
              ))}
            </div>
            <p className="explore-filter-summary" role="status">
              {search.query
                ? 'Searching venues across all areas'
                : search.centerLabel}
              {!search.query &&
                Number.isFinite(visibleRadius) &&
                ` · ${visibleRadius / 1000} km radius`}
            </p>
          </div>
          <div
            id="explore-panel-location"
            role="tabpanel"
            aria-labelledby="explore-tab-location"
            hidden={activeTab !== 'location'}
          >
            <ExploreSearch
              key={resetVersion}
              onLocation={selectLocation}
              onReset={resetSearch}
            />
            <div className="explore-toolbar-actions">
              <Button variant="secondary" onClick={searchThisArea}>
                <Search size={18} aria-hidden="true" /> Search this area
              </Button>
              <Button
                variant="secondary"
                onClick={useMyLocation}
                disabled={locating}
              >
                <LocateFixed size={18} aria-hidden="true" /> Use my location
              </Button>
            </div>
            <p className="explore-location-status" role="status">
              {locationMessage}
            </p>
          </div>
          <div
            id="explore-panel-filters"
            role="tabpanel"
            aria-labelledby="explore-tab-filters"
            hidden={activeTab !== 'filters'}
          >
            <ExploreFilters
              key={JSON.stringify(filters)}
              filters={filters}
              onApply={applyFilters}
              venueQuery={search.query}
              onVenueSearch={searchByText}
              onBackToLocation={() =>
                searchFrom(search.center, search.centerLabel)
              }
            />
            <div
              className="explore-chips"
              role="group"
              aria-label="Quick category filters"
            >
              {categoryOptions
                .filter(({ value }) =>
                  [
                    'healthcare',
                    'restaurant',
                    'cafe',
                    'education',
                    'shopping',
                    'park',
                    'public-service',
                  ].includes(value),
                )
                .map(({ value, label }) => (
                  <Button
                    key={value}
                    variant="secondary"
                    aria-pressed={search.category === value}
                    onClick={() =>
                      updateSearch({
                        category: search.category === value ? '' : value,
                      })
                    }
                  >
                    {label}
                  </Button>
                ))}
            </div>
            {hasFilters && (
              <div
                className="explore-chips"
                role="group"
                aria-label="Active filters"
              >
                {search.category && (
                  <Button
                    variant="secondary"
                    aria-label={`Remove ${categoryLabel(search.category)} filter`}
                    onClick={() => updateSearch({ category: '' })}
                  >
                    {categoryLabel(search.category)}{' '}
                    <X size={14} aria-hidden="true" />
                  </Button>
                )}
                {featureOptions
                  .filter(({ value }) =>
                    search.requiredFeatures.includes(value),
                  )
                  .map(({ value, label }) => (
                    <Button
                      key={value}
                      variant="secondary"
                      aria-label={`Remove ${label} filter`}
                      onClick={() =>
                        updateSearch({
                          requiredFeatures: search.requiredFeatures.filter(
                            (feature) => feature !== value,
                          ),
                        })
                      }
                    >
                      {label} <X size={14} aria-hidden="true" />
                    </Button>
                  ))}
                {!search.query &&
                  search.radiusMeters !== defaultExploreSearch.radiusMeters && (
                    <Button
                      variant="secondary"
                      onClick={() =>
                        updateSearch({
                          radiusMeters: defaultExploreSearch.radiusMeters,
                        })
                      }
                    >
                      Reset radius <X size={14} aria-hidden="true" />
                    </Button>
                  )}
                {search.requiredFeatures.length > 0 &&
                  search.matchMode === 'all' && (
                    <span>Match all requirements</span>
                  )}
                {search.matchMode === 'any' && (
                  <Button
                    variant="secondary"
                    onClick={() => updateSearch({ matchMode: 'all' })}
                  >
                    Match any selected <X size={14} aria-hidden="true" />
                  </Button>
                )}
                <Button
                  variant="text"
                  onClick={() => {
                    clearFilters();
                    resultsHeadingRef.current?.focus();
                  }}
                >
                  Clear all filters
                </Button>
              </div>
            )}
          </div>
        </div>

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
              <h2
                id="explore-results-heading"
                ref={resultsHeadingRef}
                tabIndex={-1}
              >
                {search.external
                  ? 'OpenStreetMap venues'
                  : search.query
                    ? 'Matching venues'
                    : 'Places nearby'}
              </h2>
              <p role="status">
                {!settled && 'Searching…'}
                {settled?.data &&
                  `${places.length} ${places.length === 1 ? 'place' : 'places'}`}
              </p>
            </div>
            {search.external && (
              <div className="explore-result-notice">
                <p>
                  External venue information and accessibility tags are
                  unconfirmed.
                </p>
                <Button
                  variant="text"
                  onClick={() => updateSearch({ external: false })}
                >
                  Back to community results
                </Button>
              </div>
            )}
            {truncated && (
              <p className="explore-result-notice" role="status">
                More places match.{' '}
                {search.external
                  ? 'Try a smaller radius or a category.'
                  : 'Narrow your search to refine the results.'}
              </p>
            )}
            <div
              className="explore-result-scroll"
              role="region"
              aria-label={
                search.query ? 'Venue search results' : 'Nearby place results'
              }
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
                <ErrorState onRetry={() => updateSearch({ page: search.page })}>
                  {settled.error.status === 429
                    ? 'Too many searches. Wait a moment and try again.'
                    : search.external
                      ? errorMessage(settled.error)
                      : search.query
                        ? 'Venue search could not be loaded.'
                        : 'Nearby places could not be loaded.'}
                </ErrorState>
              )}
              {settled?.data && !places.length && (
                <EmptyState
                  title={emptyTitle}
                  action={
                    <div className="explore-chips">
                      {hasFilters && (
                        <Button variant="secondary" onClick={clearFilters}>
                          Clear filters
                        </Button>
                      )}
                      {search.requiredFeatures.length > 1 &&
                        search.matchMode === 'all' &&
                        (search.query ||
                          search.external ||
                          settled.data.meta.hasLocalPlaces) && (
                          <Button
                            variant="secondary"
                            onClick={() => updateSearch({ matchMode: 'any' })}
                          >
                            View partial matches
                          </Button>
                        )}
                      {!search.query &&
                        !search.external &&
                        search.radiusMeters < 20_000 && (
                          <Button
                            variant="secondary"
                            onClick={() =>
                              updateSearch({
                                radiusMeters: Math.min(
                                  20_000,
                                  search.radiusMeters * 2,
                                ),
                              })
                            }
                          >
                            Expand radius
                          </Button>
                        )}
                      {!search.query && !search.external && (
                        <Button
                          variant="secondary"
                          onClick={() => updateSearch({ external: true })}
                        >
                          Search OpenStreetMap
                        </Button>
                      )}
                      {search.external && search.cityAlternative && (
                        <Button variant="secondary" onClick={searchCityCentre}>
                          Search city centre
                        </Button>
                      )}
                      <Button variant="text" onClick={focusLocationSearch}>
                        Search another city
                      </Button>
                      <Button variant="text" onClick={resetSearch}>
                        Explore demo area
                      </Button>
                      <Button to="/contribute" variant="text">
                        Contribute a place
                      </Button>
                    </div>
                  }
                >
                  {search.external
                    ? `This lookup covered ${visibleRadius / 1000} km around ${search.centerLabel}. Try another location or clear your filters.`
                    : 'Try changing the search area or adjusting your filters. OpenStreetMap lookup uses the selected map area.'}
                </EmptyState>
              )}
              {search.query && settled?.data && (
                <Pagination
                  label="Venue search pages"
                  page={search.page}
                  hasNextPage={settled.data.meta.hasNextPage}
                  loadPage={(page) => {
                    resultsHeadingRef.current?.focus();
                    updateSearch({ page });
                  }}
                />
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
              <p>
                Move the map, then use Search this area in the Location tab.
              </p>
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
              fitResults={Boolean(search.query)}
            />
            {selectedPlace && (
              <div className="explore-map-selection">
                <div>
                  <p role="status">{placeName(selectedPlace)}</p>
                  {Number.isFinite(selectedPlace.distanceMeters) && (
                    <span>{formatDistance(selectedPlace.distanceMeters)}</span>
                  )}
                  {selectedPlace.isDemoData && <Badge>Fictional demo</Badge>}
                  {selectedPlace.source === 'openstreetmap' && (
                    <Badge>OpenStreetMap · unconfirmed</Badge>
                  )}
                </div>
                <PlaceDetailLink place={selectedPlace} />
              </div>
            )}
          </section>
        </div>
      </div>
    </section>
  );
}

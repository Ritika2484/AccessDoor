import { useEffect, useRef, useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import { apiRequest } from '../services/api.js';
import Button from './ui/Button.jsx';

const recentKey = 'accessable-recent-place-searches';

function readRecent() {
  try {
    const entries = JSON.parse(window.localStorage.getItem(recentKey));
    return Array.isArray(entries)
      ? entries
          .filter((entry) => typeof entry === 'string' && entry.length <= 120)
          .slice(0, 5)
      : [];
  } catch {
    return [];
  }
}

function writeRecent(entries) {
  try {
    window.localStorage.setItem(recentKey, JSON.stringify(entries));
  } catch {
    // Search still works when browser storage is unavailable.
  }
}

export default function ExploreSearch({ onLocation, onReset }) {
  const [text, setText] = useState('');
  const [recent, setRecent] = useState(readRecent);
  const [lookup, setLookup] = useState(null);
  const activeLookup = useRef(null);
  useEffect(() => () => activeLookup.current?.abort(), []);

  async function search(value) {
    activeLookup.current?.abort();
    const query = value.trim();
    if (query.length < 2 || !/[\p{L}\p{N}]/u.test(query)) {
      setLookup({
        error:
          'Enter at least two characters from a city, locality, or address.',
      });
      return;
    }
    setText(query);
    if (!/^[\d\s.,+-]+$/.test(query)) {
      const entries = [
        query,
        ...recent.filter((item) => item.toLowerCase() !== query.toLowerCase()),
      ].slice(0, 5);
      setRecent(entries);
      writeRecent(entries);
    }
    const controller = new AbortController();
    activeLookup.current = controller;
    setLookup({ pending: true });
    try {
      const { locations } = await apiRequest('/places/locations', {
        body: { q: query },
        signal: controller.signal,
      });
      if (!controller.signal.aborted) setLookup({ locations });
    } catch (error) {
      if (!controller.signal.aborted)
        setLookup({
          error: error.status
            ? error.message
            : 'Place discovery is temporarily unavailable. Please try again.',
          query,
        });
    }
  }

  return (
    <div className="explore-search">
      <form
        role="search"
        aria-label="Location search"
        onSubmit={(event) => {
          event.preventDefault();
          void search(text);
        }}
      >
        <label htmlFor="explore-query">
          Search for a city, locality or address
        </label>
        <div className="explore-search-row">
          <input
            id="explore-query"
            type="search"
            maxLength={120}
            autoComplete="off"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="For example, Gorakhpur"
            aria-describedby="explore-search-help"
          />
          <Button type="submit">
            <Search size={18} aria-hidden="true" /> Search location
          </Button>
          <Button variant="secondary" onClick={onReset}>
            Reset search
          </Button>
        </div>
        <p id="explore-search-help">
          Location lookup sends your search text to the map provider. Use public
          addresses or place names.
        </p>
      </form>
      {recent.length > 0 && (
        <div
          className="explore-chips"
          role="group"
          aria-label="Recent searches"
        >
          {recent.map((entry) => (
            <Button
              key={entry}
              variant="secondary"
              onClick={() => search(entry)}
            >
              {entry}
            </Button>
          ))}
          <Button
            variant="text"
            onClick={() => {
              setRecent([]);
              writeRecent([]);
            }}
          >
            Clear recent searches
          </Button>
        </div>
      )}
      {lookup?.pending && <p role="status">Looking up locations…</p>}
      {lookup?.error && (
        <div className="explore-chips">
          <p role="alert">{lookup.error}</p>
          {lookup.query && (
            <Button variant="secondary" onClick={() => search(lookup.query)}>
              Retry location lookup
            </Button>
          )}
        </div>
      )}
      {lookup?.locations && (
        <section aria-labelledby="explore-location-results">
          <h2 id="explore-location-results">Choose an area</h2>
          {lookup.locations.length === 0 && (
            <p role="status">
              No locations found. Try including a city or country.
            </p>
          )}
          <ul className="explore-location-results">
            {lookup.locations.map((location, index) => (
              <li key={`${location.description}-${index}`}>
                <Button
                  variant="secondary"
                  onClick={() => {
                    const cityAlternative = ['county', 'district'].includes(
                      location.kind,
                    )
                      ? lookup.locations.find(
                          (candidate) =>
                            candidate.kind === 'city' &&
                            candidate.description === location.description,
                        )
                      : null;
                    setLookup(null);
                    setText(location.description.slice(0, 120));
                    onLocation(location, cityAlternative);
                  }}
                >
                  <MapPin size={17} aria-hidden="true" />
                  <span>
                    {location.description}
                    <small>
                      {[
                        location.kind,
                        location.city,
                        location.state,
                        location.country,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </small>
                  </span>
                </Button>
              </li>
            ))}
          </ul>
          <p>
            Geocoding data ©{' '}
            <a href="https://www.openstreetmap.org/copyright">
              OpenStreetMap contributors
            </a>
          </p>
        </section>
      )}
    </div>
  );
}

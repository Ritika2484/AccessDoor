import { ArrowRight, MapPin } from 'lucide-react';
import {
  demoImages,
  featureOptions,
  placeAddress,
  placeName,
} from '../data/places.js';
import { categoryLabel, formatDistance } from '../data/placePresentation.js';
import AccessibilityStatus from './ui/AccessibilityStatus.jsx';
import Button from './ui/Button.jsx';
import ImageWithFallback from './ui/ImageWithFallback.jsx';
import { Badge } from './ui/Surfaces.jsx';

export function PlaceImage({ place }) {
  const illustration = place.isDemoData
    ? demoImages[place.category]
    : undefined;
  return (
    <ImageWithFallback {...illustration} className="explore-place-image" />
  );
}

export function PlaceObservations({ place, features = featureOptions }) {
  return (
    <dl className="place-status-list">
      {features.map(({ value, label }) => (
        <div key={value}>
          <dt>{label}</dt>
          <dd>
            <AccessibilityStatus status={place.accessibility?.[value]} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function PlaceDetailLink({ place }) {
  return (
    <Button
      to={`/places/${place.id}`}
      variant="text"
      aria-label={`View details for ${placeName(place)}`}
    >
      View details <ArrowRight size={16} aria-hidden="true" />
    </Button>
  );
}

export function ExplorePlaceCard({
  place,
  selected,
  requiredFeatures,
  onSelect,
}) {
  const name = placeName(place);
  const features = requiredFeatures.length
    ? featureOptions.filter(({ value }) => requiredFeatures.includes(value))
    : featureOptions.slice(0, 3);

  return (
    <article
      id={`result-${place.id}`}
      className="explore-place-card"
      data-selected={selected}
    >
      <div className="explore-place-lead">
        <PlaceImage place={place} />
        <div>
          <p className="place-category">
            {categoryLabel(place.category)} ·{' '}
            {formatDistance(place.distanceMeters)}
          </p>
          <h3>{name}</h3>
          <p className="explore-place-address">{placeAddress(place)}</p>
          {place.isDemoData && <Badge>Fictional demo</Badge>}
        </div>
      </div>
      <PlaceObservations place={place} features={features} />
      <div className="explore-place-actions">
        <Button
          variant="secondary"
          onClick={onSelect}
          aria-pressed={selected}
          aria-label={`Show ${name} on map`}
        >
          <MapPin size={16} aria-hidden="true" />{' '}
          {selected ? 'Selected on map' : 'Show on map'}
        </Button>
        <PlaceDetailLink place={place} />
      </div>
    </article>
  );
}

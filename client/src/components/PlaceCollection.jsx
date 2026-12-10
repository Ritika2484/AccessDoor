import { useState } from 'react';
import { ArrowRight, MapPin } from 'lucide-react';
import {
  categoryOptions,
  demoImages,
  featureOptions,
  placeAddress,
  placeName,
} from '../data/places.js';
import AccessibilityStatus from './ui/AccessibilityStatus.jsx';
import Button from './ui/Button.jsx';
import { EmptyState, Skeleton } from './ui/Feedback.jsx';
import ImageWithFallback from './ui/ImageWithFallback.jsx';
import Modal from './ui/Modal.jsx';
import { Badge, Card } from './ui/Surfaces.jsx';

function PlaceCard({ place, selectedFeature, onDetails }) {
  const name = placeName(place);
  const illustration = place.isDemoData
    ? demoImages[place.category]
    : undefined;
  const category =
    categoryOptions.find(({ value }) => value === place.category)?.label ??
    place.category;
  const feature =
    featureOptions.find(({ value }) => value === selectedFeature) ??
    featureOptions.find(
      ({ value }) => place.accessibility?.[value] === 'available',
    ) ??
    featureOptions[0];

  return (
    <Card as="article" className="place-card">
      <div className="place-card-image">
        <ImageWithFallback {...illustration} className="place-image" />
        {place.isDemoData && <Badge>Demo place</Badge>}
      </div>
      <div className="place-card-body">
        <p className="place-category">{category}</p>
        <h3>{name}</h3>
        <p className="place-address">
          <MapPin size={16} aria-hidden="true" />
          {placeAddress(place)}
        </p>
        <div className="place-preview-status">
          <span>{feature.label}</span>
          <AccessibilityStatus status={place.accessibility?.[feature.value]} />
        </div>
        <Button
          variant="text"
          onClick={onDetails}
          aria-label={`View details for ${name}`}
        >
          View details <ArrowRight size={17} aria-hidden="true" />
        </Button>
      </div>
    </Card>
  );
}

export default function PlaceCollection({
  places,
  source,
  selectedFeature,
  emptyAction,
}) {
  const [selectedPlace, setSelectedPlace] = useState(null);

  if (source === 'loading') {
    return (
      <>
        <p className="sr-only" role="status">
          Loading places
        </p>
        <div className="place-grid">
          {[1, 2, 3].map((position) => (
            <Skeleton key={position} />
          ))}
        </div>
      </>
    );
  }

  if (!places.length) {
    return (
      <EmptyState title="No places match these filters" action={emptyAction}>
        Try another feature or category to see more places.
      </EmptyState>
    );
  }

  return (
    <>
      <p className="sr-only" role="status">
        {places.length} places displayed
        {source === 'local' ? ' from the local demo collection' : ''}.
      </p>
      <div className="place-grid">
        {places.map((place) => (
          <PlaceCard
            key={place.id}
            place={place}
            selectedFeature={selectedFeature}
            onDetails={() => setSelectedPlace(place)}
          />
        ))}
      </div>
      {selectedPlace && (
        <Modal
          title={placeName(selectedPlace)}
          open
          onClose={() => setSelectedPlace(null)}
        >
          {selectedPlace.isDemoData && (
            <Badge tone="green">Fictional demo venue</Badge>
          )}
          <p className="place-address modal-address">
            <MapPin size={17} aria-hidden="true" />
            {placeAddress(selectedPlace)}
          </p>
          {selectedPlace.description && (
            <p className="modal-description">{selectedPlace.description}</p>
          )}
          <dl className="place-status-list">
            {featureOptions.map(({ value, label }) => (
              <div key={value}>
                <dt>{label}</dt>
                <dd>
                  <AccessibilityStatus
                    status={selectedPlace.accessibility?.[value]}
                  />
                </dd>
              </div>
            ))}
          </dl>
          <p className="modal-note">
            Accessibility details reflect community observations.
          </p>
        </Modal>
      )}
    </>
  );
}

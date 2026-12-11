import { useEffect, useRef, useState } from 'react';
import { icon } from 'leaflet';
import { MapContainer, Marker, useMapEvents } from 'react-leaflet';
import pinUrl from 'leaflet/dist/images/marker-icon.png';
import retinaPinUrl from 'leaflet/dist/images/marker-icon-2x.png';
import { MapPin } from 'lucide-react';
import { demoOrigin } from '../data/places.js';
import OpenStreetMapTiles from './OpenStreetMapTiles.jsx';
import Button from './ui/Button.jsx';
import '../styles/workflows.css';

const venuePin = icon({
  iconUrl: pinUrl,
  iconRetinaUrl: retinaPinUrl,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

function MapPoint({ lat, lng, onSelect }) {
  const map = useMapEvents({
    click(event) {
      onSelect?.(map.wrapLatLng(event.latlng));
    },
  });

  useEffect(() => {
    if (lat != null && lng != null && !map.getBounds().contains([lat, lng])) {
      map.setView([lat, lng], map.getZoom(), { animate: false });
    }
  }, [lat, lng, map]);

  return lat != null && lng != null ? (
    <Marker
      position={[lat, lng]}
      icon={venuePin}
      title="Venue location"
      alt="Venue location pin"
      interactive={false}
      keyboard={false}
    />
  ) : null;
}

export default function PlaceLocationMap({
  point,
  onSelect,
  disabled = false,
}) {
  const mapRef = useRef(null);
  const [tileError, setTileError] = useState(false);
  const origin = point ?? demoOrigin;

  function useMapCentre() {
    const map = mapRef.current;
    if (map) onSelect(map.wrapLatLng(map.getCenter()));
  }

  return (
    <div className="venue-map-frame">
      <MapContainer
        ref={mapRef}
        center={[origin.lat, origin.lng]}
        zoom={point ? 15 : 12}
        scrollWheelZoom={false}
        className="venue-map"
      >
        <OpenStreetMapTiles onTileError={() => setTileError(true)} />
        <MapPoint
          lat={point?.lat}
          lng={point?.lng}
          onSelect={disabled ? undefined : onSelect}
        />
      </MapContainer>
      {tileError && (
        <p className="venue-map-notice" role="status">
          Some map tiles could not load.
          {onSelect && ' You can enter the coordinates below.'}
        </p>
      )}
      {onSelect && (
        <Button variant="secondary" onClick={useMapCentre} disabled={disabled}>
          <MapPin size={17} aria-hidden="true" /> Use map centre
        </Button>
      )}
      {!onSelect && point && (
        <p className="venue-map-notice">
          Latitude {point.lat} · Longitude {point.lng}
        </p>
      )}
    </div>
  );
}

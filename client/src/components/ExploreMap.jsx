import { useEffect } from 'react';
import { divIcon } from 'leaflet';
import {
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import { placeName } from '../data/places.js';
import 'leaflet/dist/leaflet.css';

const tileUrl =
  import.meta.env.VITE_OSM_TILE_URL ||
  'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

function markerIcon(selected) {
  return divIcon({
    className: selected ? 'explore-pin explore-pin--selected' : 'explore-pin',
    html: '<span aria-hidden="true"></span>',
    iconSize: [32, 38],
    iconAnchor: [16, 37],
  });
}

const placePin = markerIcon(false);
const selectedPin = markerIcon(true);
const attribution =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

function placePosition(place, centerLng) {
  const [lng, lat] = place.location.coordinates;
  return [lat, lng + 360 * Math.round((centerLng - lng) / 360)];
}

function MapViewport({ center, onMove, selectedPlace }) {
  const map = useMap();
  useMapEvents({
    moveend() {
      const { lat, lng } = map.wrapLatLng(map.getCenter());
      onMove({ lat, lng });
    },
  });

  useEffect(() => {
    map.setView([center.lat, center.lng], map.getZoom(), { animate: false });
  }, [center, map]);

  useEffect(() => {
    const container = map.getContainer();
    const observer = new ResizeObserver(() => {
      if (container.clientWidth && container.clientHeight) {
        map.invalidateSize({ animate: false, debounceMoveend: true });
      }
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [map]);

  useEffect(() => {
    if (selectedPlace && map.getContainer().clientWidth) {
      map.panInside(placePosition(selectedPlace, center.lng), {
        animate: false,
      });
    }
  }, [center.lng, map, selectedPlace]);

  return null;
}

export default function ExploreMap({
  center,
  onMove,
  places,
  selectedPlace,
  onSelect,
  onTileError,
}) {
  return (
    <MapContainer
      center={[center.lat, center.lng]}
      zoom={12}
      scrollWheelZoom={false}
      className="explore-map"
    >
      <TileLayer
        url={tileUrl}
        maxZoom={19}
        attribution={attribution}
        eventHandlers={{ tileerror: onTileError }}
      />
      <MapViewport
        center={center}
        onMove={onMove}
        selectedPlace={selectedPlace}
      />
      {places.map((place) => (
        <Marker
          key={place.id}
          position={placePosition(place, center.lng)}
          title={placeName(place)}
          alt={placeName(place)}
          icon={selectedPlace?.id === place.id ? selectedPin : placePin}
          zIndexOffset={selectedPlace?.id === place.id ? 1000 : 0}
          eventHandlers={{
            click: () => onSelect(place.id),
            keydown({ originalEvent }) {
              if (originalEvent.key === 'Enter' || originalEvent.key === ' ') {
                originalEvent.preventDefault();
                onSelect(place.id);
              }
            },
          }}
        />
      ))}
    </MapContainer>
  );
}

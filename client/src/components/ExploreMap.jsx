import { useEffect } from 'react';
import { divIcon } from 'leaflet';
import { MapContainer, Marker, useMap, useMapEvents } from 'react-leaflet';
import { placeName } from '../data/places.js';
import OpenStreetMapTiles from './OpenStreetMapTiles.jsx';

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

function placePosition(place, centerLng) {
  const [lng, lat] = place.location.coordinates;
  return [lat, lng + 360 * Math.round((centerLng - lng) / 360)];
}

function MapViewport({ center, onMove, selectedPlace, places, fitResults }) {
  const map = useMap();
  useMapEvents({
    moveend() {
      const { lat, lng } = map.wrapLatLng(map.getCenter());
      onMove({ lat, lng });
    },
  });

  useEffect(() => {
    map.setView([center.lat, center.lng], center.zoom ?? map.getZoom(), {
      animate: false,
    });
  }, [center, map]);

  useEffect(() => {
    if (fitResults && places.length) {
      map.fitBounds(
        places.map((place) => placePosition(place, center.lng)),
        {
          animate: false,
          maxZoom: 13,
          padding: [28, 36],
        },
      );
    }
  }, [center.lng, fitResults, map, places]);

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
  fitResults,
}) {
  return (
    <MapContainer
      center={[center.lat, center.lng]}
      zoom={12}
      scrollWheelZoom={false}
      className="explore-map"
    >
      <OpenStreetMapTiles onTileError={onTileError} />
      <MapViewport
        center={center}
        onMove={onMove}
        selectedPlace={selectedPlace}
        places={places}
        fitResults={fitResults}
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

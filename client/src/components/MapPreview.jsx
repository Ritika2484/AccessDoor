import { ArrowUpRight, MapPin } from 'lucide-react';
import { MapContainer, TileLayer } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

const center = [12.9716, 77.5946];
const tileUrl =
  import.meta.env.VITE_OSM_TILE_URL ||
  'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

export default function MapPreview() {
  return (
    <section
      aria-labelledby="map-title"
      className="overflow-hidden rounded-3xl border border-stone-300 bg-white shadow-sm"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-4 sm:px-6">
        <MapPin aria-hidden="true" className="size-5 text-teal-800" />
        <h2 id="map-title" className="text-base font-semibold">
          Map preview
        </h2>
        <span className="text-sm text-stone-600">Bengaluru, India</span>
      </div>
      <MapContainer
        center={center}
        zoom={12}
        scrollWheelZoom={false}
        className="h-80 border-y border-stone-200 sm:h-96"
      >
        <TileLayer
          url={tileUrl}
          maxZoom={19}
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
      </MapContainer>
      <div className="px-5 py-4 sm:px-6">
        <a
          href="https://www.openstreetmap.org/#map=12/12.9716/77.5946"
          className="inline-flex min-h-6 items-center gap-1 rounded-sm text-sm font-semibold text-teal-800 underline decoration-teal-600 underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-800"
        >
          Open in OpenStreetMap{' '}
          <ArrowUpRight aria-hidden="true" className="size-4" />
        </a>
      </div>
    </section>
  );
}

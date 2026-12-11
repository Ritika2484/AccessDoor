import { TileLayer } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

const tileUrl =
  import.meta.env.VITE_OSM_TILE_URL ||
  'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const attribution =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export default function OpenStreetMapTiles({ onTileError }) {
  return (
    <TileLayer
      url={tileUrl}
      maxZoom={19}
      attribution={attribution}
      eventHandlers={{ tileerror: onTileError }}
    />
  );
}

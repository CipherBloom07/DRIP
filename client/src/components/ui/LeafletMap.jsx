import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import Badge from './Badge.jsx';

// Custom Pin generator using Leaflet divIcon with DRIP branding colors
function createPinIcon(status) {
  const colorMap = {
    'Functional': '#02502a', // Official DRIP Agricultural Green
    'Partially functional': '#d97706', // Amber warning
    'Non-functional': '#dc2626', // Rose error
  };
  const color = colorMap[status] || '#0d59a8';

  return L.divIcon({
    className: 'custom-leaflet-marker',
    html: `
      <div style="
        background-color: ${color};
        width: 22px;
        height: 22px;
        border-radius: 50%;
        border: 2px solid white;
        box-shadow: 0 2px 6px rgba(1, 39, 95, 0.35);
        display: flex;
        align-items: center;
        justify-content: center;
      ">
        <div style="background-color: white; width: 6px; height: 6px; border-radius: 50%;"></div>
      </div>
    `,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    popupAnchor: [0, -11],
  });
}

function MapUpdater({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    if (center && center[0] && center[1]) {
      map.setView(center, zoom || 7);
    }
  }, [center, zoom, map]);
  return null;
}

export default function LeafletMap({
  schemes = [],
  center = [-19.0154, 29.1549], // Zimbabwe coordinates
  zoom = 6,
  onSelectScheme,
  className = 'h-96',
}) {
  const validSchemes = schemes.filter(s => s.gpsLat && s.gpsLng && !isNaN(s.gpsLat) && !isNaN(s.gpsLng));

  return (
    <div className={`relative w-full rounded-xl overflow-hidden border border-slate-200 shadow-sm ${className}`}>
      <MapContainer
        center={validSchemes.length > 0 ? [validSchemes[0].gpsLat, validSchemes[0].gpsLng] : center}
        zoom={zoom}
        scrollWheelZoom={false}
        className="w-full h-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {validSchemes.map((scheme) => (
          <Marker
            key={scheme.id || scheme.name}
            position={[Number(scheme.gpsLat), Number(scheme.gpsLng)]}
            icon={createPinIcon(scheme.status)}
          >
            <Popup>
              <div className="p-3 max-w-xs">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <h4 className="font-bold text-sm text-slate-900 leading-tight">{scheme.name}</h4>
                  <Badge tone={scheme.status} size="sm">{scheme.status}</Badge>
                </div>
                <div className="text-xs text-slate-600 space-y-1 my-2">
                  <div className="flex justify-between">
                    <span className="text-slate-400">District:</span>
                    <span className="font-medium text-slate-700">{scheme.District?.name || scheme.districtName || '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Area:</span>
                    <span className="font-medium text-slate-700">{scheme.hectares ? `${scheme.hectares} ha` : '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Farmers:</span>
                    <span className="font-medium text-slate-700">{scheme.farmerCount || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Source:</span>
                    <span className="font-medium text-slate-700">{scheme.waterSource || '—'}</span>
                  </div>
                </div>
                {onSelectScheme && (
                  <button
                    type="button"
                    onClick={() => onSelectScheme(scheme)}
                    className="w-full mt-2 py-1 px-2.5 bg-[#01275f] hover:bg-[#07387c] text-white text-xs font-semibold rounded-md text-center transition-colors cursor-pointer"
                  >
                    View Scheme Details
                  </button>
                )}
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      {/* Map Legend Overlay */}
      <div className="absolute bottom-3 left-3 z-[1000] bg-white/95 backdrop-blur-sm border border-slate-200/80 rounded-lg p-2.5 shadow-md text-xs">
        <div className="font-bold text-slate-700 mb-1.5 uppercase tracking-wider text-[10px]">Scheme Status</div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#02502a] border border-white shadow-xs"></span>
            <span className="text-slate-600 font-medium">Functional</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 border border-white shadow-xs"></span>
            <span className="text-slate-600 font-medium">Partial</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 border border-white shadow-xs"></span>
            <span className="text-slate-600 font-medium">Non-functional</span>
          </div>
        </div>
      </div>
    </div>
  );
}

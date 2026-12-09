import React, { useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import { Airport } from '../types/flightOps';
import { formatCoordinateDms } from '../utils/aviationMath';

interface RouteMapViewProps {
  departure: Airport;
  destination: Airport;
  distanceNm: number;
  initialTrackDeg: number;
}

type MapStyleMode = 'terrain' | 'roadmap' | 'satellite';

interface GeodesicRouteOverlayProps {
  depLat: number;
  depLng: number;
  destLat: number;
  destLng: number;
}

const GeodesicRouteOverlay: React.FC<GeodesicRouteOverlayProps> = ({
  depLat,
  depLng,
  destLat,
  destLng,
}) => {
  const map = useMap();
  const polylineRef = useRef<google.maps.Polyline | null>(null);
  const haloLineRef = useRef<google.maps.Polyline | null>(null);

  useEffect(() => {
    if (!map || typeof google === 'undefined' || !google.maps) return;

    const path: google.maps.LatLngLiteral[] = [
      { lat: depLat, lng: depLng },
      { lat: destLat, lng: destLng },
    ];

    if (haloLineRef.current) {
      haloLineRef.current.setMap(null);
    }
    if (polylineRef.current) {
      polylineRef.current.setMap(null);
    }

    haloLineRef.current = new google.maps.Polyline({
      path,
      geodesic: true,
      strokeColor: '#FFFFFF',
      strokeOpacity: 0.75,
      strokeWeight: 6,
      map,
      zIndex: 1,
    });

    polylineRef.current = new google.maps.Polyline({
      path,
      geodesic: true,
      strokeColor: '#0B1F3A',
      strokeOpacity: 0.95,
      strokeWeight: 3,
      map,
      zIndex: 2,
    });

    const bounds = new google.maps.LatLngBounds();
    bounds.extend({ lat: depLat, lng: depLng });
    bounds.extend({ lat: destLat, lng: destLng });
    map.fitBounds(bounds, { top: 64, right: 64, bottom: 64, left: 64 });

    return () => {
      if (haloLineRef.current) {
        haloLineRef.current.setMap(null);
        haloLineRef.current = null;
      }
      if (polylineRef.current) {
        polylineRef.current.setMap(null);
        polylineRef.current = null;
      }
    };
  }, [map, depLat, depLng, destLat, destLng]);

  return null;
};

interface AirportMarkerProps {
  airport: Airport;
  role: 'Departure' | 'Destination';
  accentColor: string;
}

const AirportMarkerWithInfo: React.FC<AirportMarkerProps> = ({
  airport,
  role,
  accentColor,
}) => {
  const [infoOpen, setInfoOpen] = useState(false);
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: airport.lat, lng: airport.lng }}
        title={`${role}: ${airport.icao} — ${airport.name}`}
        onClick={() => setInfoOpen((prev) => !prev)}
      >
        <div
          className="flex flex-col items-center cursor-pointer"
          style={{ transform: 'translateY(-4px)' }}
        >
          <div
            className="px-2 py-1 rounded-md shadow-md border border-white text-white font-mono text-xs font-semibold tracking-wide whitespace-nowrap"
            style={{ backgroundColor: accentColor }}
          >
            {airport.icao}
          </div>
          <div
            className="w-2.5 h-2.5 rounded-full border-2 border-white shadow-sm mt-0.5"
            style={{ backgroundColor: accentColor }}
          />
        </div>
      </AdvancedMarker>

      {infoOpen && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={250}
          onCloseClick={() => setInfoOpen(false)}
        >
          <div className="p-1 text-slate-900">
            <div className="text-[11px] font-medium text-slate-500">
              {role} · {airport.icao} / {airport.iata}
            </div>
            <div className="mt-0.5 text-sm font-semibold text-[#0B1F3A] leading-snug">
              {airport.name}
            </div>
            <div className="mt-1 text-xs text-slate-600">
              {airport.city}, {airport.country}
            </div>
            <div className="mt-1.5 pt-1.5 border-t border-slate-200 font-mono text-[11px] text-slate-600 tabular-nums">
              {formatCoordinateDms(airport.lat, true)}{' '}
              {formatCoordinateDms(airport.lng, false)} · Elev{' '}
              {airport.elevationFt.toLocaleString('en-US')} ft
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

export const RouteMapView: React.FC<RouteMapViewProps> = ({
  departure,
  destination,
  distanceNm,
  initialTrackDeg,
}) => {
  const [mapTypeId, setMapTypeId] = useState<MapStyleMode>('terrain');
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  const midLat = (departure.lat + destination.lat) / 2;
  const midLng = (departure.lng + destination.lng) / 2;

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[#0B1F3A]">
            Interactive Great-Circle Route Map
          </h3>
          <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            {departure.icao} → {destination.icao} · {distanceNm} NM · Initial Track{' '}
            {String(initialTrackDeg).padStart(3, '0')}°T
          </p>
        </div>

        <div
          className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200"
          role="group"
          aria-label="Map layer type"
        >
          {(['terrain', 'roadmap', 'satellite'] as MapStyleMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setMapTypeId(mode)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mapTypeId === mode
                  ? 'bg-white text-[#0B1F3A] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {!apiKey ? (
        <div className="h-[420px] flex flex-col items-center justify-center p-6 text-center bg-[#F8FAFC]">
          <p className="text-sm font-semibold text-[#0B1F3A]">
            Google Maps API key not configured
          </p>
          <p className="mt-1 text-xs text-slate-600 max-w-md">
            Enable Google Maps Platform or configure VITE_GOOGLE_MAPS_API_KEY to view the interactive great-circle route map. All route distance and flight time calculations remain active.
          </p>
        </div>
      ) : (
        <div className="h-[420px] lg:h-[460px] w-full relative">
          <APIProvider apiKey={apiKey} libraries={['marker']} language="en" region="KE">
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={{ lat: midLat, lng: midLng }}
              defaultZoom={5}
              mapTypeId={mapTypeId}
              gestureHandling="greedy"
              streetViewControl={false}
              mapTypeControl={false}
              fullscreenControl={true}
              zoomControl={true}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              className="w-full h-full"
            >
              <GeodesicRouteOverlay
                depLat={departure.lat}
                depLng={departure.lng}
                destLat={destination.lat}
                destLng={destination.lng}
              />
              <AirportMarkerWithInfo
                airport={departure}
                role="Departure"
                accentColor="#0B1F3A"
              />
              <AirportMarkerWithInfo
                airport={destination}
                role="Destination"
                accentColor="#1D4ED8"
              />
            </GoogleMap>
          </APIProvider>
        </div>
      )}

      <div className="px-5 py-2.5 bg-[#F8FAFC] border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>Click an airport marker on the map to inspect coordinates and elevation.</span>
        <span className="font-mono tabular-nums">Geodesic great-circle track</span>
      </div>
    </div>
  );
};

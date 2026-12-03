import React from 'react';
import {
  bearingDegrees,
  compassDirectionIndo,
  formatTimestamp,
  haversineDistanceMeters,
} from '../lib/calculations';
import { locationSourceLabel } from '../lib/careLabels';
import type { LocationRecord } from '../types/fitlife';

interface SafeZoneRadarProps {
  centerLabel: string;
  centerLat: number;
  centerLon: number;
  radiusMeters: number;
  zoneActive?: boolean;
  locations: LocationRecord[];
  previewCoords?: { latitude: number; longitude: number } | null;
}

export const SafeZoneRadar: React.FC<SafeZoneRadarProps> = ({
  centerLabel,
  centerLat,
  centerLon,
  radiusMeters,
  zoneActive = true,
  locations,
  previewCoords = null,
}) => {
  const safeRadius = Math.max(20, radiusMeters || 250);
  const outerRingRadiusPx = 92;
  const safeZoneRadiusPx = 68;
  const halfZoneRadiusPx = 34;

  const projectPoint = (lat: number, lon: number) => {
    const dist = haversineDistanceMeters(centerLat, centerLon, lat, lon);
    const bearing = bearingDegrees(centerLat, centerLon, lat, lon);
    const maxRepresentableDist = safeRadius * (outerRingRadiusPx / safeZoneRadiusPx);
    const clampedRatio = Math.min(1.06, dist / Math.max(maxRepresentableDist, 1));
    const pxDist = clampedRatio * outerRingRadiusPx;
    const rad = ((bearing - 90) * Math.PI) / 180;
    return {
      dist,
      bearing,
      direction: compassDirectionIndo(bearing),
      x: 140 + Math.cos(rad) * pxDist,
      y: 140 + Math.sin(rad) * pxDist,
      inside: dist <= safeRadius,
    };
  };

  const recentPoints = locations.slice(0, 5).map((loc) => ({
    loc,
    ...projectPoint(loc.latitude, loc.longitude),
  }));

  const latestPoint = recentPoints[0] || null;
  const livePoint = previewCoords
    ? projectPoint(previewCoords.latitude, previewCoords.longitude)
    : null;

  return (
    <div className="space-y-4 w-full flex flex-col items-center">
      <svg
        viewBox="0 0 280 280"
        className="w-64 h-64 sm:w-72 sm:h-72"
        role="img"
        aria-label={`Visualisasi radar batas wilayah ${centerLabel}`}
      >
        {/* Outer reference boundary (~1.35x Safe Zone radius) */}
        <circle
          cx="140"
          cy="140"
          r={outerRingRadiusPx}
          fill="#F8FAFC"
          stroke="#CBD5E1"
          strokeDasharray="4 4"
        />
        {/* Active Safe Zone perimeter */}
        <circle
          cx="140"
          cy="140"
          r={safeZoneRadiusPx}
          fill={zoneActive ? '#D1FAE5' : '#F1F5F9'}
          fillOpacity={zoneActive ? 0.65 : 0.7}
          stroke={zoneActive ? '#10B981' : '#94A3B8'}
          strokeWidth="2"
        />
        {/* Inner 50% radius ring */}
        <circle
          cx="140"
          cy="140"
          r={halfZoneRadiusPx}
          fill="none"
          stroke={zoneActive ? '#10B981' : '#94A3B8'}
          strokeDasharray="2 3"
          opacity="0.55"
        />
        {/* Crosshairs */}
        <line x1="140" y1="36" x2="140" y2="244" stroke="#CBD5E1" strokeWidth="1" opacity="0.6" />
        <line x1="36" y1="140" x2="244" y2="140" stroke="#CBD5E1" strokeWidth="1" opacity="0.6" />

        {/* Cardinal directions */}
        <text x="140" y="22" textAnchor="middle" fontSize="11" fill="#475569" fontWeight="700">
          U
        </text>
        <text x="140" y="266" textAnchor="middle" fontSize="11" fill="#475569" fontWeight="700">
          S
        </text>
        <text x="18" y="144" textAnchor="middle" fontSize="11" fill="#475569" fontWeight="700">
          B
        </text>
        <text x="262" y="144" textAnchor="middle" fontSize="11" fill="#475569" fontWeight="700">
          T
        </text>

        {/* Distance label on Safe Zone ring */}
        <text
          x="140"
          y={140 - safeZoneRadiusPx - 5}
          textAnchor="middle"
          fontSize="10"
          fill="#064E3B"
          fontWeight="600"
        >
          {safeRadius} m
        </text>

        {/* Center Safe Zone Anchor */}
        <circle cx="140" cy="140" r="6" fill="#064E3B" />
        <circle cx="140" cy="140" r="10" fill="none" stroke="#064E3B" strokeWidth="1.2" opacity="0.4" />

        {/* Trail connecting recent check-ins */}
        {recentPoints.length > 1 && (
          <polyline
            fill="none"
            stroke="#64748B"
            strokeWidth="1.5"
            strokeDasharray="3 3"
            points={recentPoints
              .slice()
              .reverse()
              .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
              .join(' ')}
          />
        )}

        {/* Older historical check-in dots */}
        {recentPoints.slice(1).map((pt, idx) => (
          <circle
            key={pt.loc.id || idx}
            cx={pt.x}
            cy={pt.y}
            r="4.5"
            fill={pt.inside ? '#10B981' : '#EF4444'}
            opacity="0.45"
            stroke="#FFFFFF"
            strokeWidth="1.2"
          />
        ))}

        {/* Latest saved check-in vector and marker */}
        {latestPoint && (
          <g>
            <line
              x1="140"
              y1="140"
              x2={latestPoint.x}
              y2={latestPoint.y}
              stroke={latestPoint.inside ? '#064E3B' : '#DC2626'}
              strokeWidth="1.5"
              strokeDasharray="3 2"
            />
            <circle
              cx={latestPoint.x}
              cy={latestPoint.y}
              r="7.5"
              fill={latestPoint.inside ? '#10B981' : '#DC2626'}
              stroke="#FFFFFF"
              strokeWidth="2"
            />
          </g>
        )}

        {/* Live foreground GPS preview point (unsaved session watch) */}
        {livePoint && (
          <circle
            cx={livePoint.x}
            cy={livePoint.y}
            r="6"
            fill="#0284C7"
            stroke="#FFFFFF"
            strokeWidth="2"
          />
        )}
      </svg>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#064E3B]" />
          Pusat Zona
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" />
          Check-In Dalam Zona
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" />
          Di Luar Zona
        </span>
        {livePoint && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7]" />
            Posisi Sesi Aktif
          </span>
        )}
      </div>

      {/* Summary readout */}
      <div className="w-full rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5 text-center space-y-1">
        <p className="text-sm font-bold text-[#064E3B]">
          {centerLabel} · Radius <span className="font-mono-num">{safeRadius} m</span>{' '}
          {!zoneActive ? '(Nonaktif)' : ''}
        </p>
        <p className="text-xs text-slate-500 font-mono-num">
          Pusat: {centerLat.toFixed(5)}, {centerLon.toFixed(5)}
        </p>
        {latestPoint ? (
          <p className={`text-xs font-semibold pt-1 ${latestPoint.inside ? 'text-[#064E3B]' : 'text-red-700'}`}>
            Check-in terakhir: <span className="font-mono-num">{latestPoint.dist} m</span> ke{' '}
            {latestPoint.direction} (<span className="font-mono-num">{latestPoint.bearing}°</span>) ·{' '}
            {locationSourceLabel(latestPoint.loc.source)} · {formatTimestamp(latestPoint.loc.createdAt)}
          </p>
        ) : (
          <p className="text-xs text-slate-500 pt-1">
            Belum ada check-in lokasi tersimpan untuk dibandingkan dengan batas zona ini.
          </p>
        )}
        {livePoint && (
          <p className="text-xs font-semibold text-sky-800 pt-0.5">
            Pratinjau GPS sesi terbuka: <span className="font-mono-num">{livePoint.dist} m</span> ke{' '}
            {livePoint.direction} ({livePoint.inside ? 'dalam batas' : 'di luar batas'})
          </p>
        )}
      </div>
    </div>
  );
};

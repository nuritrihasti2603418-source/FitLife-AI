import React, { useState } from 'react';
import { BarChart3 } from 'lucide-react';

export interface ChartPoint {
  dateKey: string;
  label: string;
  steps: number;
  distanceKm: number;
  caloriesKcal: number;
  durationMinutes: number;
}

export type ChartMetric = 'steps' | 'distanceKm' | 'caloriesKcal' | 'durationMinutes';

const METRIC_META: Record<
  ChartMetric,
  { label: string; unit: string; shortMaxFallback: number }
> = {
  steps: { label: 'Langkah', unit: 'langkah', shortMaxFallback: 1000 },
  distanceKm: { label: 'Jarak', unit: 'km', shortMaxFallback: 2 },
  caloriesKcal: { label: 'Kalori', unit: 'kkal', shortMaxFallback: 100 },
  durationMinutes: { label: 'Durasi', unit: 'mnt', shortMaxFallback: 20 },
};

function formatMetricAxis(val: number, metric: ChartMetric): string {
  if (metric === 'distanceKm') {
    return val.toFixed(val < 10 ? 1 : 0);
  }
  if (val >= 1000) {
    return `${(val / 1000).toFixed(1)}k`;
  }
  return String(Math.round(val));
}

function formatMetricValue(val: number, metric: ChartMetric): string {
  if (metric === 'distanceKm') {
    return `${val.toFixed(2)} km`;
  }
  return `${Math.round(val).toLocaleString('id-ID')} ${METRIC_META[metric].unit}`;
}

export const ActivityChart: React.FC<{
  data: ChartPoint[];
  targetSteps: number;
  title?: string;
  metric?: ChartMetric;
  onMetricChange?: (metric: ChartMetric) => void;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
}> = ({
  data,
  targetSteps,
  title,
  metric = 'steps',
  onMetricChange,
  emptyActionLabel,
  onEmptyAction,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const hasAnyData = data.some((d) => d[metric] > 0);
  const meta = METRIC_META[metric];

  if (!hasAnyData) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        {title && <h3 className="text-base font-bold text-[#064E3B] mb-2">{title}</h3>}
        <div className="py-12 px-4 text-center rounded-xl bg-[#F8FAFC] border border-dashed border-slate-200">
          <BarChart3 className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="mt-3 text-sm font-semibold text-[#334155]">
            Belum ada catatan aktivitas pada periode ini
          </p>
          <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
            Grafik otomatis menampilkan data aktual setelah Anda menyimpan aktivitas manual, sesi jalan, atau impor Health Connect / Apple HealthKit.
          </p>
          {emptyActionLabel && onEmptyAction && (
            <button
              type="button"
              onClick={onEmptyAction}
              className="mt-4 inline-flex items-center justify-center rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#053f30] transition-colors min-h-[40px]"
            >
              {emptyActionLabel}
            </button>
          )}
        </div>
      </div>
    );
  }

  const values = data.map((d) => d[metric]);
  const nonZeroValues = values.filter((v) => v > 0);
  const avgVal =
    nonZeroValues.length > 0
      ? nonZeroValues.reduce((s, v) => s + v, 0) / nonZeroValues.length
      : 0;
  const referenceValue = metric === 'steps' ? targetSteps || 5000 : avgVal;
  const maxVal = Math.max(referenceValue, ...values, meta.shortMaxFallback);

  const width = 680;
  const height = 248;
  const padLeft = 48;
  const padRight = 16;
  const padTop = 26;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const barGap = data.length > 20 ? 3 : data.length > 10 ? 5 : 10;
  const barW = Math.max(6, Math.floor((plotW - barGap * (data.length - 1)) / data.length));
  const refY = padTop + plotH - (Math.min(referenceValue, maxVal) / maxVal) * plotH;

  const activePoint =
    hoveredIdx !== null ? data[hoveredIdx] : data[data.length - 1];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
        <div>
          {title && <h3 className="text-base font-bold text-[#064E3B]">{title}</h3>}
          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
            {metric === 'steps' ? (
              <>
                <span>
                  Target:{' '}
                  <strong className="font-mono-num text-[#064E3B]">
                    {targetSteps.toLocaleString('id-ID')}
                  </strong>{' '}
                  langkah
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block w-2.5 h-2.5 rounded-sm bg-[#064E3B]" />
                  Mencapai target
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block w-2.5 h-2.5 rounded-sm bg-[#10B981]" />
                  Progres harian
                </span>
              </>
            ) : (
              <>
                <span>
                  Rata-rata hari aktif:{' '}
                  <strong className="font-mono-num text-[#064E3B]">
                    {formatMetricValue(avgVal, metric)}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block w-2.5 h-2.5 rounded-sm bg-[#064E3B]" />
                  Di atas rata-rata
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block w-2.5 h-2.5 rounded-sm bg-[#10B981]" />
                  Capaian harian
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onMetricChange && (
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg" role="tablist" aria-label="Pilih metrik grafik">
              {(Object.keys(METRIC_META) as ChartMetric[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={metric === m}
                  onClick={() => onMetricChange(m)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[32px] ${
                    metric === m
                      ? 'bg-white text-[#064E3B] shadow-sm'
                      : 'text-slate-600 hover:text-[#064E3B]'
                  }`}
                >
                  {METRIC_META[m].label}
                </button>
              ))}
            </div>
          )}

          {activePoint && (
            <div className="rounded-lg bg-[#F8FAFC] border border-slate-200 px-3 py-1.5 text-xs text-[#334155] font-mono-num whitespace-nowrap">
              <span>{activePoint.dateKey}</span>
              <span className="mx-1.5 text-slate-300">·</span>
              <strong className="text-[#064E3B]">
                {formatMetricValue(activePoint[metric], metric)}
              </strong>
              {metric !== 'steps' && (
                <>
                  <span className="mx-1.5 text-slate-300">·</span>
                  <span>{activePoint.steps.toLocaleString('id-ID')} lkh</span>
                </>
              )}
              {metric === 'steps' && (
                <>
                  <span className="mx-1.5 text-slate-300">·</span>
                  <span>{activePoint.distanceKm.toFixed(2)} km</span>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[440px] h-auto"
          role="img"
          aria-label={title || 'Grafik perkembangan aktivitas'}
        >
          {[0, 0.5, 1].map((ratio) => {
            const y = padTop + plotH - ratio * plotH;
            const val = maxVal * ratio;
            return (
              <g key={ratio}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="10"
                  fill="#64748B"
                  className="font-mono-num"
                >
                  {formatMetricAxis(val, metric)}
                </text>
              </g>
            );
          })}

          {referenceValue > 0 && (
            <>
              <line
                x1={padLeft}
                y1={refY}
                x2={width - padRight}
                y2={refY}
                stroke="#064E3B"
                strokeDasharray="5 4"
                strokeWidth="1.25"
                opacity="0.55"
              />
              <text
                x={width - padRight}
                y={Math.max(12, refY - 5)}
                textAnchor="end"
                fontSize="9"
                fill="#064E3B"
                fontWeight="600"
              >
                {metric === 'steps' ? 'Target' : 'Rata-rata'}
              </text>
            </>
          )}

          {data.map((d, idx) => {
            const val = d[metric];
            const x = padLeft + idx * (barW + barGap);
            const barH = val > 0 ? Math.max(5, (val / maxVal) * plotH) : 3;
            const y = padTop + plotH - barH;
            const isHighlighted =
              metric === 'steps' ? val >= targetSteps : avgVal > 0 && val >= avgVal;
            const showLabel =
              data.length <= 10 ||
              (data.length <= 15 && idx % 2 === 0) ||
              idx % 5 === 0 ||
              idx === data.length - 1;
            const isHovered = hoveredIdx === idx;

            return (
              <g
                key={d.dateKey}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => setHoveredIdx(idx)}
                className="cursor-pointer"
              >
                <rect
                  x={x - 2}
                  y={padTop}
                  width={barW + 4}
                  height={plotH}
                  fill="transparent"
                />
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={barH}
                  rx={Math.min(5, barW / 2)}
                  fill={val === 0 ? '#E2E8F0' : isHighlighted ? '#064E3B' : '#10B981'}
                  opacity={hoveredIdx === null || isHovered ? 0.95 : 0.45}
                />
                {showLabel && (
                  <text
                    x={x + barW / 2}
                    y={height - 10}
                    textAnchor="middle"
                    fontSize="10"
                    fill={isHovered ? '#064E3B' : '#64748B'}
                    fontWeight={isHovered ? '700' : '400'}
                    className="font-mono-num"
                  >
                    {d.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

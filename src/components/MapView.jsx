import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet';
import { Building2, Clock, Layers, MapPin } from 'lucide-react';
import {
  CATEGORY_CONFIG,
  HYDERABAD_CENTER,
  SEVERITY_STYLES,
  STATUS_STYLES,
  formatRelativeTime,
  getCategoryConfig,
  getFallbackSvgDataUrl,
} from '../data/mockReports';

function FocusController({ focusedReport, markerRefs }) {
  const map = useMap();

  useEffect(() => {
    if (!focusedReport) return;
    map.flyTo(focusedReport.coords, 14, { duration: 0.75 });
    const timer = setTimeout(() => {
      const marker = markerRefs.current[focusedReport.id];
      if (marker) {
        marker.openPopup();
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [focusedReport, map, markerRefs]);

  return null;
}

export default function MapView({ reports, focusedReportId, onClearFocus }) {
  const [activeCategory, setActiveCategory] = useState('All');
  const markerRefs = useRef({});

  const visibleReports = useMemo(() => {
    if (activeCategory === 'All') return reports;
    return reports.filter((r) => getCategoryConfig(r.category).label === activeCategory);
  }, [reports, activeCategory]);

  const focusedReport = useMemo(
    () => reports.find((r) => r.id === focusedReportId) || null,
    [reports, focusedReportId]
  );

  const categoryCounts = useMemo(() => {
    const counts = {};
    for (const key of Object.keys(CATEGORY_CONFIG)) {
      counts[key] = reports.filter((r) => getCategoryConfig(r.category).label === key).length;
    }
    return counts;
  }, [reports]);

  return (
    <section className="animate-fade-up flex flex-col">
      {/* Compact Header Strip */}
      <div className="border-b border-[#E5E7EB] bg-white/80">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#047857]">
              <MapPin className="h-4 w-4" strokeWidth={1.85} />
            </span>
            <div>
              <h1 className="font-display text-lg font-bold tracking-tight text-[#0F172A] sm:text-xl">
                Hyderabad Civic Map
              </h1>
              <p className="text-xs text-[#64748B]">
                {visibleReports.length} active pins across Greater Hyderabad · Click any marker for issue details
              </p>
            </div>
          </div>

          {/* Quick category filter pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setActiveCategory('All');
                onClearFocus?.();
              }}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                activeCategory === 'All'
                  ? 'bg-[#0F172A] text-white'
                  : 'border border-[#E5E7EB] bg-white text-[#475569] hover:bg-[#F8FAFC]'
              }`}
            >
              All ({reports.length})
            </button>
            {Object.values(CATEGORY_CONFIG).map((cfg) => {
              const selected = activeCategory === cfg.label;
              return (
                <button
                  key={cfg.label}
                  type="button"
                  onClick={() => {
                    setActiveCategory(selected ? 'All' : cfg.label);
                    onClearFocus?.();
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                    selected
                      ? 'bg-[#0F172A] text-white'
                      : 'border border-[#E5E7EB] bg-white text-[#475569] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: cfg.color }}
                  />
                  <span>{cfg.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Fixed-height Map Container (600px) */}
      <div className="relative z-0 h-[600px] w-full">
        <MapContainer
          center={HYDERABAD_CENTER}
          zoom={11}
          scrollWheelZoom
          style={{ height: '600px', width: '100%' }}
          className="z-0"
        >
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxZoom={19}
          />

          <FocusController
            focusedReport={focusedReport}
            markerRefs={markerRefs}
          />

          {visibleReports.map((report) => {
            const cfg = getCategoryConfig(report.category);
            const sev = SEVERITY_STYLES[report.severity] || SEVERITY_STYLES.Medium;
            const stat = STATUS_STYLES[report.status] || STATUS_STYLES.Pending;
            const isFocused = report.id === focusedReportId;

            return (
              <CircleMarker
                key={report.id}
                center={report.coords}
                radius={isFocused ? 11 : 8}
                pathOptions={{
                  color: '#FFFFFF',
                  weight: isFocused ? 3 : 2.5,
                  fillColor: cfg.color,
                  fillOpacity: 0.95,
                }}
                ref={(ref) => {
                  if (ref) markerRefs.current[report.id] = ref;
                }}
              >
                <Popup className="fmh-leaflet-popup" maxWidth={290}>
                  <div className="overflow-hidden bg-white">
                    <div className="relative h-32 w-full bg-[#F1F5F9]">
                      <img
                        src={report.thumbnail}
                        alt={report.category}
                        onError={(e) => {
                          e.currentTarget.src = getFallbackSvgDataUrl(report.category);
                        }}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute top-2.5 left-2.5 rounded-full bg-[#0F172A]/80 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-white backdrop-blur-xs">
                        {report.id}
                      </span>
                    </div>

                    <div className="space-y-2.5 p-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${cfg.bgClass} ${cfg.textClass} ${cfg.borderClass}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${cfg.dotClass}`} />
                          {report.category}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${sev.bg} ${sev.text} ${sev.border}`}
                        >
                          {report.severity}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${stat.bg} ${stat.text} ${stat.border}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${stat.dot}`} />
                          {report.status}
                        </span>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-[#0F172A]">
                          {report.location}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                          {report.description}
                        </p>
                      </div>

                      <div className="flex items-center justify-between border-t border-[#F1F5F9] pt-2.5 text-[11px] text-[#64748B]">
                        <span className="inline-flex items-center gap-1 font-medium text-[#334155]">
                          <Building2 className="h-3 w-3 text-[#047857]" strokeWidth={1.8} />
                          {report.department}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" strokeWidth={1.8} />
                          {formatRelativeTime(report.createdAt)}
                        </span>
                      </div>
                    </div>
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>

        {/* Small Floating Legend */}
        <div className="pointer-events-auto absolute bottom-4 left-3 z-10 w-48 rounded-2xl border border-[#E5E7EB] bg-white/95 p-3 shadow-[0_8px_24px_rgba(15,23,42,0.08)] backdrop-blur-md sm:bottom-5 sm:left-6 sm:w-56 sm:p-4">
          <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-2">
            <div className="flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5 text-[#047857]" strokeWidth={1.85} />
              <span className="text-xs font-semibold text-[#0F172A]">
                Issue Legend
              </span>
            </div>
            <span className="text-[11px] font-medium text-[#64748B]">
              OpenStreetMap
            </span>
          </div>

          <div className="mt-2.5 space-y-2">
            {Object.values(CATEGORY_CONFIG).map((cfg) => (
              <button
                key={cfg.label}
                type="button"
                onClick={() =>
                  setActiveCategory(activeCategory === cfg.label ? 'All' : cfg.label)
                }
                className={`flex w-full items-center justify-between rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-[#FAFAF7] ${
                  activeCategory !== 'All' && activeCategory !== cfg.label
                    ? 'opacity-45'
                    : ''
                }`}
              >
                <span className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-white shadow-xs"
                    style={{ backgroundColor: cfg.color }}
                  />
                  <span className="text-xs font-medium text-[#334155]">
                    {cfg.label}
                  </span>
                </span>
                <span className="font-mono text-[11px] font-semibold text-[#64748B]">
                  {categoryCounts[cfg.label] || 0}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

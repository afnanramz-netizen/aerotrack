'use client';

import { useEffect, useRef, useState } from 'react';

import type { Preferences } from '@/lib/preferences';
import { updatePreferences } from '@/lib/preferences-store';

import { IconButton } from '../ui/Button';
import { SegmentedControl, Switch } from '../ui/controls';
import { LayersIcon } from '../ui/icons';

export type MapViewMode = 'map' | 'list';

interface MapToolbarProps {
  view: MapViewMode;
  onViewChange: (view: MapViewMode) => void;
  /** False when no Mapbox token is configured: only the list is available. */
  mapAvailable: boolean;
  preferences: Preferences;
  showAirports: boolean;
  onShowAirportsChange: (show: boolean) => void;
}

/** Map/list switch and the layer options, floating over the map. */
export function MapToolbar({
  view,
  onViewChange,
  mapAvailable,
  preferences,
  showAirports,
  onShowAirportsChange,
}: MapToolbarProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative flex items-start gap-2">
      <div className="glass flex items-center gap-1 rounded-lg p-1">
        {mapAvailable ? (
          <SegmentedControl<MapViewMode>
            label="View"
            size="sm"
            value={view}
            onChange={onViewChange}
            options={[
              { value: 'map', label: 'Map' },
              { value: 'list', label: 'List' },
            ]}
            className="border-0 bg-transparent"
          />
        ) : null}
        <IconButton
          label="Map layers and display options"
          active={open}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className="h-8 w-8"
        >
          <LayersIcon size={18} />
        </IconButton>
      </div>

      {open ? (
        <div
          role="dialog"
          aria-label="Map layers and display options"
          className="glass absolute top-12 left-0 z-20 w-72 animate-rise space-y-3.5 rounded-lg p-4 shadow-xl"
        >
          <Switch
            label="Callsign labels"
            description="Shown when zoomed in."
            checked={preferences.showLabels}
            onChange={(showLabels) => updatePreferences({ showLabels })}
          />
          <Switch
            label="Aircraft on the ground"
            checked={preferences.showGroundTraffic}
            onChange={(showGroundTraffic) => updatePreferences({ showGroundTraffic })}
          />
          <Switch
            label="Colour by altitude"
            description="Lighter blue is higher."
            checked={preferences.colorMode === 'altitude'}
            onChange={(on) => updatePreferences({ colorMode: on ? 'altitude' : 'uniform' })}
          />
          <Switch label="Major airports" checked={showAirports} onChange={onShowAirportsChange} />
          <Switch
            label="Smooth motion"
            description="Estimate positions between updates from reported speed and track."
            checked={preferences.smoothMotion}
            onChange={(smoothMotion) => updatePreferences({ smoothMotion })}
          />
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm text-ink">Projection</span>
            <SegmentedControl
              label="Map projection"
              size="sm"
              value={preferences.projection}
              onChange={(projection) => updatePreferences({ projection })}
              options={[
                { value: 'globe', label: 'Globe' },
                { value: 'mercator', label: 'Flat' },
              ]}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

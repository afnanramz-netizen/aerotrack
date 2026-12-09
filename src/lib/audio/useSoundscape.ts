'use client';

import { useEffect, useSyncExternalStore } from 'react';

import { playChime, setAmbientEnabled } from './engine';
import { getServerSoundEnabledSnapshot, getSoundEnabledSnapshot, setSoundEnabled, subscribeSoundEnabled } from './sound-store';

export interface UseSoundscapeResult {
  enabled: boolean;
  toggle: () => void;
}

export function useSoundscape(): UseSoundscapeResult {
  const enabled = useSyncExternalStore(subscribeSoundEnabled, getSoundEnabledSnapshot, getServerSoundEnabledSnapshot);

  useEffect(() => {
    setAmbientEnabled(enabled);
  }, [enabled]);

  return {
    enabled,
    toggle: () => {
      const next = !enabled;
      setSoundEnabled(next);
      if (next) playChime();
    },
  };
}

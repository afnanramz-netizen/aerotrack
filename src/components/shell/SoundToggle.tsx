'use client';

import { useLocale } from '@/lib/i18n/useLocale';
import { useSoundscape } from '@/lib/audio/useSoundscape';

import { IconButton } from '../ui/Button';
import { SpeakerIcon, SpeakerMuteIcon } from '../ui/icons';

/** Toggles the synthesised ambient cockpit pad. Off by default; never plays without this click. */
export function SoundToggle({ className }: { className?: string }) {
  const { t } = useLocale();
  const { enabled, toggle } = useSoundscape();
  return (
    <IconButton
      label={enabled ? t('sound.disable') : t('sound.enable')}
      active={enabled}
      className={className}
      onClick={toggle}
    >
      {enabled ? <SpeakerIcon size={18} /> : <SpeakerMuteIcon size={18} />}
    </IconButton>
  );
}

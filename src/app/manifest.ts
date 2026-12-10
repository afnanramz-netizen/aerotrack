import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'ARCTIC GLASS: live flight tracking',
    short_name: 'ARCTIC GLASS',
    description:
      'Track aircraft live on an interactive world map. Altitude, speed, heading and position from the OpenSky Network.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0b1420',
    theme_color: '#0b1420',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}

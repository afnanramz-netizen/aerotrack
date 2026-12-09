import type { ReactNode } from 'react';

/**
 * Deliberately thin: no <AppShell>, no TopBar/nav, no Supabase session
 * dependency. The root layout (src/app/layout.tsx) still supplies
 * <html>/<body> and fonts; this just passes children through so the embed
 * page carries none of the main app's chrome.
 */
export default function EmbedLayout({ children }: { children: ReactNode }) {
  return <div className="h-full w-full">{children}</div>;
}

import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Admin',
  robots: { index: false, follow: false },
};

/** Standalone shell for the admin panel: a separate auth domain from the rest of the app, so no AppShell/nav here. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-dvh bg-night-900">{children}</div>;
}

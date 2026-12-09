import type { Metadata } from 'next';

import { SavedView } from '@/components/saved/SavedView';

export const metadata: Metadata = {
  title: 'Saved flights',
};

// Signed-out visitors are redirected to /login by src/proxy.ts.
export default function SavedPage() {
  return <SavedView />;
}

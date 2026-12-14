import type { ReactNode } from 'react';

type Props = { children: ReactNode };

export default function PowerGridSidebar({ children }: Props) {
  return (
    <aside className="inspector-panel power-grid-inspector" aria-label="Power feeder learning panel">
      {children}
    </aside>
  );
}

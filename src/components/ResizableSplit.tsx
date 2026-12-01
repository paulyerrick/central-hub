import React, { useCallback, useRef } from 'react';
import type { PaneId } from '../types/hub';

interface ResizableSplitProps {
  panes: PaneId[];
  sizes: Record<PaneId, number>;
  onResize: (sizes: Record<PaneId, number>) => void;
  renderPane: (pane: PaneId) => React.ReactNode;
}

export function ResizableSplit({
  panes,
  sizes,
  onResize,
  renderPane,
}: ResizableSplitProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const startDrag = useCallback(
    (leftPane: PaneId, rightPane: PaneId, e: React.MouseEvent) => {
      e.preventDefault();
      const container = containerRef.current;
      if (!container) return;

      const totalWidth = container.getBoundingClientRect().width;
      const startX = e.clientX;
      const totalVisibleWeight = panes.reduce(
        (sum, id) => sum + (sizes[id] || 33),
        0,
      );
      const startLeft = sizes[leftPane] || 33;
      const startRight = sizes[rightPane] || 33;
      const combined = startLeft + startRight;
      const minWeight = Math.max(14, totalVisibleWeight * 0.16);

      // Disable pointer events on webviews during drag so mousemove never gets trapped
      const webviews = Array.from(document.querySelectorAll('webview'));
      for (const wv of webviews) {
        (wv as HTMLElement).style.pointerEvents = 'none';
      }

      const onMove = (moveEvent: MouseEvent) => {
        const dx = moveEvent.clientX - startX;
        const deltaWeight = (dx / totalWidth) * totalVisibleWeight;
        let nextLeft = startLeft + deltaWeight;
        let nextRight = combined - nextLeft;
        if (nextLeft < minWeight) {
          nextLeft = minWeight;
          nextRight = combined - minWeight;
        } else if (nextRight < minWeight) {
          nextRight = minWeight;
          nextLeft = combined - minWeight;
        }
        onResize({
          ...sizes,
          [leftPane]: Math.round(nextLeft * 10) / 10,
          [rightPane]: Math.round(nextRight * 10) / 10,
        });
      };

      const onUp = () => {
        for (const wv of webviews) {
          (wv as HTMLElement).style.pointerEvents = '';
        }
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    },
    [panes, sizes, onResize],
  );

  if (panes.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-zinc-500">
        Enable at least one pane from the top bar.
      </div>
    );
  }

  return (
    <div ref={containerRef} className="flex min-h-0 flex-1 overflow-hidden">
      {panes.map((paneId, idx) => {
        const weight = sizes[paneId] || 33;
        return (
          <React.Fragment key={paneId}>
            <section
              style={{ flex: `${weight} 1 0%` }}
              className="flex min-h-0 min-w-0 flex-col overflow-hidden bg-white dark:bg-zinc-950"
            >
              {renderPane(paneId)}
            </section>
            {idx < panes.length - 1 && (
              <div
                role="separator"
                aria-orientation="vertical"
                onMouseDown={e => startDrag(paneId, panes[idx + 1], e)}
                className="group relative z-10 w-1.5 shrink-0 cursor-col-resize bg-zinc-200/80 transition-colors hover:bg-blue-500/70 dark:bg-zinc-800/90 dark:hover:bg-blue-500/70"
                title="Drag to resize panes"
              >
                <div className="absolute inset-y-0 -left-1 -right-1" />
              </div>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

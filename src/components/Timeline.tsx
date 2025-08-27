'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';

type Props = {
  duration: number;
  currentTime: number;
  onSeek: (t: number) => void;
  useRange: boolean;
  tIn: number | null;
  tOut: number | null;
  onSetIn: (t: number | null) => void;
  onSetOut: (t: number | null) => void;
};

export default function Timeline({
  duration,
  currentTime,
  onSeek,
  useRange,
  tIn,
  tOut,
  onSetIn,
  onSetOut,
}: Props) {
  const barRef = useRef<HTMLDivElement | null>(null);
  const [drag, setDrag] = useState<null | { type: 'seek' | 'in' | 'out' }>(null);

  const pct = (t: number) => (duration > 0 ? Math.min(100, Math.max(0, (t / duration) * 100)) : 0);

  const posToTime = (clientX: number) => {
    const el = barRef.current;
    if (!el || duration <= 0) return 0;
    const rect = el.getBoundingClientRect();
    const x = Math.min(rect.right, Math.max(rect.left, clientX));
    const rel = (x - rect.left) / rect.width;
    return Math.min(duration, Math.max(0, rel * duration));
  };

  useEffect(() => {
    if (!drag) return;
    const onMove = (e: PointerEvent) => {
      const t = posToTime(e.clientX);
      if (drag.type === 'seek') onSeek(t);
      if (drag.type === 'in') {
        const newIn = Math.min(tOut ?? duration, t);
        onSetIn(newIn);
      }
      if (drag.type === 'out') {
        const newOut = Math.max(tIn ?? 0, t);
        onSetOut(newOut);
      }
    };
    const onUp = () => setDrag(null);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp, { once: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [drag, duration, onSeek, onSetIn, onSetOut, tIn, tOut]);

  const inPct = useMemo(() => (tIn != null ? pct(tIn) : 0), [tIn, duration]);
  const outPct = useMemo(() => (tOut != null ? pct(tOut) : 0), [tOut, duration]);
  const curPct = useMemo(() => pct(currentTime), [currentTime, duration]);

  const canInteract = duration > 0;

  return (
    <div className="space-y-2">
      <div
        ref={barRef}
        role="slider"
        aria-valuemin={0}
        aria-valuemax={duration || 0}
        aria-valuenow={currentTime}
        tabIndex={0}
        onPointerDown={(e) => {
          if (!canInteract) return;
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          setDrag({ type: 'seek' });
          onSeek(posToTime(e.clientX));
        }}
        className={`relative h-8 md:h-10 rounded bg-black/10 dark:bg-white/10 ${
          canInteract ? 'cursor-pointer' : 'opacity-50'
        }`}
      >
        {/* Selection range */}
        {useRange && tIn != null && tOut != null && tOut >= tIn && (
          <div
            className="absolute top-0 bottom-0 bg-blue-400/30 dark:bg-blue-500/30"
            style={{ left: `${inPct}%`, width: `${Math.max(0, outPct - inPct)}%` }}
          />
        )}
        {/* Current time marker */}
        <div
          className="absolute top-0 bottom-0 w-[2px] bg-foreground"
          style={{ left: `${curPct}%` }}
        />
        {/* In/Out handles */}
        {useRange && (
          <>
            <Handle
              hidden={tIn == null}
              leftPct={inPct}
              label="In"
              onPointerDown={() => setDrag({ type: 'in' })}
            />
            <Handle
              hidden={tOut == null}
              leftPct={outPct}
              label="Out"
              onPointerDown={() => setDrag({ type: 'out' })}
            />
          </>
        )}
      </div>
      <div className="flex items-center justify-between text-xs opacity-70">
        <span>0:00</span>
        <span>{formatDuration(duration)}</span>
      </div>
    </div>
  );
}

function Handle({ hidden, leftPct, onPointerDown, label }: { hidden?: boolean; leftPct: number; onPointerDown: () => void; label: string }) {
  if (hidden) return null;
  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={(e) => {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        onPointerDown();
      }}
      className="absolute top-0 bottom-0 -translate-x-1/2 w-3 md:w-3.5 bg-blue-500 rounded opacity-90 hover:opacity-100"
      style={{ left: `${leftPct}%` }}
    />
  );
}

function formatDuration(d: number) {
  if (!d || !isFinite(d) || d <= 0) return '0:00';
  const h = Math.floor(d / 3600);
  const m = Math.floor((d % 3600) / 60);
  const s = Math.floor(d % 60)
    .toString()
    .padStart(2, '0');
  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s}`;
  return `${m}:${s}`;
}


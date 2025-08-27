'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Timeline from '@/components/Timeline';

type Annotation = {
  id: string;
  videoId: string;
  tStart: number;
  tEnd?: number;
  text: string;
  createdAt: string;
};

declare global {
  interface Window {
    onYouTubeIframeAPIReady?: () => void;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    YT?: any;
  }
}

function extractYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  // If plain ID-like (11 chars base64-ish), accept
  if (/^[a-zA-Z0-9_-]{8,15}$/.test(trimmed) && !trimmed.includes('http')) return trimmed;
  try {
    const url = new URL(trimmed);
    if (url.hostname.includes('youtu.be')) {
      return url.pathname.split('/').filter(Boolean)[0] ?? null;
    }
    if (url.hostname.includes('youtube.com')) {
      if (url.pathname.startsWith('/watch')) return url.searchParams.get('v');
      if (url.pathname.startsWith('/embed/')) return url.pathname.split('/')[2] ?? null;
      // shorts
      if (url.pathname.startsWith('/shorts/')) return url.pathname.split('/')[2] ?? null;
    }
    return null;
  } catch {
    return null;
  }
}

function loadYouTubeIframeAPI(): Promise<void> {
  const w = window as Window & typeof globalThis;
  if (w.YT && w.YT.Player) return Promise.resolve();
  return new Promise((resolve) => {
    // @ts-expect-error internal cache
    if ((w as any)._ytApiPromise) return (w as any)._ytApiPromise.then(() => resolve());
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    document.head.appendChild(script);
    // @ts-expect-error internal cache
    (w as any)._ytApiPromise = new Promise<void>((res) => {
      w.onYouTubeIframeAPIReady = () => res();
    });
    // @ts-expect-error internal cache
    (w as any)._ytApiPromise.then(() => resolve());
  });
}

function formatTime(t: number): string {
  if (!isFinite(t) || t < 0) return '0:00.0';
  const minutes = Math.floor(t / 60);
  const seconds = t - minutes * 60;
  return `${minutes}:${seconds.toFixed(1).padStart(4, '0')}`; // e.g., 1:05.3
}

export default function AnnotateV2Page() {
  const [inputValue, setInputValue] = useState('');
  const [videoId, setVideoId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const playerHostRef = useRef<HTMLDivElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const playerRef = useRef<any>(null);

  const [playerReady, setPlayerReady] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // Range controls
  const [useRange, setUseRange] = useState(false);
  const [tIn, setTIn] = useState<number | null>(null);
  const [tOut, setTOut] = useState<number | null>(null);
  const [text, setText] = useState('');

  const [annotations, setAnnotations] = useState<Annotation[]>([]);

  const handleLoad = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const id = extractYouTubeId(inputValue);
      if (!id) {
        setError('Enter a valid YouTube URL or video ID');
        return;
      }
      setError(null);
      setVideoId(id);
    },
    [inputValue]
  );

  // Initialize / reinitialize player when videoId changes
  useEffect(() => {
    let canceled = false;
    if (!videoId) return;
    setPlayerReady(false);
    loadYouTubeIframeAPI().then(() => {
      if (canceled) return;
      const host = playerHostRef.current;
      if (!host) return;
      const el = document.createElement('div');
      el.id = `yt-player-${Math.random().toString(36).slice(2)}`;
      host.innerHTML = '';
      host.appendChild(el);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-call
      const p = new (window as any).YT.Player(el.id, {
        videoId,
        width: '100%',
        height: '100%',
        playerVars: {
          enablejsapi: 1,
          origin: typeof window !== 'undefined' ? window.location.origin : undefined,
          playsinline: 1,
          modestbranding: 1,
          rel: 0,
        },
        events: {
          onReady: () => setPlayerReady(true),
        },
      });
      playerRef.current = p;
    });
    return () => {
      canceled = true;
      try {
        playerRef.current?.destroy?.();
      } catch {}
    };
  }, [videoId]);

  // Track current time
  useEffect(() => {
    if (!playerReady) return;
    let raf = 0;
    const tick = () => {
      try {
        const t = playerRef.current?.getCurrentTime?.() ?? 0;
        setCurrentTime(t);
        const d = playerRef.current?.getDuration?.() ?? 0;
        if (d && d !== duration) setDuration(d);
      } catch {}
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playerReady, duration]);

  const setInFromNow = () => setTIn(currentTime);
  const setOutFromNow = () => setTOut(currentTime);
  const seekTo = (t: number | null) => {
    if (t == null) return;
    try {
      playerRef.current?.seekTo?.(t, true);
    } catch {}
  };

  // Manual timecode input (e.g., 1:23.45 or 83.45)
  const [tcInput, setTcInput] = useState("");
  const parseTimecode = (s: string): number | null => {
    const str = s.trim();
    if (!str) return null;
    if (str.includes(':')) {
      const parts = str.split(':').map((p) => p.trim());
      if (parts.some((p) => p === '' || isNaN(Number(p)))) return null;
      const nums = parts.map(Number);
      let seconds = 0;
      if (nums.length === 3) {
        const [h, m, sec] = nums;
        seconds = h * 3600 + m * 60 + sec;
      } else if (nums.length === 2) {
        const [m, sec] = nums;
        seconds = m * 60 + sec;
      } else if (nums.length === 1) {
        seconds = nums[0];
      } else return null;
      return isFinite(seconds) ? seconds : null;
    }
    const num = Number(str);
    return isFinite(num) ? num : null;
  };
  const handleSeekFromInput = () => {
    const t = parseTimecode(tcInput);
    if (t == null) return;
    seekTo(t);
  };

  const canCreate = useMemo(() => {
    if (!videoId) return false;
    if (!text.trim()) return false;
    if (!useRange) return true; // moment annotation
    return tIn != null && tOut != null && tOut >= tIn;
  }, [videoId, text, useRange, tIn, tOut]);

  const handleAdd = () => {
    if (!videoId) return;
    if (!text.trim()) return;
    const now = new Date().toISOString();
    const id = `${videoId}-${Date.now().toString(36)}`;
    if (!useRange) {
      const ann: Annotation = {
        id,
        videoId,
        tStart: currentTime,
        text: text.trim(),
        createdAt: now,
      };
      setAnnotations((prev) => [ann, ...prev]);
      setText('');
      return;
    }
    if (tIn == null || tOut == null || tOut < tIn) return;
    const ann: Annotation = {
      id,
      videoId,
      tStart: tIn,
      tEnd: tOut,
      text: text.trim(),
      createdAt: now,
    };
    setAnnotations((prev) => [ann, ...prev]);
    setText('');
  };

  return (
    <main className="container mx-auto p-6 space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Annotate YouTube — v2</h1>
        <p className="text-sm text-gray-600 dark:text-gray-300">
          Paste a YouTube URL or video ID, load the player, then add annotations at a moment or as a range.
        </p>
      </header>

      <form onSubmit={handleLoad} className="flex gap-2 items-center">
        <input
          type="text"
          placeholder="https://www.youtube.com/watch?v=... or ID"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          className="flex-1 border rounded px-3 py-2 bg-transparent"
        />
        <button type="submit" className="border rounded px-4 py-2 bg-foreground text-background">
          Load
        </button>
      </form>
      {error && <p className="text-red-600 text-sm">{error}</p>}

      {videoId && (
        <section className="space-y-4">
          <div className="relative w-full aspect-video bg-black" ref={playerHostRef} />
          <Timeline
            duration={duration}
            currentTime={currentTime}
            onSeek={(t) => seekTo(t)}
            useRange={useRange}
            tIn={tIn}
            tOut={tOut}
            onSetIn={(t) => setTIn(t)}
            onSetOut={(t) => setTOut(t)}
          />
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="opacity-80">Current:</span>
            <code className="px-2 py-1 bg-black/5 dark:bg-white/10 rounded">{formatTime(currentTime)}</code>
            <button className="border rounded px-2 py-1" onClick={() => seekTo(currentTime)}>
              Seek to current
            </button>
            <span className="ml-4 opacity-80">Go to:</span>
            <input
              type="text"
              inputMode="numeric"
              placeholder="1:23.45 or 83.45"
              className="border rounded px-2 py-1 w-[140px] bg-transparent"
              value={tcInput}
              onChange={(e) => setTcInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSeekFromInput();
                }
              }}
            />
            <button className="border rounded px-2 py-1" onClick={handleSeekFromInput}>
              Seek
            </button>
            <span className="ml-4 opacity-80">Range mode:</span>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={useRange} onChange={(e) => setUseRange(e.target.checked)} />
              Use In/Out
            </label>
            {useRange && (
              <>
                <span className="ml-4">In:</span>
                <code className="px-2 py-1 bg-black/5 dark:bg-white/10 rounded">{tIn != null ? formatTime(tIn) : '—'}</code>
                <button className="border rounded px-2 py-1" onClick={setInFromNow} type="button">
                  Set In = current
                </button>
                <button className="border rounded px-2 py-1" onClick={() => seekTo(tIn)} type="button">
                  Jump to In
                </button>
                <span className="ml-2">Out:</span>
                <code className="px-2 py-1 bg-black/5 dark:bg-white/10 rounded">{tOut != null ? formatTime(tOut) : '—'}</code>
                <button className="border rounded px-2 py-1" onClick={setOutFromNow} type="button">
                  Set Out = current
                </button>
                <button className="border rounded px-2 py-1" onClick={() => seekTo(tOut)} type="button">
                  Jump to Out
                </button>
              </>
            )}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Annotation</label>
            <textarea
              className="w-full min-h-[100px] border rounded p-3 bg-transparent"
              placeholder={useRange ? 'Write a note about this range…' : 'Write a note about this moment…'}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!canCreate}
                onClick={handleAdd}
                className="border rounded px-4 py-2 disabled:opacity-50"
              >
                Add annotation
              </button>
              {!canCreate && (
                <span className="text-xs text-gray-500">
                  {useRange ? 'Set valid In/Out and enter text' : 'Enter text to add a moment annotation'}
                </span>
              )}
            </div>
          </div>
        </section>
      )}

      {annotations.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Annotations</h2>
          <ul className="space-y-2">
            {annotations.map((a) => (
              <li key={a.id} className="border rounded p-3">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <div className="flex items-center gap-2">
                    <code className="px-2 py-1 bg-black/5 dark:bg-white/10 rounded">
                      {a.tEnd == null
                        ? `@ ${formatTime(a.tStart)}`
                        : `${formatTime(a.tStart)} → ${formatTime(a.tEnd)}`}
                    </code>
                    <span className="opacity-60">{a.videoId}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button className="border rounded px-2 py-1" onClick={() => seekTo(a.tStart)}>
                      Seek start
                    </button>
                    {a.tEnd != null && (
                      <button className="border rounded px-2 py-1" onClick={() => seekTo(a.tEnd!)}>
                        Seek end
                      </button>
                    )}
                  </div>
                </div>
                <p className="mt-2 whitespace-pre-wrap">{a.text}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}


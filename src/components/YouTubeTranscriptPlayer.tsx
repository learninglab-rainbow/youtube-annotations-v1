'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

type Word = { i: number; tStart: number; tEnd: number; text: string };
type Sentence = { id: string; tStart: number; tEnd: number; text: string; words: number[] };
export type Transcript = { videoId: string; language: string; words: Word[]; sentences?: Sentence[] };

declare global {
  interface Window {
    onYouTubeIframeAPIReady?: () => void;
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const YT: any;
}

function loadYouTubeIframeAPI(): Promise<void> {
  // If already loaded
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w = window as any;
  if (w.YT && w.YT.Player) return Promise.resolve();

  return new Promise((resolve) => {
    // If a pending loader exists, attach
    if (w._ytApiPromise) return w._ytApiPromise.then(() => resolve());

    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    document.head.appendChild(script);

    w._ytApiPromise = new Promise<void>((res) => {
      window.onYouTubeIframeAPIReady = () => {
        res();
      };
    });

    w._ytApiPromise.then(() => resolve());
  });
}

function binarySearchWordIndex(words: Word[], t: number) {
  let lo = 0,
    hi = words.length - 1,
    ans = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (words[mid].tStart <= t) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (ans < words.length && t < words[ans].tStart) ans = Math.max(0, ans - 1);
  return ans;
}

export default function YouTubeTranscriptPlayer({ transcript }: { transcript: Transcript }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const playerRef = useRef<any>(null);
  const [ready, setReady] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [currentWordIdx, setCurrentWordIdx] = useState(0);

  const words = transcript.words;

  useEffect(() => {
    let canceled = false;
    loadYouTubeIframeAPI().then(() => {
      if (canceled) return;
      const node = containerRef.current;
      if (!node) return;
      const el = document.createElement('div');
      el.id = `yt-player-${Math.random().toString(36).slice(2)}`;
      node.innerHTML = '';
      node.appendChild(el);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-call
      const p = new YT.Player(el.id, {
        videoId: transcript.videoId,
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
          onReady: () => setReady(true),
        },
      });
      playerRef.current = p;
    });
    return () => {
      canceled = true;
      try {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        playerRef.current?.destroy?.();
      } catch {}
    };
  }, [transcript.videoId]);

  useEffect(() => {
    if (!ready) return;
    let raf = 0;
    const tick = () => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-call
        const t = playerRef.current?.getCurrentTime?.() ?? 0;
        setCurrentTime(t);
        setCurrentWordIdx(binarySearchWordIndex(words, t));
      } catch {}
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready, words]);

  const handleWordClick = useCallback((w: Word) => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-call
      playerRef.current?.seekTo?.(w.tStart, true);
    } catch {}
  }, []);

  const renderWords = useMemo(() => {
    return words.map((w) => {
      const active = currentTime >= w.tStart && currentTime < w.tEnd;
      return (
        <button
          key={w.i}
          className={`px-1 mx-0.5 rounded hover:outline hover:outline-dashed hover:outline-gray-400 ${
            active ? 'bg-yellow-200/70 dark:bg-yellow-300/40' : 'bg-transparent'
          }`}
          onClick={() => handleWordClick(w)}
          aria-pressed={active}
          title={`${w.text} @ ${w.tStart.toFixed(2)}s`}
        >
          {w.text}
        </button>
      );
    });
  }, [words, currentTime, handleWordClick]);

  return (
    <div className="grid md:grid-cols-[1.2fr_1fr] gap-4 items-start">
      <div className="relative w-full aspect-video bg-black" ref={containerRef} />

      <div className="max-h-[70vh] overflow-auto leading-8" role="list" aria-label="Transcript">
        <p className="m-0 flex flex-wrap">{renderWords}</p>
      </div>
    </div>
  );
}

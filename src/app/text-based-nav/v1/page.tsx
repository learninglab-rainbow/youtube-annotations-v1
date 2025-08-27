import YouTubeTranscriptPlayer, { type Transcript } from '@/components/YouTubeTranscriptPlayer';

export const dynamic = 'force-static';

const mockTranscript: Transcript = {
  videoId: 'M7lc1UVf-VE', // YouTube IFrame API demo video
  language: 'en',
  words: [
    { i: 0, tStart: 0.1, tEnd: 0.35, text: 'Hello' },
    { i: 1, tStart: 0.35, tEnd: 0.62, text: 'world' },
    { i: 2, tStart: 0.62, tEnd: 1.1, text: '—' },
    { i: 3, tStart: 1.1, tEnd: 1.6, text: 'click' },
    { i: 4, tStart: 1.6, tEnd: 2.15, text: 'any' },
    { i: 5, tStart: 2.15, tEnd: 2.8, text: 'word' },
    { i: 6, tStart: 2.8, tEnd: 3.4, text: 'to' },
    { i: 7, tStart: 3.4, tEnd: 3.9, text: 'seek.' },
  ],
};

export default function V1Page() {
  return (
    <main className="container mx-auto p-6 space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">YouTube Annotations — v1 Test</h1>
        <p className="text-sm text-gray-600 dark:text-gray-300">
          Proof of concept: click words to seek the player.
        </p>
      </header>

      <YouTubeTranscriptPlayer transcript={mockTranscript} />

      <section className="text-sm text-gray-600 dark:text-gray-300">
        <p>
          Notes: the YouTube IFrame API loads client-side. Seeks are fractional, but
          playback starts at the nearest keyframe.
        </p>
      </section>
    </main>
  );
}


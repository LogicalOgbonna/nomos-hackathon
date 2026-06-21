"use client";

// Audio playback for prosody spot-checks (spec §9.4). `src` points at our own
// /api/calls/[id]/recording endpoint, which streams the ElevenLabs conversation
// audio (no public recording URL exists). Falls back to a message when there is
// no recording to play.
export function AudioPlayer({ src }: { src?: string | null }) {
  if (!src) {
    return (
      <div className="border border-dashed border-line2 bg-panel px-4 py-6 text-center text-sm text-ink-faint">
        No recording available for this call.
      </div>
    );
  }

  return (
    <audio controls preload="metadata" src={src} className="w-full">
      Your browser does not support audio playback.
    </audio>
  );
}

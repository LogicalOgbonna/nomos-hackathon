"use client";

// Audio playback for prosody spot-checks (spec §9.4). Falls back to a message
// when no recording is available yet.
export function AudioPlayer({ recordingUrl }: { recordingUrl?: string | null }) {
  if (!recordingUrl) {
    return (
      <div className="border border-dashed border-neutral-400 bg-neutral-50 px-4 py-6 text-center text-sm text-neutral-500">
        No recording available for this call.
      </div>
    );
  }

  return (
    <audio controls src={recordingUrl} className="w-full">
      Your browser does not support audio playback.
    </audio>
  );
}

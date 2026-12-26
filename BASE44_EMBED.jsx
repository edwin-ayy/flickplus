import React from "react";

/**
 * Add the documented VidRift iframe player as a native React component in a
 * Base44 project. The media route is determined exclusively by the TMDB id.
 */
export default function StreamingPlayer({
  tmdbId,
  mediaType = "movie",
  season = 1,
  episode = 1,
  title,
  autoplay = true,
}) {
  if (!/^\d+$/.test(String(tmdbId || ""))) {
    return <div role="alert">A valid TMDB id is required.</div>;
  }

  const route = mediaType === "tv"
    ? `tv/${tmdbId}/${season}/${episode}`
    : mediaType === "anime"
      ? `anilist/${tmdbId}/${episode}`
      : `movie/${tmdbId}`;
  const params = new URLSearchParams({
    brandColor: "ffffff",
    sub: "en",
    font: "Manrope",
    hide: "server",
  });
  const src = `https://embed.vidrift.net/embed/${route}?${params.toString()}`;
  const onPlayerLoad = (event) => {
    if (autoplay) {
      event.currentTarget.contentWindow?.postMessage(
        { type: "vidrift:play" },
        "https://embed.vidrift.net",
      );
    }
  };

  return (
    <div className="streaming-player">
      <iframe
        key={`${mediaType}-${tmdbId}-${season}-${episode}`}
        title={title || "Video player"}
        src={src}
        allow="autoplay; fullscreen; encrypted-media"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        onLoad={onPlayerLoad}
      />
      <style>{`
        .streaming-player { position: relative; width: 100%; aspect-ratio: 16 / 9; min-height: 220px; overflow: hidden; background: #050506; }
        .streaming-player iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
      `}</style>
    </div>
  );
}

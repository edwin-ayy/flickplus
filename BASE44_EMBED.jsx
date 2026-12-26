import React, { useEffect, useRef, useState } from "react";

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
  resumeTime,
  viewerId = "device",
  onProgress,
  onEnded,
}) {
  const validId = /^\d+$/.test(String(tmdbId || ""));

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
    fs: "parent",
    mobileSheets: "fullscreen",
  });
  const src = `https://embed.vidrift.net/embed/${route}?${params.toString()}`;
  const progressKey = [
    "streaming-player-progress-v1",
    viewerId,
    mediaType,
    tmdbId,
    mediaType === "tv" || mediaType === "anime" ? season : "",
    mediaType === "tv" || mediaType === "anime" ? episode : "",
  ].join(":");
  const playerRef = useRef(null);
  const progressHandler = useRef(onProgress);
  const endedHandler = useRef(onEnded);
  const [loading, setLoading] = useState(true);
  const [fillsScreen, setFillsScreen] = useState(false);

  useEffect(() => {
    progressHandler.current = onProgress;
    endedHandler.current = onEnded;
  }, [onProgress, onEnded]);

  useEffect(() => {
    const onMessage = (event) => {
      if (event.origin !== "https://embed.vidrift.net" ||
          event.source !== playerRef.current?.contentWindow) return;

      if (["vidrift:unpaused", "vidrift:progress", "vidrift:wont-play", "vidrift:ended"].includes(event.data?.type) ||
          (event.data?.type === "vidrift:state" && event.data.paused === false)) {
        setLoading(false);
      }

      const message = event.data;
      if (["vidrift:progress", "vidrift:paused"].includes(message?.type) &&
          Number.isFinite(Number(message.currentTime))) {
        const currentTime = Math.max(0, Number(message.currentTime));
        window.localStorage.setItem(progressKey, String(currentTime));
        progressHandler.current?.({
          mediaType,
          tmdbId: String(tmdbId),
          season: mediaType === "tv" || mediaType === "anime" ? season : null,
          episode: mediaType === "tv" || mediaType === "anime" ? episode : null,
          currentTime,
          duration: Number(message.duration) || null,
        });
      }
      if (message?.type === "vidrift:ended") {
        window.localStorage.removeItem(progressKey);
        endedHandler.current?.({
          mediaType,
          tmdbId: String(tmdbId),
          season: mediaType === "tv" || mediaType === "anime" ? season : null,
          episode: mediaType === "tv" || mediaType === "anime" ? episode : null,
        });
      }

      if (event.data?.type === "vidrift:fullscreen") {
        if (event.data.fill) {
          setFillsScreen(Boolean(event.data.on));
          playerRef.current?.contentWindow?.postMessage(
            { type: "vidrift:fullscreen-state", on: Boolean(event.data.on) },
            "https://embed.vidrift.net",
          );
        } else if (event.data.on && !document.fullscreenElement) {
          playerRef.current?.parentElement?.requestFullscreen?.().catch(() => {});
        } else if (!event.data.on &&
                   document.fullscreenElement === playerRef.current?.parentElement) {
          document.exitFullscreen?.().catch(() => {});
        }
      }
    };
    const onFullscreenChange = () => {
      playerRef.current?.contentWindow?.postMessage(
        { type: "vidrift:fullscreen-state", on: document.fullscreenElement === playerRef.current?.parentElement },
        "https://embed.vidrift.net",
      );
    };
    window.addEventListener("message", onMessage);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => {
      window.removeEventListener("message", onMessage);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
    };
  }, [episode, mediaType, progressKey, season, tmdbId]);

  if (!validId) {
    return <div role="alert">A valid TMDB id is required.</div>;
  }

  const onPlayerLoad = (event) => {
    event.currentTarget.contentWindow?.postMessage(
      { type: "vidrift:get-state" },
      "https://embed.vidrift.net",
    );
    const savedTime = Number(window.localStorage.getItem(progressKey)) || 0;
    const hasExternalResume = resumeTime !== undefined &&
      resumeTime !== null &&
      Number.isFinite(Number(resumeTime));
    const startAt = hasExternalResume ? Math.max(0, Number(resumeTime)) : savedTime;
    if (startAt > 0) {
      event.currentTarget.contentWindow?.postMessage(
        { type: "vidrift:resume", currentTime: startAt },
        "https://embed.vidrift.net",
      );
    }
    if (autoplay) {
      event.currentTarget.contentWindow?.postMessage(
        { type: "vidrift:play" },
        "https://embed.vidrift.net",
      );
    }
  };

  return (
    <div className={`streaming-player${fillsScreen ? " streaming-player-fills" : ""}`}>
      <iframe
        ref={playerRef}
        key={`${mediaType}-${tmdbId}-${season}-${episode}`}
        title={title || "Video player"}
        src={src}
        allow="autoplay; fullscreen; encrypted-media"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        onLoad={onPlayerLoad}
      />
      {loading && (
        <div className="streaming-player-loading" aria-live="polite">
          <span>Starting video</span>
          <span className="streaming-player-track"><i /></span>
        </div>
      )}
      <style>{`
        .streaming-player { position: relative; width: 100%; aspect-ratio: 16 / 9; min-height: 220px; overflow: hidden; background: #050506; }
        .streaming-player iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
        .streaming-player-loading { position: absolute; z-index: 2; left: 0; right: 0; bottom: 0; height: 42px; display: flex; align-items: center; padding: 0 16px; color: rgba(255,255,255,.78); background: rgba(7,8,10,.96); font: 600 11px/1 Manrope, Arial, sans-serif; pointer-events: none; }
        .streaming-player-track { position: absolute; left: 0; right: 0; bottom: 0; height: 2px; overflow: hidden; background: rgba(255,255,255,.13); }
        .streaming-player-track i { display: block; width: 30%; height: 100%; background: #fff; animation: streaming-player-sweep 1.25s ease-in-out infinite; }
        .streaming-player-fills { position: fixed; inset: 0; z-index: 9999; width: 100vw; height: 100dvh; aspect-ratio: auto; }
        .streaming-player:fullscreen { width: 100vw; height: 100dvh; min-height: 0; aspect-ratio: auto; }
        @keyframes streaming-player-sweep { from { transform: translateX(-110%); } to { transform: translateX(440%); } }
        @media (prefers-reduced-motion: reduce) { .streaming-player-track i { animation: none; width: 100%; } }
      `}</style>
    </div>
  );
}

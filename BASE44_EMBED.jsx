import React, { useEffect, useRef, useState } from "react";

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
    hide: "settings,server",
    fs: "parent",
  });
  const playerSrc = `https://embed.vidrift.net/embed/${route}?${params.toString()}`;
  const progressKey = [
    "streaming-player-progress-v1", viewerId, mediaType, tmdbId,
    mediaType === "movie" ? "" : season,
    mediaType === "movie" ? "" : episode,
  ].join(":");

  const shellRef = useRef(null);
  const frameRef = useRef(null);
  const wasPlayingRef = useRef(false);
  const defaultQualityAppliedRef = useRef(false);
  const progressHandler = useRef(onProgress);
  const endedHandler = useRef(onEnded);
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [playerState, setPlayerState] = useState(null);
  const [fillsScreen, setFillsScreen] = useState(false);

  useEffect(() => {
    progressHandler.current = onProgress;
    endedHandler.current = onEnded;
  }, [onProgress, onEnded]);

  function send(message) {
    frameRef.current?.contentWindow?.postMessage(message, "https://embed.vidrift.net");
  }

  function find4kQuality(qualities) {
    return qualities.find((option) =>
      /\b4k\b|\b2160p?\b|\buhd\b/i.test(`${option.label ?? ""} ${option.value ?? ""}`)
    );
  }

  function closeSettings(resume = true) {
    setMenuOpen(false);
    if (resume && wasPlayingRef.current) send({ type: "vidrift:play" });
    wasPlayingRef.current = false;
  }

  useEffect(() => {
    const onMessage = (event) => {
      if (event.origin !== "https://embed.vidrift.net" ||
          event.source !== frameRef.current?.contentWindow) return;
      const message = event.data;

      if (["vidrift:unpaused", "vidrift:progress", "vidrift:wont-play", "vidrift:ended"].includes(message?.type) ||
          (message?.type === "vidrift:state" && message.paused === false)) {
        setLoading(false);
      }
      if (message?.type === "vidrift:ui-visible") setControlsVisible(true);
      if (message?.type === "vidrift:ui-hidden" && !menuOpen) setControlsVisible(false);

      if (message?.type === "vidrift:state") {
        if (!defaultQualityAppliedRef.current &&
            Array.isArray(message.qualities) &&
            message.qualities.length) {
          const quality = find4kQuality(message.qualities);
          if (quality) {
            defaultQualityAppliedRef.current = true;
            setPlayerState({ ...message, quality: quality.value });
            if (String(message.quality) !== String(quality.value)) {
              send({ type: "vidrift:set", quality: quality.value });
            }
          } else {
            setPlayerState(message);
          }
        } else {
          setPlayerState(message);
        }
      }
      if (message?.type === "vidrift:paused") {
        if (Number.isFinite(Number(message.currentTime))) {
          window.localStorage.setItem(progressKey, String(Math.max(0, Number(message.currentTime))));
        }
        if (!menuOpen) setPlayerState((previous) => previous ? { ...previous, paused: true } : previous);
      }
      if (message?.type === "vidrift:unpaused") {
        if (menuOpen) {
          setMenuOpen(false);
          wasPlayingRef.current = false;
        } else {
          setPlayerState((previous) => previous ? { ...previous, paused: false } : previous);
        }
      }
      if (message?.type === "vidrift:progress" && Number.isFinite(Number(message.currentTime))) {
        const currentTime = Math.max(0, Number(message.currentTime));
        window.localStorage.setItem(progressKey, String(currentTime));
        progressHandler.current?.({
          mediaType,
          tmdbId: String(tmdbId),
          season: mediaType === "movie" ? null : season,
          episode: mediaType === "movie" ? null : episode,
          currentTime,
          duration: Number(message.duration) || null,
        });
      }
      if (message?.type === "vidrift:ended") {
        window.localStorage.removeItem(progressKey);
        endedHandler.current?.({
          mediaType,
          tmdbId: String(tmdbId),
          season: mediaType === "movie" ? null : season,
          episode: mediaType === "movie" ? null : episode,
        });
      }
      if (message?.type === "vidrift:fullscreen") {
        if (message.fill) {
          setFillsScreen(Boolean(message.on));
          send({ type: "vidrift:fullscreen-state", on: Boolean(message.on) });
        } else if (message.on && !document.fullscreenElement) {
          shellRef.current?.requestFullscreen?.().catch(() => {});
        } else if (!message.on && document.fullscreenElement === shellRef.current) {
          document.exitFullscreen?.().catch(() => {});
        }
      }
    };
    const onFullscreenChange = () => {
      send({
        type: "vidrift:fullscreen-state",
        on: document.fullscreenElement === shellRef.current,
      });
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape" && menuOpen) closeSettings();
    };

    window.addEventListener("message", onMessage);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("message", onMessage);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [episode, mediaType, menuOpen, progressKey, season, tmdbId]);

  if (!validId) return <div role="alert">A valid TMDB id is required.</div>;

  function onPlayerLoad(event) {
    defaultQualityAppliedRef.current = false;
    send({ type: "vidrift:get-state" });
    const savedTime = Number(window.localStorage.getItem(progressKey)) || 0;
    const hasExternalResume = resumeTime !== undefined &&
      resumeTime !== null &&
      Number.isFinite(Number(resumeTime));
    const startAt = hasExternalResume ? Math.max(0, Number(resumeTime)) : savedTime;
    if (startAt > 0) send({ type: "vidrift:resume", currentTime: startAt });
    if (autoplay) send({ type: "vidrift:play" });
  }

  function openSettings() {
    wasPlayingRef.current = playerState ? !playerState.paused : autoplay;
    setMenuOpen(true);
    setControlsVisible(true);
    send({ type: "vidrift:pause" });
    send({ type: "vidrift:get-state" });
  }

  function setPlayerOption(field, value) {
    send({ type: "vidrift:set", [field]: value });
  }

  const qualities = playerState?.qualities?.length
    ? playerState.qualities
    : [{ value: "auto", label: "Auto" }];
  const subtitles = playerState?.subtitles?.length
    ? playerState.subtitles
    : [{ value: "off", label: "Off" }, { value: "en", label: "English" }];
  const audios = playerState?.audios?.length
    ? playerState.audios
    : [{ value: "0", label: "Original audio" }];
  const menuOptions = (items) => items.map((option) => (
    <option key={option.value} value={option.value}>{option.label}</option>
  ));

  return (
    <div
      ref={shellRef}
      className={`streaming-player${fillsScreen ? " streaming-player-fills" : ""}`}
      onMouseMove={() => { if (!menuOpen) setControlsVisible(true); }}
      onMouseLeave={() => {
        if (menuOpen) closeSettings();
        if (playerState?.paused === false) setControlsVisible(false);
      }}
      onTouchStart={() => setControlsVisible(true)}
    >
      <iframe
        ref={frameRef}
        key={`${mediaType}-${tmdbId}-${season}-${episode}`}
        title={title || "Video player"}
        src={playerSrc}
        allow="autoplay; fullscreen; encrypted-media; remote-playback"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        onLoad={onPlayerLoad}
      />
      {loading && (
        <div className="streaming-player-loading" aria-live="polite">
          <span>Getting ready</span>
          <span className="streaming-player-track"><i /></span>
        </div>
      )}
      <div className={`streaming-player-tools${controlsVisible || menuOpen ? " visible" : ""}`}>
        <div className="streaming-player-settings-control">
          <button
            className="streaming-player-settings-button"
            type="button"
            aria-label="Open player settings"
            aria-expanded={menuOpen}
            onClick={() => menuOpen ? closeSettings() : openSettings()}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24"><path fillRule="evenodd" d="M12 8.25a3.75 3.75 0 1 0 0 7.5 3.75 3.75 0 0 0 0-7.5Zm0-5.25 1.03 1.82 2.08.45.15 2.12 1.65 1.32-.8 1.97.8 1.97-1.65 1.32-.15 2.12-2.08.45L12 18.5l-1.03-1.82-2.08-.45-.15-2.12-1.65-1.32.8-1.97-.8-1.97 1.65-1.32.15-2.12 2.08-.45L12 3Z"/></svg>
          </button>
        </div>
        {menuOpen && (
          <section className="streaming-player-settings" aria-label="Player settings">
            <header>
              <div><small>PLAYER</small><strong>Settings</strong></div>
              <button type="button" aria-label="Close settings" onClick={() => closeSettings()}>×</button>
            </header>
            <div className="streaming-player-settings-grid">
              <label>Quality<select value={playerState?.quality || "auto"} onChange={(e) => setPlayerOption("quality", e.target.value)}>{menuOptions(qualities)}</select></label>
              <label>Subtitles<select value={playerState?.subtitle || "en"} onChange={(e) => setPlayerOption("subtitle", e.target.value)}>{menuOptions(subtitles)}</select></label>
              <label>Audio<select value={playerState?.audio || "0"} onChange={(e) => setPlayerOption("audio", e.target.value)}>{menuOptions(audios)}</select></label>
              <label>Speed<select value={String(playerState?.speed || 1)} onChange={(e) => setPlayerOption("speed", Number(e.target.value))}>
                <option value="0.5">0.5×</option><option value="0.75">0.75×</option><option value="1">1×</option>
                <option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option>
              </select></label>
            </div>
            {!playerState?.qualities?.some((option) =>
              /\b4k\b|\b2160p?\b|\buhd\b/i.test(`${option.label ?? ""} ${option.value ?? ""}`)
            ) && playerState?.qualities?.length > 0 && (
              <p className="streaming-player-quality-notice" role="status">
                4K is unavailable for this title; keeping the provider's default quality.
              </p>
            )}
          </section>
        )}
      </div>
      <style>{`
        .streaming-player { position: relative; width: 100%; aspect-ratio: 16 / 9; min-height: 220px; overflow: hidden; background: #050506; font-family: Manrope, Arial, sans-serif; }
        .streaming-player iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
        .streaming-player-loading { position: absolute; z-index: 4; left: 0; right: 0; bottom: 0; height: 42px; display: flex; align-items: center; padding: 0 16px; color: rgba(255,255,255,.82); background: rgba(5,6,8,.98); font: 600 11px/1 Manrope, Arial, sans-serif; pointer-events: none; transition: opacity .2s; }
        .streaming-player-track { position: absolute; left: 0; right: 0; bottom: 0; height: 2px; overflow: hidden; background: rgba(255,255,255,.15); }
        .streaming-player-track i { display: block; width: 30%; height: 100%; background: #fff; animation: streaming-player-sweep 1.25s ease-in-out infinite; }
        .streaming-player-tools { position: absolute; z-index: 6; inset: 0; opacity: 0; visibility: hidden; pointer-events: none; transition: opacity .2s, visibility .2s; }
        .streaming-player-tools.visible { opacity: 1; visibility: visible; }
        .streaming-player-settings-control { position: absolute; right: 124px; bottom: 14px; display: flex; width: 38px; height: 38px; align-items: center; justify-content: center; pointer-events: none; }
        .streaming-player-settings-button { display: flex; width: 38px; height: 38px; align-items: center; justify-content: center; padding: 0; border: 0; border-radius: 10px; color: #fff; background: transparent; cursor: pointer; pointer-events: auto; filter: drop-shadow(0 1px 3px #000); }
        .streaming-player-settings-button svg { display: block; width: 18px; height: 18px; fill: currentColor; }
        .streaming-player-settings-button:hover { background: rgba(255,255,255,.12); }
        .streaming-player-settings { position: absolute; right: 12px; bottom: 54px; width: min(330px, calc(100% - 24px)); padding: 14px; border: 1px solid rgba(255,255,255,.18); border-radius: 20px; color: #fff; background: rgba(22,24,30,.56); -webkit-backdrop-filter: blur(28px) saturate(1.5); backdrop-filter: blur(28px) saturate(1.5); box-shadow: 0 18px 52px rgba(0,0,0,.4), inset 0 1px rgba(255,255,255,.12); pointer-events: auto; }
        .streaming-player-settings header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
        .streaming-player-settings header div { display: flex; flex-direction: column; gap: 2px; }
        .streaming-player-settings header small { color: rgba(255,255,255,.55); font-size: 9px; letter-spacing: .14em; }
        .streaming-player-settings header strong { font-size: 15px; }
        .streaming-player-settings header button { width: 30px; height: 30px; border: 1px solid rgba(255,255,255,.14); border-radius: 50%; color: #fff; background: rgba(255,255,255,.08); font-size: 19px; cursor: pointer; }
        .streaming-player-settings-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
        .streaming-player-quality-notice { margin: 10px 0 0; color: rgba(255,255,255,.65); font-size: 11px; }
        .streaming-player-settings-grid label { min-width: 0; display: grid; gap: 6px; padding: 10px; border: 1px solid rgba(255,255,255,.1); border-radius: 14px; background: rgba(255,255,255,.07); color: rgba(255,255,255,.64); font-size: 10px; }
        .streaming-player-settings-grid select { width: 100%; min-width: 0; border: 0; outline: 0; color: #fff; background: transparent; font: 600 12px Manrope, Arial, sans-serif; }
        .streaming-player-settings-grid option { color: #fff; background: #17191e; }
        .streaming-player-fills { position: fixed; inset: 0; z-index: 9999; width: 100vw; height: 100dvh; aspect-ratio: auto; }
        .streaming-player:fullscreen { width: 100vw; height: 100dvh; min-height: 0; aspect-ratio: auto; }
        @keyframes streaming-player-sweep { from { transform: translateX(-110%); } to { transform: translateX(440%); } }
        @media (max-width: 560px) { .streaming-player-settings { right: 8px; bottom: 50px; width: min(310px, calc(100% - 16px)); } }
        @media (prefers-reduced-motion: reduce) { .streaming-player-track i { animation: none; width: 100%; } }
      `}</style>
    </div>
  );
}

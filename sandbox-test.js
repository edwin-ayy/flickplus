const PROVIDER_ORIGIN = "https://embed.vidrift.net";
const trustedMessageTypes = new Set([
  "vidrift:state",
  "vidrift:progress",
  "vidrift:paused",
  "vidrift:unpaused",
  "vidrift:ended",
  "vidrift:episode",
  "vidrift:fullscreen"
]);

const form = document.getElementById("testForm");
const mediaType = document.getElementById("mediaType");
const tmdbId = document.getElementById("tmdbId");
const episodeFields = document.getElementById("episodeFields");
const season = document.getElementById("season");
const episode = document.getElementById("episode");
const status = document.getElementById("status");
const frameContainer = document.getElementById("frameContainer");
let activeFrame = null;
let activeMode = null;

function getPlayerUrl() {
  if (!/^\d+$/.test(tmdbId.value)) throw new Error("Enter a numeric TMDB ID.");
  let route = `movie/${tmdbId.value}`;
  if (mediaType.value === "tv") {
    if (!/^\d+$/.test(season.value) || !/^[1-9]\d*$/.test(episode.value)) {
      throw new Error("Enter a non-negative season and positive episode number.");
    }
    route = `tv/${tmdbId.value}/${season.value}/${episode.value}`;
  }
  const url = new URL(`/embed/${route}`, PROVIDER_ORIGIN);
  if (url.origin !== PROVIDER_ORIGIN || !url.pathname.startsWith("/embed/")) {
    throw new Error("Refusing an unapproved provider URL.");
  }
  url.search = new URLSearchParams({
    brandColor: "ffffff",
    sub: "en",
    font: "Manrope",
    hide: "settings,server",
    fs: "parent"
  }).toString();
  return url;
}

function loadPlayer(mode) {
  let url;
  try {
    url = getPlayerUrl();
  } catch (error) {
    status.textContent = error.message;
    return;
  }

  const frame = document.createElement("iframe");
  frame.title = `${mode === "sandbox" ? "Sandboxed" : "Normal"} VidRift compatibility test`;
  frame.allow = "autoplay; fullscreen; encrypted-media; remote-playback";
  frame.allowFullscreen = true;
  frame.referrerPolicy = "strict-origin-when-cross-origin";
  if (mode === "sandbox") {
    frame.setAttribute("sandbox", "allow-scripts allow-same-origin allow-forms allow-presentation");
  }
  frame.addEventListener("load", () => {
    status.textContent = `${mode === "sandbox" ? "Sandboxed" : "Normal"} iframe loaded; playback is not confirmed.`;
    frame.contentWindow.postMessage({ type: "vidrift:get-state" }, PROVIDER_ORIGIN);
    frame.contentWindow.postMessage({ type: "vidrift:play" }, PROVIDER_ORIGIN);
  });

  frameContainer.replaceChildren(frame);
  activeFrame = frame;
  activeMode = mode;
  status.textContent = `Loading ${mode === "sandbox" ? "sandboxed" : "normal"} player for ${url.pathname}...`;
  frame.src = url.href;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  loadPlayer("normal");
});
document.getElementById("loadSandbox").addEventListener("click", () => loadPlayer("sandbox"));
document.getElementById("unloadFrame").addEventListener("click", () => {
  frameContainer.replaceChildren();
  activeFrame = null;
  activeMode = null;
  status.textContent = "Player unloaded.";
});
mediaType.addEventListener("change", () => {
  episodeFields.hidden = mediaType.value !== "tv";
});

window.addEventListener("message", (event) => {
  if (!activeFrame || event.origin !== PROVIDER_ORIGIN || event.source !== activeFrame.contentWindow) return;
  const type = event.data?.type;
  if (!trustedMessageTypes.has(type)) return;
  status.textContent = `${activeMode === "sandbox" ? "Sandboxed" : "Normal"} player event: ${type}.`;
});

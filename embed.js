const path = location.pathname.split("/").filter(Boolean);
const params = new URLSearchParams(location.search);
const host = document.getElementById("host");
const shell = document.getElementById("playerShell");
const loadingCover = document.getElementById("loadingCover");

const allowed = [
  "brandLogo", "poster", "watermark", "exit", "download", "uiScale",
  "controlBg", "font", "muted", "sub", "autoplay", "autonext", "autoskip",
  "mobileSheets", "dub"
];
const sourceParams = new URLSearchParams();
for (const key of allowed) {
  const value = params.get(key);
  if (value !== null) sourceParams.set(key, value);
}
sourceParams.set("brandColor", "ffffff");
sourceParams.set("sub", params.get("sub") || "en");
sourceParams.set("font", params.get("font") || "Manrope");
sourceParams.set("hide", "server");
sourceParams.set("fs", "parent");
sourceParams.set("mobileSheets", "fullscreen");

let route = "movie/27205";
if (path[1] === "movie" && path[2]) {
  route = `movie/${encodeURIComponent(path[2])}`;
} else if (path[1] === "tv" && path[2]) {
  route = `tv/${encodeURIComponent(path[2])}/${encodeURIComponent(path[3] || "1")}/${encodeURIComponent(path[4] || "1")}`;
} else if (path[1] === "anilist" && path[2]) {
  route = `anilist/${encodeURIComponent(path[2])}/${encodeURIComponent(path[3] || "1")}`;
}

const url = new URL(`https://embed.vidrift.net/embed/${route}`);
sourceParams.forEach((value, key) => url.searchParams.set(key, value));
host.src = url.toString();

let started = false;
function hideLoadingCover() {
  if (started) return;
  started = true;
  loadingCover.classList.add("hidden");
}
function sendFullscreenState(on) {
  host.contentWindow?.postMessage(
    { type:"vidrift:fullscreen-state", on },
    "https://embed.vidrift.net",
  );
}

window.addEventListener("message", (event) => {
  if (event.origin !== "https://embed.vidrift.net" || event.source !== host.contentWindow) return;
  if (["vidrift:unpaused","vidrift:progress","vidrift:wont-play","vidrift:ended"].includes(event.data?.type)) {
    hideLoadingCover();
  }
  if (event.data?.type === "vidrift:fullscreen") {
    if (event.data.fill) {
      shell.classList.toggle("fills", Boolean(event.data.on));
      sendFullscreenState(Boolean(event.data.on));
    } else if (event.data.on && !document.fullscreenElement) {
      shell.requestFullscreen?.().then(() => sendFullscreenState(true)).catch(() => {});
    } else if (!event.data.on && document.fullscreenElement) {
      document.exitFullscreen?.().then(() => sendFullscreenState(false)).catch(() => {});
    }
  }
  window.parent.postMessage(event.data, "*");
});

document.addEventListener("fullscreenchange", () => {
  sendFullscreenState(document.fullscreenElement === shell);
});

host.addEventListener("load", () => {
  host.contentWindow?.postMessage({ type:"vidrift:get-state" }, "https://embed.vidrift.net");
  if (params.get("autoplay") !== "0") {
    host.contentWindow?.postMessage({ type:"vidrift:play" }, "https://embed.vidrift.net");
  }
});

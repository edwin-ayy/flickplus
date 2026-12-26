const path = location.pathname.split("/").filter(Boolean);
const params = new URLSearchParams(location.search);
const host = document.getElementById("host");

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
sourceParams.set("hide", "server,source");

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

const titles = [
  { id:"27205", kind:"movie", title:"Inception", year:"2010", meta:"Movie · 2010", poster:"https://image.tmdb.org/t/p/w780/wyMil0WQy0JhPVpWVfC6rRhKpTi.jpg", backdrop:"https://image.tmdb.org/t/p/w1280/8ZTVqvKDQ8emSGUEMjsS4yHAwrp.jpg" },
  { id:"1084242", kind:"movie", title:"Zootopia 2", year:"2025", meta:"Movie · 2025", poster:"https://media.themoviedb.org/t/p/w500/oJ7g2CifqpStmoYQyaLQgEU32qO.jpg", backdrop:"https://media.themoviedb.org/t/p/w1280/oJ7g2CifqpStmoYQyaLQgEU32qO.jpg" },
  { id:"84773", kind:"tv", title:"The Rings of Power", year:"2022", meta:"TV · 2022", poster:"https://image.tmdb.org/t/p/w780/9hoefNqJg8e5kSvJZC2aNwMd5Ro.jpg", backdrop:"https://image.tmdb.org/t/p/w1280/n0fG2ZyP4D5nJYlQJdWnOe9z1yQ.jpg" },
  { id:"1429", kind:"tv", title:"Attack on Titan", year:"2013", meta:"TV · 2013", poster:"https://image.tmdb.org/t/p/w780/hTP1DtLGFamjfu8WqjnuQdP1n4i.jpg", backdrop:"https://image.tmdb.org/t/p/w1280/bZ0XfXfLQ1k2uW6N6V2pK1lTtqI.jpg" },
  { id:"16498", kind:"anime", title:"Attack on Titan", year:"2013", meta:"Anime · 2013", poster:"https://image.tmdb.org/t/p/w780/hTP1DtLGFamjfu8WqjnuQdP1n4i.jpg", backdrop:"https://image.tmdb.org/t/p/w1280/bZ0XfXfLQ1k2uW6N6V2pK1lTtqI.jpg" },
  { id:"157336", kind:"movie", title:"Interstellar", year:"2014", meta:"Movie · 2014", poster:"https://image.tmdb.org/t/p/w780/rAiYTfKGqDCRIIqo664sY9XZIvQ.jpg", backdrop:"https://image.tmdb.org/t/p/w1280/xJHokMbljvjADYdit5fK5VQsXEG.jpg" }
];

let selected = titles[0];
let kind = "movie";
let output = "iframe";
let options = { brandColor:"", uiScale:"", muted:false, noAutoplay:false, exit:false };

const $ = (id) => document.getElementById(id);

function appOrigin() {
  return location.origin;
}

function buildPath() {
  if (kind === "tv") return `/embed/tv/${$("titleId").value || "84773"}/1/1`;
  if (kind === "anime") return `/embed/anilist/${$("titleId").value || "16498"}/1`;
  return `/embed/movie/${$("titleId").value || "27205"}`;
}

function buildUrl() {
  const params = new URLSearchParams();
  params.set("brandColor", "ffffff");
  params.set("sub", "en");
  params.set("font", "Manrope");
  params.set("hide", "settings,server");
  if (options.uiScale) params.set("uiScale", options.uiScale);
  if (options.muted) params.set("muted", "1");
  if (options.noAutoplay) params.set("autoplay", "0");
  if (options.exit) params.set("exit", "1");
  const query = params.toString();
  return `${appOrigin()}${buildPath()}${query ? `?${query}` : ""}`;
}

function getCode() {
  const url = buildUrl();
  if (output === "url") return url;
  if (output === "react") return `<Iframe src="${url}" />`;
  return `<div style="position:relative;padding-bottom:56.25%;height:0">\n  <iframe src="${url}" style="position:absolute;inset:0;width:100%;height:100%;border:0" allowfullscreen allow="autoplay; fullscreen; remote-playback"></iframe>\n</div>`;
}

function updateCode() {
  $("codeOutput").textContent = getCode();
}

function loadPreview() {
  const url = buildUrl();
  $("frame").src = url;
  $("frame").style.display = "block";
  $("placeholder").style.display = "none";
  $("stage").classList.add("playing");
  $("nowTitle").textContent = selected.title;
  $("nowMeta").textContent = selected.meta;
  updateCode();

  if (location.pathname === "/docs") {
    document.querySelector("main").innerHTML = `
      <section class="docs-page">
        <aside class="docs-nav">
          <strong>Documentation</strong>
          <a href="#quick-start">Quick start</a>
          <a href="#routes">URL routes</a>
          <a href="#parameters">Parameters</a>
          <a href="#messages">Messages</a>
        </aside>
        <article class="docs-content">
          <h1>Everything the embed can do</h1>
          <p class="docs-lede">The player is a single responsive iframe. No account or install is required.</p>
          <h2 id="quick-start">Quick start</h2>
          <pre>&lt;iframe src="${appOrigin()}/embed/movie/27205" allowfullscreen allow="autoplay; fullscreen; remote-playback"&gt;&lt;/iframe&gt;</pre>
          <h2 id="routes">URL routes</h2>
          <pre>/embed/movie/{tmdb_id}
  /embed/tv/{tmdb_id}/{season}/{episode}
  /embed/anilist/{anilist_id}/{episode}</pre>
          <h2 id="parameters">Parameters</h2>
          <p><code>brandColor</code>, <code>uiScale</code>, <code>poster</code>, <code>muted</code>, <code>autoplay</code>, <code>exit</code>, <code>sub</code>, <code>hide</code>, <code>fs</code>, <code>autonext</code>.</p>
          <h2 id="messages">Messages</h2>
          <p>The player posts <code>vidrift:progress</code>, <code>vidrift:paused</code>, <code>vidrift:unpaused</code>, <code>vidrift:episode</code>, <code>vidrift:ended</code>, <code>vidrift:exit</code>, and <code>vidrift:fullscreen</code> events to its parent window.</p>
          <pre>window.addEventListener("message", (event) =&gt; {
    if (event.data.type === "vidrift:progress") {
      console.log(event.data.currentTime);
    }
  });</pre>
        </article>
      </section>`;
    document.querySelector(".nav-pill").innerHTML = `<a href="/">Player</a><a class="active" href="/docs">Docs</a>`;
  }
}

function selectTitle(title) {
  selected = title;
  kind = title.kind === "anime" ? "anime" : title.kind;
  document.querySelectorAll("[data-kind]").forEach((b) => b.classList.toggle("active", b.dataset.kind === kind));
  $("urlKind").textContent = kind;
  $("titleId").value = title.id;
  document.querySelector(".placeholder").style.backgroundImage = `url("${title.backdrop}")`;
  $("ambient").style.backgroundImage = `linear-gradient(135deg,rgba(10,10,12,.38),rgba(10,10,12,.92)),url("${title.backdrop}")`;
  $("nowTitle").textContent = title.title;
  $("nowMeta").textContent = title.meta;
  document.querySelectorAll(".pick").forEach((b) => b.classList.toggle("active", b.dataset.id === title.id));
  loadPreview();
}

const strip = $("titleStrip");
titles.forEach((title) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "pick";
  button.dataset.id = title.id;
  button.style.backgroundImage = `url("${title.poster}")`;
  button.innerHTML = `<span>${title.title}</span>`;
  button.addEventListener("click", () => selectTitle(title));
  strip.appendChild(button);
});

document.querySelectorAll("[data-kind]").forEach((button) => {
  button.addEventListener("click", () => {
    kind = button.dataset.kind;
    document.querySelectorAll("[data-kind]").forEach((b) => b.classList.toggle("active", b === button));
    $("urlKind").textContent = kind;
    const match = titles.find((t) => t.kind === kind) || titles[0];
    $("titleId").value = match.id;
    updateCode();
  });
});

document.querySelectorAll("[data-tab]").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll("[data-tab]").forEach((b) => b.classList.toggle("active", b === button));
    document.querySelectorAll(".pane").forEach((pane) => pane.classList.remove("active"));
    $(button.dataset.tab === "code" ? "pane-code" : "pane-custom").classList.add("active");
  });
});

document.querySelectorAll("[data-output]").forEach((button) => {
  button.addEventListener("click", () => {
    output = button.dataset.output;
    document.querySelectorAll("[data-output]").forEach((b) => b.classList.toggle("active", b === button));
    updateCode();
  });
});

function copyText(text) {
  navigator.clipboard.writeText(text).then(() => {
    const copy = document.activeElement;
    if (copy) {
      const old = copy.textContent;
      copy.textContent = "Copied";
      setTimeout(() => copy.textContent = old, 900);
    }
  });
}

$("copyCode").addEventListener("click", () => copyText(getCode()));
$("copyEmbedHero").addEventListener("click", () => copyText(getCode()));
$("heroPlay").addEventListener("click", () => loadPreview());
$("urlPlay").addEventListener("click", () => loadPreview());
$("titleId").addEventListener("keydown", (event) => { if (event.key === "Enter") loadPreview(); });
let previewTimer;
$("titleId").addEventListener("input", () => {
  updateCode();
  clearTimeout(previewTimer);
  if (/^\d+$/.test($("titleId").value)) {
    previewTimer = setTimeout(loadPreview, 350);
  }
});

document.querySelectorAll(".swatch").forEach((swatch) => {
  swatch.addEventListener("click", () => {
    options.brandColor = swatch.dataset.color;
    document.querySelectorAll(".swatch").forEach((b) => b.classList.remove("active"));
    swatch.classList.add("active");
    updateCode();
  });
});
$("customColor").addEventListener("input", (event) => {
  options.brandColor = event.target.value.slice(1);
  document.querySelectorAll(".swatch").forEach((b) => b.classList.remove("active"));
  updateCode();
});
$("uiScale").addEventListener("change", (event) => { options.uiScale = event.target.value; updateCode(); });
$("muted").addEventListener("change", (event) => { options.muted = event.target.checked; updateCode(); });
$("noAutoplay").addEventListener("change", (event) => { options.noAutoplay = event.target.checked; updateCode(); });
$("exitOption").addEventListener("change", (event) => { options.exit = event.target.checked; updateCode(); });
$("resetOptions").addEventListener("click", () => {
  options = { brandColor:"", uiScale:"", muted:false, noAutoplay:false, exit:false };
  $("uiScale").value = "";
  $("muted").checked = false;
  $("noAutoplay").checked = false;
  $("exitOption").checked = false;
  document.querySelectorAll(".swatch").forEach((b, i) => b.classList.toggle("active", i === 0));
  updateCode();
});

updateCode();

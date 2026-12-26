const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const providerOrigin = "https://embed.vidrift.net";

function makeElement() {
  const listeners = {};
  return {
    listeners,
    attributes: {},
    children: [],
    classList: { add() {}, toggle() {} },
    addEventListener(type, handler) { listeners[type] = handler; },
    setAttribute(name, value) { this.attributes[name] = value; },
    replaceChildren(...children) { this.children = children; },
    appendChild(child) { this.children.push(child); },
    contentWindow: { messages: [], postMessage(message, origin) { this.messages.push({ message, origin }); } },
    value: "",
    hidden: false,
    textContent: "",
  };
}

function runSandboxPage() {
  const ids = [
    "testForm", "mediaType", "tmdbId", "episodeFields", "season", "episode",
    "status", "frameContainer", "loadSandbox", "unloadFrame",
  ];
  const elements = Object.fromEntries(ids.map((id) => [id, makeElement()]));
  elements.mediaType.value = "movie";
  elements.tmdbId.value = "27205";
  elements.season.value = "1";
  elements.episode.value = "1";
  const frames = [];
  const document = {
    getElementById(id) { return elements[id]; },
    createElement(tag) {
      assert.equal(tag, "iframe");
      const frame = makeElement();
      frames.push(frame);
      return frame;
    },
  };
  const windowListeners = {};
  const context = {
    document,
    window: { addEventListener(type, handler) { windowListeners[type] = handler; } },
    URL,
    URLSearchParams,
  };
  vm.runInNewContext(fs.readFileSync(path.join(root, "sandbox-test.js"), "utf8"), context);
  return { elements, frames, windowListeners };
}

function runEmbedPage() {
  const ids = [
    "host", "playerShell", "loadingCover", "playerTools", "settingsTrigger",
    "settingsMenu", "settingsClose", "qualitySelect", "qualityNotice", "subtitleSelect",
    "audioSelect", "speedSelect",
  ];
  const elements = Object.fromEntries(ids.map((id) => [id, makeElement()]));
  elements.qualityNotice.hidden = true;
  const parentMessages = [];
  const windowListeners = {};
  const parent = { postMessage(message, origin) { parentMessages.push({ message, origin }); } };
  const document = {
    referrer: "https://app.example/watch",
    fullscreenElement: null,
    getElementById(id) { return elements[id]; },
    createElement(tag) {
      assert.equal(tag, "option");
      return { value: "", textContent: "" };
    },
    addEventListener() {},
  };
  const context = {
    document,
    window: { parent, addEventListener(type, handler) { windowListeners[type] = handler; } },
    location: { pathname: "/embed/movie/27205", search: "" },
    URL,
    URLSearchParams,
    localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
  };
  vm.runInNewContext(fs.readFileSync(path.join(root, "embed.js"), "utf8"), context);
  return { elements, parentMessages, windowListeners };
}

test("sandbox experiment uses the fixed provider and omits popup/top-navigation grants", () => {
  const { elements, frames } = runSandboxPage();
  elements.loadSandbox.listeners.click();

  assert.equal(frames.length, 1);
  assert.equal(new URL(frames[0].src).origin, providerOrigin);
  const grants = frames[0].attributes.sandbox.split(/\s+/);
  assert.ok(grants.includes("allow-scripts"));
  assert.ok(grants.includes("allow-same-origin"));
  assert.ok(!grants.includes("allow-popups"));
  assert.ok(!grants.includes("allow-top-navigation"));
  assert.ok(!grants.includes("allow-top-navigation-by-user-activation"));
});

test("sandbox experiment rejects a nonnumeric media ID before creating a frame", () => {
  const { elements, frames } = runSandboxPage();
  elements.tmdbId.value = "https://evil.example";
  elements.testForm.listeners.submit({ preventDefault() {} });

  assert.equal(frames.length, 0);
  assert.match(elements.status.textContent, /numeric TMDB ID/);
});

test("sandbox experiment preserves the selected TV episode route", () => {
  const { elements, frames } = runSandboxPage();
  elements.mediaType.value = "tv";
  elements.tmdbId.value = "84773";
  elements.season.value = "2";
  elements.episode.value = "3";
  elements.loadSandbox.listeners.click();

  assert.equal(new URL(frames[0].src).pathname, "/embed/tv/84773/2/3");
});

test("sandbox experiment creates the normal comparison frame without sandboxing", () => {
  const { elements, frames } = runSandboxPage();
  elements.testForm.listeners.submit({ preventDefault() {} });

  assert.equal(new URL(frames[0].src).origin, providerOrigin);
  assert.equal(frames[0].attributes.sandbox, undefined);
});

test("host player forwards only trusted provider events to the embedding origin", () => {
  const { elements, parentMessages, windowListeners } = runEmbedPage();
  const frameWindow = elements.host.contentWindow;
  const onMessage = windowListeners.message;

  onMessage({ origin: providerOrigin, source: frameWindow, data: { type: "vidrift:progress", currentTime: 12 } });
  onMessage({ origin: "https://evil.example", source: frameWindow, data: { type: "vidrift:progress" } });
  onMessage({ origin: providerOrigin, source: {}, data: { type: "vidrift:progress" } });
  onMessage({ origin: providerOrigin, source: frameWindow, data: { type: "open-external" } });

  assert.equal(parentMessages.length, 1);
  assert.equal(parentMessages[0].origin, "https://app.example");
  assert.equal(parentMessages[0].message.type, "vidrift:progress");
});

test("host settings button sends player commands only to VidRift", () => {
  const { elements } = runEmbedPage();
  elements.settingsTrigger.listeners.click();

  assert.deepEqual(
    elements.host.contentWindow.messages.map(({ message, origin }) => [message.type, origin]),
    [
      ["vidrift:pause", providerOrigin],
      ["vidrift:get-state", providerOrigin],
    ],
  );
});

test("host player chooses the provider's 4K option when available", () => {
  const { elements, windowListeners } = runEmbedPage();
  const frameWindow = elements.host.contentWindow;
  windowListeners.message({
    origin: providerOrigin,
    source: frameWindow,
    data: {
      type: "vidrift:state",
      quality: "1080p",
      qualities: [
        { value: "1080p", label: "1080p" },
        { value: "2160p", label: "4K" },
      ],
      subtitles: [],
      audios: [],
      speed: 1,
      paused: true,
    },
  });

  assert.equal(elements.qualitySelect.value, "2160p");
  assert.ok(elements.host.contentWindow.messages.some(({ message }) =>
    message.type === "vidrift:set" && message.quality === "2160p"
  ));
});

test("host player reports when 4K is not available", () => {
  const { elements, windowListeners } = runEmbedPage();
  windowListeners.message({
    origin: providerOrigin,
    source: elements.host.contentWindow,
    data: {
      type: "vidrift:state",
      quality: "1080p",
      qualities: [{ value: "1080p", label: "1080p" }],
      subtitles: [],
      audios: [],
      speed: 1,
      paused: true,
    },
  });

  assert.equal(elements.qualityNotice.hidden, false);
  assert.match(elements.qualityNotice.textContent, /4K is unavailable/);
  assert.ok(!elements.host.contentWindow.messages.some(({ message }) => message.type === "vidrift:set"));
});

test("player keeps the native subtitles control visible", () => {
  const { elements } = runEmbedPage();
  const params = new URL(elements.host.src).searchParams;

  assert.equal(params.get("hide"), "settings,server");
});

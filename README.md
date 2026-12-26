# CinemaFlow player integration

This repository contains a small local preview app and a React component for
adding a documented VidRift player source to an existing React/Base44 project.
It does not host video files or provide a media-source API. Playback is handled
by the public VidRift iframe.

## Local preview

Run `python server.py`, then open `http://localhost:8080`. Movie, TV, and anime
preview routes use `/embed/movie/{tmdb_id}`,
`/embed/tv/{tmdb_id}/{season}/{episode}`, and
`/embed/anilist/{anilist_id}/{episode}`.

The regular VidRift iframe remains unsandboxed for compatibility. Use
`/sandbox-test.html` to manually compare a normal movie/TV iframe with an
experimental sandboxed iframe. The experiment is isolated to that page and
does not change the default player.

## Base44 integration

Copy `BASE44_EMBED.jsx` into the Base44 project's source and import it into the
existing movie/episode detail page. No CinemaFlow domain is needed: the
component uses the documented VidRift HTTPS embed endpoint directly.

Use this prompt in Base44:

> Integrate the `StreamingPlayer` React component from `BASE44_EMBED.jsx` into
> the existing movie and TV episode detail pages as a selectable streaming
> source. Keep the existing site's layout, navigation, and other sources.
> For movies, pass the selected title's real TMDB numeric ID and its title.
> For TV, pass the TMDB show ID, `mediaType="tv"`, and the selected season and
> episode. Never hardcode Inception or reuse another title's ID/artwork. Use
> the title only as the accessible iframe label; the TMDB ID selects content.
> Render the component responsively in the existing player area. It uses the
> documented VidRift iframe, English subtitles, fixed white accent, and a
> liquid-glass Settings menu without Source or Server choices. Keep the native
> Subtitles button visible. Prefer 4K quality when VidRift reports it as
> available. Keep native playback controls for play, seek, volume, fullscreen,
> and casting; don't add another settings overlay.
> Start playback automatically when the iframe loads. Use the signed-in user's
> existing watch-history storage: load the saved `currentTime` for this exact
> movie or episode and pass it as `resumeTime`; pass the user's ID as
> `viewerId`. Persist the component's `onProgress` payload for that user and
> title/season/episode, and clear the saved position in `onEnded`. Do not save
> one user's position as another user's.
> Preserve existing behavior for the other streaming sources.

The project does not load application-owned advertising. The public VidRift
embed is cross-origin and its provider documentation states that public embeds
include one ad. This integration does not remove or bypass provider
advertisements, verification, authentication, DRM, or other access controls.
Use a provider-supported ad-free configuration or an authorized ad-free source
if those are required; no such setting is documented by this integration.
Provider-owned fullscreen and cast buttons are inside the cross-origin iframe,
so the host app cannot put them into the same DOM flex container as its custom
settings button. The host settings button is placed in a separate aligned
control slot to avoid covering fullscreen.
The native provider Settings and Server controls are hidden; the native
Subtitles button remains available. The custom menu also provides quality,
subtitle, audio, and speed controls without exposing Source or Server selection.
The provider's loading status cannot be removed inside the cross-origin iframe.
The component covers its bottom status strip with a custom "Getting ready"
indicator until playback begins, and sends the documented `vidrift:play`
message on iframe load to request playback as early as possible. It also stores
progress locally as a device fallback, accepts Base44's `resumeTime`, and
reports progress/end through callbacks so Base44 can persist watch history
across devices.

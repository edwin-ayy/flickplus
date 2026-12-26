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
> episode. Never hardcode Inception or reuse another title's ID/artwork. Render
> the component responsively in the existing player area. The component uses
> the documented VidRift iframe, English subtitles, a fixed white accent, and
> hides the dedicated Server button. Keep the provider's own player controls for
> settings, fullscreen, and auto-hide; do not add a second settings overlay.
> Start playback automatically when the iframe loads. Use the signed-in user's
> existing watch-history storage: load the saved `currentTime` for this exact
> movie or episode and pass it as `resumeTime`; pass the user's ID as
> `viewerId`. Persist the component's `onProgress` payload for that user and
> title/season/episode, and clear the saved position in `onEnded`. Do not save
> one user's position as another user's.
> Preserve existing behavior for the other streaming sources.

The provider documentation states that public embeds include one ad. This
integration does not remove or bypass provider advertisements.
VidRift documents `hide=server` for the dedicated server button but does not
document hiding the Source row inside its Settings menu; that cross-origin
provider panel cannot be selectively restyled or modified by this component.
The provider's loading status cannot be removed inside the cross-origin iframe.
The component covers its bottom status strip with a custom "Starting video"
indicator until playback begins, and sends the documented `vidrift:play`
message on iframe load to request playback as early as possible.
It also stores progress locally as a device fallback, accepts a Base44
`resumeTime`, and reports progress/end through callbacks so Base44 can persist
watch history across devices.

from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.request import Request, urlopen
import html
import json
import re
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
CSP = (
    "default-src 'self'; "
    "base-uri 'self'; "
    "object-src 'none'; "
    "script-src 'self'; "
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
    "font-src 'self' https://fonts.gstatic.com; "
    "img-src 'self' data: https://image.tmdb.org https://media.themoviedb.org; "
    "frame-src 'self' https://embed.vidrift.net; "
    "connect-src 'self'; "
    "form-action 'self'"
)
ALLOWED_IMAGE_HOSTS = {"image.tmdb.org", "media.themoviedb.org"}

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path.startswith("/api/title/"):
            return self.serve_title(path)
        if path == "/" or path == "/docs":
            self.path = "/index.html"
        elif path.startswith("/embed/"):
            self.path = "/embed.html"
        return super().do_GET()

    def serve_title(self, path):
        parts = path.strip("/").split("/")
        if len(parts) < 4 or not parts[3].isdigit():
            self.send_error(400)
            return
        media = "tv" if parts[2] == "tv" else "movie"
        tmdb_id = parts[3]
        known = {
            "27205":{"title":"Inception","poster":"https://media.themoviedb.org/t/p/w500/ljsZTbVsrQSqZgWeep2B1QiDKuh.jpg"},
            "1084242":{"title":"Zootopia 2","poster":"https://media.themoviedb.org/t/p/w500/oJ7g2CifqpStmoYQyaLQgEU32qO.jpg"},
            "335797":{"title":"Sing","poster":"https://media.themoviedb.org/t/p/w500/rwopfpHqPCYBSgBuZwkaXXqHp14.jpg"},
            "84773":{"title":"The Lord of the Rings: The Rings of Power","poster":"","backdrop":""},
            "1429":{"title":"Attack on Titan","poster":"","backdrop":""},
            "157336":{"title":"Interstellar","poster":"","backdrop":""}
        }
        fallback = known.get(tmdb_id)
        if fallback:
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Cache-Control", "public, max-age=3600")
            self.end_headers()
            fallback["id"] = tmdb_id
            fallback.setdefault("overview", "")
            fallback.setdefault("backdrop", "")
            self.wfile.write(json.dumps(fallback).encode("utf-8"))
            return
        url = f"https://www.themoviedb.org/{media}/{tmdb_id}"
        try:
            req = Request(url, headers={"User-Agent":"Mozilla/5.0"})
            raw = urlopen(req, timeout=8).read().decode("utf-8", "replace")
            def prop(name):
                match = re.search(r'<meta[^>]+(?:property|name)=["\']' + re.escape(name) + r'["\'][^>]+content=["\']([^"\']*)', raw, re.I)
                return html.unescape(match.group(1)).strip() if match else ""
            title = prop("og:title") or prop("twitter:title")
            overview = prop("og:description") or prop("description")
            image = prop("og:image")
            backdrop = ""
            poster = ""
            image_url = urlsplit(image)
            if (
                image_url.scheme == "https"
                and image_url.hostname in ALLOWED_IMAGE_HOSTS
                and image_url.path.startswith("/t/p/")
            ):
                poster = image
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Cache-Control", "public, max-age=3600")
            self.end_headers()
            self.wfile.write(json.dumps({
                "id": tmdb_id,
                "title": re.sub(r"\s*[-–|].*$", "", title),
                "overview": overview,
                "poster": poster,
                "backdrop": backdrop
            }).encode("utf-8"))
        except Exception as exc:
            self.send_response(502)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"id":tmdb_id,"title":"","overview":"","poster":"","backdrop":"","error":str(exc)}).encode("utf-8"))

    def end_headers(self):
        self.send_header("Cross-Origin-Opener-Policy", "same-origin")
        self.send_header("Content-Security-Policy", CSP)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        super().end_headers()

if __name__ == "__main__":
    print("CinemaFlow running at http://localhost:8080")
    ThreadingHTTPServer(("0.0.0.0", 8080), Handler).serve_forever()

// Servidor estático mínimo para probar la PWA en local (sin dependencias).
// Uso:  node serve.js [puerto]   →  http://localhost:5173
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "pwa");
const PORT = Number(process.argv[2]) || 5173;

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon"
};

http
  .createServer((req, res) => {
    let rel = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (rel.endsWith("/")) rel += "index.html";
    const file = path.normalize(path.join(ROOT, rel));
    if (!file.startsWith(ROOT)) {
      res.writeHead(403).end();
      return;
    }
    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("No encontrado");
        return;
      }
      const ext = path.extname(file).toLowerCase();
      res.writeHead(200, {
        "Content-Type": TYPES[ext] || "application/octet-stream",
        // el service worker siempre se revisa en la red para detectar versiones nuevas
        "Cache-Control": path.basename(file) === "sw.js" ? "no-cache" : "public, max-age=0"
      });
      res.end(data);
    });
  })
  .listen(PORT, () => console.log(`RDC PWA en http://localhost:${PORT}`));

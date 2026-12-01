/**
 * A tiny Vite plugin that serves the gitignored `private-assets/` folder at `/private/…`,
 * but ONLY on the dev server and the preview server.
 *
 * Why a plugin instead of Vite's `public/` folder: everything in `public/` is copied into the
 * production build, so private crests and photos could end up published by accident. With this
 * plugin the files are only ever read from your disk while you play locally.
 */
import { createReadStream, existsSync, statSync } from "node:fs";
import { extname, resolve, sep } from "node:path";
import type { Connect, Plugin } from "vite";

// What to tell the browser each file type is.
const CONTENT_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".json": "application/json",
};

export function privateAssetsPlugin(folder: string): Plugin {
  // Absolute path of the private folder (resolved once).
  const root = resolve(folder);

  // The request handler shared by the dev and preview servers.
  const middleware: Connect.NextHandleFunction = (req, res, next) => {
    // Only handle URLs under /private/; everything else goes to Vite as normal.
    if (!req.url?.startsWith("/private/")) return next();
    // Strip the prefix and any query string, then decode %20 etc.
    const relative = decodeURIComponent(req.url.slice("/private/".length).split("?")[0] ?? "");
    // Work out the real file path on disk.
    const file = resolve(root, relative);
    // Security: refuse anything that escapes the folder (e.g. "/private/../package.json").
    if (file !== root && !file.startsWith(root + sep)) {
      res.statusCode = 403;
      return res.end("Forbidden");
    }
    // Only serve existing files with a known image or JSON type.
    const type = CONTENT_TYPES[extname(file).toLowerCase()];
    if (!type || !existsSync(file) || !statSync(file).isFile()) {
      res.statusCode = 404;
      return res.end("Not found");
    }
    // SVGs could contain scripts; this header stops them from running when opened directly.
    res.setHeader("Content-Security-Policy", "script-src 'none'");
    res.setHeader("Content-Type", type);
    // Don't let the browser cache private files forever (you may replace them).
    res.setHeader("Cache-Control", "no-cache");
    // Stream the file to the browser.
    createReadStream(file).pipe(res);
  };

  return {
    name: "terrace-private-assets",
    // Attach to `npm run dev`.
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    // Attach to `npm run preview` (serving a local build).
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
    // Note: no build hook, so nothing from the folder is ever written to dist/.
  };
}

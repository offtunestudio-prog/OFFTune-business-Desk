/* Stands in front of finance.offtunestudio.com. The API and the built app (one script, one style sheet, made by tools/build.mjs)
   come from the Worker; everything else is a plain file of this project. _routes.json keeps those plain files away from here. */
const HEADERS = {
  "X-Frame-Options": "DENY",
  "Content-Security-Policy": "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "Permissions-Policy": "microphone=(self), camera=(), geolocation=(), payment=()",
};
const page = r => /text\/html/.test(r.headers.get("content-type") || "");

function send(asset, cache) {
  const response = new Response(asset.body, asset);
  for (const [name, value] of Object.entries(HEADERS)) response.headers.set(name, value);
  if (cache) response.headers.set("Cache-Control", cache);
  return response;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url), path = url.pathname;
    if (path === "/api" || path.startsWith("/api/") || path === "/healthz") return env.BUSINESS_API.fetch(request);

    // The joined files carry their content in their name, so they may be kept for a year. A missing one is never kept.
    if (path.startsWith("/a/")) {
      const kept = await caches.default.match(url.href);
      if (kept) return kept;
      const file = await env.BUSINESS_API.fetch(url.href);
      if (!file.ok || page(file)) return new Response("Not here yet", { status: 404, headers: { "Cache-Control": "no-store" } });
      const response = send(file, "public, max-age=31536000, immutable");
      ctx.waitUntil(caches.default.put(url.href, response.clone()));
      return response;
    }

    // The page and the device file belong together, so both come from the same place. Without a built version the plain files are used.
    if (path === "/" || path === "/sw.js") {
      const key = url.origin + path, build = async () => {
        const built = await env.BUSINESS_API.fetch(key), text = built.ok ? await built.text() : "";
        if (!(path === "/" ? text.includes("/a/desk.") : /const SHELL=\{/.test(text))) return null;
        const headers = { "Content-Type": path === "/" ? "text/html; charset=utf-8" : "text/javascript; charset=utf-8" };
        if (path === "/") ctx.waitUntil(caches.default.put(key + "?near", new Response(text, { headers: { ...headers, "Cache-Control": "public, max-age=604800", "X-Kept": String(Date.now()) } })).catch(() => {}));
        return send(new Response(text, { headers }), "public, max-age=0, must-revalidate");
      };
      try {
        // The Worker sits beside the database, far from India. The page itself holds no data, so a copy is kept close to the
        // people who open it. It is handed out at once and renewed behind their back. A reload that asks for a fresh page gets one.
        const fresh = path !== "/" || /no-cache|no-store|max-age=0/.test(request.headers.get("cache-control") || "");
        const near = fresh ? null : await caches.default.match(key + "?near");
        if (near) {
          if (Date.now() - Number(near.headers.get("X-Kept")) > 20000) ctx.waitUntil(build().catch(() => {}));
          const page = send(near, "public, max-age=0, must-revalidate"); page.headers.delete("X-Kept"); page.headers.delete("Age");
          return page;
        }
        const built = await build(); if (built) return built;
      } catch { /* the plain file below */ }
    }
    const asset = await env.ASSETS.fetch(request);
    return send(asset, path.startsWith("/fonts/") && asset.ok ? "public, max-age=31536000, immutable" : "");
  },
};

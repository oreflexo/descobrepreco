const ASSETS = new Set(["styles.css","app.js","sections.js","config.js","logo.png","favicon.png","og.png","manifest.webmanifest","robots.txt","sitemap.xml","ads.txt","llms.txt"]);
export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (url.hostname !== "en.descobrepreco.com.br") return context.next();
  if (url.pathname === "/en" || url.pathname.startsWith("/en/")) {
    const target = new URL(url);
    target.pathname = url.pathname.slice(3) || "/";
    return Response.redirect(target.toString(), 301);
  }
  const name = url.pathname.slice(1);
  if (ASSETS.has(name)) return context.next();
  const rewrite = new URL(url);
  rewrite.pathname = url.pathname === "/" ? "/en/index.html" : "/en" + url.pathname;
  let response = await context.env.ASSETS.fetch(new Request(rewrite, context.request));
  if (response.status >= 300 && response.status < 400) {
    const location = response.headers.get("location");
    if (location) {
      const target = new URL(location, url);
      response = await context.env.ASSETS.fetch(new Request(target, context.request));
    }
  }
  return response;
}

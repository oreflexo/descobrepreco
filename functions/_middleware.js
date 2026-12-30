export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (url.hostname === 'en.descobrepreco.com.br' && url.pathname === '/') {
    return Response.redirect(url.origin + '/en/', 302);
  }
  return context.next();
}

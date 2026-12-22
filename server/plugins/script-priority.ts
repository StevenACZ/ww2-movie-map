export default defineNitroPlugin((nitro) => {
  nitro.hooks.hook("render:html", (html) => {
    const lower = (chunk: string) =>
      chunk
        .replaceAll(
          '<link rel="modulepreload"',
          '<link rel="modulepreload" fetchpriority="low"'
        )
        .replaceAll(
          '<script type="module"',
          '<script type="module" fetchpriority="low"'
        );
    html.head = html.head.map(lower);
    html.bodyAppend = html.bodyAppend.map(lower);
  });
});

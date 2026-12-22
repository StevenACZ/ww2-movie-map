export const GLYPHS = {
  "shot-back":
    '<path d="M19 5.5v13L9 12z" fill="currentColor" stroke="none"/><path d="M5.5 5.5v13"/>',
  "shot-next":
    '<path d="M5 5.5v13L15 12z" fill="currentColor" stroke="none"/><path d="M18.5 5.5v13"/>',
  back: '<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 3.8V8h4.2"/><path d="M13.6 9.2h-2.9l-.3 2.7c1.7-.7 3.6.1 3.6 1.8 0 2-2.6 2.5-3.8 1.3" stroke-width="1.5"/>',
  forward:
    '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 3.8V8h-4.2"/><path d="M13.6 9.2h-2.9l-.3 2.7c1.7-.7 3.6.1 3.6 1.8 0 2-2.6 2.5-3.8 1.3" stroke-width="1.5"/>',
  replay: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 3.5V9h5.5"/>',
  camera:
    '<rect x="2.5" y="7" width="13" height="10.5" rx="2"/><path d="m15.5 11 6-3.2v9l-6-3.2"/>',
  text: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M6 11h5M14 11h4M6 15h8M17 15h1"/>',
  link: '<path d="M10 13.5a4.2 4.2 0 0 0 6 .3l3-3a4.2 4.2 0 0 0-6-6l-1.2 1.2"/><path d="M14 10.5a4.2 4.2 0 0 0-6-.3l-3 3a4.2 4.2 0 0 0 6 6l1.2-1.2"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  shrink: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
  more: '<circle cx="5" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.7" fill="currentColor" stroke="none"/>',
} as const;

export type GlyphName = keyof typeof GLYPHS;

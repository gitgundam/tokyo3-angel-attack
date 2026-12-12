const paths = {
  roam: '<path d="M3 10.5 21 3l-7.5 18-2.2-8.3Z"/><path d="m11.3 12.7 9.1-9.1M3 18l3-3m0 6 3-3"/>',
  ascend: '<path d="m5 13 7-7 7 7M5 19l7-7 7 7"/>',
  descend: '<path d="m5 5 7 7 7-7M5 11l7 7 7-7"/>',
  cube: '<path d="m12 2 9 5v10l-9 5-9-5V7zm0 10 9-5m-9 5L3 7m9 5v10"/>',
  battle: '<path d="M3 5l8 7-8 7m10-14 8 7-8 7" stroke-width="2.6"/>',
  fist: '<path d="M5 13V6a2 2 0 0 1 4 0V4a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v2a2 2 0 0 1 4 0v7l-4 7H9l-6-7q-2-5 2-3l5 3M9 6v4m4-6v6m4-5v5"/>',
  guard: '<path d="m12 2 8 3v7q-1 6-8 10-7-4-8-10V5Z"/><path d="m8 12 3 3 5-6"/>',
  burst: '<path d="m13 2-9 12h7l-1 8 10-13h-7z"/>',
  dodge: '<path d="M2 8h5m-6 4h6m-4 4h4m3-11 10 7-10 7 3-7Z"/>',
  back: '<path d="M10 6H4v6M4 6l7 7M20 18v-4a4 4 0 0 0-4-4H9"/>',

  person: '<circle cx="12" cy="4" r="2.1"/><path d="M6 20.8 10 14l1-6 4 4 4 1M8 8.5l-3.5 5M12 14l4 2 1.5 5"/>',
  target: '<path d="m12 2 8.4 10L12 22 3.6 12Z"/><path fill="currentColor" d="m12 9 2.5 3-2.5 3-2.5-3Z"/>',
  focus: '<path d="M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5"/><circle cx="12" cy="12" r="4"/>',
  freeze:
    '<path d="M12 2v20M3.3 7 20.7 17M3.3 17 20.7 7M9 4l3 3 3-3M9 20l3-3 3 3M3 11l4-2-1-4m12 14-1-4 4-2M3 13l4 2-1 4M18 5l-1 4 4 2"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
  arrow: '<path d="M4 12h16M14 6l6 6-6 6"/>',
  jump: '<path d="M12 18V4M5 11l7-7 7 7M5 21h14"/>',
  camera: '<rect x="2.5" y="5.5" width="13" height="13" rx="2.5"/><path d="m15.5 10 5.9-3.3v10.6L15.5 14Z"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  help: '<path stroke-width="2.35" d="M7.4 8a4.65 4.65 0 0 1 9.2.6c0 3.3-4.7 3.2-4.7 6.2"/><circle cx="11.9" cy="19.1" r="1.34" fill="currentColor" stroke="none"/>',
  play: '<path fill="currentColor" stroke="none" d="M6.2 4.65C6.2 3.2 7.66 2.54 8.93 3.3l11.45 7.29c1.07.69 1.07 2.13 0 2.82L8.93 20.7c-1.27.76-2.73.1-2.73-1.35Z"/>',
  pause:
    '<rect x="5.5" y="4" width="4.56" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4.56" height="16" rx="1" fill="currentColor" stroke="none"/>',
  replay: '<path d="M4 10a8.5 8.5 0 1 1 .6 5.94M4 4v6h6"/>',
  prev: '<path d="M4 5h2.5v14H4zM19 5v14L8.5 12Z" stroke-width="1.5" fill="currentColor"/>',
  next: '<path d="M20 5h-2.5v14H20zM5 5v14l10.5-7Z" stroke-width="1.5" fill="currentColor"/>',
  sound:
    '<path d="M3 9h4l5-4v14l-5-4H3Z" fill="currentColor"/><path d="M15.7 8.4a5 5 0 0 1 0 7.2M18.8 5.6a9 9 0 0 1 0 12.8"/>',
  muted: '<path d="M3 9h4l5-4v14l-5-4H3Z" fill="currentColor"/><path d="m16.5 9.5 5 5m-5 0 5-5"/>',
  clean:
    '<path d="M3 3l18 18M10 5.2q1-.2 2-.2c6.5 0 10 7 10 7a19 19 0 0 1-3 3.9M6.3 6.9A17 17 0 0 0 2 12s3.5 7 10 7q2.6 0 4.7-1.4M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3.1"/>',
  expand: '<path stroke-width="2.15" d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/>',
  contract: '<path stroke-width="2.15" d="M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5"/>',
  mouse: '<rect x="5" y="2.3" width="14" height="19.4" rx="7"/><path d="M12 6.1v3.75"/>',
  check: '<path d="m5 12 4.5 4.5L19 7"/>',
  orbit: '<circle cx="12" cy="12" r="3"/><ellipse rx="11" ry="5" cx="12" cy="12" transform="rotate(-35 12 12)"/>',
  air: '<path d="m2 14 8-5 1-6 1-1 1 1 1 6 8 5v2l-8-2-1 4.5 2.5 2v1l-3.5-.8-3.5.8v-1l2.5-2-1-4.5-8 2Z"/>',
  map: '<path d="m2 6 6-2 8 2 6-2v14l-6 2-8-2-6 2zm6-2v14m8-12v14"/>',
  close: '<path d="m6 6 12 12m-12 0L18 6"/>',
}
export const icon = (name) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${paths[name]}</svg>`

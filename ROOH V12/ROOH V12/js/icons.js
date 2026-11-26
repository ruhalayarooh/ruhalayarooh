/* ============================================================
   Rooh — Duotone Kinetic Animated Icon Library
   Self-contained animated SVG icons with duotone accent layers
   and expressive micro-animations for every module, tab, stat,
   and action across the app.
   Exposes Rooh.icons + Rooh.ui.animIcon(name, cls).
   ============================================================ */
(function () {
  "use strict";
  window.Rooh = window.Rooh || {};

  const SVG_OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  const SVG_CLOSE = '</svg>';

  const DEFS = {
    home:
      '<path class="ai-tone ai-float" d="M4 10.5 12 3.5l8 7V20a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 20v-9.5Z" fill="currentColor" stroke="none"/>' +
      '<path d="M3 10.5 12 3l9 7.5V20a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 20v-9.5Z"/>' +
      '<path class="ai-glow" d="M9.5 21.5v-6.8a2.5 2.5 0 0 1 5 0v6.8"/>' +
      '<path class="ai-spark" d="M12 6.2 12.6 7.5 13.9 8.1 12.6 8.7 12 10 11.4 8.7 10.1 8.1 11.4 7.5Z" fill="currentColor" stroke="none"/>',

    duty:
      '<rect class="ai-tone" x="4.5" y="4.5" width="15" height="17" rx="2" fill="currentColor" stroke="none"/>' +
      '<rect x="8" y="2.5" width="8" height="3.5" rx="1"/>' +
      '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>' +
      '<path class="ai-check" d="m8.2 13.5 2.4 2.4 5.2-5.2"/>' +
      '<path class="ai-pulse" d="M8.5 18.5h7" stroke-opacity=".7"/>',

    directory:
      '<path class="ai-tone ai-wing-l" d="M12 13C9 8.2 4.3 6.5 2.2 8.3c1.2 3.3 4.3 5.5 8 5.9Z" fill="currentColor" stroke="none"/>' +
      '<path class="ai-tone ai-wing-r" d="M12 13c3-4.8 7.7-6.5 9.8-4.7-1.2 3.3-4.3 5.5-8 5.9Z" fill="currentColor" stroke="none"/>' +
      '<path class="ai-wing-l" d="M12 13C9 8.2 4.3 6.5 2.2 8.3c1.2 3.3 4.3 5.5 8 5.9"/>' +
      '<path class="ai-wing-r" d="M12 13c3-4.8 7.7-6.5 9.8-4.7-1.2 3.3-4.3 5.5-8 5.9"/>' +
      '<path class="ai-float" d="M12 10.2c1.8 0 3.2 1.5 3.2 3.4 0 2.7-3.2 5.9-3.2 5.9s-3.2-3.2-3.2-5.9c0-1.9 1.4-3.4 3.2-3.4Z"/>' +
      '<circle class="ai-spark" cx="12" cy="5.8" r="1.6" fill="currentColor" stroke="none"/>',

    calendar:
      '<rect class="ai-tone" x="3" y="9.5" width="18" height="12" rx="2" fill="currentColor" stroke="none"/>' +
      '<rect x="3" y="4.5" width="18" height="17" rx="2.5"/>' +
      '<path d="M16 2.5v4M8 2.5v4M3 9.5h18"/>' +
      '<circle class="ai-pulse" cx="12" cy="15.2" r="2.6" fill="currentColor" stroke="none"/>' +
      '<circle class="ai-ring" cx="12" cy="15.2" r="3.6" stroke-width="1.2" stroke-opacity=".55"/>',

    prayer:
      '<ellipse class="ai-aura" cx="12" cy="6.8" rx="4.5" ry="4.5" fill="currentColor" stroke="none"/>' +
      '<path class="ai-flame" d="M12 2c2 2.3 3.1 4.2 3.1 5.9a3.1 3.1 0 1 1-6.2 0c0-1.7 1.1-3.6 3.1-5.9Z" fill="currentColor" fill-opacity=".42"/>' +
      '<path class="ai-flame-core" d="M12 4.8c.9 1.1 1.4 2 1.4 2.9a1.4 1.4 0 1 1-2.8 0c0-.9.5-1.8 1.4-2.9Z" fill="currentColor" stroke="none"/>' +
      '<rect class="ai-tone" x="9" y="12.2" width="6" height="9.3" rx="1.2" fill="currentColor" stroke="none"/>' +
      '<rect x="9" y="12.2" width="6" height="9.3" rx="1.2"/>' +
      '<path d="M6.5 21.5h11"/>' +
      '<path class="ai-glow" d="M4.5 7.5h1.8M17.7 7.5h1.8"/>',

    timetable:
      '<circle class="ai-tone" cx="12" cy="12" r="9.2" fill="currentColor" stroke="none"/>' +
      '<circle cx="12" cy="12" r="9.2"/>' +
      '<path class="ai-hour" d="M12 12V7.2"/>' +
      '<path class="ai-hand" d="M12 12l3.8 2.4"/>' +
      '<circle class="ai-pulse" cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>',

    conference:
      '<circle class="ai-aura" cx="12" cy="5.5" r="3.5" fill="currentColor" stroke="none"/>' +
      '<path class="ai-glow" d="M12 2.5v5.5M9.2 5.2h5.6"/>' +
      '<path class="ai-tone ai-float" d="M6.5 11.5h11a1.5 1.5 0 0 1 1.5 1.5v4.5a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V13a1.5 1.5 0 0 1 1.5-1.5Z" fill="currentColor" stroke="none"/>' +
      '<path class="ai-float" d="M6.5 11.5h11a1.5 1.5 0 0 1 1.5 1.5v4.5a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V13a1.5 1.5 0 0 1 1.5-1.5Z"/>' +
      '<path d="M9 15.5h6"/>',

    gallery:
      '<rect class="ai-tone" x="3" y="4" width="18" height="16" rx="2.5" fill="currentColor" stroke="none"/>' +
      '<rect x="3" y="4" width="18" height="16" rx="2.5"/>' +
      '<circle class="ai-spark" cx="8.5" cy="9" r="1.8" fill="currentColor" stroke="none"/>' +
      '<path class="ai-float" d="m21 15.5-4.5-4.5a1.5 1.5 0 0 0-2.1 0L7 18.5"/>' +
      '<path class="ai-glow" d="m11 19.5-3.2-3.2a1.3 1.3 0 0 0-1.8 0L3.5 18.8"/>',

    notes:
      '<path class="ai-tone" d="M6.5 2H20v15H6.5A2.5 2.5 0 0 0 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" fill="currentColor" stroke="none"/>' +
      '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>' +
      '<path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/>' +
      '<path class="ai-page" d="M8.5 7h7.5M8.5 11h5.5"/>',

    library:
      '<path class="ai-tone" d="M2 6.5A2.5 2.5 0 0 1 4.5 4H11v16H4.5A2.5 2.5 0 0 0 2 22V6.5Z" fill="currentColor" stroke="none"/>' +
      '<path class="ai-tone ai-page" d="M22 6.5A2.5 2.5 0 0 0 19.5 4H13v16h6.5a2.5 2.5 0 0 1 2.5 2V6.5Z" fill="currentColor" stroke="none"/>' +
      '<path d="M2 6.5A2.5 2.5 0 0 1 4.5 4H11v16H4.5A2.5 2.5 0 0 0 2 22V6.5Z"/>' +
      '<path class="ai-page" d="M22 6.5A2.5 2.5 0 0 0 19.5 4H13v16h6.5a2.5 2.5 0 0 1 2.5 2V6.5Z"/>' +
      '<path class="ai-rise" d="M12 1.8 12.9 4 15.1 4.9 12.9 5.8 12 8 11.1 5.8 8.9 4.9 11.1 4 12 1.8Z" fill="currentColor" stroke="none"/>',

    notices:
      '<path class="ai-tone ai-float" d="M3 11v2a1 1 0 0 0 1 1h2.6l4.4 3.5V6.5L6.6 10H4a1 1 0 0 0-1 1Z" fill="currentColor" stroke="none"/>' +
      '<path class="ai-float" d="M3 11v2a1 1 0 0 0 1 1h2.6l4.4 3.5V6.5L6.6 10H4a1 1 0 0 0-1 1Z"/>' +
      '<path class="ai-wave" d="M14.8 9a4.6 4.6 0 0 1 0 6"/>' +
      '<path class="ai-wave-2" d="M17.8 6.4a8.2 8.2 0 0 1 0 11.2"/>',

    documents:
      '<path class="ai-tone" d="M14 2.5H7a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7.5L14 2.5Z" fill="currentColor" stroke="none"/>' +
      '<path d="M14 2.5H7a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7.5L14 2.5Z"/>' +
      '<path d="M14 2.5v5h5"/>' +
      '<path class="ai-page" d="M9 12.5h6M9 16.5h4.5"/>',

    vehicles:
      '<g class="ai-drive">' +
      '<path class="ai-tone" d="M3 14V8.5A2.5 2.5 0 0 1 5.5 6h9.6a2.5 2.5 0 0 1 2 .9l3.1 4.1a2 2 0 0 1 .4 1.2V14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" fill="currentColor" stroke="none"/>' +
      '<path d="M3 14V8.5A2.5 2.5 0 0 1 5.5 6h9.6a2.5 2.5 0 0 1 2 .9l3.1 4.1a2 2 0 0 1 .4 1.2V14a2 2 0 0 1-2 2h-.6"/>' +
      '<path d="M3 14a2 2 0 0 0 2 2h.6M9.5 16h5"/>' +
      '<path d="M8 6v5h11.5"/>' +
      '<circle class="ai-spark" cx="20.6" cy="13" r=".9" fill="currentColor" stroke="none"/>' +
      '</g>' +
      '<circle class="ai-spin" cx="7.5" cy="17" r="2"/>' +
      '<circle class="ai-spin" cx="16.5" cy="17" r="2"/>',

    chronicle:
      '<path class="ai-tone" d="M19 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12v18Z" fill="currentColor" stroke="none"/>' +
      '<path d="M19 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12v18Z"/>' +
      '<path class="ai-glow" d="M9.2 8h6.2M9.2 12h6.2M9.2 16h3.8"/>' +
      '<path class="ai-rise" d="M17.2 2v4.5L15.6 5.3 14 6.5V2" fill="currentColor" fill-opacity=".4"/>',

    profile:
      '<circle class="ai-tone ai-float" cx="12" cy="8.5" r="3.6" fill="currentColor" stroke="none"/>' +
      '<circle class="ai-float" cx="12" cy="8.5" r="3.6"/>' +
      '<path d="M5 20a7 7 0 0 1 14 0"/>' +
      '<circle class="ai-spin" cx="12" cy="8.5" r="6.2" stroke-dasharray="2.4 3.2" stroke-opacity=".55"/>',

    upload:
      '<path class="ai-tone" d="M4 16.5v2A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5v-2H4Z" fill="currentColor" stroke="none"/>' +
      '<path d="M4 16.5v2A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5v-2"/>' +
      '<g class="ai-rise"><path d="M12 15.5V4"/><path d="m7.2 8.8 4.8-4.8 4.8 4.8"/></g>',

    batches:
      '<path class="ai-tone ai-float" d="M2 10 12 5l10 5-10 5-10-5Z" fill="currentColor" stroke="none"/>' +
      '<path class="ai-float" d="M2 10 12 5l10 5-10 5-10-5Z"/>' +
      '<path d="M6 12.2v4.3c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-4.3"/>' +
      '<path class="ai-sway" d="M20.5 10.5V17.5"/>' +
      '<circle class="ai-sway" cx="20.5" cy="18.2" r="1" fill="currentColor" stroke="none"/>',

    rollphotos:
      '<path class="ai-tone" d="M4 8.5A2.5 2.5 0 0 1 6.5 6h2l1.4-2h4.2l1.4 2h2A2.5 2.5 0 0 1 20 8.5v9A2.5 2.5 0 0 1 17.5 20h-11A2.5 2.5 0 0 1 4 17.5v-9Z" fill="currentColor" stroke="none"/>' +
      '<path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h2l1.4-2h4.2l1.4 2h2A2.5 2.5 0 0 1 20 8.5v9A2.5 2.5 0 0 1 17.5 20h-11A2.5 2.5 0 0 1 4 17.5v-9Z"/>' +
      '<circle class="ai-pulse" cx="12" cy="13" r="3.6"/>' +
      '<circle class="ai-spark" cx="17.2" cy="9" r="1.2" fill="currentColor" stroke="none"/>',

    ttmanage:
      '<circle class="ai-tone" cx="12" cy="12" r="4" fill="currentColor" stroke="none"/>' +
      '<circle cx="12" cy="12" r="3"/>' +
      '<path class="ai-spin" d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.79 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>',

    anon:
      '<path class="ai-tone ai-float" d="M3 10c3-2.2 6-2.2 9 0 3-2.2 6-2.2 9 0v3.5c0 3.6-3.2 6-6.3 5.2-1.1-.3-2-.9-2.7-1.7-.7.8-1.6 1.4-2.7 1.7C6.2 19.5 3 17.1 3 13.5V10Z" fill="currentColor" stroke="none"/>' +
      '<path class="ai-float" d="M3 10c3-2.2 6-2.2 9 0 3-2.2 6-2.2 9 0v3.5c0 3.6-3.2 6-6.3 5.2-1.1-.3-2-.9-2.7-1.7-.7.8-1.6 1.4-2.7 1.7C6.2 19.5 3 17.1 3 13.5V10Z"/>' +
      '<circle class="ai-blink" cx="8.2" cy="13" r="1.3" fill="currentColor" stroke="none"/>' +
      '<circle class="ai-blink" cx="15.8" cy="13" r="1.3" fill="currentColor" stroke="none"/>',

    admin:
      '<path class="ai-tone ai-float" d="m3 17 1.8-9.5L9.5 12 12 5.5 14.5 12l4.7-4.5L21 17H3Z" fill="currentColor" stroke="none"/>' +
      '<path class="ai-float" d="m3 17 1.8-9.5L9.5 12 12 5.5 14.5 12l4.7-4.5L21 17H3Z"/>' +
      '<path d="M5 20h14"/>' +
      '<circle class="ai-spark" cx="12" cy="3.6" r="1.2" fill="currentColor" stroke="none"/>' +
      '<circle class="ai-pulse" cx="4.8" cy="5.5" r=".9" fill="currentColor" stroke="none"/>' +
      '<circle class="ai-pulse" cx="19.2" cy="5.5" r=".9" fill="currentColor" stroke="none"/>',

    board:
      '<rect class="ai-tone" x="2.5" y="4" width="19" height="13" rx="2.2" fill="currentColor" stroke="none"/>' +
      '<rect x="2.5" y="4" width="19" height="13" rx="2.2"/>' +
      '<path d="M8 20.5h8M12 17v3.5"/>' +
      '<path class="ai-check" d="M6.2 12.8 9.5 9.4l3 2.7 5-5"/>',

    games:
      '<rect class="ai-tone ai-float" x="3" y="7" width="18" height="11" rx="5" fill="currentColor" stroke="none"/>' +
      '<rect class="ai-float" x="3" y="7" width="18" height="11" rx="5"/>' +
      '<path class="ai-float" d="M8 10.5v4M6 12.5h4"/>' +
      '<circle class="ai-pulse" cx="15.5" cy="11.2" r="1.15" fill="currentColor" stroke="none"/>' +
      '<circle class="ai-spark" cx="17.5" cy="13.8" r="1.15" fill="currentColor" stroke="none"/>',

    about:
      '<path class="ai-tone" d="m5 11 7-4 7 4v9.5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V11Z" fill="currentColor" stroke="none"/>' +
      '<circle class="ai-aura" cx="12" cy="4.5" r="3" fill="currentColor" stroke="none"/>' +
      '<path class="ai-glow" d="M12 2v4.8M9.8 4.4h4.4"/>' +
      '<path d="m5 11 7-4 7 4v9.5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V11Z"/>' +
      '<path class="ai-pulse" d="M10 21.5v-5a2 2 0 0 1 4 0v5"/>',

    health:
      '<path class="ai-tone" d="M12 2.5 4.5 5.8v5.7c0 5 3.2 8.7 7.5 10 4.3-1.3 7.5-5 7.5-10V5.8L12 2.5Z" fill="currentColor" stroke="none"/>' +
      '<path d="M12 2.5 4.5 5.8v5.7c0 5 3.2 8.7 7.5 10 4.3-1.3 7.5-5 7.5-10V5.8L12 2.5Z"/>' +
      '<path class="ai-check" d="m8.6 12.2 2.3 2.3 4.7-4.8"/>',

    bell:
      '<g class="ai-bell">' +
      '<path class="ai-tone" d="M6 8.5a6 6 0 0 1 12 0c0 6.5 2.5 8.5 2.5 8.5H3.5S6 15 6 8.5Z" fill="currentColor" stroke="none"/>' +
      '<path d="M6 8.5a6 6 0 0 1 12 0c0 6.5 2.5 8.5 2.5 8.5H3.5S6 15 6 8.5Z"/>' +
      '<path d="M10.2 20.5a2 2 0 0 0 3.6 0"/>' +
      '</g>',

    sun:
      '<circle class="ai-tone ai-pulse" cx="12" cy="12" r="4.5" fill="currentColor" stroke="none"/>' +
      '<circle class="ai-pulse" cx="12" cy="12" r="4"/>' +
      '<g class="ai-spin">' +
      '<path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>' +
      '</g>',

    moon:
      '<path class="ai-tone ai-float" d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" fill="currentColor" stroke="none"/>' +
      '<path class="ai-float" d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z"/>' +
      '<path class="ai-spark" d="M17.5 4.2v2.8M16.1 5.6h2.8"/>',

    eye:
      '<path class="ai-tone" d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z" fill="currentColor" stroke="none"/>' +
      '<path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z"/>' +
      '<circle class="ai-blink" cx="12" cy="12" r="3"/>',

    menu:
      '<path d="M4 7h16"/>' +
      '<path class="ai-float" d="M4 12h16"/>' +
      '<path d="M4 17h12"/>',

    more:
      '<rect class="ai-tone ai-pulse" x="4" y="4" width="6.5" height="6.5" rx="1.6" fill="currentColor" stroke="none"/>' +
      '<rect class="ai-pulse" x="4" y="4" width="6.5" height="6.5" rx="1.6"/>' +
      '<rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/>' +
      '<rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/>' +
      '<rect class="ai-tone ai-spark" x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" fill="currentColor" stroke="none"/>' +
      '<rect class="ai-spark" x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/>',

    back:
      '<g class="ai-back"><path d="M19 12H5"/><path d="m11 6-6 6 6 6"/></g>',

    video:
      '<rect class="ai-tone" x="2.5" y="5" width="19" height="14" rx="2.5" fill="currentColor" stroke="none"/>' +
      '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/>' +
      '<polygon class="ai-pulse" points="10,8.8 16.5,12 10,15.2" fill="currentColor" stroke="none"/>',

    scripture:
      '<circle class="ai-aura" cx="12" cy="9" r="5" fill="currentColor" stroke="none"/>' +
      '<path class="ai-glow" d="M12 2.2v19.6M6 8.5h12"/>' +
      '<circle class="ai-spark" cx="12" cy="8.5" r="1.8" fill="currentColor" stroke="none"/>',

    external:
      '<path d="M14 4h6v6"/>' +
      '<path class="ai-rise" d="M10 14 20 4"/>' +
      '<path d="M19 13.5v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5"/>',

    users:
      '<circle class="ai-tone ai-float" cx="9" cy="7" r="3.5" fill="currentColor" stroke="none"/>' +
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>' +
      '<circle class="ai-float" cx="9" cy="7" r="3.5"/>' +
      '<path class="ai-pulse" d="M22 21v-2a4 4 0 0 0-3-3.87"/>' +
      '<path class="ai-pulse" d="M16 3.5a3.5 3.5 0 0 1 0 7"/>',

    pin:
      '<path class="ai-tone ai-float" d="M7 4h10l-1.5 6 2 3H6.5l2-3L7 4Z" fill="currentColor" stroke="none"/>' +
      '<path class="ai-float" d="M12 17v5M7 4h10l-1.5 6 2 3H6.5l2-3L7 4Z"/>',

    sparkle:
      '<path class="ai-spark" d="m12 2.2 2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6Z" fill="currentColor" fill-opacity=".38"/>' +
      '<circle class="ai-pulse" cx="18.5" cy="5.5" r="1.1" fill="currentColor" stroke="none"/>',

    check:
      '<circle class="ai-tone" cx="12" cy="12" r="9" fill="currentColor" stroke="none"/>' +
      '<path class="ai-check" d="m5.5 12.5 4.3 4.3 8.7-8.8"/>',

    download:
      '<path class="ai-tone" d="M4 16.5v2A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5v-2H4Z" fill="currentColor" stroke="none"/>' +
      '<path d="M4 16.5v2A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5v-2"/>' +
      '<g class="ai-rise"><path d="M12 4v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/></g>',

    plus:
      '<circle class="ai-tone" cx="12" cy="12" r="9" fill="currentColor" stroke="none"/>' +
      '<path class="ai-spark" d="M12 6.5v11M6.5 12h11"/>',

    edit:
      '<path class="ai-tone ai-float" d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" fill="currentColor" stroke="none"/>' +
      '<path class="ai-float" d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>',

    trash:
      '<path class="ai-tone" d="M6 7h12l-1 13a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 20L6 7Z" fill="currentColor" stroke="none"/>' +
      '<path class="ai-float" d="M3 6h18M8.5 6V4a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v2"/>' +
      '<path d="M6 7h12l-1 13a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 20L6 7Z"/>'
  };

  function animIcon(name, cls) {
    const inner = DEFS[name] || DEFS.sparkle;
    return '<span class="anim-ic' + (cls ? " " + cls : "") + '" data-ai="' + name + '">' +
      SVG_OPEN + inner + SVG_CLOSE + '</span>';
  }

  Rooh.icons = { DEFS, animIcon };
})();

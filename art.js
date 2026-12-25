/** art.js — ikon, logo, dan ilustrasi kemasan SVG (dibuat di browser, bekerja offline). */
const Icons = (() => {
  const P = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.6 12h11L21 7H6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 15-5 16 0"/>', home: '<path d="m3 11 9-8 9 8v10h-6v-6H9v6H3z"/>',
    grid: '<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>', receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM8 8h8M8 12h8"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>', chat: '<path d="M4 20l1.5-4.5A8 8 0 1 1 9 19z"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>', edit: '<path d="M4 20h4L20 8l-4-4L4 16z"/>', box: '<path d="m3 7 9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10"/>',
    tag: '<path d="M3 3h8l10 10-8 8L3 11z"/><circle cx="7.5" cy="7.5" r="1"/>', down: '<path d="M12 3v13m-5-5 5 5 5-5M4 21h16"/>', up: '<path d="M12 16V3m-5 5 5-5 5 5M4 21h16"/>',
    swap: '<path d="M4 8h14l-4-4M20 16H6l4 4"/>', check: '<path d="m5 12 5 5 9-10"/>', truck: '<path d="M2 6h12v11H2zM14 10h4l4 4v3h-8"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
    wallet: '<path d="M3 6h15v3M3 6v13h18V9H5a2 2 0 0 1-2-3z"/><circle cx="16" cy="14" r="1"/>', chart: '<path d="M4 3v18h17M8 17v-5M13 17V8M18 17v-8"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/>', logout: '<path d="M10 4H4v16h6M15 8l4 4-4 4M19 12H9"/>',
    store: '<path d="M3 9l2-5h14l2 5c0 3-4 3-4.500 0-.5 3-4.500 3-4.500 0 0 3-4 3-4.500 0C7 12 3 12 3 9zM5 12v9h14v-9"/>', printer: '<path d="M7 8V3h10v5M7 17H3V8h18v9h-4M7 14h10v7H7z"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.500 1.500m11 11L19 19m0-14-1.500 1.500m-11 11L5 19"/>',
    star: '<path d="m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.2L12 17.100 6.400 20.200l1.200-6.200L3 9.600l6.300-.8z"/>', pin: '<path d="M12 21s-7-6-7-12a7 7 0 0 1 14 0c0 6-7 12-7 12z"/><circle cx="12" cy="9" r="2.500"/>',
    barcode: '<path d="M4 5v14M7 5v14M11 5v14M13 5v14M17 5v14M20 5v14"/>', alert: '<path d="M12 3 2 20h20zM12 10v4M12 17h.01"/>', left: '<path d="m15 5-7 7 7 7"/>', right: '<path d="m9 5 7 7-7 7"/>',
    users: '<circle cx="9" cy="8" r="4"/><path d="M2 21c1-6 13-6 14 0M16 4a4 4 0 0 1 0 8M18 15c3 1 4 3 4 6"/>', db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>'
  };
  return (name, size = 20) => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || P.box}</svg>`;
})();

const Art = (() => {
  const x = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uri = svg => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  const PALETTE = [['#dc2626', '#fef3c7'], ['#047857', '#ecfdf5'], ['#1d4ed8', '#dbeafe'], ['#ea580c', '#fff7ed'], ['#7c3aed', '#f3e8ff'], ['#be185d', '#fce7f3'], ['#b45309', '#fef9c3'], ['#0f766e', '#ccfbf1'], ['#b91c1c', '#ffffff'], ['#1e3a8a', '#fde68a']];

  const LOGO_SVG = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffffff"/><stop offset="1" stop-color="#d1fae5"/></linearGradient><linearGradient id="o" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#fbbf24"/><stop offset=".5" stop-color="#f97316"/><stop offset="1" stop-color="#ea580c"/></linearGradient></defs><rect width="512" height="512" rx="112" fill="url(#b)"/><g transform="translate(256 256) scale(1.08) translate(-256 -261)"><path fill="#047857" d="M112 236 256 122l144 114v160a36 36 0 0 1-36 36H148a36 36 0 0 1-36-36Z"/><path fill="none" stroke="url(#o)" stroke-width="44" stroke-linecap="round" stroke-linejoin="round" d="M72 242 256 96l184 146"/><g fill="none" stroke="#fff" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"><path d="M166 250h28l30 100h112l26-76H204"/></g><circle cx="236" cy="390" r="19" fill="#fbbf24"/><circle cx="322" cy="390" r="19" fill="#fbbf24"/></g></svg>`;
  const logo = () => { const s = DB.settings(); return s.logo || uri(LOGO_SVG(s.primaryColor)); };

  /** Teks label: maksimal 2 baris. */
  function words(text, max) {
    const out = [''];
    String(text).split(/\s+/).forEach(w => {
      const cur = out[out.length - 1];
      if (!cur) out[out.length - 1] = w.slice(0, max);
      else if ((cur + ' ' + w).length <= max) out[out.length - 1] = cur + ' ' + w;
      else if (out.length < 2) out.push(w.slice(0, max));
    });
    return out;
  }
  const t = (str, px, py, size, fill, extra = '') => `<text x="${px}" y="${py}" font-family="Arial,Helvetica,sans-serif" font-size="${size}" font-weight="700" text-anchor="middle" fill="${fill}" ${extra}>${x(str)}</text>`;

  function kind(p) {
    const s = p.subcategory || '', n = (p.name || '').toLowerCase(), u = p.unit;
    if (s === 'Telur' || n.includes('telur')) return 'egg';
    if (s === 'Sayur') return 'produce';
    if (s === 'Beras') return 'sack';
    if (u === 'galon') return 'gallon';
    if (u === 'kaleng') return 'can';
    if (u === 'sachet') return 'sachet';
    if (u === 'tube') return 'tube';
    if (u === 'kotak' || u === 'box') return 'milk';
    if (u === 'batang') return 'bar';
    if (s === 'Mie Instan') return u === 'cup' ? 'cup' : 'noodle';
    if (u === 'cup' || u === 'pot') return 'cup';
    if (s === 'Minyak Goreng') return u === 'pouch' ? 'pouch' : 'oil';
    if (u === 'botol') return 'bottle';
    if (p.category === 'Rokok') return 'cigarette';
    if (s === 'Popok') return 'diaper';
    if (p.category === 'Frozen Food') return 'frozen';
    if (p.category === 'Gula & Tepung') return 'flour';
    if (p.category === 'Makanan & Snack') return 'snack';
    if (u === 'pouch' || p.category === 'Rumah Tangga' && u === 'bungkus') return 'pouch';
    if (s === 'Alat Tulis' || s.startsWith('Peralatan') || s.startsWith('Aksesoris') || s === 'Lampu' || s === 'Baterai') return 'box';
    return 'pouch';
  }

  function draw(p) {
    const k = kind(p), [c, bg] = PALETTE[hash(p.brand || p.name) % PALETTE.length];
    const brand = String(p.brand || 'WARUNG').toUpperCase().slice(0, 13);
    const variant = String(p.name || '').replace(new RegExp(String(p.brand || '~').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '').replace(p.size || '~', '').trim() || p.subcategory || '';
    const label = (cy, w = 112, fill = '#fff', ink = c) => {
      const lines = words(variant, 17);
      return `<rect x="${100 - w / 2}" y="${cy - 26}" width="${w}" height="54" rx="8" fill="${fill}"/>` +
        t(brand, 100, cy - 9, Math.min(17, (w - 8) * 1.500 / Math.max(brand.length, 1)), ink) +
        lines.map((l, i) => t(l, 100, cy + 7 + i * 12, 10.500, '#334155')).join('') ;
    };
    const size = (cy, ink = '#fff') => t(p.size || '', 100, cy, 12, ink);
    const shine = (px, py, h) => `<rect x="${px}" y="${py}" width="9" height="${h}" rx="4.500" fill="#fff" opacity=".35"/>`;
    const S = {
      sack: () => `<path d="M52 40q48 14 96 0l-8 18q28 40 24 108-2 16-20 16H56q-18 0-20-16-4-68 24-108z" fill="${bg}" stroke="${c}" stroke-width="3"/><path d="M58 58h84" stroke="${c}" stroke-width="6" stroke-dasharray="5 4"/><path d="M40 140h120v26q-2 14-17 14H57q-15 0-17-14z" fill="${c}"/>${label(108, 104)}${t('BERAS', 100, 157, 15, '#fff')}${size(172)}`,
      bottle: () => { const water = /mineral/i.test(p.subcategory); const body = water ? '#bae6fd' : c; return `<rect x="85" y="14" width="30" height="16" rx="4" fill="${water ? '#2563eb' : '#334155'}"/><path d="M86 30h28v16q26 14 26 34v94q0 14-14 14H74q-14 0-14-14V80q0-20 26-34z" fill="${body}"/>${shine(68, 76, 98)}<rect x="60" y="92" width="80" height="62" fill="${water ? c : bg}"/>${label(121, 76)}${size(176, water ? '#0c4a6e' : '#fff')}`; },
      oil: () => `<rect x="86" y="14" width="28" height="18" rx="4" fill="#dc2626"/><path d="M84 32h32l4 16q28 8 28 30v96q0 14-14 14H66q-14 0-14-14V78q0-22 28-30z" fill="#fbbf24"/>${shine(62, 74, 100)}<rect x="52" y="90" width="96" height="66" fill="${c}"/>${label(121, 88)}${size(177, '#78350f')}`,
      pouch: () => `<path d="M62 24h76l8 18q18 70 8 130-2 14-18 14H64q-16 0-18-14-10-60 8-130z" fill="${c}"/><path d="M60 40h80" stroke="#fff" stroke-width="3" stroke-dasharray="3 3" opacity=".8"/>${shine(58, 56, 108)}${label(104, 90, bg)}<circle cx="100" cy="155" r="16" fill="#fbbf24"/>${size(177)}`,
      noodle: () => `<path d="M28 52l8 6 8-6 8 6 8-6 8 6 8-6 8 6 8-6 8 6 8-6 8 6 8-6 8 6 8-6 8 6 8-6 8 6v94l-8 6-8-6-8 6-8-6-8 6-8-6-8 6-8-6-8 6-8-6-8 6-8-6-8 6-8-6-8 6-8-6-8 6z" fill="${c}"/>${label(90, 112, bg)}<ellipse cx="100" cy="136" rx="46" ry="14" fill="#fde68a"/><path d="M62 134q9-9 18 0t18 0 18 0 18 0" fill="none" stroke="#d97706" stroke-width="3"/>${size(164, c)}`,
      cup: () => `<ellipse cx="100" cy="46" rx="60" ry="12" fill="#e2e8f0"/><path d="M42 50h116l-17 130q-2 8-10 8H69q-8 0-10-8z" fill="${c}"/>${shine(60, 66, 100)}${label(110, 92)}${size(172)}`,
      can: () => `<path d="M58 40v134q0 14 42 14t42-14V40z" fill="${c}"/><ellipse cx="100" cy="40" rx="42" ry="12" fill="#cbd5e1"/><ellipse cx="100" cy="40" rx="30" ry="7" fill="#94a3b8"/>${shine(68, 58, 112)}${label(108, 84)}${size(166)}`,
      milk: () => `<path d="M62 52l20-30h54l14 30z" fill="${bg}" stroke="${c}" stroke-width="3"/><rect x="58" y="52" width="92" height="134" rx="5" fill="${c}"/>${shine(64, 60, 118)}${label(100, 84)}<path d="M58 140q23-18 46 0t46 0v46H58z" fill="#fff" opacity=".9"/>${size(170, c)}`,
      sachet: () => `<g transform="rotate(-9 100 100)"><rect x="42" y="40" width="66" height="122" rx="4" fill="${c}" opacity=".55"/></g><rect x="62" y="30" width="80" height="146" rx="5" fill="${c}"/><path d="M62 42h80M62 164h80" stroke="#fff" stroke-width="3" stroke-dasharray="2 3"/><g transform="translate(2 0)">${label(92, 70)}</g>${t(p.size || '', 102, 148, 12, '#fff')}`,
      tube: () => `<path d="M52 48h96l-20 112H72z" fill="${c}"/><rect x="48" y="36" width="104" height="14" rx="3" fill="#cbd5e1"/><rect x="80" y="160" width="40" height="28" rx="6" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/>${label(94, 76)}${size(146)}`,
      bar: () => `<rect x="26" y="62" width="148" height="80" rx="24" fill="${c}"/><rect x="26" y="62" width="148" height="80" rx="24" fill="none" stroke="${bg}" stroke-width="5"/>${label(101, 108)}${t(p.size || '', 100, 164, 12, c)}`,
      cigarette: () => `<rect x="60" y="28" width="80" height="150" rx="5" fill="#f8fafc" stroke="#64748b" stroke-width="3"/><rect x="60" y="28" width="80" height="44" fill="#475569"/>${label(112, 74)}${t('18+', 100, 165, 14, '#b91c1c')}`,
      diaper: () => `<rect x="38" y="40" width="124" height="144" rx="18" fill="${c}"/><path d="M76 40q24-30 48 0" fill="none" stroke="${c}" stroke-width="9"/>${label(86, 104, bg)}<path d="M62 126h76l-8 26q-16 6-20 20H90q-4-14-20-20z" fill="#fff"/>${t(p.size || '', 100, 142, 12, c)}`,
      frozen: () => `<path d="M42 34h116l-6 10 6 132q-58 14-116 0l6-132z" fill="#0ea5e9"/>${label(82, 100)}<g fill="#f59e0b"><ellipse cx="74" cy="138" rx="22" ry="13"/><ellipse cx="118" cy="132" rx="24" ry="14"/><ellipse cx="100" cy="154" rx="24" ry="13"/></g>${t('❄ BEKU ' + (p.size || ''), 100, 176, 11, '#fff')}`,
      snack: () => `<path d="M46 30l9 7 9-7 9 7 9-7 9 7 9-7 9 7 9-7 9 7 9-7 9 7 9-7v7q-14 63 0 130v7l-9-7-9 7-9-7-9 7-9-7-9 7-9-7-9 7-9-7-9 7-9-7-9 7v-7q14-67 0-130z" fill="${c}"/>${shine(58, 54, 100)}${label(90, 92, bg)}<g fill="#fbbf24" stroke="#d97706"><ellipse cx="84" cy="136" rx="20" ry="12" transform="rotate(-20 84 136)"/><ellipse cx="116" cy="138" rx="20" ry="12" transform="rotate(18 116 138)"/></g>${size(165)}`,
      flour: () => `<path d="M56 40h88l8 134q0 12-12 12H60q-12 0-12-12z" fill="${bg}" stroke="${c}" stroke-width="3"/><path d="M56 40l6-16h76l6 16z" fill="${c}"/>${label(98, 88, c, '#fde047').replace('#334155', '#fff').replace('#334155', '#fff')}<path d="M70 166q30-42 60 0z" fill="#fff" stroke="#cbd5e1" stroke-width="2"/>${t(p.size || '', 100, 180, 11, c)}`,
      gallon: () => `<rect x="84" y="14" width="32" height="18" rx="4" fill="#1d4ed8"/><path d="M84 32h32q42 8 42 40v100q0 16-18 16H60q-18 0-18-16V72q0-32 42-40z" fill="#7dd3fc"/>${shine(52, 70, 104)}${label(112, 96)}${size(174, '#0c4a6e')}`,
      box: () => `<path d="M42 58l24-24h96l-24 24z" fill="${bg}" stroke="${c}" stroke-width="3"/><path d="M138 58l24-24v116l-24 26z" fill="${c}" opacity=".7"/><rect x="42" y="58" width="96" height="118" fill="${c}"/><g transform="translate(-10 0)">${label(108, 84)}</g>${t(p.size || '', 90, 162, 12, '#fff')}`,
      egg: () => `<path d="M24 118h152l-14 50q-2 8-12 8H50q-10 0-12-8z" fill="#a8a29e"/>${[[52, 104], [100, 98], [148, 104], [76, 116], [124, 116]].map(([a, b]) => `<ellipse cx="${a}" cy="${b}" rx="23" ry="30" fill="${/asin/i.test(p.name) ? '#bae6fd' : '#f2c08d'}" stroke="#c2854b" stroke-width="2"/><ellipse cx="${a - 8}" cy="${b - 12}" rx="5" ry="8" fill="#fff" opacity=".5"/>`).join('')}<rect x="50" y="138" width="100" height="30" rx="6" fill="#fff"/>${t('TELUR ' + (p.size || ''), 100, 158, 13, '#92400e')}`,
      produce: () => {
        const n = p.name.toLowerCase();
        const col = n.includes('merah') ? '#a21caf' : n.includes('putih') ? '#f5f5f4' : n.includes('cabai') || n.includes('tomat') ? '#dc2626' : n.includes('wortel') ? '#f97316' : n.includes('kentang') ? '#d6a15c' : n.includes('tahu') ? '#fefce8' : '#c9a66b';
        const shape = n.includes('cabai') || n.includes('wortel') ? [60, 90, 120, 145].map((a, i) => `<path d="M${a} ${50 + i * 6}q22 40-6 98q-22-48-6-98z" fill="${col}"/><path d="M${a - 8} ${52 + i * 6}l4-22 8 20z" fill="#16a34a"/>`).join('')
          : /tahu|tempe/.test(n) ? `<rect x="44" y="70" width="112" height="78" rx="8" fill="${col}" stroke="#a8a29e" stroke-width="3"/><path d="M44 96h112M44 122h112M82 70v78M119 70v78" stroke="#a8a29e" stroke-width="2"/>`
            : [[70, 92], [124, 86], [98, 126], [60, 138], [142, 132]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="31" fill="${col}" stroke="#78716c" stroke-width="2"/><circle cx="${a - 10}" cy="${b - 10}" r="7" fill="#fff" opacity=".4"/>`).join('');
        return `${shape}<rect x="42" y="160" width="116" height="28" rx="7" fill="#047857"/>${t('SEGAR ' + (p.size || ''), 100, 179, 12, '#fff')}`;
      }
    };
    return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="16 12 168 186"><ellipse cx="100" cy="190" rx="66" ry="6" fill="#0f172a" opacity=".1"/>${(S[k] || S.pouch)()}</svg>`);
  }

  const memo = new Map();
  function product(p) {
    if (p.image) return p.image;
    const key = [p.name, p.brand, p.size, p.unit, p.subcategory, p.category].join('|');
    if (!memo.has(key)) memo.set(key, draw(p));
    return memo.get(key);
  }
  const fallback = uri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect x="50" y="50" width="100" height="120" rx="10" fill="#d1fae5" stroke="#047857" stroke-width="4"/><text x="100" y="118" font-family="Arial" font-size="18" text-anchor="middle" fill="#047857">Produk</text></svg>');
  // Satu penangan untuk semua gambar yang gagal dimuat (mis. foto unggahan rusak).
  document.addEventListener('error', e => {
    const img = e.target;
    if (img.tagName === 'IMG' && img.src !== fallback) img.src = fallback;
  }, true);

  const CAT_SAMPLE = {
    sack: ['', 'Beras', 'karung', '5kg', 'Beras'], oil: ['Minyak Goreng', 'Minyak Goreng', 'botol', '1L'], flour: ['Gula & Tepung', 'Tepung', 'kg', '1kg'], noodle: ['Mie Instan', 'Mie Instan', 'bungkus', ''],
    bottle: ['Minuman', 'Air Mineral', 'botol', ''], milk: ['Susu', 'Susu UHT', 'kotak', ''], snack: ['Makanan & Snack', 'Keripik', 'bungkus', ''], sauce: ['Bumbu Dapur', 'Bumbu Masak', 'botol', ''],
    tube: ['Perawatan Tubuh', 'Pasta Gigi', 'tube', ''], detergent: ['Rumah Tangga', 'Deterjen', 'pouch', ''], diaper: ['Kebutuhan Bayi', 'Popok', 'pack', ''], frozen: ['Frozen Food', 'Makanan Beku', 'bungkus', ''],
    egg: ['', 'Telur', 'kg', ''], cigarette: ['Rokok', '', 'bungkus', ''], box: ['Lainnya', 'Peralatan Harian', 'pcs', '']
  };
  const category = c => {
    const [cat, sub, unit, size] = CAT_SAMPLE[c.art] || CAT_SAMPLE.box;
    return product({ name: c.name.split(' ')[0], brand: c.name.split(' ')[0], category: cat, subcategory: sub, unit, size });
  };
  return { product, category, logo, uri, LOGO_SVG, fallback };
})();

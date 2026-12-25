/**
 * database.js — satu-satunya lapisan akses data (localStorage).
 * - Semua perubahan lewat DB.tx(fn): berhasil seluruhnya atau dibatalkan seluruhnya.
 * - Schema versioning + migrasi; data lama tidak pernah dihapus oleh pembaruan.
 */
const PREFIX = 'WARUNG_SEMBAKO_';
const DB_KEY = PREFIX + 'db';
const LEGACY_KEY = 'app_database_v1';          // data KOPDAR lama (hanya dibaca)
const SCHEMA_VERSION = 3;                      // KOPDAR memakai versi 1-2

/**
 * Jika localStorage penuh atau diblokir (mis. pratinjau di aplikasi editor),
 * data dialihkan ke sessionStorage (hilang saat tab ditutup), lalu ke memori.
 */
const Safe = (() => {
  const mem = new Map();
  const temp = k => {
    if (mem.has(k)) return mem.get(k);
    try { return sessionStorage.getItem(k); } catch (e) { return null; }
  };
  const dropTemp = k => { mem.delete(k); try { sessionStorage.removeItem(k); } catch (e) { /* abaikan */ } };
  return {
    isTemp: k => temp(k) !== null,
    /** Salinan sementara dipindah ke localStorage bila tidak menimpa data lain. */
    promote(k) {
      const t = temp(k);
      try {
        if (t === null) return;
        const old = localStorage.getItem(k);
        if (old === null) localStorage.setItem(k, t);
        else if (old !== t) return; // berbeda: jangan timpa tanpa persetujuan
        dropTemp(k);
      } catch (e) { /* tetap sementara */ }
    },
    status(k) {
      if (mem.has(k)) return 'memory';
      if (temp(k) !== null) return 'session';
      try { return localStorage.getItem(k) !== null ? 'permanent' : 'failed'; } catch (e) { return 'failed'; }
    },
    /** Uji set/get/remove dan hitung pemakaian (kuota dibagi semua situs pada domain yang sama). */
    probe() {
      const r = { ok: false, error: '', total: 0, own: 0 };
      try {
        const k = PREFIX + 'probe';
        localStorage.setItem(k, '1'); r.ok = localStorage.getItem(k) === '1'; localStorage.removeItem(k);
      } catch (e) { r.error = e.name; }
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i), n = k.length + localStorage.getItem(k).length;
          r.total += n; if (k.startsWith(PREFIX)) r.own += n;
        }
      } catch (e) { /* diblokir */ }
      return r;
    },
    get(k) {
      const t = temp(k);
      if (t !== null) return t;
      try { return localStorage.getItem(k); } catch (e) { return null; }
    },
    save(k, v) {
      try { localStorage.setItem(k, v); dropTemp(k); return true; } catch (e) { return false; }
    },
    saveTemp(k, v) {
      try { sessionStorage.setItem(k, v); mem.delete(k); } catch (e) { mem.set(k, v); }
    },
    remove(k) { dropTemp(k); try { localStorage.removeItem(k); } catch (e) { /* abaikan */ } }
  };
})();

const Store = {
  get(key, fallback = null) {
    try { const v = Safe.get(PREFIX + key); return v === null ? fallback : JSON.parse(v); }
    catch (e) { return fallback; }
  },
  set(key, value) {
    const v = JSON.stringify(value);
    if (Safe.save(PREFIX + key, v)) return true;
    Safe.saveTemp(PREFIX + key, v);
    return false; // false = hanya sementara
  },
  remove(key) { Safe.remove(PREFIX + key); }
};

const DB = (() => {
  const COLLECTIONS = ['products', 'categories', 'customers', 'orders', 'transactions', 'cash', 'movements',
    'branches', 'users', 'suppliers', 'purchaseOrders', 'activity'];
  let cache = null;
  let volatile = false;                        // true = data hanya sementara

  const CATEGORIES = [
    ['Beras & Sembako', 'sack'], ['Minyak Goreng', 'oil'], ['Gula & Tepung', 'flour'], ['Mie Instan', 'noodle'],
    ['Minuman', 'bottle'], ['Susu', 'milk'], ['Makanan & Snack', 'snack'], ['Bumbu Dapur', 'sauce'],
    ['Perawatan Tubuh', 'tube'], ['Rumah Tangga', 'detergent'], ['Kebutuhan Bayi', 'diaper'],
    ['Frozen Food', 'frozen'], ['Telur & Bahan Segar', 'egg'], ['Rokok', 'cigarette'], ['Lainnya', 'box']
  ];

  function defaultSettings() {
    return {
      storeName: 'Warung Sembako', tagline: 'Belanja Hemat, Lengkap, Praktis Setiap Hari.',
      logo: '', address: 'Jl. Merdeka No. 1, Jakarta Pusat', whatsapp: '628111111111',
      openHours: '06.00 - 22.00', about: 'Warung Sembako adalah toko kebutuhan harian milik UMKM. Belanja dari rumah, ambil di toko atau diantar.',
      deliveryEnabled: true, deliveryFee: 10000, minOrder: 15000, taxPercent: 0,
      tobaccoEnabled: false, primaryColor: '#047857',
      receiptWidth: '58', receiptFooter: 'Terima kasih sudah belanja di Warung Sembako!', receiptShowLogo: true,
      banners: [
        { id: 'b1', title: 'Belanja Kebutuhan Harian Lebih Hemat!', subtitle: 'Semua kebutuhan rumah tangga ada di Warung Sembako.', badge: 'DISKON HINGGA 25%', cta: 'Belanja Sekarang', link: 'promo', image: '' },
        { id: 'b2', title: 'Stok Dapur Lengkap, Sekali Belanja', subtitle: 'Beras, minyak, gula, dan telur pilihan untuk keluarga.', badge: 'HARGA SPESIAL', cta: 'Lihat Sembako', link: 'Beras & Sembako', image: '' },
        { id: 'b3', title: 'Pesan dari Rumah, Kami Siapkan', subtitle: 'Ambil sendiri di toko atau minta diantar.', badge: 'PRAKTIS', cta: 'Mulai Pesan', link: 'semua', image: '' }
      ]
    };
  }

  function blank() {
    const s = { _schema: SCHEMA_VERSION, settings: defaultSettings() };
    COLLECTIONS.forEach(c => { s[c] = []; });
    s.categories = CATEGORIES.map(([name, art], i) => ({ id: 'CAT-' + (i + 1), name, art }));
    return s;
  }

  const uid = p => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

  // ---------- migrasi: kunci = versi asal ----------
  const MIGRATIONS = {
    1: s => ({ ...s, _schema: 2 }),            // field tambahan v2 dinormalisasi di langkah berikut
    2: old => {                                 // KOPDAR -> Warung Sembako
      const s = blank();
      const oldSet = (old.settings || [])[0] || {};
      ['deliveryFee', 'minOrder'].forEach(k => { if (oldSet[k] !== undefined) s.settings[k] = Number(oldSet[k]); });
      if (oldSet.tax) s.settings.taxPercent = Number(oldSet.tax);
      s.branches = old.branches || [];
      s.suppliers = old.suppliers || [];
      s.customers = old.customers || [];
      s.purchaseOrders = old.purchaseOrders || [];
      const names = new Set(s.categories.map(c => c.name));
      const mapCat = p => {
        const sub = p.subcategory || '', c = p.category;
        const m = { 'Mie Instan': 'Mie Instan', 'Minyak Goreng': 'Minyak Goreng', Gula: 'Gula & Tepung', Tepung: 'Gula & Tepung', Beras: 'Beras & Sembako', Telur: 'Telur & Bahan Segar', 'Bumbu Masak': 'Bumbu Dapur', 'Makanan Beku': 'Frozen Food' }[sub];
        if (m) return m;
        if (sub.startsWith('Susu') && sub !== 'Susu Formula') return 'Susu';
        const n = { Sembako: 'Beras & Sembako', Snack: 'Makanan & Snack', Makanan: 'Makanan & Snack', Bayi: 'Kebutuhan Bayi' }[c] || c;
        return names.has(n) ? n : 'Lainnya';
      };
      const main = (s.branches[0] || {}).id || 'BR-001';
      s.products = (old.products || []).map(p => {
        // Stok total lama menjadi acuan; selisih dengan stok cabang diletakkan di cabang utama.
        const bs = {}; let left = Math.max(0, Number(p.stock) || 0);
        Object.entries(p.branchStock || {}).forEach(([b, q]) => { if (b !== main) { bs[b] = Math.min(left, Math.max(0, q)); left -= bs[b]; } });
        bs[main] = left;
        return { ...p, category: mapCat(p), branchStock: bs, promo: !!(p.promo && p.discountPrice), status: p.status || 'aktif', size: p.weight || '' };
      });
      const cost = Object.fromEntries(s.products.map(p => [p.id, p.purchasePrice || 0]));
      const withCost = items => (items || []).map(i => ({ ...i, cost: i.cost ?? cost[i.productId] ?? 0 }));
      s.transactions = (old.transactions || []).map(t => ({ ...t, items: withCost(t.items), channel: 'kasir', status: t.status || 'selesai' }));
      s.orders = (old.orders || []).map(o => ({ ...o, items: withCost(o.items), stockApplied: o.status !== 'Dibatalkan', paid: o.status === 'Selesai' }));
      s.cash = old.cashTransactions || [];
      s.movements = old.stockMovements || [];
      const role = { admin_kasir: 'kasir', admin_gudang: 'gudang' };
      s.users = (old.users || []).map(u => ({ ...u, email: String(u.email).replace(/@kopdar$/, '@warung'), role: role[u.role] || u.role }));
      if (!s.users.some(u => u.role === 'admin')) s.users.push({ id: uid('USR'), name: 'Admin Toko', email: 'admin.toko@warung', password: 'admin123', role: 'admin', branchId: main, status: 'aktif' });
      s.migratedFrom = 'KOPDAR';
      return s;
    }
  };

  function migrate(state) {
    let v = state._schema || state._schemaVersion || 1;
    while (v < SCHEMA_VERSION) {
      if (!MIGRATIONS[v]) throw new Error('Tidak ada migrasi dari versi ' + v);
      state = MIGRATIONS[v](state);
      v = state._schema;
    }
    return state;
  }

  function normalize(state) {
    COLLECTIONS.forEach(c => { if (!Array.isArray(state[c])) state[c] = []; });
    state.settings = { ...defaultSettings(), ...(state.settings || {}) };
    return state;
  }

  function persist(state) {
    const json = JSON.stringify(state);
    if (volatile) {
      // Data permanen lama tidak ditimpa tanpa persetujuan (lihat makePermanent).
      let old = null;
      try { old = localStorage.getItem(DB_KEY); } catch (e) { /* diblokir */ }
      if (old === null && Safe.save(DB_KEY, json)) { volatile = false; return; }
      Safe.saveTemp(DB_KEY, json); return;
    }
    if (Safe.save(DB_KEY, json)) return;
    document.dispatchEvent(new CustomEvent('db:full'));
    throw new Error('Penyimpanan browser penuh atau diblokir. Data TIDAK disimpan. Unduh backup, lalu kosongkan ruang.');
  }

  /** Saat pertama dibuka: jika tidak bisa disimpan, website tetap jalan sementara. */
  function persistOrTemp(state) {
    volatile = !Safe.save(DB_KEY, JSON.stringify(state));
    if (volatile) Safe.saveTemp(DB_KEY, JSON.stringify(state));
  }

  function load() {
    if (cache) return cache;
    Safe.promote(DB_KEY);
    const raw = Safe.get(DB_KEY);
    volatile = Safe.isTemp(DB_KEY);
    if (raw) {
      let state;
      try { state = JSON.parse(raw); }
      catch (e) {
        // Jangan menimpa data rusak: simpan salinannya dan hentikan aplikasi.
        try { localStorage.setItem(PREFIX + 'corrupt', raw); } catch (_) { /* penuh */ }
        throw new Error('Data tersimpan rusak dan tidak ditimpa. Pulihkan dari backup JSON.');
      }
      if (state._schema > SCHEMA_VERSION) throw new Error('Data dibuat oleh versi aplikasi yang lebih baru.');
      if (state._schema < SCHEMA_VERSION) { state = normalize(migrate(state)); persistOrTemp(state); }
      cache = normalize(state);
      return cache;
    }
    let state = null;
    const legacy = Safe.get(LEGACY_KEY);
    if (legacy) {
      try { const old = JSON.parse(legacy); if (old.products && old.products.length) state = normalize(migrate(old)); }
      catch (e) { console.warn('Data KOPDAR lama tidak dapat dibaca:', e.message); }
    }
    if (!state) state = normalize(Seed.build(blank()));
    persistOrTemp(state);
    cache = state;
    return cache;
  }

  /** Jalankan perubahan atomik. fn boleh melempar Error untuk membatalkan. */
  function tx(fn) {
    const draft = JSON.parse(JSON.stringify(load()));
    const result = fn(draft);
    persist(draft);
    cache = draft;
    return result;
  }

  const get = c => load()[c];
  const find = (c, id) => load()[c].find(r => r.id === id) || null;
  const settings = () => load().settings;

  function storageInfo() {
    const status = Safe.status(DB_KEY), p = Safe.probe();
    const label = { permanent: 'Penyimpanan permanen aktif', session: 'Penyimpanan sesi sementara', memory: 'Penyimpanan memori sementara', failed: 'Penyimpanan gagal' }[status];
    return { status, label, ...p };
  }
  /** Hanya dipanggil setelah pengguna setuju menimpa data permanen lama. */
  /** Tulis, baca ulang, cocokkan. Hanya dipanggil setelah pengguna setuju. */
  function makePermanent() {
    const json = JSON.stringify(load());
    const size = `Ukuran database ${Math.round(json.length / 1024)} rb karakter, foto unggahan: ${json.split('data:image').length - 1}.`;
    try {
      localStorage.setItem(DB_KEY, json);
      if (localStorage.getItem(DB_KEY) !== json) return { ok: false, reason: 'Hasil baca ulang tidak cocok. ' + size };
    } catch (e) {
      const full = e.name === 'QuotaExceededError';
      return { ok: false, reason: `${full ? 'Kuota penuh. Unduh backup, lalu hapus foto unggahan atau data situs lain di domain ini.' : 'Akses diblokir browser. Izinkan data situs dan jangan pakai mode samaran.'} (${e.name}) ${size}` };
    }
    Safe.save(DB_KEY, json); // membersihkan salinan sementara
    volatile = false;
    return { ok: true };
  }
  // Tab lain mengubah data: baca ulang agar tidak menimpa dengan cache lama.
  addEventListener('storage', e => { if (e.key === DB_KEY) cache = null; });


  function exportJSON() { return JSON.stringify({ app: 'WARUNG_SEMBAKO', exportedAt: new Date().toISOString(), data: load() }); }

  function importJSON(text) {
    const parsed = JSON.parse(text);
    let data = parsed.app === 'WARUNG_SEMBAKO' ? parsed.data : parsed;
    if (!data || !Array.isArray(data.products) || !Array.isArray(data.users)) throw new Error('Berkas bukan backup Warung Sembako / KOPDAR.');
    if (data.products.some(p => !p || !p.id || !p.name || !(p.sellingPrice >= 0))) throw new Error('Data produk pada backup tidak valid.');
    const version = data._schema || data._schemaVersion || 1;
    if (version > SCHEMA_VERSION) throw new Error('Backup berasal dari versi yang lebih baru.');
    if (version < SCHEMA_VERSION) data = migrate(data);
    data = normalize(data);
    if (!data.users.some(u => u.role === 'superadmin')) throw new Error('Backup tidak memiliki akun superadmin.');
    persist(data);
    cache = data;
  }

  function reset() {
    const state = normalize(Seed.build(blank()));
    persist(state);
    cache = state;
    ['cart', 'poscart', 'customer', 'myorders'].forEach(Store.remove);
  }

  const usage = () => (Safe.get(DB_KEY) || '').length * 2;

  window.addEventListener('storage', e => {
    if (e.key === DB_KEY) { cache = null; document.dispatchEvent(new CustomEvent('db:external')); }
  });

  return { isVolatile: () => volatile, load, tx, get, find, settings, uid, exportJSON, storageInfo, makePermanent, importJSON, reset, usage, COLLECTIONS };
})();

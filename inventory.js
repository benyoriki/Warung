/** inventory.js — produk, kategori, stok, barang masuk/keluar, transfer, opname, supplier, PO. */
const productOptions = () => DB.get('products').slice().sort((a, b) => a.name.localeCompare(b.name)).map(p => [p.id, `${p.name} (${p.sku})`]);
const supplierOptions = () => [['', '— tanpa supplier —'], ...DB.get('suppliers').map(s => [s.id, s.name])];
const refresh = () => App.render();

// ---------- produk ----------
const productRows = () => DB.get('products').filter(p => Catalog.matches(p, App.f('q')) && (!App.f('c') || p.category === App.f('c')) && (!App.f('p') || (App.f('p') === 'promo' ? p.promo : p.status === 'nonaktif')));
Views.produk = {
  title: 'Produk', icon: 'box', roles: ['admin', 'gudang'],
  render(el) {
    el.innerHTML = panel('Manajemen Produk', `<div class="toolbar"><input type="search" data-filter="q" placeholder="Cari nama / SKU / barcode"><select data-filter="c"><option value="">Semua kategori</option>${DB.get('categories').map(c => `<option>${esc(c.name)}</option>`).join('')}</select><select data-filter="p"><option value="">Semua</option><option value="promo">Sedang promo</option><option value="off">Nonaktif</option></select></div><div id="list"></div>`,
      `<button class="btn sm primary" data-act="product-new">${Icons('plus', 16)} Tambah Produk</button><button class="btn sm ghost" data-act="product-csv">Ekspor CSV</button><label class="btn sm ghost">Impor CSV<input type="file" accept=".csv,text/csv" hidden id="csv-in"></label>`);
    el.querySelector('#csv-in').addEventListener('change', e => e.target.files[0] && e.target.files[0].text().then(importCSV));
    App.bindFilters(el, () => {
      const b = App.branch(), money = App.can('admin');
      el.querySelector('#list').innerHTML = UI.table([['Produk', p => `<div class="prod"><img src="${esc(Art.product(p))}" alt="" loading="lazy"><span><b>${esc(p.name)}</b><small>${esc(p.sku)} • ${esc(p.category)}</small></span></div>`], ...(money ? [['Modal', p => rupiah(p.purchasePrice)]] : []), ['Harga jual', p => `${rupiah(Catalog.price(p))}${Catalog.discountPct(p) ? ` <span class="pill warn">-${Catalog.discountPct(p)}%</span>` : ''}`], ['Stok', p => `${Catalog.stock(p, b)} ${esc(p.unit)}`], ['Status', p => statusPill(p.status)], ['Aksi', p => `<div class="row"><button class="icon-btn" data-act="product-edit" data-id="${esc(p.id)}" aria-label="Edit">${Icons('edit', 17)}</button><button class="icon-btn" data-act="product-delete" data-id="${esc(p.id)}" aria-label="Hapus">${Icons('trash', 17)}</button></div>`]], productRows(), { empty: 'Produk tidak ditemukan' });
    });
  }
};
function productForm(id) {
  const p = id ? DB.find('products', id) : { unit: 'pcs', minimumStock: 5, status: 'aktif', purchasePrice: 0, category: DB.get('categories')[0].name };
  if (!p) return;
  const noPrice = !App.can('admin') && !!id;
  UI.form(id ? 'Edit Produk' : 'Tambah Produk', [
    { name: 'image', label: 'Foto produk (kosong = ilustrasi otomatis)', type: 'image', value: p.image, preview: Art.product({ ...p, image: '' }) },
    { name: 'name', label: 'Nama produk', value: p.name, required: true, full: true },
    { name: 'category', label: 'Kategori', type: 'select', value: p.category, options: DB.get('categories').map(c => [c.name, c.name]) },
    { name: 'brand', label: 'Merek', value: p.brand }, { name: 'unit', label: 'Satuan', value: p.unit, required: true }, { name: 'size', label: 'Ukuran / berat', value: p.size },
    { name: 'sku', label: 'SKU', value: p.sku, hint: 'Otomatis bila kosong' }, { name: 'barcode', label: 'Barcode', value: p.barcode },
    { name: 'purchasePrice', label: 'Harga modal', type: 'number', min: 0, value: p.purchasePrice, required: true, disabled: noPrice },
    { name: 'sellingPrice', label: 'Harga jual', type: 'number', min: 1, value: p.sellingPrice, required: true, disabled: noPrice },
    { name: 'discountPrice', label: 'Harga promo', type: 'number', min: 0, value: p.discountPrice, disabled: noPrice },
    { name: 'minimumStock', label: 'Stok minimum', type: 'number', min: 0, value: p.minimumStock, required: true },
    ...(id ? [] : [{ name: 'initialStock', label: `Stok awal (${App.branchName(App.opBranch())})`, type: 'number', min: 0, value: 0 }]),
    { name: 'status', label: 'Status', type: 'select', value: p.status, options: [['aktif', 'Aktif (dijual)'], ['nonaktif', 'Nonaktif']] },
    { name: 'supplier', label: 'Supplier', type: 'select', value: p.supplier, options: supplierOptions() },
    { name: 'promo', label: 'Aktifkan promo', type: 'checkbox', value: p.promo, disabled: noPrice }, { name: 'featured', label: 'Produk pilihan', type: 'checkbox', value: p.featured },
    { name: 'description', label: 'Deskripsi', type: 'textarea', value: p.description }
  ], v => {
    Catalog.save({ ...v, id: id || undefined, purchasePrice: Number(v.purchasePrice), sellingPrice: Number(v.sellingPrice), discountPrice: Number(v.discountPrice) || null, minimumStock: Number(v.minimumStock), branchId: App.opBranch() }, App.user.name);
    UI.toast('Produk disimpan'); refresh();
  }, { wide: true, intro: id ? '<p class="muted sm">Jumlah stok diubah lewat Gudang atau Stok Opname agar tercatat di riwayat.</p>' : '' });
}
Actions['product-new'] = () => productForm();
Actions['product-edit'] = el => productForm(el.dataset.id);
Actions['product-delete'] = el => { const p = DB.find('products', el.dataset.id); UI.confirm(`Hapus produk "${p.name}"? Riwayat transaksi tetap tersimpan.`, () => { if (UI.attempt(() => Catalog.remove(p.id, App.user.name), 'Produk dihapus') !== false) refresh(); }, 'Hapus'); };

const CSV_HEAD = ['sku', 'barcode', 'name', 'category', 'brand', 'unit', 'size', 'purchasePrice', 'sellingPrice', 'discountPrice', 'stock', 'minimumStock', 'status'];
Actions['product-csv'] = () => UI.csv('produk.csv', CSV_HEAD, productRows().map(p => CSV_HEAD.map(h => (h === 'stock' ? Catalog.stock(p, App.branch()) : p[h] ?? ''))));
function parseCSV(text) {
  const rows = [[]]; let cell = '', quoted = false;
  text = text.replace(/^\uFEFF/, '');
  const delim = text.split('\n')[0].split(';').length > text.split('\n')[0].split(',').length ? ';' : ',';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; }
    else if (c === '"') quoted = true;
    else if (c === delim) { rows[rows.length - 1].push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; rows[rows.length - 1].push(cell); cell = ''; rows.push([]); }
    else cell += c;
  }
  rows[rows.length - 1].push(cell);
  return rows.filter(r => r.some(v => v.trim()));
}
function importCSV(text) {
  const [head, ...rows] = parseCSV(text);
  if (!head || !head.includes('name') || !head.includes('sellingPrice')) return UI.toast('CSV harus memiliki kolom name dan sellingPrice.', 'error');
  UI.confirm(`Impor ${rows.length} baris? Produk dengan SKU sama akan diperbarui (stoknya tidak diubah).`, () => {
    let added = 0, updated = 0; const errors = [];
    rows.forEach((r, i) => {
      const o = Object.fromEntries(head.map((h, j) => [h.trim(), (r[j] || '').trim()]));
      const old = o.sku && DB.get('products').find(p => p.sku === o.sku);
      const data = old ? { id: old.id } : { unit: 'pcs', minimumStock: 5, status: 'aktif', category: 'Lainnya', purchasePrice: 0 };
      CSV_HEAD.forEach(h => { if (h !== 'stock' && o[h]) data[h] = ['purchasePrice', 'sellingPrice', 'discountPrice', 'minimumStock'].includes(h) ? Number(o[h]) : o[h]; });
      if (data.category && !DB.get('categories').some(c => c.name === data.category)) data.category = 'Lainnya';
      if (head.includes('discountPrice')) data.promo = !!Number(o.discountPrice) && (old ? old.promo : true);
      if (!old) { data.initialStock = Number(o.stock) || 0; data.branchId = App.opBranch(); }
      try { Catalog.save(data, App.user.name); if (old) updated++; else added++; } catch (e) { errors.push(`Baris ${i + 2}: ${e.message}`); }
    });
    UI.modal('Hasil Impor', `<p>${added} produk baru, ${updated} diperbarui, ${errors.length} gagal.</p><ul class="mini">${errors.slice(0, 20).map(e => `<li>${esc(e)}</li>`).join('')}</ul>`);
    refresh();
  });
}

// ---------- kategori ----------
Views.kategori = {
  title: 'Kategori', icon: 'grid', roles: ['admin'],
  render(el) {
    const count = {};
    DB.get('products').forEach(p => { count[p.category] = (count[p.category] || 0) + 1; });
    el.innerHTML = panel('Kategori Produk', UI.table([['Kategori', c => `<div class="prod"><img src="${esc(Art.category(c))}" alt=""><span><b>${esc(c.name)}</b>${c.name === 'Rokok' ? `<small>${DB.settings().tobaccoEnabled ? 'Aktif di toko' : 'Disembunyikan — aktifkan di Pengaturan'}</small>` : ''}</span></div>`], ['Jumlah produk', c => count[c.name] || 0], ['Aksi', c => ['Lainnya', 'Rokok'].includes(c.name) ? '<small class="muted">Bawaan</small>' : `<div class="row"><button class="icon-btn" data-act="cat-edit" data-id="${esc(c.id)}" aria-label="Edit">${Icons('edit', 17)}</button><button class="icon-btn" data-act="cat-delete" data-id="${esc(c.id)}" aria-label="Hapus">${Icons('trash', 17)}</button></div>`]], DB.get('categories')), `<button class="btn sm primary" data-act="cat-edit">${Icons('plus', 16)} Tambah</button>`);
  }
};
const ART_CHOICES = [['sack', 'Karung beras'], ['oil', 'Botol minyak'], ['flour', 'Kantong tepung'], ['noodle', 'Bungkus mie'], ['bottle', 'Botol minum'], ['milk', 'Kotak susu'], ['snack', 'Bungkus snack'], ['sauce', 'Botol saus'], ['tube', 'Tube'], ['detergent', 'Pouch deterjen'], ['diaper', 'Popok'], ['frozen', 'Frozen'], ['egg', 'Telur'], ['box', 'Kotak']];
Actions['cat-edit'] = el => {
  const c = el.dataset.id ? DB.find('categories', el.dataset.id) : { art: 'box' };
  UI.form(el.dataset.id ? 'Edit Kategori' : 'Tambah Kategori', [{ name: 'name', label: 'Nama kategori', value: c.name, required: true }, { name: 'art', label: 'Ikon', type: 'select', value: c.art, options: ART_CHOICES }], v => {
    DB.tx(s => {
      if (!v.name) fail('Nama wajib diisi.');
      if (s.categories.some(x => x.id !== c.id && x.name.toLowerCase() === v.name.toLowerCase())) fail('Kategori sudah ada.');
      if (c.id) { const t = s.categories.find(x => x.id === c.id); s.products.forEach(p => { if (p.category === t.name) p.category = v.name; }); Object.assign(t, v); }
      else s.categories.splice(s.categories.length - 1, 0, { id: DB.uid('CAT'), ...v });
    });
    UI.toast('Kategori disimpan'); refresh();
  });
};
Actions['cat-delete'] = el => { const c = DB.find('categories', el.dataset.id); UI.confirm(`Hapus kategori "${c.name}"? Produknya dipindah ke "Lainnya".`, () => { DB.tx(s => { s.products.forEach(p => { if (p.category === c.name) p.category = 'Lainnya'; }); s.categories = s.categories.filter(x => x.id !== c.id); }); UI.toast('Kategori dihapus'); refresh(); }, 'Hapus'); };

// ---------- stok ----------
const movementTable = list => UI.table([['Waktu', m => tglJam(m.createdAt)], ['Produk', m => esc((DB.find('products', m.productId) || {}).name || '(produk dihapus)')], ['Jenis', m => `<span class="pill ${m.type === 'masuk' ? 'ok' : 'bad'}">${m.type === 'masuk' ? '+' : '−'}${m.quantity}</span> ${esc(m.reason)}`], ['Stok', m => (m.after === undefined ? '-' : `${m.before} → ${m.after}`)], ['Cabang', m => esc(App.branchName(m.branchId))], ['Ket.', m => `<small>${esc([m.docNumber, m.note, m.userName].filter(Boolean).join(' • '))}</small>`]], list, { empty: 'Belum ada pergerakan stok' });
const stockRows = () => {
  const b = App.branch(), s = App.f('s');
  return DB.get('products').filter(p => { const n = Catalog.stock(p, b); return Catalog.matches(p, App.f('q')) && (!s || (s === 'out' ? n <= 0 : s === 'low' ? n > 0 && n <= p.minimumStock : n > p.minimumStock)); }).sort((a, z) => Catalog.stock(a, b) - Catalog.stock(z, b));
};
Views.stok = {
  title: 'Stok & Riwayat', icon: 'alert', roles: ['admin', 'gudang'],
  render(el) {
    const b = App.branch(), low = lowStockList(b), out = low.filter(p => Catalog.stock(p, b) <= 0).length;
    el.innerHTML = `${out || low.length ? `<div class="notice">${Icons('alert')} <b>${out}</b> produk kosong dan <b>${low.length - out}</b> hampir habis${b ? ' di ' + esc(App.branchName(b)) : ''}.</div>` : ''}
      ${panel('Stok Barang', `<div class="toolbar"><input type="search" data-filter="q" placeholder="Cari produk"><select data-filter="s"><option value="">Semua level</option><option value="low">Hampir habis</option><option value="out">Kosong</option><option value="ok">Aman</option></select></div><div id="list"></div>`, '<button class="btn sm ghost" data-act="stock-csv">Ekspor CSV</button>')}
      ${panel('Riwayat Stok', `<div class="toolbar"><input type="search" data-filter="h" placeholder="Cari produk / dokumen / alasan"></div><div id="history"></div>`)}`;
    App.bindFilters(el, () => {
      el.querySelector('#list').innerHTML = UI.table([['Produk', p => `<div class="prod"><img src="${esc(Art.product(p))}" alt="" loading="lazy"><span><b>${esc(p.name)}</b><small>${esc(p.sku)}</small></span></div>`], ['Stok', p => `<b>${Catalog.stock(p, b)}</b> ${esc(p.unit)}`], ['Minimum', p => p.minimumStock], ['Level', p => { const n = Catalog.stock(p, b); return `<span class="pill ${n <= 0 ? 'bad' : n <= p.minimumStock ? 'warn' : 'ok'}">${n <= 0 ? 'Kosong' : n <= p.minimumStock ? 'Hampir habis' : 'Aman'}</span>`; }], ['Per cabang', p => `<small>${DB.get('branches').map(x => `${esc(x.name.replace('Cabang ', ''))}: ${Catalog.stock(p, x.id)}`).join(' · ')}</small>`]], stockRows(), { limit: 50 });
      const q = App.f('h').toLowerCase();
      el.querySelector('#history').innerHTML = movementTable(DB.get('movements').filter(m => (!b || m.branchId === b) && (!q || `${(DB.find('products', m.productId) || {}).name} ${m.docNumber} ${m.reason}`.toLowerCase().includes(q))).slice().sort((a, z) => z.createdAt.localeCompare(a.createdAt)).slice(0, 60));
    });
  }
};
Actions['stock-csv'] = () => UI.csv('rekap-stok.csv', ['sku', 'produk', 'kategori', 'stok', 'minimum', 'satuan', 'nilai_modal'], stockRows().map(p => [p.sku, p.name, p.category, Catalog.stock(p, App.branch()), p.minimumStock, p.unit, Catalog.stock(p, App.branch()) * p.purchasePrice]));

// ---------- gudang: barang masuk / keluar / transfer / PO ----------
const branchField = (name = 'branchId', label = 'Cabang', value = App.opBranch()) => ({ name, label, type: 'select', value, options: App.branchOptions(), disabled: App.locked() && name !== 'toBranchId' });
Views.gudang = {
  title: 'Barang Masuk/Keluar', icon: 'swap', roles: ['admin', 'gudang'],
  render(el) {
    const b = App.branch(), tab = App.filters.tab || 'masuk';
    const moves = DB.get('movements').filter(m => (!b || m.branchId === b) && (tab === 'masuk' ? m.reason === 'Pembelian' : tab === 'keluar' ? m.docNumber.startsWith('BK') : m.docNumber.startsWith('TRF'))).slice().sort((a, z) => z.createdAt.localeCompare(a.createdAt));
    const pos = DB.get('purchaseOrders').filter(p => !b || p.branchId === b).slice().reverse();
    el.innerHTML = `<div class="row actions"><button class="btn primary" data-act="stock-in">${Icons('down')} Barang Masuk</button><button class="btn outline" data-act="stock-out">${Icons('up')} Barang Keluar</button><button class="btn ghost" data-act="stock-transfer">${Icons('swap')} Transfer Cabang</button><button class="btn ghost" data-act="po-new">${Icons('receipt')} Buat Pesanan Pembelian</button></div>
      <div class="tabs">${[['masuk', 'Barang Masuk'], ['keluar', 'Barang Keluar'], ['transfer', 'Transfer'], ['po', 'Pesanan Pembelian']].map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-act="stock-tab" data-value="${k}">${l}</button>`).join('')}</div>
      ${panel('Catatan', tab === 'po' ? UI.table([['Nomor', p => `<b>${esc(p.poNumber)}</b><br><small>${tgl(p.createdAt)}</small>`], ['Supplier', p => esc((DB.find('suppliers', p.supplierId) || {}).name || '-')], ['Barang', p => p.items.map(i => `${esc(i.name)} × ${i.qty}`).join('<br>')], ['Total', p => rupiah(p.estimatedTotal)], ['Status', p => statusPill(p.status)], ['Aksi', p => (['diterima', 'dibatalkan'].includes(p.status) ? '' : `<div class="row">${p.status === 'draft' ? `<button class="btn sm outline" data-act="po-status" data-id="${esc(p.id)}" data-value="dipesan">Dipesan</button>` : `<button class="btn sm primary" data-act="po-status" data-id="${esc(p.id)}" data-value="diterima">Terima barang</button>`}<button class="btn sm ghost" data-act="po-status" data-id="${esc(p.id)}" data-value="dibatalkan">Batal</button></div>`)]], pos, { empty: 'Belum ada pesanan pembelian' }) : movementTable(moves))}`;
  }
};
Actions['stock-tab'] = el => { App.filters.tab = el.dataset.value; refresh(); };
Actions['stock-in'] = () => UI.form('Barang Masuk', [
  { name: 'productId', label: 'Produk', type: 'select', options: productOptions(), full: true },
  { name: 'quantity', label: 'Jumlah', type: 'number', min: 1, required: true }, { name: 'purchasePrice', label: 'Harga beli per satuan', type: 'number', min: 0, hint: 'Kosong = harga modal tidak berubah' },
  { name: 'supplierId', label: 'Supplier', type: 'select', options: supplierOptions() }, branchField(),
  { name: 'paid', label: 'Bayar dari kas (catat sebagai Pembelian Barang)', type: 'checkbox', value: true, full: true }, { name: 'note', label: 'Keterangan', full: true }
], v => { Stock.stockIn(v, App.user.name); UI.toast('Stok bertambah'); refresh(); });
Actions['stock-out'] = () => UI.form('Barang Keluar (bukan penjualan)', [
  { name: 'productId', label: 'Produk', type: 'select', options: productOptions(), full: true },
  { name: 'quantity', label: 'Jumlah', type: 'number', min: 1, required: true }, branchField(),
  { name: 'reason', label: 'Alasan', type: 'select', options: ['Rusak', 'Kedaluwarsa', 'Hilang', 'Pemakaian Internal', 'Retur Supplier'].map(x => [x, x]) }, { name: 'note', label: 'Keterangan' }
], v => { Stock.stockOut(v, App.user.name); UI.toast('Barang keluar dicatat'); refresh(); });
Actions['stock-transfer'] = () => UI.form('Transfer Antar Cabang', [
  { name: 'productId', label: 'Produk', type: 'select', options: productOptions(), full: true },
  { name: 'quantity', label: 'Jumlah', type: 'number', min: 1, required: true }, { name: 'note', label: 'Keterangan' },
  branchField('fromBranchId', 'Dari cabang'), branchField('toBranchId', 'Ke cabang', (DB.get('branches').find(b => b.id !== App.opBranch()) || {}).id)
], v => { Stock.transfer(v, App.user.name); UI.toast('Transfer berhasil'); refresh(); });
Actions['po-new'] = () => UI.form('Pesanan Pembelian', [
  { name: 'supplierId', label: 'Supplier', type: 'select', options: DB.get('suppliers').map(s => [s.id, s.name]) }, branchField(),
  ...[1, 2, 3, 4, 5].flatMap(i => [{ name: 'p' + i, label: `Barang ${i}`, type: 'select', options: [['', '—'], ...productOptions()] }, { name: 'q' + i, label: 'Jumlah', type: 'number', min: 0 }])
], v => {
  DB.tx(s => {
    if (!v.supplierId) fail('Tambahkan supplier terlebih dahulu.');
    const items = [1, 2, 3, 4, 5].filter(i => v['p' + i]).map(i => { const p = s.products.find(x => x.id === v['p' + i]), qty = posInt(v['q' + i]); return { productId: p.id, name: p.name, qty, price: p.purchasePrice, lineTotal: qty * p.purchasePrice }; });
    if (!items.length) fail('Isi minimal satu barang.');
    s.purchaseOrders.push({ id: DB.uid('PO'), poNumber: nextNumber(s.purchaseOrders, 'PO', 'poNumber'), supplierId: v.supplierId, branchId: v.branchId, items, estimatedTotal: sum(items, i => i.lineTotal), status: 'draft', createdAt: new Date().toISOString() });
  });
  App.filters.tab = 'po'; UI.toast('Pesanan pembelian disimpan'); refresh();
}, { wide: true });
Actions['po-status'] = el => {
  const next = el.dataset.value;
  const run = () => {
    const ok = UI.attempt(() => DB.tx(s => {
      const po = s.purchaseOrders.find(p => p.id === el.dataset.id);
      if (!po || ['diterima', 'dibatalkan'].includes(po.status)) fail('Pesanan ini sudah selesai diproses.');
      if (next === 'diterima') po.items.forEach(i => Stock.stockIn({ productId: i.productId, quantity: i.qty, branchId: po.branchId, supplierId: po.supplierId, purchasePrice: i.price, paid: true, note: po.poNumber }, App.user.name, s));
      po.status = next;
    }), 'Pesanan diperbarui');
    if (ok !== false) refresh();
  };
  if (next === 'dipesan') run();
  else UI.confirm(next === 'diterima' ? 'Terima barang? Stok bertambah dan pembayaran tercatat di kas.' : 'Batalkan pesanan pembelian ini?', run);
};

// ---------- stok opname ----------
Views.opname = {
  title: 'Stok Opname', icon: 'check', roles: ['admin', 'gudang'],
  render(el) {
    const b = App.opBranch();
    el.innerHTML = panel(`Penyesuaian Stok — ${esc(App.branchName(b))}`, '<div class="toolbar"><input type="search" data-filter="q" placeholder="Cari produk yang dihitung"></div><div id="list"></div>');
    App.bindFilters(el, () => {
      el.querySelector('#list').innerHTML = UI.table([['Produk', p => `<b>${esc(p.name)}</b><br><small>${esc(p.sku)}</small>`], ['Stok sistem', p => `${Catalog.stock(p, b)} ${esc(p.unit)}`], ['Stok fisik', p => `<div class="row"><input class="narrow" type="number" min="0" inputmode="numeric" id="op-${esc(p.id)}" aria-label="Stok fisik ${esc(p.name)}"><button class="btn sm primary" data-act="opname" data-id="${esc(p.id)}">Simpan</button></div>`]], DB.get('products').filter(p => Catalog.matches(p, App.f('q'))), { limit: 30 });
    });
  }
};
Actions.opname = el => {
  const v = document.getElementById('op-' + el.dataset.id).value;
  if (v === '') return UI.toast('Isi jumlah stok fisik.', 'error');
  if (UI.attempt(() => Stock.adjust({ productId: el.dataset.id, branchId: App.opBranch(), newQuantity: v, note: 'Stok opname' }, App.user.name), 'Stok disesuaikan')) refresh();
};

// ---------- supplier ----------
Views.supplier = {
  title: 'Supplier', icon: 'users', roles: ['admin', 'gudang'],
  render(el) {
    el.innerHTML = panel('Supplier', UI.table([['Nama', s => `<b>${esc(s.name)}</b>`], ['Kontak', s => esc(s.contact || '-')], ['Alamat', s => esc(s.address || '-')], ['Aksi', s => `<div class="row"><button class="icon-btn" data-act="sup-edit" data-id="${esc(s.id)}" aria-label="Edit">${Icons('edit', 17)}</button><button class="icon-btn" data-act="sup-delete" data-id="${esc(s.id)}" aria-label="Hapus">${Icons('trash', 17)}</button></div>`]], DB.get('suppliers')), `<button class="btn sm primary" data-act="sup-edit">${Icons('plus', 16)} Tambah</button>`);
  }
};
Actions['sup-edit'] = el => {
  const old = el.dataset.id ? DB.find('suppliers', el.dataset.id) : {};
  UI.form('Supplier', [{ name: 'name', label: 'Nama', value: old.name, required: true }, { name: 'contact', label: 'Kontak', value: old.contact }, { name: 'address', label: 'Alamat', value: old.address, full: true }], v => {
    DB.tx(s => { if (old.id) Object.assign(s.suppliers.find(x => x.id === old.id), v); else s.suppliers.push({ id: DB.uid('SUP'), ...v }); });
    UI.toast('Supplier disimpan'); refresh();
  });
};
Actions['sup-delete'] = el => UI.confirm('Hapus supplier ini?', () => { DB.tx(s => { s.suppliers = s.suppliers.filter(x => x.id !== el.dataset.id); }); UI.toast('Supplier dihapus'); refresh(); }, 'Hapus');

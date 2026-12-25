/**
 * services.js — aturan bisnis: produk, stok, penjualan, pesanan, kas, laporan, login.
 * Hanya modul ini yang boleh mengubah stok.
 */
const rupiah = n => (n < 0 ? '-' : '') + 'Rp ' + Math.abs(Math.round(Number(n) || 0)).toLocaleString('id-ID');
const tgl = iso => new Date(iso).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
const tglJam = iso => tgl(iso) + ', ' + new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
const dayKey = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const sum = (arr, f) => arr.reduce((a, x) => a + (f(x) || 0), 0);
const fail = m => { throw new Error(m); };
const posInt = (v, label = 'Jumlah') => { const n = Number(v); if (!Number.isInteger(n) || n <= 0) fail(label + ' harus bilangan bulat lebih dari 0.'); return n; };

function nextNumber(list, prefix, field) {
  const head = `${prefix}-${dayKey(new Date()).replace(/-/g, '')}-`;
  const max = list.reduce((m, r) => (String(r[field]).startsWith(head) ? Math.max(m, Number(String(r[field]).slice(head.length)) || 0) : m), 0);
  return head + String(max + 1).padStart(4, '0');
}

const Catalog = {
  price: p => (p.promo && p.discountPrice > 0 && p.discountPrice < p.sellingPrice ? p.discountPrice : p.sellingPrice),
  discountPct: p => (Catalog.price(p) < p.sellingPrice ? Math.round((1 - p.discountPrice / p.sellingPrice) * 100) : 0),
  stock: (p, branchId) => (branchId ? (p.branchStock || {})[branchId] || 0 : p.stock),
  categories() { return DB.get('categories').filter(c => c.name !== 'Rokok' || DB.settings().tobaccoEnabled); },
  /** Produk yang boleh dijual/ditampilkan. */
  sellable() {
    const tobacco = DB.settings().tobaccoEnabled;
    return DB.get('products').filter(p => p.status === 'aktif' && (tobacco || p.category !== 'Rokok'));
  },
  matches(p, q) {
    q = String(q || '').trim().toLowerCase();
    return !q || q.split(/\s+/).every(w => `${p.name} ${p.brand} ${p.category} ${p.sku} ${p.barcode}`.toLowerCase().includes(w));
  },
  byCode: code => Catalog.sellable().find(p => p.barcode === code || String(p.sku).toLowerCase() === code.toLowerCase()) || null,
  soldMap(branchId) {
    const map = {};
    DB.get('transactions').forEach(t => {
      if (t.status === 'dibatalkan' || (branchId && t.branchId !== branchId)) return;
      t.items.forEach(i => { map[i.productId] = (map[i.productId] || 0) + i.qty; });
    });
    return map;
  },
  save(data, user) {
    return DB.tx(s => {
      const old = data.id ? s.products.find(p => p.id === data.id) : null;
      if (data.id && !old) fail('Produk tidak ditemukan.');
      const p = { ...(old || {}), ...data };
      p.name = String(p.name || '').trim();
      if (!p.name) fail('Nama produk wajib diisi.');
      if (!(p.sellingPrice > 0)) fail('Harga jual harus lebih dari 0.');
      if (!(p.purchasePrice >= 0)) fail('Harga modal tidak valid.');
      if (!(p.minimumStock >= 0)) fail('Stok minimum tidak valid.');
      if (p.promo && !(p.discountPrice > 0 && p.discountPrice < p.sellingPrice)) fail('Harga promo harus lebih dari 0 dan di bawah harga jual.');
      if (!p.promo) p.discountPrice = null;
      p.sku = String(p.sku || '').trim() || 'WS' + Date.now().toString().slice(-8);
      p.barcode = String(p.barcode || '').trim();
      const dup = s.products.find(x => x.id !== p.id && (x.sku === p.sku || (p.barcode && x.barcode === p.barcode)));
      if (dup) fail(`SKU/barcode sudah dipakai "${dup.name}".`);
      p.updatedAt = new Date().toISOString();
      if (old) s.products[s.products.indexOf(old)] = p;
      else {
        const initial = Number(p.initialStock) || 0;
        delete p.initialStock;
        Object.assign(p, { id: DB.uid('PRD'), stock: 0, branchStock: {}, createdAt: p.updatedAt });
        s.products.push(p);
        if (initial > 0) Stock.apply(s, p.id, data.branchId, posInt(initial, 'Stok awal'), { reason: 'Stok Awal', user });
      }
      delete p.branchId; delete p.initialStock;
      Log.add(s, user, `${old ? 'Mengubah' : 'Menambah'} produk ${p.name}`);
      return p;
    });
  },
  remove(id, user) {
    DB.tx(s => {
      const p = s.products.find(x => x.id === id) || fail('Produk tidak ditemukan.');
      if (s.orders.some(o => !['Selesai', 'Dibatalkan'].includes(o.status) && o.items.some(i => i.productId === id))) fail('Produk masih ada di pesanan yang belum selesai.');
      s.products = s.products.filter(x => x.id !== id);
      Log.add(s, user, 'Menghapus produk ' + p.name);
    });
  }
};

const Log = {
  add(s, user, text) {
    s.activity.unshift({ id: DB.uid('A'), text, user: user || 'Pelanggan', createdAt: new Date().toISOString() });
    s.activity.length = Math.min(s.activity.length, 200);
  }
};

const Stock = {
  /** delta positif = masuk, negatif = keluar. Stok tidak pernah boleh minus. */
  apply(s, productId, branchId, delta, info = {}) {
    const p = s.products.find(x => x.id === productId) || fail('Produk tidak ditemukan.');
    if (!s.branches.some(b => b.id === branchId)) fail('Pilih cabang yang valid.');
    const before = (p.branchStock || {})[branchId] || 0;
    const after = before + delta;
    if (after < 0) fail(`Stok ${p.name} tidak mencukupi (tersisa ${before}).`);
    p.branchStock = { ...(p.branchStock || {}), [branchId]: after };
    p.stock = sum(Object.values(p.branchStock), Number);
    s.movements.push({
      id: DB.uid('M'), type: delta > 0 ? 'masuk' : 'keluar', reason: info.reason, productId, quantity: Math.abs(delta),
      branchId, before, after, supplierId: info.supplierId || '', docNumber: info.docNumber || '', note: info.note || '',
      userName: info.user || 'Pelanggan', createdAt: new Date().toISOString()
    });
  },
  stockIn({ productId, quantity, branchId, supplierId, purchasePrice, paid, note }, user, s0) {
    const run = s => {
      const qty = posInt(quantity);
      const doc = nextNumber(s.movements, 'BM', 'docNumber');
      Stock.apply(s, productId, branchId, qty, { reason: 'Pembelian', supplierId, note, docNumber: doc, user });
      const p = s.products.find(x => x.id === productId);
      const price = Number(purchasePrice) || 0;
      if (price < 0) fail('Harga beli tidak valid.');
      if (price) p.purchasePrice = price;
      if (paid && price) Cash.add(s, { type: 'keluar', category: 'Pembelian Barang', description: `Pembelian ${qty} ${p.unit} ${p.name} (${doc})`, amount: price * qty, branchId, staffName: user });
      Log.add(s, user, `Barang masuk ${qty} ${p.unit} ${p.name}`);
    };
    return s0 ? run(s0) : DB.tx(run);
  },
  stockOut({ productId, quantity, branchId, reason, note }, user) {
    DB.tx(s => {
      const qty = posInt(quantity);
      Stock.apply(s, productId, branchId, -qty, { reason, note, user, docNumber: nextNumber(s.movements, 'BK', 'docNumber') });
      Log.add(s, user, `Barang keluar (${reason}) ${qty} × ${s.products.find(x => x.id === productId).name}`);
    });
  },
  adjust({ productId, branchId, newQuantity, note }, user) {
    DB.tx(s => {
      const n = Number(newQuantity);
      if (!Number.isInteger(n) || n < 0) fail('Stok fisik harus bilangan bulat 0 atau lebih.');
      const p = s.products.find(x => x.id === productId) || fail('Produk tidak ditemukan.');
      const diff = n - ((p.branchStock || {})[branchId] || 0);
      if (!diff) return;
      Stock.apply(s, productId, branchId, diff, { reason: 'Penyesuaian Stok', note, user });
      Log.add(s, user, `Penyesuaian stok ${p.name} menjadi ${n}`);
    });
  },
  transfer({ productId, quantity, fromBranchId, toBranchId, note }, user) {
    DB.tx(s => {
      const qty = posInt(quantity);
      if (fromBranchId === toBranchId) fail('Cabang asal dan tujuan harus berbeda.');
      const doc = nextNumber(s.movements, 'TRF', 'docNumber');
      const name = id => (s.branches.find(b => b.id === id) || {}).name;
      Stock.apply(s, productId, fromBranchId, -qty, { reason: 'Transfer Keluar', docNumber: doc, note: `Ke ${name(toBranchId)}. ${note || ''}`, user });
      Stock.apply(s, productId, toBranchId, qty, { reason: 'Transfer Masuk', docNumber: doc, note: `Dari ${name(fromBranchId)}. ${note || ''}`, user });
      Log.add(s, user, `Transfer stok ${doc}`);
    });
  }
};

const Cash = {
  EXPENSE: ['Operasional', 'Listrik', 'Transport', 'Gaji', 'Sewa', 'Pengeluaran Lain'],
  add(s, { type, category, description, amount, branchId, staffName, method = 'Tunai' }) {
    if (!(Number(amount) > 0)) fail('Nominal harus lebih dari 0.');
    s.cash.push({ id: DB.uid('C'), docNumber: nextNumber(s.cash, type === 'masuk' ? 'KM' : 'KK', 'docNumber'), type, category, description, amount: Math.round(amount), method, branchId, staffName, createdAt: new Date().toISOString() });
  },
  record(data, user) {
    DB.tx(s => { Cash.add(s, { ...data, staffName: user }); Log.add(s, user, `Kas ${data.type}: ${data.category} ${rupiah(data.amount)}`); });
  }
};

const Sales = {
  /** Harga selalu diambil dari database, bukan dari keranjang. */
  lines(s, items, branchId) {
    if (!items || !items.length) fail('Keranjang masih kosong.');
    return items.map(it => {
      const p = s.products.find(x => x.id === it.productId) || fail('Ada produk di keranjang yang sudah dihapus.');
      if (p.status !== 'aktif' || (p.category === 'Rokok' && !s.settings.tobaccoEnabled)) fail(`${p.name} sedang tidak dijual.`);
      const qty = posInt(it.qty);
      if (((p.branchStock || {})[branchId] || 0) < qty) fail(`Stok ${p.name} tidak mencukupi.`);
      const price = Catalog.price(p);
      return { productId: p.id, name: p.name, price, cost: p.purchasePrice, qty, lineTotal: price * qty };
    });
  },
  totals(subtotal, discount, taxPercent, deliveryFee = 0) {
    const d = Math.max(0, Math.min(Math.round(Number(discount) || 0), subtotal));
    const tax = Math.round((subtotal - d) * (Number(taxPercent) || 0) / 100);
    return { subtotal, discount: d, tax, deliveryFee, total: subtotal - d + tax + deliveryFee };
  },
  createSale({ items, discount, paymentMethod, cashReceived, branchId }, user) {
    return DB.tx(s => {
      const lines = Sales.lines(s, items, branchId);
      const t = Sales.totals(sum(lines, l => l.lineTotal), discount, s.settings.taxPercent);
      const received = paymentMethod === 'Tunai' ? Number(cashReceived) || 0 : t.total;
      if (received < t.total) fail('Uang yang diterima kurang dari total belanja.');
      const number = nextNumber(s.transactions, 'TRX', 'transactionNumber');
      const trx = { id: DB.uid('T'), transactionNumber: number, items: lines, ...t, paymentMethod, cashReceived: received, change: received - t.total, cashierId: user.id, cashierName: user.name, branchId, channel: 'kasir', status: 'selesai', createdAt: new Date().toISOString() };
      s.transactions.push(trx);
      lines.forEach(l => Stock.apply(s, l.productId, branchId, -l.qty, { reason: 'Penjualan', docNumber: number, user: user.name }));
      if (t.total > 0) Cash.add(s, { type: 'masuk', category: 'Penjualan', description: 'Penjualan ' + number, amount: t.total, branchId, staffName: user.name, method: paymentMethod });
      Log.add(s, user.name, `Transaksi ${number} ${rupiah(t.total)}`);
      return trx;
    });
  },
  cancelSale(id, user) {
    DB.tx(s => {
      const t = s.transactions.find(x => x.id === id) || fail('Transaksi tidak ditemukan.');
      if (t.status === 'dibatalkan') fail('Transaksi sudah dibatalkan.');
      t.status = 'dibatalkan';
      t.items.forEach(i => { if (s.products.some(p => p.id === i.productId)) Stock.apply(s, i.productId, t.branchId, i.qty, { reason: 'Pembatalan Transaksi', docNumber: t.transactionNumber, user }); });
      if (t.total > 0) Cash.add(s, { type: 'keluar', category: 'Pengembalian Dana', description: 'Pembatalan ' + t.transactionNumber, amount: t.total, branchId: t.branchId, staffName: user, method: t.paymentMethod });
      const o = s.orders.find(x => x.orderId === t.orderId);
      if (o) { o.status = 'Dibatalkan'; o.stockApplied = false; }
      Log.add(s, user, 'Membatalkan ' + t.transactionNumber);
    });
  },
  /** Pesanan online: stok dipesan (dikurangi) SATU KALI di sini. */
  createOrder(data) {
    return DB.tx(s => {
      // Kunci idempoten: kirim ulang dari formulir yang sama tidak membuat pesanan baru.
      const dup = data.checkoutKey && s.orders.find(o => o.checkoutKey === data.checkoutKey);
      if (dup) return dup;
      const name = String(data.customerName || '').trim();
      let wa = String(data.whatsapp || '').replace(/\D/g, '');
      if (!name) fail('Nama pelanggan wajib diisi.');
      if (wa.startsWith('0')) wa = '62' + wa.slice(1);
      if (!/^628\d{7,12}$/.test(wa)) fail('Nomor WhatsApp tidak valid. Contoh: 08123456789.');
      const delivery = data.fulfillmentType === 'Pengantaran';
      if (delivery && !s.settings.deliveryEnabled) fail('Pengantaran sedang tidak tersedia.');
      if (delivery && !String(data.address || '').trim()) fail('Alamat wajib diisi untuk pengantaran.');
      const lines = Sales.lines(s, data.items, data.branchId);
      const subtotal = sum(lines, l => l.lineTotal);
      if (subtotal < s.settings.minOrder) fail(`Minimal pembelian ${rupiah(s.settings.minOrder)}.`);
      const t = Sales.totals(subtotal, 0, s.settings.taxPercent, delivery ? Number(s.settings.deliveryFee) : 0);
      const orderId = nextNumber(s.orders, 'ORD', 'orderId');
      const order = { id: DB.uid('O'), orderId, customerId: data.customerId || '', customerName: name, whatsapp: wa, address: delivery ? String(data.address).trim() : '', note: String(data.note || '').trim(), items: lines, subtotal, discount: 0, tax: t.tax, deliveryFee: t.deliveryFee, grandTotal: t.total, paymentMethod: data.paymentMethod, fulfillmentType: data.fulfillmentType, branchId: data.branchId, status: 'Pesanan masuk', stockApplied: true, paid: false, createdAt: new Date().toISOString(), checkoutKey: data.checkoutKey || '' };
      order.history = [{ status: order.status, at: order.createdAt, by: name }];
      s.orders.push(order);
      lines.forEach(l => Stock.apply(s, l.productId, order.branchId, -l.qty, { reason: 'Pesanan Online', docNumber: orderId }));
      Log.add(s, name, 'Pesanan baru ' + orderId);
      return order;
    });
  },
  nextStatuses(o) {
    if (['Selesai', 'Dibatalkan'].includes(o.status)) return [];
    const flow = ['Pesanan masuk', 'Diproses', 'Disiapkan', o.fulfillmentType === 'Ambil Sendiri' ? 'Siap diambil' : 'Dikirim', 'Selesai'];
    return [...flow.slice(flow.indexOf(o.status) + 1), 'Dibatalkan'];
  },
  /** Selesai = dicatat sebagai penjualan + kas (tanpa mengurangi stok lagi). */
  setOrderStatus(id, status, user) {
    DB.tx(s => {
      const o = s.orders.find(x => x.id === id) || fail('Pesanan tidak ditemukan.');
      if (!Sales.nextStatuses(o).includes(status)) fail('Perubahan status tidak diizinkan.');
      if (status === 'Selesai' && o.paymentMethod !== 'Tunai' && !o.verified && !o.paid) fail('Verifikasi pembayaran dulu sebelum menyelesaikan pesanan.');
      o.status = status;
      (o.history = o.history || []).push({ status, at: new Date().toISOString(), by: user.name });
      if (status === 'Dibatalkan' && o.stockApplied) {
        o.items.forEach(i => { if (s.products.some(p => p.id === i.productId)) Stock.apply(s, i.productId, o.branchId, i.qty, { reason: 'Pesanan Dibatalkan', docNumber: o.orderId, user: user.name }); });
        o.stockApplied = false;
      }
      if (status === 'Selesai' && !o.paid) {
        const number = nextNumber(s.transactions, 'TRX', 'transactionNumber');
        s.transactions.push({ id: DB.uid('T'), transactionNumber: number, orderId: o.orderId, items: o.items, subtotal: o.subtotal, discount: o.discount || 0, tax: o.tax || 0, deliveryFee: o.deliveryFee || 0, total: o.grandTotal, paymentMethod: o.paymentMethod, cashReceived: o.grandTotal, change: 0, cashierId: user.id, cashierName: user.name, branchId: o.branchId, channel: 'online', status: 'selesai', createdAt: new Date().toISOString() });
        Cash.add(s, { type: 'masuk', category: 'Penjualan', description: `Pesanan ${o.orderId}`, amount: o.grandTotal, branchId: o.branchId, staffName: user.name, method: o.paymentMethod });
        o.paid = true;
      }
      Log.add(s, user.name, `Pesanan ${o.orderId}: ${status}`);
    });
  },
  storeWa() {
    const w = DB.settings().whatsapp;
    return !w || w === '628111111111' ? '628988995637' : w; // ganti nomor contoh lama
  },
  payStatus(o) {
    if (o.status === 'Dibatalkan') return o.verified ? 'Dibatalkan (cek pengembalian dana)' : 'Dibatalkan';
    if (o.paid) return 'Lunas';
    if (o.verified) return 'Pembayaran terverifikasi';
    return o.paymentMethod === 'Tunai' ? 'Bayar di tempat' : 'Menunggu verifikasi';
  },
  verifyPayment(id, user) {
    DB.tx(s => {
      const o = s.orders.find(x => x.id === id) || fail('Pesanan tidak ditemukan.');
      if (o.verified || o.paid || o.status === 'Dibatalkan' || o.paymentMethod === 'Tunai') fail('Pembayaran tidak dapat diverifikasi.');
      o.verified = { at: new Date().toISOString(), by: user.name };
      (o.history = o.history || []).push({ status: 'Pembayaran terverifikasi', at: o.verified.at, by: user.name });
      Log.add(s, user.name, `Verifikasi pembayaran ${o.orderId}`);
    });
  },
  printOrder(o) {
    document.getElementById('order-print')?.remove();
    const el = document.createElement('div'), line = (a, b) => `<p><span>${a}</span><span>${b}</span></p>`;
    el.id = 'order-print';
    el.innerHTML = `<img src="./assets/icon-192.png" alt="" width="56"><h3>${esc(DB.settings().storeName)}</h3>${line('No. Pesanan', esc(o.orderId))}${line('Tanggal', tglJam(o.createdAt))}${line('Pelanggan', esc(o.customerName))}<hr>
      ${o.items.map(i => line(`${esc(i.name)}<br>${i.qty} × ${rupiah(i.lineTotal / i.qty)}`, rupiah(i.lineTotal))).join('')}<hr>
      ${line('Subtotal', rupiah(o.subtotal))}${line('Diskon', rupiah(o.discount || 0))}${o.tax ? line('Pajak', rupiah(o.tax)) : ''}${line('Ongkir', rupiah(o.deliveryFee || 0))}${line('<b>TOTAL</b>', `<b>${rupiah(o.grandTotal)}</b>`)}<hr>
      ${line('Metode', esc(o.paymentMethod))}${line('Pembayaran', Sales.payStatus(o))}${line('Status pesanan', esc(o.status))}`;
    document.body.appendChild(el);
    window.print();
  },
  waLink(number, text) {
    let n = String(number || '').replace(/\D/g, '');
    if (n.startsWith('0')) n = '62' + n.slice(1);
    return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
  },
  orderMessage(o) {
    return [`*PESANAN ${DB.settings().storeName.toUpperCase()}*`, `No: ${o.orderId}`, `Nama: ${o.customerName}`, `WA: ${o.whatsapp}`,
      `Metode: ${o.fulfillmentType}${o.address ? ' - ' + o.address : ''}`, `Bayar: ${o.paymentMethod}`, `Status bayar: ${Sales.payStatus(o)}`, `Tanggal: ${tglJam(o.createdAt)}`, `Cabang: ${DB.find('branches', o.branchId)?.name || '-'}`, '',
      ...o.items.map(i => `• ${i.name} x${i.qty} = ${rupiah(i.lineTotal)}`), '',
      o.deliveryFee ? `Ongkir: ${rupiah(o.deliveryFee)}` : '', o.tax ? `Pajak: ${rupiah(o.tax)}` : '', `*Total: ${rupiah(o.grandTotal)}*`,
      o.note ? `Catatan: ${o.note}` : ''].filter((l, i) => l !== '' || i === 6).join('\n');
  }
};

/** Laporan. from/to berupa 'YYYY-MM-DD' (inklusif). */
const Reports = {
  report(from, to, branchId) {
    const inRange = r => { const k = dayKey(r.createdAt); return k >= from && k <= to && (!branchId || r.branchId === branchId); };
    const sales = DB.get('transactions').filter(t => t.status !== 'dibatalkan' && inRange(t));
    const omzet = sum(sales, t => t.total - (t.tax || 0) - (t.deliveryFee || 0));   // penjualan barang, setelah diskon
    const hpp = sum(sales, t => sum(t.items, i => (i.cost || 0) * i.qty));
    const ongkir = sum(sales, t => t.deliveryFee);
    const cash = DB.get('cash').filter(inRange);
    const biaya = sum(cash.filter(c => c.type === 'keluar' && Cash.EXPENSE.includes(c.category)), c => c.amount);
    const lain = sum(cash.filter(c => c.type === 'masuk' && c.category === 'Pendapatan Lain'), c => c.amount);
    const moves = DB.get('movements').filter(inRange);
    const cost = Object.fromEntries(DB.get('products').map(p => [p.id, p.purchasePrice]));
    const rugiStok = sum(moves.filter(m => ['Rusak', 'Kedaluwarsa', 'Hilang'].includes(m.reason)), m => m.quantity * (cost[m.productId] || 0));
    const sold = {};
    sales.forEach(t => t.items.forEach(i => {
      const r = sold[i.productId] || (sold[i.productId] = { id: i.productId, name: i.name, qty: 0, omzet: 0, profit: 0 });
      r.qty += i.qty; r.omzet += i.price * i.qty; r.profit += (i.price - (i.cost || 0)) * i.qty;
    }));
    return {
      sales, cash, moves, sold, omzet, hpp, ongkir, biaya, lain, rugiStok,
      labaKotor: omzet - hpp, labaBersih: omzet - hpp + ongkir + lain - biaya - rugiStok,
      kasMasuk: sum(cash.filter(c => c.type === 'masuk'), c => c.amount),
      kasKeluar: sum(cash.filter(c => c.type === 'keluar'), c => c.amount),
      unit: sum(sales, t => sum(t.items, i => i.qty))
    };
  },
  saldo(branchId) {
    const list = DB.get('cash').filter(c => !branchId || c.branchId === branchId);
    const net = l => sum(l, c => (c.type === 'masuk' ? c.amount : -c.amount));
    const isCash = c => !c.method || c.method === 'Tunai' || c.method === 'Cash';
    return { total: net(list), tunai: net(list.filter(isCash)), nonTunai: net(list.filter(c => !isCash(c))) };
  },
  daily(from, to, branchId) {
    const days = [];
    for (let d = new Date(from + 'T12:00:00'); dayKey(d) <= to && days.length < 370; d.setDate(d.getDate() + 1)) days.push(dayKey(d));
    const map = Object.fromEntries(days.map(k => [k, 0]));
    DB.get('transactions').forEach(t => {
      const k = dayKey(t.createdAt);
      if (k in map && t.status !== 'dibatalkan' && (!branchId || t.branchId === branchId)) map[k] += t.total;
    });
    return days.map(k => ({ day: k, value: map[k] }));
  },
  range(preset) {
    const now = new Date(), from = new Date(now);
    if (preset === 'week') from.setDate(now.getDate() - 6);
    if (preset === 'month') from.setDate(now.getDate() - 29);
    return [dayKey(from), dayKey(now)];
  }
};

/** Login SIMULASI untuk demo lokal — bukan keamanan produksi. */
const Auth = {
  ROLES: { superadmin: 'Superadmin', admin: 'Admin', kasir: 'Kasir', gudang: 'Admin Gudang' },
  login(email, password) {
    const u = DB.get('users').find(x => x.email.toLowerCase() === String(email).trim().toLowerCase() && x.password === password);
    if (!u) fail('Email atau password salah.');
    if (u.status !== 'aktif') fail('Akun tidak aktif.');
    Store.set('session', { userId: u.id });
    return u;
  },
  user() {
    const s = Store.get('session');
    const u = s && DB.find('users', s.userId);
    return u && u.status === 'aktif' ? u : null;
  },
  logout: () => Store.remove('session'),
  customer() { const id = Store.get('customer'); return id ? DB.find('customers', id) : null; },
  registerCustomer({ name, whatsapp, address, password }) {
    return DB.tx(s => {
      const wa = String(whatsapp).replace(/\D/g, '').replace(/^0/, '62');
      if (!String(name).trim() || wa.length < 10 || String(password).length < 4) fail('Isi nama, nomor WhatsApp valid, dan password minimal 4 karakter.');
      if (s.customers.some(c => c.whatsapp === wa)) fail('Nomor WhatsApp sudah terdaftar.');
      const c = { id: DB.uid('CUS'), name: String(name).trim(), whatsapp: wa, address: address || '', password };
      s.customers.push(c);
      Store.set('customer', c.id);
      return c;
    });
  },
  loginCustomer(whatsapp, password) {
    const wa = String(whatsapp).replace(/\D/g, '').replace(/^0/, '62');
    const c = DB.get('customers').find(x => x.whatsapp === wa && x.password === password);
    if (!c) fail('Nomor WhatsApp atau password salah.');
    Store.set('customer', c.id);
    return c;
  }
};

/** Keranjang tersimpan di localStorage; harga dibaca ulang dari produk. */
function createCart(key) {
  const read = () => Store.get(key, []);
  const write = items => { Store.set(key, items); document.dispatchEvent(new CustomEvent('cart:changed')); };
  return {
    items(branchId) {
      return read().map(i => {
        const p = DB.find('products', i.productId);
        return p && { ...i, product: p, price: Catalog.price(p), lineTotal: Catalog.price(p) * i.qty, stock: Catalog.stock(p, branchId) };
      }).filter(Boolean);
    },
    qty: id => (read().find(i => i.productId === id) || {}).qty || 0,
    count() { return sum(this.items(), i => i.qty); },
    subtotal() { return sum(this.items(), i => i.lineTotal); },
    set(id, qty, branchId) {
      let items = read();
      const p = DB.find('products', id);
      qty = Math.floor(Number(qty) || 0);
      const stock = p ? Catalog.stock(p, branchId) : 0;
      const old = this.qty(id);
      if (qty > stock && qty > old) fail(stock ? `Stok hanya ${stock}.` : 'Stok habis.');
      if (qty <= 0 || !p) items = items.filter(i => i.productId !== id);
      else {
        const it = items.find(i => i.productId === id);
        if (it) it.qty = qty; else items.push({ productId: id, qty });
      }
      write(items);
    },
    add(id, n, branchId) { this.set(id, this.qty(id) + n, branchId); },
    clear: () => write([])
  };
}
const CustomerCart = createCart('cart');
const PosCart = createCart('poscart');

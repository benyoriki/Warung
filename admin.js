/** admin.js — kerangka panel: menu sesuai peran, router, dashboard, pesanan, transaksi. */
const Views = {};      // nama -> { title, icon, roles, render(el) }
const Actions = {};    // data-act -> fn(el)
const App = {
  user: null, view: '',
  filters: {},         // nilai pencarian/filter per halaman
  can: (...roles) => App.user.role === 'superadmin' || roles.includes(App.user.role),
  locked: () => ['kasir', 'gudang'].includes(App.user.role),
  /** '' berarti semua cabang (hanya superadmin/admin). */
  branch() {
    if (App.locked()) return App.user.branchId;
    const b = Store.get('adminBranch', App.user.branchId);
    return b && !DB.find('branches', b) ? '' : b;
  },
  /** Cabang untuk transaksi (harus spesifik). */
  opBranch: () => App.branch() || App.user.branchId || DB.get('branches')[0].id,
  branchName: id => (DB.find('branches', id) || {}).name || '-',
  branchOptions: () => DB.get('branches').map(b => [b.id, b.name]),
  go(view) { if (location.hash === '#' + view) App.render(); else location.hash = view; },
  render() {
    const allowed = Object.keys(Views).filter(k => App.can(...Views[k].roles));
    let v = location.hash.slice(1);
    if (!allowed.includes(v)) {
      v = { kasir: 'kasir', gudang: 'stok' }[App.user.role] || 'dashboard';
      history.replaceState(null, '', '#' + v);
    }
    const changed = App.view !== v;
    App.view = v;
    document.getElementById('title').textContent = Views[v].title;
    document.title = `${Views[v].title} — ${DB.settings().storeName}`;
    renderSide(allowed);
    const el = document.getElementById('view');
    el.className = 'view-' + v;
    Views[v].render(el);
    if (changed) window.scrollTo(0, 0);
  },
  /** Kolom pencarian/filter yang mempertahankan fokus: hanya hasil yang digambar ulang. */
  bindFilters(el, draw) {
    el.querySelectorAll('[data-filter]').forEach(input => {
      const key = App.view + '.' + input.dataset.filter;
      if (App.filters[key] !== undefined) input.value = App.filters[key];
      input.addEventListener(input.tagName === 'SELECT' || input.type === 'date' ? 'change' : 'input', () => { App.filters[key] = input.value; draw(); });
    });
    draw();
  },
  f: name => App.filters[App.view + '.' + name] || ''
};

function renderSide(allowed) {
  const groups = [['Utama', ['dashboard', 'kasir', 'pesanan', 'transaksi']], ['Barang', ['produk', 'kategori', 'stok', 'gudang', 'opname', 'supplier']], ['Bisnis', ['keuangan', 'laporan', 'pengaturan', 'pengguna', 'data']]];
  const newOrders = DB.get('orders').filter(o => o.status === 'Pesanan masuk' && (!App.branch() || o.branchId === App.branch())).length;
  document.getElementById('side').innerHTML = `<a class="brand" href="./index.html" title="Buka toko"><img src="${esc(Art.logo())}" alt="" width="40" height="40"><span><b>${esc(DB.settings().storeName)}</b><small>${esc(Auth.ROLES[App.user.role])}</small></span></a>
    <nav>${groups.map(([label, keys]) => {
      const list = keys.filter(k => allowed.includes(k));
      return list.length ? `<p>${label}</p>` + list.map(k => `<a href="#${k}" class="${k === App.view ? 'on' : ''}">${Icons(Views[k].icon, 18)}<span>${esc(Views[k].title)}</span>${k === 'pesanan' && newOrders ? `<b>${newOrders}</b>` : ''}</a>`).join('') : '';
    }).join('')}</nav>
    <div class="side-foot"><a href="./index.html">${Icons('store', 18)} Lihat toko</a><button data-act="logout">${Icons('logout', 18)} Logout</button></div>`;
}

const lowStockList = branch => DB.get('products').filter(p => p.status === 'aktif' && Catalog.stock(p, branch) <= p.minimumStock && (p.category !== 'Rokok' || DB.settings().tobaccoEnabled)).sort((a, b) => Catalog.stock(a, branch) - Catalog.stock(b, branch));
const stat = (icon, label, value, note = '', tone = '') => `<div class="stat ${tone}"><span class="stat-ic">${Icons(icon, 22)}</span><div><b>${value}</b><small>${label}</small>${note ? `<em>${note}</em>` : ''}</div></div>`;
const panel = (title, body, tools = '') => `<section class="panel"><header><h2>${title}</h2><div class="row">${tools}</div></header>${body}</section>`;
const statusPill = s => `<span class="pill ${['Selesai', 'selesai', 'aktif'].includes(s) ? 'ok' : ['Dibatalkan', 'dibatalkan', 'nonaktif'].includes(s) ? 'bad' : 'warn'}">${esc(s)}</span>`;

Views.dashboard = {
  title: 'Dashboard', icon: 'home', roles: ['admin', 'gudang'],
  render(el) {
    const b = App.branch(), [today] = Reports.range('today'), money = App.can('admin');
    const r = Reports.report(today, today, b);
    const products = DB.get('products'), low = lowStockList(b), empty = low.filter(p => Catalog.stock(p, b) <= 0);
    const masuk = sum(r.moves.filter(m => m.type === 'masuk'), m => m.quantity), keluar = sum(r.moves.filter(m => m.type === 'keluar'), m => m.quantity);
    const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
    const y = Reports.report(dayKey(yesterday), dayKey(yesterday), b);
    const trend = y.omzet ? `${r.omzet >= y.omzet ? '▲' : '▼'} ${Math.abs(Math.round((r.omzet - y.omzet) / y.omzet * 100))}% dari kemarin` : '';
    const [from, to] = Reports.range('week');
    const activity = DB.get('activity').slice(0, 7);
    const lowPanel = panel('Stok Menipis', low.length ? `<ul class="alerts">${low.slice(0, 7).map(p => `<li class="${Catalog.stock(p, b) <= 0 ? 'out' : ''}"><img src="${esc(Art.product(p))}" alt=""><div><b>${esc(p.name)}</b><small>${Catalog.stock(p, b) <= 0 ? 'Stok kosong' : `Sisa ${Catalog.stock(p, b)} ${esc(p.unit)}`}</small></div></li>`).join('')}</ul>` : UI.empty('Semua stok aman'), '<a href="#stok">Lihat semua ›</a>');
    el.innerHTML = `<div class="stats">
      ${money ? stat('cart', 'Penjualan Hari Ini', rupiah(r.omzet), trend, 'green') + stat('receipt', 'Transaksi', r.sales.length, `${r.unit} barang terjual`, 'blue') + stat('wallet', 'Laba Kotor Hari Ini', rupiah(r.labaKotor), 'Penjualan − modal barang', 'orange') : ''}
      ${stat('box', 'Total Produk', products.length, '', 'purple')}${stat('alert', 'Stok Hampir Habis', low.length - empty.length, '', 'orange')}${stat('x', 'Stok Kosong', empty.length, '', 'red')}
      ${stat('down', 'Barang Masuk Hari Ini', masuk, '', 'blue')}${stat('up', 'Barang Keluar Hari Ini', keluar, '', 'purple')}</div>
    <div class="cols">
      ${money ? panel('Grafik Penjualan 7 Hari Terakhir', UI.lineChart(Reports.daily(from, to, b))) : panel('Pergerakan Stok Terbaru', movementTable(DB.get('movements').filter(m => !b || m.branchId === b).slice().reverse().slice(0, 8)))}
      ${lowPanel}
    </div>
    <div class="cols">
      ${panel('Aktivitas Terbaru', activity.length && money ? `<ul class="feed">${activity.map(a => `<li><b>${esc(a.text)}</b><small>${esc(a.user)} • ${tglJam(a.createdAt)}</small></li>`).join('')}</ul>` : UI.empty(money ? 'Belum ada aktivitas sejak demo dibuat' : 'Lihat pergerakan stok di atas'))}
      ${panel('Menu Cepat', `<div class="quick">${[['produk', 'plus', 'Tambah Produk', 'product-new'], ['gudang', 'down', 'Barang Masuk', 'stock-in'], ['laporan', 'chart', 'Laporan', ''], ['data', 'db', 'Backup', '']].filter(q => App.can(...Views[q[0]].roles)).map(([v, i, l, a]) => `<button data-act="${a || 'go'}" data-view="${v}"><span>${Icons(i, 24)}</span>${l}</button>`).join('')}</div>`)}
    </div>`;
  }
};

// ---------- pesanan online ----------
Views.pesanan = {
  title: 'Pesanan Online', icon: 'truck', roles: ['admin', 'kasir'],
  render(el) {
    el.innerHTML = panel('Daftar Pesanan', `<div class="toolbar"><input type="search" data-filter="q" placeholder="Cari nomor / nama"><select data-filter="s"><option value="">Semua status</option>${['Pesanan masuk', 'Diproses', 'Disiapkan', 'Siap diambil', 'Dikirim', 'Selesai', 'Dibatalkan'].map(s => `<option>${s}</option>`).join('')}</select></div><div id="list"></div><p class="muted sm">Stok sudah dikurangi saat pesanan dibuat. Status <b>Selesai</b> mencatat penjualan dan kas; <b>Dibatalkan</b> mengembalikan stok.</p>`);
    App.bindFilters(el, () => {
      const q = App.f('q').toLowerCase(), s = App.f('s'), b = App.branch();
      const rows = DB.get('orders').filter(o => (!b || o.branchId === b) && (!s || o.status === s) && `${o.orderId} ${o.customerName} ${o.whatsapp}`.toLowerCase().includes(q)).slice().reverse();
      el.querySelector('#list').innerHTML = UI.table([['No. Pesanan', o => `<b>${esc(o.orderId)}</b><br><small>${tglJam(o.createdAt)}</small>`], ['Pelanggan', o => `${esc(o.customerName)}<br><small>${esc(o.whatsapp)}</small>`], ['Metode', o => `${esc(o.fulfillmentType)}<br><small>${esc(o.paymentMethod)}</small>`], ['Total', o => rupiah(o.grandTotal)], ['Status', o => statusPill(o.status)], ['Aksi', o => `<button class="btn sm outline" data-act="order" data-id="${esc(o.id)}">Kelola</button>`]], rows, { empty: 'Belum ada pesanan' });
    });
  }
};
Actions.order = el => {
  const o = DB.find('orders', el.dataset.id);
  if (!o) return;
  const next = Sales.nextStatuses(o);
  UI.modal(o.orderId, `<p><b>${esc(o.customerName)}</b> • ${esc(o.whatsapp)}<br>${esc(o.fulfillmentType)} — ${esc(App.branchName(o.branchId))}${o.address ? '<br>' + esc(o.address) : ''}${o.note ? '<br><i>Catatan: ' + esc(o.note) + '</i>' : ''}</p>
    <ul class="mini">${o.items.map(i => `<li><span>${esc(i.name)} × ${i.qty}</span><span>${rupiah(i.lineTotal ?? i.price * i.qty)}</span></li>`).join('')}</ul>
    <div class="sum total"><span>Total (${esc(o.paymentMethod)})</span><b>${rupiah(o.grandTotal)}</b></div><p>Status: ${statusPill(o.status)} • Pembayaran: <b>${Sales.payStatus(o)}</b></p>
    ${o.history ? `<ul class="mini">${o.history.map(h => `<li><span>${esc(h.status)} (${esc(h.by)})</span><span>${tglJam(h.at)}</span></li>`).join('')}</ul>` : ''}
    <div class="row">${o.paymentMethod !== 'Tunai' && !o.verified && !o.paid && o.status !== 'Dibatalkan' ? `<button class="btn sm accent" data-act="order-verify" data-id="${esc(o.id)}">Verifikasi pembayaran</button>` : ''}<button class="btn sm" data-act="order-print" data-id="${esc(o.id)}">Cetak nota</button></div>
    <div class="row">${next.map(s => `<button class="btn sm ${s === 'Dibatalkan' ? 'danger' : 'primary'}" data-act="order-status" data-id="${esc(o.id)}" data-value="${s}">${s}</button>`).join('')}</div>
    <p><a target="_blank" rel="noopener" href="${esc(Sales.waLink(o.whatsapp, `Halo ${o.customerName}, pesanan ${o.orderId} Anda berstatus: ${o.status}.`))}">Kabari pelanggan lewat WhatsApp →</a></p>`);
};
Actions['order-verify'] = el => UI.confirm('Sudah cek uang benar-benar masuk dengan nominal yang sesuai?', () => {
  if (UI.attempt(() => Sales.verifyPayment(el.dataset.id, App.user), 'Pembayaran terverifikasi')) { UI.closeAll(); App.render(); }
});
Actions['order-print'] = el => Sales.printOrder(DB.find('orders', el.dataset.id));
Actions['order-status'] = el => {
  const run = () => { if (UI.attempt(() => Sales.setOrderStatus(el.dataset.id, el.dataset.value, App.user), 'Status diperbarui')) { UI.closeAll(); App.render(); } };
  if (['Selesai', 'Dibatalkan'].includes(el.dataset.value)) UI.confirm(`Ubah status menjadi "${el.dataset.value}"? Status ini tidak dapat diubah lagi.`, run);
  else run();
};

// ---------- transaksi ----------
const trxRows = () => {
  const q = App.f('q').toLowerCase(), b = App.branch(), from = App.f('from'), to = App.f('to');
  return DB.get('transactions').filter(t => (!b || t.branchId === b) && (!from || dayKey(t.createdAt) >= from) && (!to || dayKey(t.createdAt) <= to) && `${t.transactionNumber} ${t.cashierName} ${t.orderId || ''}`.toLowerCase().includes(q)).sort((a, z) => z.createdAt.localeCompare(a.createdAt));
};
Views.transaksi = {
  title: 'Transaksi', icon: 'receipt', roles: ['admin', 'kasir'],
  render(el) {
    el.innerHTML = panel('Riwayat Transaksi', `<div class="toolbar"><input type="search" data-filter="q" placeholder="Cari nomor / kasir"><input type="date" data-filter="from" aria-label="Dari tanggal"><input type="date" data-filter="to" aria-label="Sampai tanggal"></div><div id="list"></div>`, '<button class="btn sm ghost" data-act="trx-csv">Ekspor CSV</button>');
    App.bindFilters(el, () => {
      el.querySelector('#list').innerHTML = UI.table([['Nomor', t => `<b>${esc(t.transactionNumber)}</b><br><small>${t.channel === 'online' ? 'Online ' + esc(t.orderId) : 'Kasir'}</small>`], ['Waktu', t => tglJam(t.createdAt)], ['Kasir', t => esc(t.cashierName)], ['Bayar', t => esc(t.paymentMethod)], ['Total', t => rupiah(t.total)], ['Status', t => statusPill(t.status)], ['Aksi', t => `<div class="row"><button class="btn sm outline" data-act="receipt" data-id="${esc(t.id)}">Struk</button>${t.status !== 'dibatalkan' && App.can('admin') ? `<button class="btn sm ghost" data-act="trx-cancel" data-id="${esc(t.id)}">Batalkan</button>` : ''}</div>`]], trxRows(), { empty: 'Belum ada transaksi' });
    });
  }
};
Actions['trx-cancel'] = el => UI.confirm('Batalkan transaksi ini? Stok dikembalikan dan dana tercatat keluar.', () => { if (UI.attempt(() => Sales.cancelSale(el.dataset.id, App.user.name), 'Transaksi dibatalkan')) App.render(); });
Actions['trx-csv'] = () => UI.csv('transaksi.csv', ['nomor', 'waktu', 'cabang', 'kanal', 'kasir', 'pembayaran', 'subtotal', 'diskon', 'pajak', 'ongkir', 'total', 'status'], trxRows().map(t => [t.transactionNumber, tglJam(t.createdAt), App.branchName(t.branchId), t.channel, t.cashierName, t.paymentMethod, t.subtotal, t.discount, t.tax || 0, t.deliveryFee || 0, t.total, t.status]));

Actions.go = el => App.go(el.dataset.view);
Actions.theme = () => UI.toggleTheme();
Actions.menu = () => document.body.classList.toggle('menu-open');
Actions.logout = () => { Auth.logout(); location.href = './login.html'; };
Actions.close = () => UI.close();

bootApp(() => {
  App.user = Auth.user();
  if (!App.user) { location.replace('./login.html'); return; }
  document.querySelector('[data-act=menu]').innerHTML = Icons('menu', 22);
  document.querySelector('[data-act=theme]').innerHTML = Icons('sun');
  document.getElementById('who').innerHTML = `${Icons('user', 18)} <span>${esc(App.user.name)}</span>`;
  const sel = document.getElementById('branch');
  const fillBranch = () => {
    sel.innerHTML = (App.locked() ? '' : '<option value="">Semua cabang</option>') + App.branchOptions().map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('');
    sel.value = App.branch(); sel.disabled = App.locked();
  };
  fillBranch();
  sel.addEventListener('change', () => { Store.set('adminBranch', sel.value); PosCart.clear(); App.render(); });
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (el && !el.disabled && Actions[el.dataset.act]) Actions[el.dataset.act](el);
    if (e.target.id === 'shade' || e.target.closest('.side a')) document.body.classList.remove('menu-open');
  });
  window.addEventListener('hashchange', () => { if (!Auth.user()) return Actions.logout(); UI.closeAll(); App.render(); });
  document.addEventListener('db:external', () => { App.user = Auth.user(); if (!App.user) return Actions.logout(); App.render(); });
  document.addEventListener('branches:changed', fillBranch);
  App.render();
});

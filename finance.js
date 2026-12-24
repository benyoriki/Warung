/** finance.js — kas dan laporan. Omzet, laba, dan saldo kas dibedakan. */
const periodBar = () => {
  const [from, to] = Reports.range('month');
  if (!App.filters[App.view + '.from']) Object.assign(App.filters, { [App.view + '.from']: from, [App.view + '.to']: to });
  return `<div class="toolbar period">${[['today', 'Harian'], ['week', 'Mingguan'], ['month', 'Bulanan']].map(([k, l]) => { const [a, b] = Reports.range(k); return `<button class="btn sm ${App.f('from') === a && App.f('to') === b ? 'primary' : 'ghost'}" data-act="period" data-value="${k}">${l}</button>`; }).join('')}<input type="date" data-filter="from" aria-label="Dari tanggal"><span>s/d</span><input type="date" data-filter="to" aria-label="Sampai tanggal"></div>`;
};
Actions.period = el => { const [a, b] = Reports.range(el.dataset.value); Object.assign(App.filters, { [App.view + '.from']: a, [App.view + '.to']: b }); App.render(); };
const currentReport = () => Reports.report(App.f('from'), App.f('to'), App.branch());
const cashTable = list => UI.table([['Dokumen', c => `<b>${esc(c.docNumber)}</b><br><small>${tglJam(c.createdAt)}</small>`], ['Kategori', c => esc(c.category)], ['Keterangan', c => `${esc(c.description)}<br><small>${esc(c.staffName || '')} • ${esc(c.method || 'Tunai')}</small>`], ['Masuk', c => (c.type === 'masuk' ? rupiah(c.amount) : '')], ['Keluar', c => (c.type === 'keluar' ? rupiah(c.amount) : '')]], list.slice().sort((a, z) => z.createdAt.localeCompare(a.createdAt)), { empty: 'Belum ada catatan kas pada periode ini' });

Views.keuangan = {
  title: 'Keuangan', icon: 'wallet', roles: ['admin'],
  render(el) {
    el.innerHTML = `${periodBar()}<div id="body"></div>`;
    App.bindFilters(el, () => {
      const r = currentReport(), saldo = Reports.saldo(App.branch());
      const by = type => { const m = {}; r.cash.filter(c => c.type === type).forEach(c => { m[c.category] = (m[c.category] || 0) + c.amount; }); return `<ul class="mini">${Object.entries(m).map(([k, v]) => `<li><span>${esc(k)}</span><b>${rupiah(v)}</b></li>`).join('') || '<li class="muted">Tidak ada</li>'}</ul>`; };
      el.querySelector('#body').innerHTML = `<div class="stats">${stat('wallet', 'Saldo Kas (semua waktu)', rupiah(saldo.total), `Tunai ${rupiah(saldo.tunai)} • Non-tunai ${rupiah(saldo.nonTunai)}`, saldo.total < 0 ? 'red' : 'green')}${stat('down', 'Kas Masuk periode', rupiah(r.kasMasuk), '', 'blue')}${stat('up', 'Kas Keluar periode', rupiah(r.kasKeluar), '', 'orange')}</div>
        <div class="row actions"><button class="btn primary" data-act="cash-add" data-value="masuk">${Icons('down')} Kas Masuk</button><button class="btn outline" data-act="cash-add" data-value="keluar">${Icons('up')} Kas Keluar</button></div>
        <div class="cols even">${panel('Rekap Pemasukan', by('masuk'))}${panel('Rekap Pengeluaran', by('keluar'))}</div>
        ${panel('Buku Kas', cashTable(r.cash), '<button class="btn sm ghost" data-act="cash-csv">Ekspor CSV</button>')}`;
    });
  }
};
Actions['cash-add'] = el => {
  const type = el.dataset.value;
  UI.form(type === 'masuk' ? 'Kas Masuk' : 'Kas Keluar', [
    { name: 'category', label: 'Kategori', type: 'select', options: (type === 'masuk' ? ['Modal Kas', 'Pendapatan Lain', 'Setoran'] : ['Pembelian Barang', ...Cash.EXPENSE, 'Setoran Bank']).map(x => [x, x]) },
    { name: 'amount', label: 'Nominal (Rp)', type: 'number', min: 1, required: true },
    { name: 'method', label: 'Cara bayar', type: 'select', options: [['Tunai', 'Tunai'], ['Transfer', 'Transfer'], ['QRIS', 'QRIS']] },
    { name: 'branchId', label: 'Cabang', type: 'select', value: App.opBranch(), options: App.branchOptions() },
    { name: 'description', label: 'Keterangan', required: true, full: true }
  ], v => { Cash.record({ ...v, type }, App.user.name); UI.toast('Kas dicatat'); App.render(); });
};
Actions['cash-csv'] = () => UI.csv('kas.csv', ['dokumen', 'waktu', 'jenis', 'kategori', 'keterangan', 'nominal', 'metode', 'cabang', 'petugas'], currentReport().cash.map(c => [c.docNumber, tglJam(c.createdAt), c.type, c.category, c.description, c.amount, c.method || 'Tunai', App.branchName(c.branchId), c.staffName]));

const soldRanking = r => {
  const all = Catalog.sellable().map(p => r.sold[p.id] || { id: p.id, name: p.name, qty: 0, omzet: 0, profit: 0 });
  return { top: all.filter(x => x.qty).sort((a, b) => b.qty - a.qty).slice(0, 10), bottom: all.slice().sort((a, b) => a.qty - b.qty || a.name.localeCompare(b.name)).slice(0, 10) };
};
Views.laporan = {
  title: 'Laporan', icon: 'chart', roles: ['admin', 'gudang'],
  render(el) {
    const money = App.can('admin');
    el.innerHTML = `${periodBar()}<div id="body"></div>`;
    App.bindFilters(el, () => {
      const from = App.f('from'), to = App.f('to'), b = App.branch(), r = currentReport(), rank = soldRanking(r);
      if (!from || !to || from > to) { el.querySelector('#body').innerHTML = UI.empty('Rentang tanggal tidak valid'); return; }
      const rankTable = list => UI.table([['Produk', x => esc(x.name)], ['Terjual', x => x.qty], ...(money ? [['Laba kotor', x => rupiah(x.profit)]] : [])], list);
      const products = DB.get('products');
      const stockValue = sum(products, p => Catalog.stock(p, b) * p.purchasePrice);
      el.querySelector('#body').innerHTML = `
        ${money ? `<div class="stats">${stat('cart', 'Omzet (penjualan barang)', rupiah(r.omzet), `${r.sales.length} transaksi`, 'green')}${stat('tag', 'Modal Barang Terjual', rupiah(r.hpp), '', 'blue')}${stat('chart', 'Laba Kotor', rupiah(r.labaKotor), r.omzet ? `Margin ${Math.round(r.labaKotor / r.omzet * 100)}%` : '', 'orange')}${stat('wallet', 'Laba Bersih (perkiraan)', rupiah(r.labaBersih), '', r.labaBersih < 0 ? 'red' : 'purple')}</div>
        ${panel('Rekap Keuntungan', `<ul class="mini calc"><li><span>Omzet</span><b>${rupiah(r.omzet)}</b></li><li><span>− Modal barang terjual</span><b>${rupiah(r.hpp)}</b></li><li class="line"><span>Laba kotor</span><b>${rupiah(r.labaKotor)}</b></li><li><span>+ Ongkir diterima</span><b>${rupiah(r.ongkir)}</b></li><li><span>+ Pendapatan lain</span><b>${rupiah(r.lain)}</b></li><li><span>− Biaya operasional</span><b>${rupiah(r.biaya)}</b></li><li><span>− Kerugian barang rusak/hilang/kedaluwarsa</span><b>${rupiah(r.rugiStok)}</b></li><li class="line"><span>Laba bersih</span><b>${rupiah(r.labaBersih)}</b></li></ul><p class="muted sm">Saldo kas berbeda dengan laba: saldo juga memuat modal dan pembelian stok. Lihat menu Keuangan.</p>`)}
        ${panel('Grafik Penjualan', UI.lineChart(Reports.daily(from, to, b)))}` : ''}
        <div class="cols even">${panel('Produk Paling Laris', rankTable(rank.top))}${panel('Produk Paling Sedikit Terjual', rankTable(rank.bottom))}</div>
        ${panel('Rekap Stok', `<ul class="mini"><li><span>Jumlah produk</span><b>${products.length}</b></li><li><span>Unit stok</span><b>${sum(products, p => Catalog.stock(p, b)).toLocaleString('id-ID')}</b></li><li><span>Nilai stok (harga modal)</span><b>${rupiah(stockValue)}</b></li><li><span>Hampir habis / kosong</span><b>${lowStockList(b).length}</b></li><li><span>Barang masuk periode ini</span><b>${sum(r.moves.filter(m => m.type === 'masuk'), m => m.quantity)}</b></li><li><span>Barang keluar periode ini</span><b>${sum(r.moves.filter(m => m.type === 'keluar'), m => m.quantity)}</b></li></ul>`)}
        ${money ? panel('Rekap Transaksi', UI.table([['Nomor', t => esc(t.transactionNumber)], ['Waktu', t => tglJam(t.createdAt)], ['Bayar', t => esc(t.paymentMethod)], ['Total', t => rupiah(t.total)]], r.sales.slice().reverse(), { limit: 25 })) : ''}`;
    });
    el.insertAdjacentHTML('afterbegin', `<div class="row actions"><button class="btn sm ghost" data-act="report-csv">Ekspor CSV</button><button class="btn sm ghost" data-act="report-json">Ekspor JSON</button></div>`);
  }
};
const reportData = () => {
  const r = currentReport(), money = App.can('admin');
  const products = Object.values(r.sold).sort((a, b) => b.qty - a.qty).map(x => (money ? x : { id: x.id, name: x.name, qty: x.qty }));
  return { periode: { dari: App.f('from'), sampai: App.f('to') }, cabang: App.branch() ? App.branchName(App.branch()) : 'Semua', ...(money ? { ringkasan: { omzet: r.omzet, modal: r.hpp, labaKotor: r.labaKotor, labaBersih: r.labaBersih, transaksi: r.sales.length, unit: r.unit }, transaksi: r.sales } : {}), produkTerjual: products };
};
Actions['report-json'] = () => UI.download(`laporan-${App.f('from')}_${App.f('to')}.json`, JSON.stringify(reportData(), null, 2), 'application/json');
Actions['report-csv'] = () => {
  const d = reportData(), money = App.can('admin');
  const rows = [['periode', d.periode.dari, d.periode.sampai], ['cabang', d.cabang], ...Object.entries(d.ringkasan || {}), [], money ? ['produk', 'terjual', 'omzet', 'laba_kotor'] : ['produk', 'terjual'], ...d.produkTerjual.map(x => (money ? [x.name, x.qty, x.omzet, x.profit] : [x.name, x.qty]))];
  UI.csv(`laporan-${d.periode.dari}_${d.periode.sampai}.csv`, ['laporan', DB.settings().storeName], rows);
};

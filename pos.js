/** pos.js — kasir: cari/scan, keranjang, pembayaran, struk thermal 58/80 mm. */
const POS = { q: '', cat: '', discount: '', method: 'Tunai', cash: '' };

function posGrid() {
  const b = App.opBranch(), sold = Catalog.soldMap(b);
  const list = Catalog.sellable().filter(p => Catalog.matches(p, POS.q) && (!POS.cat || p.category === POS.cat)).sort((a, z) => (sold[z.id] || 0) - (sold[a.id] || 0));
  document.getElementById('pos-grid').innerHTML = list.length ? list.slice(0, 60).map(p => {
    const stock = Catalog.stock(p, b);
    return `<button class="pos-item" data-act="pos-add" data-id="${esc(p.id)}" ${stock ? '' : 'disabled'}><img src="${esc(Art.product(p))}" alt="" loading="lazy"><b>${esc(p.name)}</b><span>${rupiah(Catalog.price(p))}</span><small>${stock ? 'Stok ' + stock : 'Habis'}</small></button>`;
  }).join('') + (list.length > 60 ? `<p class="muted sm">+${list.length - 60} produk lain — ketik untuk mencari.</p>` : '') : UI.empty('Produk tidak ditemukan');
}
function posTotals() {
  return Sales.totals(PosCart.subtotal(), POS.discount, DB.settings().taxPercent);
}
function posCart() {
  const items = PosCart.items(App.opBranch());
  document.getElementById('pos-lines').innerHTML = items.length ? items.map(i => `<li><img src="${esc(Art.product(i.product))}" alt=""><div><b>${esc(i.product.name)}</b><small>${rupiah(i.price)}</small></div>
    <div class="stepper"><button data-act="pos-dec" data-id="${esc(i.productId)}" aria-label="Kurangi">−</button><input data-qty="${esc(i.productId)}" value="${i.qty}" inputmode="numeric" aria-label="Jumlah ${esc(i.product.name)}"><button data-act="pos-add" data-id="${esc(i.productId)}" aria-label="Tambah">+</button></div>
    <b class="amt">${rupiah(i.lineTotal)}</b><button class="icon-btn" data-act="pos-remove" data-id="${esc(i.productId)}" aria-label="Hapus">${Icons('trash', 16)}</button></li>`).join('') : `<li class="none">${UI.empty('Keranjang kosong', 'Pilih produk atau scan barcode.')}</li>`;
  posSummary();
}
function posSummary() {
  const t = posTotals(), tunai = POS.method === 'Tunai', paid = Number(POS.cash) || 0;
  document.getElementById('pos-sum').innerHTML = `<div class="sum"><span>Subtotal</span><b>${rupiah(t.subtotal)}</b></div><div class="sum"><span>Diskon</span><b>${rupiah(t.discount)}</b></div>${t.tax ? `<div class="sum"><span>Pajak</span><b>${rupiah(t.tax)}</b></div>` : ''}<div class="sum total"><span>Total</span><b>${rupiah(t.total)}</b></div>${tunai ? `<div class="sum ${paid && paid < t.total ? 'danger-text' : ''}"><span>${paid && paid < t.total ? 'Kurang' : 'Kembalian'}</span><b>${rupiah(paid ? Math.abs(paid - t.total) : 0)}</b></div>` : ''}`;
  document.getElementById('cash-box').hidden = !tunai;
  const jump = document.getElementById('pos-jump');
  jump.hidden = !PosCart.count();
  jump.textContent = `${PosCart.count()} barang • ${rupiah(t.total)} — Bayar ↓`;
}

Views.kasir = {
  title: 'Kasir / POS', icon: 'cart', roles: ['admin', 'kasir'],
  render(el) {
    el.innerHTML = `<div class="pos">
      <section class="panel">
        <form id="pos-search" class="toolbar"><input id="pos-q" type="search" placeholder="Cari produk, atau ketik/scan barcode lalu Enter" autocomplete="off" value="${esc(POS.q)}" aria-label="Cari atau barcode"><button class="btn primary" aria-label="Tambah dari barcode">${Icons('barcode')}</button></form>
        <div class="chips">${['', ...Catalog.categories().map(c => c.name)].map(c => `<button class="${POS.cat === c ? 'on' : ''}" data-act="pos-cat" data-value="${esc(c)}">${esc(c || 'Semua')}</button>`).join('')}</div>
        <div class="pos-grid" id="pos-grid"></div>
      </section>
      <section class="panel pos-pay" id="pos-pay">
        <header><h2>Keranjang Transaksi</h2><button class="linklike danger-text" data-act="pos-clear">Hapus semua</button></header>
        <ul class="pos-lines" id="pos-lines"></ul>
        <div class="field"><label for="pos-disc">Diskon (Rp)</label><input id="pos-disc" type="number" min="0" inputmode="numeric" value="${esc(POS.discount)}"></div>
        <div class="tabs">${['Tunai', 'Transfer', 'QRIS'].map(m => `<button class="${POS.method === m ? 'on' : ''}" data-act="pos-method" data-value="${m}">${m === 'Tunai' ? 'Cash' : m}</button>`).join('')}</div><div id="qris-box" ${POS.method === 'QRIS' ? '' : 'hidden'}><img class="qris" src="./assets/qris.webp" alt="QRIS RIKI HERMAWAN, DIGITAL &amp; KREATIF"><p class="sm muted">Cek dana sudah masuk sebelum memproses transaksi.</p></div>
        <div id="cash-box"><div class="field"><label for="pos-cash">Uang diterima (Rp)</label><input id="pos-cash" type="number" min="0" inputmode="numeric" value="${esc(POS.cash)}"></div>
          <div class="row quick-cash"><button data-act="pos-cash" data-value="pas">Uang pas</button>${[20000, 50000, 100000].map(n => `<button data-act="pos-cash" data-value="${n}">${n / 1000}rb</button>`).join('')}</div></div>
        <div id="pos-sum"></div>
        <button class="btn primary lg block" data-act="pos-pay">Proses Transaksi ${Icons('check')}</button>
      </section></div>
      <button class="pos-jump" id="pos-jump" data-act="pos-jump"></button>`;
    const q = el.querySelector('#pos-q');
    q.addEventListener('input', () => { POS.q = q.value; posGrid(); });
    el.querySelector('#pos-search').addEventListener('submit', e => {
      e.preventDefault();
      const code = q.value.trim();
      if (!code) return;
      const found = Catalog.byCode(code) || (() => { const m = Catalog.sellable().filter(p => Catalog.matches(p, code)); return m.length === 1 ? m[0] : null; })();
      if (!found) return UI.toast('Barcode/produk tidak ditemukan atau lebih dari satu.', 'error');
      if (UI.attempt(() => PosCart.add(found.id, 1, App.opBranch()), found.name + ' ditambahkan')) { q.value = POS.q = ''; posGrid(); posCart(); }
      q.focus();
    });
    el.querySelector('#pos-disc').addEventListener('input', e => { POS.discount = e.target.value; posSummary(); });
    el.querySelector('#pos-cash').addEventListener('input', e => { POS.cash = e.target.value; posSummary(); });
    el.querySelector('#pos-lines').addEventListener('change', e => {
      if (e.target.dataset.qty) { UI.attempt(() => PosCart.set(e.target.dataset.qty, e.target.value, App.opBranch())); posCart(); }
    });
    posGrid(); posCart();
  }
};
Actions['pos-add'] = el => { if (UI.attempt(() => PosCart.add(el.dataset.id, 1, App.opBranch()))) posCart(); };
Actions['pos-dec'] = el => { if (UI.attempt(() => PosCart.add(el.dataset.id, -1, App.opBranch()))) posCart(); };
Actions['pos-remove'] = el => { UI.attempt(() => PosCart.set(el.dataset.id, 0)); posCart(); };
Actions['pos-clear'] = () => { if (PosCart.count()) UI.confirm('Kosongkan keranjang transaksi?', () => { PosCart.clear(); POS.discount = POS.cash = ''; App.render(); }); };
Actions['pos-cat'] = el => { POS.cat = el.dataset.value; document.querySelectorAll('.chips button').forEach(b => b.classList.toggle('on', b === el)); posGrid(); };
Actions['pos-method'] = el => { POS.method = el.dataset.value; el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); document.getElementById('qris-box').hidden = POS.method !== 'QRIS'; posSummary(); };
Actions['pos-cash'] = el => { POS.cash = String(el.dataset.value === 'pas' ? posTotals().total : Number(el.dataset.value)); document.getElementById('pos-cash').value = POS.cash; posSummary(); };
Actions['pos-jump'] = () => document.getElementById('pos-pay').scrollIntoView({ behavior: 'smooth' });
Actions['pos-pay'] = () => {
  const trx = UI.attempt(() => Sales.createSale({ items: PosCart.items(), discount: POS.discount, paymentMethod: POS.method, cashReceived: POS.cash, branchId: App.opBranch() }, App.user), 'Transaksi berhasil');
  if (!trx) return;
  PosCart.clear();
  POS.discount = POS.cash = POS.q = '';
  App.render();
  showReceipt(trx);
};

function receiptHTML(t) {
  const s = DB.settings(), br = DB.find('branches', t.branchId) || {};
  const line = (a, b, cls = '') => `<div class="r-row ${cls}"><span>${a}</span><span>${b}</span></div>`;
  return `<div class="receipt w${s.receiptWidth === '80' ? '80' : '58'}">
    ${s.receiptShowLogo ? `<img src="${esc(Art.logo())}" alt="">` : ''}
    <div class="r-center"><b>${esc(s.storeName)}</b><br>${esc(br.name || '')}<br>${esc(br.address || s.address)}<br>WA ${esc(br.whatsapp || s.whatsapp)}</div><hr>
    ${line('No', esc(t.transactionNumber))}${line('Waktu', tglJam(t.createdAt))}${line('Kasir', esc(t.cashierName))}${t.status === 'dibatalkan' ? '<div class="r-center"><b>*** DIBATALKAN ***</b></div>' : ''}<hr>
    ${t.items.map(i => `<div>${esc(i.name)}</div>${line(`${i.qty} x ${rupiah(i.price)}`, rupiah(i.price * i.qty))}`).join('')}<hr>
    ${line('Subtotal', rupiah(t.subtotal))}${line('Diskon', rupiah(t.discount))}${t.tax ? line('Pajak', rupiah(t.tax)) : ''}${t.deliveryFee ? line('Ongkir', rupiah(t.deliveryFee)) : ''}${line('TOTAL', rupiah(t.total), 'r-total')}
    ${line(`Bayar (${esc(t.paymentMethod)})`, rupiah(t.cashReceived ?? t.total))}${line('Kembalian', rupiah(t.change || 0))}<hr>
    <div class="r-center">${esc(s.receiptFooter)}<div class="r-dev">Sistem developer benyoriki.com</div></div></div>`;
}
/** Struk ESC/POS untuk printer thermal Bluetooth lewat aplikasi RawBT (Android). */
function receiptESC(t) {
  const s = DB.settings(), br = DB.find('branches', t.branchId) || {}, W = s.receiptWidth === '80' ? 48 : 32;
  const clean = v => String(v ?? '').normalize('NFKD').replace(/[^\x20-\x7e]/g, '');
  const wrap = v => clean(v).match(new RegExp(`.{1,${W}}`, 'g')) || [''];
  const txt = v => wrap(v).join('\n') + '\n';
  const row = (a, b) => { a = clean(a); b = clean(b); return a.length + b.length < W ? a + ' '.repeat(W - a.length - b.length) + b + '\n' : txt(a) + b.padStart(W) + '\n'; };
  const rp = v => rupiah(v).replace(/\u00a0/g, ' '), hr = '-'.repeat(W) + '\n';
  const center = '\x1ba\x01', left = '\x1ba\x00', bold = '\x1bE\x01', normal = '\x1bE\x00', tall = '\x1d!\x01', small = '\x1d!\x00';
  return '\x1b@' + center + bold + tall + txt(s.storeName) + small + normal + txt(br.address || s.address) + txt('WA ' + (br.whatsapp || s.whatsapp)) + left + hr
    + row('No', t.transactionNumber) + row('Waktu', tglJam(t.createdAt)) + row('Kasir', t.cashierName) + (t.status === 'dibatalkan' ? txt('*** DIBATALKAN ***') : '') + hr
    + t.items.map(i => txt(i.name) + row(`  ${i.qty} x ${rp(i.price)}`, rp(i.price * i.qty))).join('') + hr
    + row('Subtotal', rp(t.subtotal)) + row('Diskon', rp(t.discount || 0)) + (t.tax ? row('Pajak', rp(t.tax)) : '') + (t.deliveryFee ? row('Ongkir', rp(t.deliveryFee)) : '')
    + bold + tall + row('TOTAL', rp(t.total)) + small + normal
    + row('Bayar (' + (t.paymentMethod === 'Tunai' ? 'Cash' : t.paymentMethod) + ')', rp(t.cashReceived ?? t.total)) + row('Kembalian', rp(t.change || 0)) + hr
    + center + txt(s.receiptFooter) + bold + txt('Sistem developer benyoriki.com') + normal + left + '\n\n\n\x1dVB\x00';
}
Actions['print-bt'] = el => {
  const t = DB.find('transactions', el.dataset.id);
  if (t) location.href = 'rawbt:base64,' + btoa(receiptESC(t));
};
function showReceipt(t) {
  UI.modal('Struk', `${receiptHTML(t)}<div class="row end"><button class="btn ghost" data-act="close">Selesai</button><button class="btn accent" data-act="print-bt" data-id="${esc(t.id)}">Cetak Bluetooth</button><button class="btn primary" data-act="print" data-id="${esc(t.id)}">${Icons('printer')} Cetak</button></div>`);
}
Actions.receipt = el => { const t = DB.find('transactions', el.dataset.id); if (t) showReceipt(t); };
Actions.print = el => {
  const t = DB.find('transactions', el.dataset.id), width = DB.settings().receiptWidth === '80' ? 80 : 58;
  let page = document.getElementById('page-size');
  if (!page) { page = document.createElement('style'); page.id = 'page-size'; document.head.appendChild(page); }
  page.textContent = `@page { size: ${width}mm auto; margin: 0; }`;
  document.getElementById('receipt-print').innerHTML = receiptHTML(t);
  const img = document.querySelector('#receipt-print img');
  (img ? img.decode().catch(() => {}) : Promise.resolve()).then(() => window.print());
};

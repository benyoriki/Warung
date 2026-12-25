/** store.js — toko online pelanggan. Semua klik ditangani satu listener (data-act). */
(() => {
  const $ = id => document.getElementById(id);
  const state = { q: '', cat: '', price: '', sort: '', promo: false, stock: false, special: '', limit: 24, slide: 0 };
  let sold = {}, slideTimer = null;

  const branches = () => DB.get('branches').filter(b => b.status === 'aktif');
  const branchId = () => { const id = Store.get('branch'); return branches().some(b => b.id === id) ? id : (branches()[0] || {}).id; };

  // ---------- kartu produk ----------
  function qtyControl(id, qty, stock) {
    return `<div class="stepper"><button data-act="dec" data-id="${esc(id)}" aria-label="Kurangi">${Icons('minus', 16)}</button><span>${qty}</span><button data-act="inc" data-id="${esc(id)}" aria-label="Tambah" ${qty >= stock ? 'disabled' : ''}>${Icons('plus', 16)}</button></div>`;
  }
  function card(p, rank) {
    const price = Catalog.price(p), pct = Catalog.discountPct(p), stock = Catalog.stock(p, branchId()), qty = CustomerCart.qty(p.id);
    return `<article class="card">
      <button class="thumb" data-act="detail" data-id="${esc(p.id)}" aria-label="Detail ${esc(p.name)}">
        <img src="${esc(Art.product(p))}" alt="${esc(p.name)}" loading="lazy">
        ${pct ? `<span class="badge promo">-${pct}%</span>` : rank ? `<span class="badge rank">Terlaris #${rank}</span>` : p.featured ? '<span class="badge special">Pilihan</span>' : ''}
      </button>
      <div class="info">
        <h3 data-act="detail" data-id="${esc(p.id)}">${esc(p.name)}</h3>
        <small class="muted">${p.size ? esc(p.size) + ', ' : ''}${stock ? `stok ${stock} ${esc(p.unit)}` : '<span class="danger-text">Stok habis</span>'}</small>
        <div class="price"><b>${rupiah(price)}</b>${pct ? `<s>${rupiah(p.sellingPrice)}</s>` : ''}</div>
        ${qty ? qtyControl(p.id, qty, stock) : `<button class="btn primary sm block" data-act="add" data-id="${esc(p.id)}" ${stock ? '' : 'disabled'}>${stock ? '+ Keranjang' : 'Habis'}</button>`}
      </div></article>`;
  }

  // ---------- bagian halaman ----------
  function renderShell() {
    initExtrasOnce();
    const s = DB.settings();
    document.title = `${s.storeName} — ${s.tagline}`;
    document.querySelectorAll('.store-name').forEach(e => { e.textContent = s.storeName; });
    $('logo').src = Art.logo();
    $('hours').textContent = 'Buka ' + s.openHours;
    $('addr').textContent = s.address;
    $('tagline').textContent = s.tagline;
    $('f-addr').textContent = s.address;
    $('f-hours').textContent = 'Jam operasional ' + s.openHours;
    $('wa-link').href = Sales.waLink(Sales.storeWa(), `Halo ${s.storeName}, saya mau bertanya.`);
    const c = Auth.customer();
    $('account-label').textContent = c ? c.name.split(' ')[0] : 'Masuk';
    $('f-cat').innerHTML = '<option value="">Semua kategori</option>' + Catalog.categories().map(x => `<option>${esc(x.name)}</option>`).join('');
    $('f-cat').value = state.cat;
    const counts = {};
    Catalog.sellable().forEach(p => { counts[p.category] = (counts[p.category] || 0) + 1; });
    $('cats').innerHTML = Catalog.categories().map(x => `<button class="cat ${state.cat === x.name ? 'active' : ''}" data-act="cat" data-value="${esc(x.name)}"><span><img src="${esc(Art.category(x))}" alt=""></span><b>${esc(x.name)}</b><small>${counts[x.name] || 0} produk</small></button>`).join('');
  }

  function renderHero() {
    const s = DB.settings(), list = s.banners.length ? s.banners : [{ title: s.storeName, subtitle: s.tagline, cta: 'Belanja Sekarang', link: 'semua' }];
    state.slide = (state.slide + list.length) % list.length;
    const b = list[state.slide];
    const items = Catalog.sellable();
    const pics = ['Beras Pulen Cap Padi 5kg', 'Minyak Goreng Bimoli 2L', 'Gula Pasir Gulaku 1kg', 'Indomie Goreng', 'Telur Ayam 1kg'].map(n => items.find(p => p.name === n)).filter(Boolean);
    while (pics.length < 5 && items[pics.length]) pics.push(items[pics.length]);
    $('hero').innerHTML = `<div class="slide s${state.slide % 3}">
        <div class="hero-text"><h1>${esc(b.title)}</h1><p>${esc(b.subtitle)}</p><button class="btn accent lg" data-act="banner" data-value="${esc(b.link)}">${esc(b.cta || 'Belanja Sekarang')} ${Icons('right', 18)}</button></div>
        <div class="hero-art">${b.image ? `<img class="custom" src="${esc(b.image)}" alt="">` : pics.map((p, i) => `<img class="p${i}" src="${esc(Art.product(p))}" alt="${esc(p.name)}">`).join('')}</div>
        ${b.badge ? `<div class="burst">${esc(b.badge)}</div>` : ''}
      </div>
      ${list.length > 1 ? `<button class="nav prev" data-act="slide" data-value="-1" aria-label="Sebelumnya">${Icons('left')}</button><button class="nav next" data-act="slide" data-value="1" aria-label="Berikutnya">${Icons('right')}</button>
      <div class="dots">${list.map((_, i) => `<button class="${i === state.slide ? 'on' : ''}" data-act="goto" data-value="${i}" aria-label="Banner ${i + 1}"></button>`).join('')}</div>` : ''}`;
  }
  function autoSlide() {
    clearInterval(slideTimer);
    slideTimer = setInterval(() => { if (!document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches) { state.slide++; renderHero(); } }, 7000);
  }

  function renderSections() {
    const all = Catalog.sellable(), inStock = all.filter(p => Catalog.stock(p, branchId()) > 0);
    const block = (title, filter, list, ranked) => list.length ? `<section class="section"><div class="section-head"><h2>${title}</h2><button class="linklike" data-act="filter" data-value="${filter}">Lihat semua ›</button></div><div class="rail">${list.map((p, i) => card(p, ranked ? i + 1 : 0)).join('')}</div></section>` : '';
    const promo = inStock.filter(p => Catalog.discountPct(p)).sort((a, b) => (sold[b.id] || 0) - (sold[a.id] || 0));
    const top = inStock.filter(p => sold[p.id]).sort((a, b) => sold[b.id] - sold[a.id]);
    const featured = inStock.filter(p => p.featured);
    const newest = [...inStock].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    const special = [...promo].sort((a, b) => Catalog.discountPct(b) - Catalog.discountPct(a));
    $('home-sections').innerHTML = block('Promo Hari Ini 🔥', 'promo', promo.slice(0, 12)) + block('Produk Terlaris', 'terlaris', top.slice(0, 12), true) +
      block('Produk Pilihan', 'pilihan', featured.slice(0, 12)) + block('Produk Terbaru', 'terbaru', newest.slice(0, 12)) + block('Harga Spesial', 'spesial', special.slice(0, 12));
  }

  function results() {
    let list = Catalog.sellable().filter(p => Catalog.matches(p, state.q));
    if (state.cat) list = list.filter(p => p.category === state.cat);
    if (state.promo) list = list.filter(p => Catalog.discountPct(p));
    if (state.stock) list = list.filter(p => Catalog.stock(p, branchId()) > 0);
    if (state.price) {
      const [a, b] = state.price.split('-');
      list = list.filter(p => Catalog.price(p) >= Number(a) && (!b || Catalog.price(p) <= Number(b)));
    }
    if (state.special === 'terlaris') list = list.filter(p => sold[p.id]).sort((a, b) => sold[b.id] - sold[a.id]);
    if (state.special === 'pilihan') list = list.filter(p => p.featured);
    if (state.special === 'spesial') list = list.filter(p => Catalog.discountPct(p)).sort((a, b) => Catalog.discountPct(b) - Catalog.discountPct(a));
    const by = { low: (a, b) => Catalog.price(a) - Catalog.price(b), high: (a, b) => Catalog.price(b) - Catalog.price(a), new: (a, b) => String(b.createdAt).localeCompare(String(a.createdAt)), sold: (a, b) => (sold[b.id] || 0) - (sold[a.id] || 0) }[state.sort];
    if (by) list = [...list].sort(by);
    return list;
  }
  function renderCatalog() {
    const list = results();
    const filtering = state.q || state.cat || state.price || state.sort || state.promo || state.stock || state.special;
    $('hero').hidden = $('home-sections').hidden = !!filtering;
    $('catalog-title').textContent = state.q ? `Hasil "${state.q}"` : state.cat || { terlaris: 'Produk Terlaris', pilihan: 'Produk Pilihan', spesial: 'Harga Spesial' }[state.special] || (state.promo ? 'Promo Hari Ini' : state.sort === 'new' ? 'Produk Terbaru' : 'Semua Produk');
    $('result-count').textContent = list.length + ' produk';
    $('grid').innerHTML = list.length ? list.slice(0, state.limit).map(p => card(p)).join('') : UI.empty('Produk tidak ditemukan', 'Coba kata kunci atau filter lain.', '<button class="btn primary" data-act="reset-filter">Reset filter</button>');
    $('more').hidden = list.length <= state.limit;
    $('f-cat').value = state.cat; $('f-sort').value = state.sort; $('f-price').value = state.price; $('f-promo').checked = state.promo; $('f-stock').checked = state.stock;
    document.querySelectorAll('.cat').forEach(e => e.classList.toggle('active', e.dataset.value === state.cat));
  }

  function renderCartBadge() {
    const n = CustomerCart.count();
    ['cart-count', 'cart-count-m'].forEach(id => { $(id).textContent = n; $(id).hidden = !n; });
    const f = $('float-cart');
    f.hidden = !n;
    f.innerHTML = `${Icons('cart', 18)} <span>${n} barang</span> <b>${rupiah(CustomerCart.subtotal())}</b>`;
  }
  function renderProducts() { renderSections(); renderCatalog(); renderCartBadge(); }
  function renderAll() { sold = Catalog.soldMap(); renderShell(); renderHero(); renderProducts(); }

  function goCatalog() { renderCatalog(); $('catalog').scrollIntoView({ behavior: 'smooth' }); }
  function resetFilters() {
    Object.assign(state, { q: '', cat: '', price: '', sort: '', promo: false, stock: false, special: '', limit: 24 });
    $('q').value = '';
  }
  function setFilter(v) {
    resetFilters();
    if (v === 'promo') state.promo = true;
    else if (v === 'terbaru') state.sort = 'new';
    else state.special = v;
    goCatalog();
  }

  // ---------- modal ----------
  function detail(id) {
    const p = DB.find('products', id);
    if (!p) return;
    UI.closeAll();
    UI.modal('Detail Produk', `<div id="detail" data-id="${esc(id)}"></div>`, { wide: true, id: 'detail' });
    renderDetail();
  }
  function renderDetail() {
    const el = $('detail');
    if (!el) return;
    const p = DB.find('products', el.dataset.id), price = Catalog.price(p), pct = Catalog.discountPct(p), stock = Catalog.stock(p, branchId()), qty = CustomerCart.qty(p.id);
    el.innerHTML = `<div class="detail"><div class="thumb big"><img src="${esc(Art.product(p))}" alt="${esc(p.name)}">${pct ? `<span class="badge promo">-${pct}%</span>` : ''}</div>
      <div><small class="muted">${esc(p.category)} • ${esc(p.brand)}</small><h2>${esc(p.name)}</h2><div class="price big"><b>${rupiah(price)}</b>${pct ? `<s>${rupiah(p.sellingPrice)}</s>` : ''}<span class="muted">/ ${esc(p.unit)}</span></div>
      <p>${esc(p.description)}</p><dl><dt>Stok</dt><dd>${stock} ${esc(p.unit)}</dd><dt>Ukuran</dt><dd>${esc(p.size || '-')}</dd><dt>SKU</dt><dd>${esc(p.sku)}</dd><dt>Barcode</dt><dd>${esc(p.barcode || '-')}</dd></dl>
      ${qty ? `<div class="row">${qtyControl(p.id, qty, stock)}<button class="btn primary" data-act="cart">Lihat keranjang</button></div>` : `<button class="btn accent lg block" data-act="add" data-id="${esc(p.id)}" ${stock ? '' : 'disabled'}>${stock ? '+ Tambah ke Keranjang' : 'Stok Habis'}</button>`}</div></div>`;
  }

  function openCart() {
    UI.closeAll();
    UI.modal('Keranjang Belanja', '<div id="cart-body"></div>', { side: true, id: 'cart' });
    renderCart();
  }
  function renderCart() {
    const el = $('cart-body');
    if (!el) return;
    const items = CustomerCart.items(branchId()), subtotal = CustomerCart.subtotal(), min = DB.settings().minOrder;
    const problem = items.some(i => i.qty > i.stock || i.product.status !== 'aktif');
    el.innerHTML = !items.length ? UI.empty('Keranjang masih kosong', 'Yuk pilih kebutuhan harianmu.', '<button class="btn primary" data-act="close">Mulai belanja</button>') :
      `<ul class="lines">${items.map(i => `<li><img src="${esc(Art.product(i.product))}" alt=""><div><b>${esc(i.product.name)}</b><small class="muted">${rupiah(i.price)} / ${esc(i.product.unit)}</small>${i.qty > i.stock ? `<small class="danger-text">Stok cabang ini hanya ${i.stock}</small>` : ''}${qtyControl(i.productId, i.qty, i.stock)}</div><div class="line-end"><button class="icon-btn" data-act="remove" data-id="${esc(i.productId)}" aria-label="Hapus">${Icons('trash', 17)}</button><b>${rupiah(i.lineTotal)}</b></div></li>`).join('')}</ul>
      <div class="sticky-foot"><div class="sum total"><span>Total Belanja</span><b>${rupiah(subtotal)}</b></div>${subtotal < min ? `<p class="danger-text sm">Minimal pembelian ${rupiah(min)}</p>` : ''}<button class="btn primary lg block" data-act="checkout" ${subtotal < min || problem ? 'disabled' : ''}>Lanjut Checkout ${Icons('right', 18)}</button></div>`;
  }

  function checkout() {
    const s = DB.settings(), c = Auth.customer(), saved = Store.get('contact', {});
    UI.closeAll();
    const opt = (name, value, label, checked) => `<label class="radio"><input type="radio" name="${name}" value="${value}" ${checked ? 'checked' : ''}> ${label}</label>`;
    const ov = UI.modal('Checkout', `<form id="checkout" class="checkout"><div class="grid-form">
      <div class="field"><label for="co-name">Nama pelanggan</label><input id="co-name" name="customerName" required value="${esc(c ? c.name : saved.name || '')}"></div>
      <div class="field"><label for="co-wa">Nomor WhatsApp</label><input id="co-wa" name="whatsapp" type="tel" required placeholder="0812…" value="${esc(c ? c.whatsapp : saved.whatsapp || '')}"></div>
      <div class="field full"><label for="co-branch">Cabang toko</label><select id="co-branch" name="branchId">${branches().map(b => `<option value="${esc(b.id)}" ${b.id === branchId() ? 'selected' : ''}>${esc(b.name)} — ${esc(b.address)}</option>`).join('')}</select></div>
      <fieldset class="full"><legend>Pengambilan barang</legend>${opt('fulfillmentType', 'Ambil Sendiri', 'Ambil sendiri di toko', true)}${s.deliveryEnabled ? opt('fulfillmentType', 'Pengantaran', `Pengantaran (+${rupiah(s.deliveryFee)})`) : ''}</fieldset>
      <div class="field full" id="addr-field" hidden><label for="co-addr">Alamat lengkap</label><textarea id="co-addr" name="address" rows="2">${esc(c ? c.address : saved.address || '')}</textarea></div>
      <div class="field full"><label for="co-note">Catatan pesanan (opsional)</label><input id="co-note" name="note"></div>
      <fieldset class="full"><legend>Metode pembayaran</legend>${opt('paymentMethod', 'Tunai', 'Cash (tunai)', true)}${opt('paymentMethod', 'Transfer', 'Transfer bank')}${opt('paymentMethod', 'QRIS', 'QRIS')}</fieldset>
      <p class="full muted sm" id="pay-note"></p>
      </div><aside><h4>Ringkasan pesanan</h4><ul class="lines">${CustomerCart.items(branchId()).map(i => `<li><img src="${esc(Art.product(i.product))}" alt=""><div><b>${esc(i.product.name)}</b><small class="muted">${i.qty} × ${rupiah(i.price)}</small></div><b>${rupiah(i.qty * i.price)}</b></li>`).join('')}</ul>
      <div id="co-sum"></div>
      <button class="btn accent lg full" type="submit">Buat Pesanan</button></aside></form>`, { wide: true, id: 'checkout' });
    const form = ov.querySelector('form');
    const checkoutKey = Date.now().toString(36) + Math.random().toString(36).slice(2);
    const update = () => {
      const delivery = form.fulfillmentType.value === 'Pengantaran';
      const sub = CustomerCart.subtotal(), t = Sales.totals(sub, 0, s.taxPercent, delivery ? Number(s.deliveryFee) : 0);
      $('addr-field').hidden = !delivery;
      $('pay-note').textContent = { Tunai: 'Bayar saat barang diambil atau diterima.', Transfer: 'Minta nomor rekening ke toko lewat WhatsApp. Pembayaran dicek manual.', QRIS: 'Kode QRIS tampil setelah pesanan dibuat. Pembayaran dicek manual oleh toko.' }[form.paymentMethod.value];
      $('co-sum').innerHTML = `<div class="sum"><span>Subtotal</span><b>${rupiah(sub)}</b></div>${t.tax ? `<div class="sum"><span>Pajak</span><b>${rupiah(t.tax)}</b></div>` : ''}<div class="sum"><span>Ongkir</span><b>${rupiah(t.deliveryFee)}</b></div><div class="sum total"><span>Total</span><b>${rupiah(t.total)}</b></div>`;
    };
    form.addEventListener('change', e => {
      if (e.target.name === 'branchId') Store.set('branch', e.target.value);
      update();
    });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(form));
      const order = UI.attempt(() => Sales.createOrder({ ...d, checkoutKey, customerId: c ? c.id : '', items: CustomerCart.items() }), 'Pesanan berhasil dibuat');
      if (!order) return;
      Store.set('contact', { name: d.customerName, whatsapp: d.whatsapp, address: d.address });
      Store.set('myorders', [order.id, ...Store.get('myorders', [])].slice(0, 50));
      CustomerCart.clear();
      renderAll();
      success(order);
    });
    update();
  }

  const FLOW = o => ['Pesanan masuk', 'Diproses', 'Disiapkan', o.fulfillmentType === 'Ambil Sendiri' ? 'Siap diambil' : 'Dikirim', 'Selesai'];
  function orderCard(o) {
    const at = FLOW(o).indexOf(o.status);
    return `<div class="order"><div class="row between"><b>${esc(o.orderId)}</b><span class="pill ${o.status === 'Selesai' ? 'ok' : o.status === 'Dibatalkan' ? 'bad' : 'warn'}">${esc(o.status)}</span></div>
      ${o.status === 'Dibatalkan' ? '' : `<ol class="track">${FLOW(o).map((s, i) => `<li class="${i <= at ? 'done' : ''}">${s}</li>`).join('')}</ol>`}
      <p>Pembayaran: <span class="pill ${o.paid || o.verified ? 'ok' : 'warn'}">${Sales.payStatus(o)}</span></p>
      ${o.history ? `<ul class="mini">${o.history.map(h => `<li><span>${esc(h.status)}</span><span>${tglJam(h.at)}</span></li>`).join('')}</ul>` : ''}
      <button type="button" class="btn outline block" data-print="${esc(o.id)}">Cetak / Simpan PDF</button>
      <small class="muted">${tglJam(o.createdAt)} • ${esc(o.fulfillmentType)} • ${esc(o.paymentMethod)}</small>
      <ul class="mini">${o.items.map(i => `<li><span>${esc(i.name)} × ${i.qty}</span><span>${rupiah(i.lineTotal)}</span></li>`).join('')}</ul>
      ${o.deliveryFee ? `<div class="sum"><span>Ongkir</span><span>${rupiah(o.deliveryFee)}</span></div>` : ''}<div class="sum total"><span>Total</span><b>${rupiah(o.grandTotal)}</b></div>
      <a class="btn outline block" target="_blank" rel="noopener" href="${esc(Sales.waLink(Sales.storeWa(), Sales.orderMessage(o)))}">Kirim detail ke WhatsApp</a></div>`;
  }
  function success(o) {
    UI.closeAll();
    UI.modal('Pesanan Diterima', `<div class="center"><div class="tick">${Icons('check', 34)}</div><p>Nomor pesanan Anda</p><h2>${esc(o.orderId)}</h2>${o.paymentMethod === 'QRIS' ? `<img class="qris" src="./assets/qris.webp" alt="QRIS RIKI HERMAWAN, DIGITAL &amp; KREATIF"><p>Bayar <b>${rupiah(o.grandTotal)}</b> a.n. RIKI HERMAWAN, DIGITAL &amp; KREATIF, lalu kirim bukti bayar ke WhatsApp toko. QRIS ini statis: ketik nominalnya sendiri.</p><a class="btn outline" href="./assets/qris.webp" download="qris.webp">Simpan gambar QRIS</a>` : ''}</div>${orderCard(o)}`, { id: 'success' });
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-print]');
    if (b) Sales.printOrder(DB.find('orders', b.dataset.print));
  });
  function fakeQR(seed) {
    let h = 0; for (const c of seed) h = (h * 33 + c.charCodeAt(0)) >>> 0;
    let cells = '';
    for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) { h = (h * 1103515245 + 12345) >>> 0; if ((h >>> 16) & 1) cells += `<rect x="${x}" y="${y}" width="1" height="1"/>`; }
    return `<svg class="qr" viewBox="-1 -1 23 23" aria-label="Contoh QR simulasi"><rect x="-1" y="-1" width="23" height="23" fill="#fff"/>${cells}<rect x="5" y="8" width="11" height="5" fill="#fff"/><text x="10.5" y="11.6" font-size="2.6" text-anchor="middle" fill="#dc2626">DEMO</text></svg>`;
  }

  function orders() {
    UI.closeAll();
    const c = Auth.customer(), mine = Store.get('myorders', []);
    const list = DB.get('orders').filter(o => mine.includes(o.id) || (c && o.customerId === c.id)).slice().reverse();
    const cards = l => l.length ? l.map(orderCard).join('') : UI.empty('Pesanan tidak ditemukan', 'Hanya pesanan yang tersimpan di perangkat ini yang bisa dicek.');
    const ov = UI.modal('Cek Pesanan', `<form class="row" id="find"><input name="k" required placeholder="No. pesanan atau WhatsApp" aria-label="Nomor pesanan atau WhatsApp"><button class="btn primary">Cari</button></form><div id="found">${cards(list)}</div>`, { id: 'orders' });
    ov.querySelector('#find').addEventListener('submit', e => {
      e.preventDefault();
      const k = e.target.k.value.trim().toUpperCase(), wa = k.replace(/[\s+-]/g, '').replace(/^0/, '62');
      ov.querySelector('#found').innerHTML = cards(DB.get('orders').filter(o => o.orderId.toUpperCase() === k || o.whatsapp === wa).reverse());
    });
  }

  function account() {
    UI.closeAll();
    const c = Auth.customer();
    if (c) {
      UI.modal('Akun Saya', `<p><b>${esc(c.name)}</b><br>${esc(c.whatsapp)}<br>${esc(c.address || 'Alamat belum diisi')}</p><div class="row"><button class="btn primary" data-act="orders">Riwayat pesanan</button><button class="btn ghost" data-act="logout">Keluar</button></div>`);
      return;
    }
    const ov = UI.modal('Akun Pelanggan', `<div class="tabs"><button class="on" data-tab="login">Masuk</button><button data-tab="reg">Daftar</button></div>
      <form class="grid-form" data-f="login"><div class="field full"><label for="lg-wa">Nomor WhatsApp</label><input id="lg-wa" name="whatsapp" type="tel" required></div><div class="field full"><label for="lg-pw">Password</label><input id="lg-pw" name="password" type="password" required></div><button class="btn primary full">Masuk</button></form>
      <form class="grid-form" data-f="reg" hidden><div class="field full"><label for="rg-n">Nama</label><input id="rg-n" name="name" required></div><div class="field full"><label for="rg-wa">Nomor WhatsApp</label><input id="rg-wa" name="whatsapp" type="tel" required></div><div class="field full"><label for="rg-a">Alamat</label><textarea id="rg-a" name="address" rows="2"></textarea></div><div class="field full"><label for="rg-pw">Password (min. 4)</label><input id="rg-pw" name="password" type="password" required minlength="4"></div><button class="btn primary full">Daftar</button></form>
      <p class="muted sm">Akun demo disimpan di browser ini saja. Belanja juga bisa tanpa akun.</p>
      <p class="sm"><a href="./login.html">Login petugas toko →</a></p>`);
    ov.querySelectorAll('[data-tab]').forEach(t => t.addEventListener('click', () => {
      ov.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('on', x === t));
      ov.querySelectorAll('[data-f]').forEach(f => { f.hidden = f.dataset.f !== t.dataset.tab; });
    }));
    ov.querySelectorAll('form').forEach(f => f.addEventListener('submit', e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(f));
      if (UI.attempt(() => (f.dataset.f === 'login' ? Auth.loginCustomer(d.whatsapp, d.password) : Auth.registerCustomer(d)), 'Berhasil masuk')) { UI.close(ov); renderShell(); }
    }));
  }

  function categories() {
    UI.closeAll();
    UI.modal('Kategori', `<div class="cat-sheet">${Catalog.categories().map(c => `<button class="cat" data-act="cat" data-value="${esc(c.name)}"><span><img src="${esc(Art.category(c))}" alt=""></span><b>${esc(c.name)}</b></button>`).join('')}</div>`, { id: 'categories' });
  }
  function about() {
    const s = DB.settings();
    UI.modal('Tentang Kami', `<p>${esc(s.about)}</p><p><b>Alamat:</b> ${esc(s.address)}<br><b>Jam:</b> ${esc(s.openHours)}</p><h4>Cabang</h4><ul class="mini">${branches().map(b => `<li><span><b>${esc(b.name)}</b><br>${esc(b.address)}</span></li>`).join('')}</ul><a class="btn primary block" target="_blank" rel="noopener" href="${esc(Sales.waLink(Sales.storeWa(), 'Halo'))}">Hubungi via WhatsApp</a>`);
  }

  // Saran pencarian (riwayat + produk) dan status penyimpanan.
  function initExtras() {
    const q = document.getElementById('q'), box = document.getElementById('suggest');
    const hide = () => { box.hidden = true; };
    // Saran ringkas: maksimal 5, hanya setelah pengguna mengetik.
    const fill = () => {
      const t = q.value.trim().toLowerCase();
      const words = t ? [...new Set([...Store.get('search_history', []), ...Catalog.sellable().map(p => p.name)])].filter(w => w.toLowerCase().includes(t)).slice(0, 5) : [];
      box.innerHTML = words.map(w => `<button type="button">${esc(w)}</button>`).join('');
      box.hidden = !words.length;
    };
    q.addEventListener('input', fill);
    q.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
    box.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (b) { q.value = b.textContent; document.getElementById('search-form').requestSubmit(); }
    });
    document.addEventListener('pointerdown', e => { if (!e.target.closest('#suggest, #search-form')) hide(); });
    document.getElementById('search-form').addEventListener('submit', hide);
    document.getElementById('search-form').addEventListener('submit', () => {
      const v = q.value.trim();
      if (v) Store.set('search_history', [v, ...Store.get('search_history', []).filter(x => x !== v)].slice(0, 6));
    });
    const i = DB.storageInfo();
    document.getElementById('storage-status').textContent = `${i.label}. Terpakai ${Math.round(i.own / 1024)} rb karakter dari total ${Math.round(i.total / 1024)} rb di domain ini.`;
  }

  let extrasReady = false;
  const initExtrasOnce = () => { if (!extrasReady) { extrasReady = true; initExtras(); } };

  function setQty(id, delta) {
    if (!UI.attempt(() => CustomerCart.add(id, delta, branchId()))) return;
    if (delta > 0 && CustomerCart.qty(id) === 1) {
      UI.toast('Masuk keranjang');
      document.querySelectorAll('.cart-btn,.float-cart').forEach(e => { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); });
    }
  }

  const actions = {
    home: () => { UI.closeAll(); resetFilters(); renderCatalog(); window.scrollTo({ top: 0, behavior: 'smooth' }); },
    theme: () => { UI.toggleTheme(); },
    account, categories, about, orders, cart: openCart, checkout,
    close: () => UI.close(),
    logout: () => { Store.remove('customer'); UI.closeAll(); renderShell(); UI.toast('Anda sudah keluar', 'info'); },
    detail: el => detail(el.dataset.id),
    add: el => setQty(el.dataset.id, 1),
    inc: el => setQty(el.dataset.id, 1),
    dec: el => setQty(el.dataset.id, -1),
    remove: el => UI.attempt(() => CustomerCart.set(el.dataset.id, 0), 'Dihapus dari keranjang'),
    cat: el => { const v = el.dataset.value; const same = state.cat === v; UI.closeAll(); resetFilters(); state.cat = same ? '' : v; goCatalog(); },
    filter: el => setFilter(el.dataset.value),
    banner: el => {
      const v = el.dataset.value;
      if (v === 'promo') setFilter('promo');
      else { resetFilters(); state.cat = Catalog.categories().some(c => c.name === v) ? v : ''; goCatalog(); }
    },
    slide: el => { state.slide += Number(el.dataset.value); renderHero(); autoSlide(); },
    goto: el => { state.slide = Number(el.dataset.value); renderHero(); autoSlide(); },
    more: () => { state.limit += 24; renderCatalog(); },
    'reset-filter': () => { resetFilters(); renderCatalog(); }
  };

  bootApp(() => {
    $('search-form').querySelector('button').innerHTML = Icons('search');
    $('ic-user').innerHTML = Icons('user');
    $('ic-cart').innerHTML = Icons('cart', 24);
    document.querySelector('[data-act=theme]').innerHTML = Icons('sun');
    $('cat-menu-btn').insertAdjacentHTML('afterbegin', Icons('menu', 18) + ' ');
    const navIcons = { home: 'home', categories: 'grid', cart: 'cart', orders: 'receipt', account: 'user' };
    document.querySelectorAll('[data-nav]').forEach(b => b.insertAdjacentHTML('afterbegin', Icons(navIcons[b.dataset.nav], 22)));
    $('grid').innerHTML = '<div class="skeleton"></div>'.repeat(8);

    document.addEventListener('click', e => {
      const el = e.target.closest('[data-act]');
      if (!el || el.disabled) return;
      if (el.tagName === 'A') e.preventDefault();
      if (actions[el.dataset.act]) actions[el.dataset.act](el);
    });
    let t;
    $('q').addEventListener('input', e => {
      clearTimeout(t);
      t = setTimeout(() => { state.q = e.target.value.trim(); state.limit = 24; renderCatalog(); }, 180);
    });
    const toggle = $('search-toggle'), header = document.querySelector('.site-header');
    const showSearch = open => {
      header.classList.toggle('searching', open);
      toggle.setAttribute('aria-expanded', open);
      toggle.classList.toggle('has-query', !open && !!$('q').value.trim());
      if (open) $('q').focus();
    };
    toggle.innerHTML = Icons('search');
    toggle.onclick = () => showSearch(!header.classList.contains('searching'));
    $('q').addEventListener('keydown', e => { if (e.key === 'Escape') { showSearch(false); toggle.focus(); } });
    $('search-form').addEventListener('submit', () => showSearch(false));
    $('search-form').addEventListener('submit', e => { e.preventDefault(); state.q = $('q').value.trim(); $('q').blur(); goCatalog(); });
    [['f-cat', 'cat'], ['f-price', 'price'], ['f-sort', 'sort']].forEach(([id, k]) => $(id).addEventListener('change', e => { state[k] = e.target.value; state.limit = 24; renderCatalog(); }));
    [['f-promo', 'promo'], ['f-stock', 'stock']].forEach(([id, k]) => $(id).addEventListener('change', e => { state[k] = e.target.checked; state.limit = 24; renderCatalog(); }));
    document.addEventListener('cart:changed', () => { renderProducts(); renderCart(); renderDetail(); });
    document.addEventListener('db:external', () => { renderAll(); renderCart(); renderDetail(); });

    renderAll();
    autoSlide();
  });
})();

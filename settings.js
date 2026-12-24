/** settings.js — pengaturan toko, banner, cabang, pengguna, backup/restore/reset. */
const saveSettings = patch => DB.tx(s => { Object.assign(s.settings, patch); });
const afterSettings = () => { UI.applyTheme(); App.render(); };

Views.pengaturan = {
  title: 'Pengaturan Toko', icon: 'gear', roles: ['admin'],
  render(el) {
    const s = DB.settings(), owner = App.user.role === 'superadmin';
    const banners = panel('Banner Promosi', UI.table([['Judul', b => `<b>${esc(b.title)}</b><br><small>${esc(b.subtitle)}</small>`], ['Label', b => esc(b.badge || '-')], ['Aksi', b => `<div class="row"><button class="icon-btn" data-act="banner-edit" data-id="${esc(b.id)}" aria-label="Edit">${Icons('edit', 17)}</button><button class="icon-btn" data-act="banner-delete" data-id="${esc(b.id)}" aria-label="Hapus">${Icons('trash', 17)}</button></div>`]], s.banners, { empty: 'Belum ada banner' }), `<button class="btn sm primary" data-act="banner-edit">${Icons('plus', 16)} Tambah</button>`);
    if (!owner) { el.innerHTML = banners; return; }
    const fields = [
      { name: 'logo', label: 'Logo toko', type: 'image', value: s.logo, preview: Art.uri(Art.LOGO_SVG(s.primaryColor)) },
      { name: 'storeName', label: 'Nama toko', value: s.storeName, required: true }, { name: 'tagline', label: 'Tagline', value: s.tagline },
      { name: 'whatsapp', label: 'Nomor WhatsApp (62…)', value: s.whatsapp, required: true }, { name: 'openHours', label: 'Jam operasional', value: s.openHours },
      { name: 'address', label: 'Alamat', value: s.address, full: true }, { name: 'about', label: 'Informasi toko', type: 'textarea', value: s.about },
      { name: 'minOrder', label: 'Minimal pembelian online (Rp)', type: 'number', min: 0, value: s.minOrder }, { name: 'taxPercent', label: 'Pajak (%)', type: 'number', min: 0, value: s.taxPercent },
      { name: 'deliveryEnabled', label: 'Aktifkan pengantaran', type: 'checkbox', value: s.deliveryEnabled }, { name: 'deliveryFee', label: 'Biaya pengiriman (Rp)', type: 'number', min: 0, value: s.deliveryFee },
      { name: 'tobaccoEnabled', label: 'Tampilkan kategori Rokok (18+)', type: 'checkbox', value: s.tobaccoEnabled, full: true },
      { name: 'primaryColor', label: 'Warna tema', type: 'select', value: s.primaryColor, options: [['#047857', 'Hijau emerald'], ['#15803d', 'Hijau daun'], ['#0f766e', 'Teal'], ['#1d4ed8', 'Biru'], ['#b91c1c', 'Merah'], ['#6d28d9', 'Ungu']] },
      { name: 'receiptWidth', label: 'Lebar kertas struk', type: 'select', value: s.receiptWidth, options: [['58', '58 mm'], ['80', '80 mm']] },
      { name: 'receiptShowLogo', label: 'Tampilkan logo di struk', type: 'checkbox', value: s.receiptShowLogo }, { name: 'receiptFooter', label: 'Ucapan di struk', value: s.receiptFooter, full: true }
    ];
    el.innerHTML = panel('Identitas & Operasional', `<form class="grid-form" id="settings">${fields.map(UI.fieldHTML).join('')}<div class="row end full"><button class="btn primary">Simpan Pengaturan</button></div></form>`) + banners +
      panel('Cabang', UI.table([['Nama', b => `<b>${esc(b.name)}</b>`], ['Alamat', b => esc(b.address)], ['WhatsApp', b => esc(b.whatsapp)], ['Status', b => statusPill(b.status)], ['Aksi', b => `<button class="icon-btn" data-act="branch-edit" data-id="${esc(b.id)}" aria-label="Edit">${Icons('edit', 17)}</button>`]], DB.get('branches')), `<button class="btn sm primary" data-act="branch-edit">${Icons('plus', 16)} Tambah cabang</button>`);
    const form = el.querySelector('#settings');
    UI.bindImages(form);
    form.addEventListener('submit', e => {
      e.preventDefault();
      const v = UI.readForm(form, fields);
      ['minOrder', 'taxPercent', 'deliveryFee'].forEach(k => { v[k] = Math.max(0, Number(v[k]) || 0); });
      if (UI.attempt(() => { if (!v.storeName) fail('Nama toko wajib diisi.'); saveSettings(v); }, 'Pengaturan disimpan') !== false) afterSettings();
    });
  }
};
Actions['banner-edit'] = el => {
  const old = DB.settings().banners.find(b => b.id === el.dataset.id) || {};
  UI.form('Banner', [
    { name: 'image', label: 'Gambar (kosong = ilustrasi produk)', type: 'image', value: old.image },
    { name: 'title', label: 'Judul', value: old.title, required: true, full: true }, { name: 'subtitle', label: 'Teks', value: old.subtitle, full: true },
    { name: 'badge', label: 'Label diskon', value: old.badge }, { name: 'cta', label: 'Teks tombol', value: old.cta || 'Belanja Sekarang' },
    { name: 'link', label: 'Tombol menuju', type: 'select', value: old.link, options: [['semua', 'Semua produk'], ['promo', 'Produk promo'], ...DB.get('categories').map(c => [c.name, c.name])] }
  ], v => {
    const list = DB.settings().banners.slice(), i = list.findIndex(b => b.id === old.id);
    if (i > -1) list[i] = { ...old, ...v }; else list.push({ id: DB.uid('BN'), ...v });
    saveSettings({ banners: list }); UI.toast('Banner disimpan'); App.render();
  });
};
Actions['banner-delete'] = el => UI.confirm('Hapus banner ini?', () => { saveSettings({ banners: DB.settings().banners.filter(b => b.id !== el.dataset.id) }); UI.toast('Banner dihapus'); App.render(); }, 'Hapus');
Actions['branch-edit'] = el => {
  const old = el.dataset.id ? DB.find('branches', el.dataset.id) : { status: 'aktif' };
  UI.form('Cabang', [{ name: 'name', label: 'Nama cabang', value: old.name, required: true }, { name: 'headName', label: 'Penanggung jawab', value: old.headName }, { name: 'whatsapp', label: 'WhatsApp', value: old.whatsapp }, { name: 'status', label: 'Status', type: 'select', value: old.status, options: [['aktif', 'Aktif'], ['nonaktif', 'Nonaktif']] }, { name: 'address', label: 'Alamat', value: old.address, full: true }], v => {
    DB.tx(s => {
      if (old.id) Object.assign(s.branches.find(b => b.id === old.id), v); else s.branches.push({ id: DB.uid('BR'), ...v });
      if (!s.branches.some(b => b.status === 'aktif')) fail('Minimal satu cabang harus aktif.');
    });
    UI.toast('Cabang disimpan'); document.dispatchEvent(new CustomEvent('branches:changed')); App.render();
  });
};

Views.pengguna = {
  title: 'Pengguna', icon: 'user', roles: [],
  render(el) {
    el.innerHTML = panel('Pengguna & Hak Akses', UI.table([['Nama', u => `<b>${esc(u.name)}</b><br><small>${esc(u.email)}</small>`], ['Peran', u => esc(Auth.ROLES[u.role] || u.role)], ['Cabang', u => esc(App.branchName(u.branchId))], ['Status', u => statusPill(u.status)], ['Aksi', u => `<button class="icon-btn" data-act="user-edit" data-id="${esc(u.id)}" aria-label="Edit">${Icons('edit', 17)}</button>`]], DB.get('users')), `<button class="btn sm primary" data-act="user-edit">${Icons('plus', 16)} Tambah</button>`) +
      panel('Hak Akses per Peran', UI.table([['Peran', r => `<b>${r[0]}</b>`], ['Dapat mengakses', r => r[1]]], [['Superadmin', 'Seluruh sistem, termasuk pengguna, pengaturan, cabang, dan backup'], ['Admin', 'Dashboard, kasir, pesanan, transaksi, produk & harga, kategori, gudang, keuangan, laporan, banner promosi'], ['Kasir', 'Kasir/POS, pesanan online, riwayat transaksi cabangnya (tanpa pembatalan)'], ['Admin Gudang', 'Dashboard stok, produk (tanpa ubah harga), stok, barang masuk/keluar, opname, supplier, laporan stok']]) + '<p class="muted sm">Hak akses ini simulasi demo di browser, bukan keamanan produksi.</p>');
  }
};
Actions['user-edit'] = el => {
  const old = el.dataset.id ? DB.find('users', el.dataset.id) : { role: 'kasir', status: 'aktif', branchId: App.opBranch() };
  UI.form('Pengguna', [
    { name: 'name', label: 'Nama', value: old.name, required: true }, { name: 'email', label: 'Email', type: 'email', value: old.email, required: true },
    { name: 'password', label: old.id ? 'Password baru (opsional)' : 'Password', type: 'password', required: !old.id },
    { name: 'role', label: 'Peran', type: 'select', value: old.role, options: Object.entries(Auth.ROLES) },
    { name: 'branchId', label: 'Cabang', type: 'select', value: old.branchId, options: App.branchOptions() },
    { name: 'status', label: 'Status', type: 'select', value: old.status, options: [['aktif', 'Aktif'], ['nonaktif', 'Nonaktif']] }
  ], v => {
    DB.tx(s => {
      if (s.users.some(u => u.id !== old.id && u.email.toLowerCase() === v.email.toLowerCase())) fail('Email sudah dipakai.');
      if (v.password && v.password.length < 6) fail('Password minimal 6 karakter.');
      if (!v.password) delete v.password;
      if (old.id) Object.assign(s.users.find(u => u.id === old.id), v); else s.users.push({ id: DB.uid('USR'), ...v });
      if (!s.users.some(u => u.role === 'superadmin' && u.status === 'aktif')) fail('Harus ada minimal satu superadmin aktif.');
    });
    UI.toast('Pengguna disimpan'); App.user = Auth.user(); if (!App.user) return Actions.logout(); App.render();
  });
};

Views.data = {
  title: 'Backup & Data', icon: 'db', roles: [],
  render(el) {
    el.innerHTML = `${panel('Penyimpanan', `<p>Terpakai sekitar <b>${(DB.usage() / 1048576).toFixed(2)} MB</b> (batas browser umumnya ±5 MB).</p><p class="notice">${Icons('alert')} Data hanya tersimpan di browser dan perangkat ini. Tidak tersinkron otomatis antara HP dan PC. Pindahkan data dengan Backup lalu Restore.</p>`)}
      ${panel('Backup', '<p>Unduh seluruh data (produk, stok, transaksi, kas, pengguna, pengaturan) sebagai berkas JSON. Berkas berisi password demo, simpan dengan aman.</p><button class="btn primary" data-act="backup">' + Icons('down') + ' Unduh Backup JSON</button>')}
      ${panel('Restore', '<p>Mengganti <b>seluruh</b> data di browser ini dengan isi berkas backup.</p><label class="btn outline">Pilih berkas backup<input type="file" accept=".json,application/json" hidden id="restore"></label>')}
      ${panel('Reset Demo', '<p>Menghapus data di browser ini dan membuat ulang data demo.</p><button class="btn danger" data-act="reset">Reset Data Demo</button>')}`;
    el.querySelector('#restore').addEventListener('change', e => {
      const file = e.target.files[0];
      e.target.value = '';
      if (file) UI.confirm(`Ganti seluruh data dengan isi "${file.name}"?`, () => file.text().then(t => {
        if (UI.attempt(() => DB.importJSON(t), 'Data dipulihkan') !== false) setTimeout(() => location.reload(), 700);
      }));
    });
  }
};
Actions.backup = () => { UI.download(`backup-warung-sembako-${dayKey(new Date())}.json`, DB.exportJSON(), 'application/json'); UI.toast('Backup diunduh'); };
Actions.reset = () => UI.confirm('Reset seluruh data demo? Semua transaksi dan perubahan akan hilang. Unduh backup lebih dulu bila perlu.', () => {
  if (UI.attempt(() => DB.reset(), 'Data demo direset') !== false) setTimeout(() => location.reload(), 700);
}, 'Reset sekarang');

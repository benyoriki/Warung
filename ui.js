/** ui.js — escape, toast, modal, form generik, tabel, grafik, unduhan, tema. */
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const UI = (() => {
  function toast(msg, type = 'success') {
    let box = document.getElementById('toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.textContent = msg;
    box.appendChild(el);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => el.remove(), type === 'error' ? 4500 : 2200);
  }
  /** Jalankan aksi; tampilkan pesan bila gagal. */
  function attempt(fn, okMsg) {
    try { const r = fn(); if (okMsg) toast(okMsg); return r === undefined ? true : r; }
    catch (e) { toast(e.message, 'error'); return false; }
  }

  // ---------- modal (bisa ditumpuk) ----------
  const stack = [];
  function modal(title, body, { wide = false, side = false, onMount, id = '' } = {}) {
    const ov = document.createElement('div');
    ov.className = 'overlay' + (side ? ' side' : '');
    if (id) ov.dataset.modal = id;
    ov.innerHTML = `<div class="modal${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <header class="modal-head"><h3>${esc(title)}</h3><button type="button" class="icon-btn" data-close aria-label="Tutup">${Icons('x')}</button></header>
      <div class="modal-body">${body}</div></div>`;
    document.body.appendChild(ov);
    document.body.classList.add('locked');
    stack.push(ov);
    ov.addEventListener('mousedown', e => { if (e.target === ov) close(ov); });
    ov.querySelector('[data-close]').addEventListener('click', () => close(ov));
    if (onMount) onMount(ov);
    return ov;
  }
  function close(ov = stack[stack.length - 1]) {
    if (!ov) return;
    ov.remove();
    const i = stack.indexOf(ov);
    if (i > -1) stack.splice(i, 1);
    if (!stack.length) document.body.classList.remove('locked');
  }
  const closeAll = () => { while (stack.length) close(); };
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

  function confirm(message, onYes, label = 'Ya, lanjutkan') {
    modal('Konfirmasi', `<p>${esc(message)}</p><div class="row end"><button class="btn ghost" data-no>Batal</button><button class="btn danger" data-yes>${esc(label)}</button></div>`, {
      onMount: ov => {
        ov.querySelector('[data-no]').onclick = () => close(ov);
        ov.querySelector('[data-yes]').onclick = () => { close(ov); onYes(); };
      }
    });
  }

  /**
   * Form modal generik. fields: {name,label,type,value,options:[[v,l]],required,min,hint,full}
   * onSubmit(values) boleh melempar Error; modal tetap terbuka.
   */
  function fieldHTML(f) {
    const v = f.value ?? '';
    const attrs = `name="${f.name}" id="f-${f.name}" ${f.required ? 'required' : ''} ${f.min !== undefined ? `min="${f.min}"` : ''} ${f.disabled ? 'disabled' : ''}`;
    let input;
    if (f.type === 'select') input = `<select ${attrs}>${f.options.map(([a, b]) => `<option value="${esc(a)}" ${String(a) === String(v) ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>`;
    else if (f.type === 'textarea') input = `<textarea ${attrs} rows="3">${esc(v)}</textarea>`;
    else if (f.type === 'checkbox') return `<label class="check ${f.full ? 'full' : ''}"><input type="checkbox" ${attrs} ${v ? 'checked' : ''}> ${esc(f.label)}</label>`;
    else if (f.type === 'image') input = `<div class="img-pick"><img alt="Pratinjau" src="${esc(v || f.preview || Art.fallback)}" data-default="${esc(f.preview || Art.fallback)}"><div><input type="file" accept="image/*" id="f-${f.name}"><input type="hidden" name="${f.name}" value="${esc(v)}"><button type="button" class="btn ghost sm" data-clear>Hapus foto</button></div></div>`;
    else input = `<input type="${f.type || 'text'}" ${attrs} value="${esc(v)}" ${f.type === 'number' ? 'inputmode="numeric" step="any"' : ''}>`;
    return `<div class="field ${f.full || f.type === 'textarea' || f.type === 'image' ? 'full' : ''}"><label for="f-${f.name}">${esc(f.label)}</label>${input}${f.hint ? `<small>${esc(f.hint)}</small>` : ''}</div>`;
  }
  function readForm(form, fields) {
    const out = {};
    fields.forEach(f => {
      const el = form.elements[f.name];
      if (!el) return;
      if (f.type === 'checkbox') out[f.name] = el.checked;
      else if (f.type === 'number') out[f.name] = el.value === '' ? '' : Number(el.value);
      else out[f.name] = el.value.trim();
    });
    return out;
  }
  function bindImages(root) {
    root.querySelectorAll('.img-pick').forEach(box => {
      const [file, hidden, img] = [box.querySelector('[type=file]'), box.querySelector('[type=hidden]'), box.querySelector('img')];
      file.addEventListener('change', () => {
        if (file.files[0]) compress(file.files[0]).then(data => { hidden.value = data; img.src = data; }).catch(e => toast(e.message, 'error'));
      });
      box.querySelector('[data-clear]').addEventListener('click', () => { hidden.value = ''; file.value = ''; img.src = img.dataset.default; });
    });
  }
  /** Foto diperkecil agar localStorage tidak cepat penuh. */
  function compress(file, max = 520) {
    return new Promise((resolve, reject) => {
      if (!/^image\//.test(file.type)) return reject(new Error('Berkas harus berupa gambar.'));
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        const webp = c.toDataURL('image/webp', 0.82);
        resolve(webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/png'));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Gambar tidak dapat dibaca.')); };
      img.src = url;
    });
  }
  function form(title, fields, onSubmit, { submit = 'Simpan', intro = '', wide = false, onMount } = {}) {
    return modal(title, `${intro}<form class="grid-form">${fields.map(fieldHTML).join('')}<div class="row end full"><button type="button" class="btn ghost" data-cancel>Batal</button><button class="btn primary" type="submit">${esc(submit)}</button></div></form>`, {
      wide,
      onMount: ov => {
        const el = ov.querySelector('form');
        bindImages(el);
        el.querySelector('[data-cancel]').onclick = () => close(ov);
        el.addEventListener('submit', e => {
          e.preventDefault();
          if (attempt(() => onSubmit(readForm(el, fields))) !== false) close(ov);
        });
        if (onMount) onMount(el);
      }
    });
  }

  const empty = (title, desc = '', action = '') => `<div class="empty">${Icons('box', 36)}<h4>${esc(title)}</h4>${desc ? `<p>${esc(desc)}</p>` : ''}${action}</div>`;

  /** cols: [judul, fn(row) -> HTML]. Menjadi kartu di layar HP. */
  function table(cols, rows, { empty: msg = 'Belum ada data', limit = 100 } = {}) {
    if (!rows.length) return empty(msg);
    return `<div class="table-wrap"><table><thead><tr>${cols.map(c => `<th>${c[0]}</th>`).join('')}</tr></thead><tbody>${rows.slice(0, limit).map(r => `<tr>${cols.map(c => `<td data-label="${c[0]}"><div>${c[1](r)}</div></td>`).join('')}</tr>`).join('')}</tbody></table></div>${rows.length > limit ? `<p class="muted sm">Menampilkan ${limit} dari ${rows.length}. Gunakan pencarian atau ekspor untuk data lengkap.</p>` : ''}`;
  }

  /** Grafik garis SVG. data: [{day, value}] */
  function lineChart(data) {
    const W = 640, H = 220, L = 52, B = 26, T = 12, R = 14;
    const rawMax = Math.max(...data.map(d => d.value), 1);
    const mag = Math.pow(10, Math.floor(Math.log10(rawMax)));
    const max = Math.ceil(rawMax / mag * 2) / 2 * mag;
    const short = n => (n >= 1e6 ? +(n / 1e6).toFixed(1) + 'jt' : n >= 1e3 ? Math.round(n / 1e3) + 'rb' : Math.round(n));
    const px = i => L + (data.length < 2 ? (W - L - R) / 2 : i * (W - L - R) / (data.length - 1));
    const py = v => T + (H - T - B) * (1 - v / max);
    const pts = data.map((d, i) => `${px(i).toFixed(1)},${py(d.value).toFixed(1)}`).join(' ');
    const step = Math.ceil(data.length / 7);
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik penjualan">
      ${[0, .25, .5, .75, 1].map(f => `<line x1="${L}" x2="${W - R}" y1="${py(max * f)}" y2="${py(max * f)}" class="grid"/><text x="${L - 6}" y="${py(max * f) + 4}" text-anchor="end">${short(max * f)}</text>`).join('')}
      <polygon points="${px(0)},${py(0)} ${pts} ${px(data.length - 1)},${py(0)}" class="area"/><polyline points="${pts}" class="line"/>
      ${data.map((d, i) => `<circle cx="${px(i)}" cy="${py(d.value)}" r="${data.length > 40 ? 2 : 4}" class="dot"><title>${tgl(d.day + 'T12:00:00')}: ${rupiah(d.value)}</title></circle>${i % step === 0 ? `<text x="${px(i)}" y="${H - 6}" text-anchor="middle">${new Date(d.day + 'T12:00:00').toLocaleDateString('id-ID', data.length > 8 ? { day: 'numeric', month: 'short' } : { weekday: 'short' })}</text>` : ''}`).join('')}
    </svg>`;
  }

  function download(name, content, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type }));
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  /** Sel yang diawali = + - @ diberi tanda petik agar tidak dieksekusi spreadsheet. */
  function csv(name, headers, rows) {
    const cell = v => {
      let s = String(v ?? '');
      if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    download(name, '\uFEFF' + [headers, ...rows].map(r => r.map(cell).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
  }

  function applyTheme() {
    const s = DB.settings(), root = document.documentElement;
    if (/^#[0-9a-f]{6}$/i.test(s.primaryColor)) root.style.setProperty('--primary', s.primaryColor);
    root.dataset.theme = Store.get('theme', 'light');
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = s.primaryColor;
    let icon = document.querySelector('link[rel=icon]');
    if (icon && s.logo) icon.href = s.logo;
  }
  const toggleTheme = () => { Store.set('theme', Store.get('theme', 'light') === 'light' ? 'dark' : 'light'); applyTheme(); };

  document.addEventListener('db:full', () => toast('Penyimpanan browser penuh. Unduh backup lalu hapus foto unggahan.', 'error'));

  return { toast, attempt, modal, close, closeAll, confirm, form, fieldHTML, readForm, bindImages, empty, table, lineChart, download, csv, applyTheme, toggleTheme };
})();

/** Aplikasi berhenti dengan pesan jelas bila data tidak bisa dimuat. */
function bootApp(start) {
  document.addEventListener('DOMContentLoaded', () => {
    try { DB.load(); }
    catch (e) {
      document.body.innerHTML = `<div class="fatal"><h1>Data tidak dapat dimuat</h1><p>${esc(e.message)}</p><p>Data di browser tidak diubah.</p><label class="btn primary">Pulihkan dari backup JSON<input type="file" accept=".json" hidden id="rescue"></label></div>`;
      document.getElementById('rescue').onchange = ev => ev.target.files[0].text().then(t => { if (UI.attempt(() => DB.importJSON(t))) location.reload(); });
      return;
    }
    UI.applyTheme();
    const isAdmin = /admin/.test(location.pathname);
    // Pelanggan: cukup pemberitahuan singkat sekali per tab, tanpa banner teknis.
    if (DB.isVolatile() && !isAdmin) {
      let seen = false;
      try { seen = !!sessionStorage.getItem('warung_note'); sessionStorage.setItem('warung_note', '1'); } catch (e) { /* diblokir */ }
      if (!seen) UI.toast('Data hanya tersimpan selama tab ini terbuka', 'info');
    }
    if (DB.isVolatile() && isAdmin) {
      const n = document.createElement('div');
      n.className = 'temp-note';
      const info = DB.storageInfo();
      n.innerHTML = `<span><b>${info.label}.</b> Data belum tersimpan permanen${info.error ? ' (' + info.error + ')' : ''}. Unduh backup sebelum menutup tab.</span><button type="button" data-backup>Unduh backup</button><button type="button" data-save>Simpan permanen</button><button type="button" aria-label="Tutup">✕</button>`;
      n.querySelector('[data-backup]').onclick = () => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([DB.exportJSON()], { type: 'application/json' }));
        a.download = 'backup-warung-sembako.json'; a.click();
      };
      n.querySelector('[data-save]').onclick = () => {
        if (!confirm('Ganti data permanen lama dengan data yang tampil sekarang?')) return;
        const r = DB.makePermanent();
        if (r.ok) { n.remove(); alert('Penyimpanan permanen aktif.'); location.reload(); } else alert(r.reason);
      };
      n.querySelector('[aria-label=Tutup]').onclick = () => n.remove();
      document.body.prepend(n);
    }
    start();
  });
}

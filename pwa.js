/** pwa.js — tombol instal aplikasi. Event instal ditangkap sejak awal; tombol dipasang setelah halaman siap. */
(() => {
  let prompt = null;
  const button = () => document.getElementById('install');
  const hide = h => { const b = button(); if (b) b.hidden = h; };
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; hide(false); });
  addEventListener('appinstalled', () => { prompt = null; hide(true); });
  document.addEventListener('DOMContentLoaded', () => {
    const btn = button();
    if (!btn) return;
    if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) { btn.hidden = true; return; }
    btn.addEventListener('click', async () => {
      if (prompt) {
        const p = prompt; prompt = null;
        p.prompt(); await p.userChoice;
        return;
      }
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      UI.modal('Instal Warung Sembako', ios
        ? '<p>Buka di <b>Safari</b>, ketuk tombol <b>Bagikan</b>, lalu pilih <b>Tambahkan ke Layar Utama</b>.</p>'
        : '<p>Buka di <b>Chrome</b>, ketuk menu <b>⋮</b>, lalu pilih <b>Instal aplikasi</b> atau <b>Tambahkan ke layar utama</b>.</p><p>Jika sudah terpasang, buka dari ikon di HP Anda.</p>');
    });
  });
})();

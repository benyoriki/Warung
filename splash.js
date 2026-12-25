/* Loading screen minimal 4 detik tiap pemuatan dokumen; tidak memblokir inisialisasi. */
(() => {
  if (document.getElementById('splash')) return;
  const el = document.createElement('div');
  el.id = 'splash';
  el.innerHTML = `<style>#splash{position:fixed;inset:0;z-index:9999;display:grid;place-content:center;justify-items:center;gap:10px;padding:24px;text-align:center;color:#fff;background:radial-gradient(circle at 50% 40%,#059669,#065f46 45%,#064e3b);font-family:system-ui,sans-serif}
  #splash img{width:96px;height:96px;border-radius:24px;animation:sp 1.6s ease-in-out infinite}#splash b{font-size:28px}
  #splash i{width:min(260px,70vw);height:8px;border-radius:8px;background:#ffffff30;overflow:hidden}#splash s{display:block;height:100%;width:0;background:#fb923c}
  @keyframes sp{50%{transform:scale(1.07)}}@media(prefers-reduced-motion:reduce){#splash img{animation:none}}</style>
  <span class="deco" aria-hidden="true" style="top:12%;left:10%">🌾</span><span class="deco" aria-hidden="true" style="top:18%;right:10%">🥚</span><span class="deco" aria-hidden="true" style="bottom:14%;left:14%">🛒</span><span class="deco" aria-hidden="true" style="bottom:12%;right:12%">🍜</span>
  <img src="./assets/icon-192.png" alt=""><b>Warung Sembako</b><span>Belanja Hemat, Lengkap, Praktis Setiap Hari.</span>
  <i><s></s></i><output>0%</output><span role="status">Menyiapkan Toko Anda...</span>`;
  document.body.appendChild(el);
  const start = Date.now();
  let failed = false;
  const onError = e => {
    failed = true;
    el.querySelector('[role=status]').textContent = 'Terjadi kesalahan: ' + (e.message || 'tidak diketahui') + '. Muat ulang halaman.';
  };
  addEventListener('error', onError);
  const timer = setInterval(() => {
    const pct = Math.min(100, Math.floor((Date.now() - start) / 40));
    el.querySelector('s').style.width = pct + '%';
    el.querySelector('output').textContent = pct + '%';
    if (pct < 100) return;
    clearInterval(timer);
    removeEventListener('error', onError);
    setTimeout(() => el.remove(), failed ? 3000 : 0);
  }, 50);
  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('./sw.js').catch(() => {});
})();

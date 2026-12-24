/** login.js — login petugas (simulasi demo). */
bootApp(() => {
  const s = DB.settings();
  document.getElementById('logo').src = Art.logo();
  document.querySelector('.store-name').textContent = s.storeName;
  document.getElementById('tagline').textContent = s.tagline;
  if (Auth.user()) { location.replace('./admin.html'); return; }
  const demo = [['superadmin@warung', 'super123'], ['admin@warung', 'admin123'], ['kasir@warung', 'kasir123'], ['gudang@warung', 'gudang123']];
  const users = DB.get('users');
  // Hanya tampilkan akun yang passwordnya masih bawaan.
  document.getElementById('demo').innerHTML = demo.map(([e, p]) => {
    const u = users.find(x => x.email === e && x.password === p && x.status === 'aktif');
    return u ? `<button type="button" data-e="${e}" data-p="${p}"><b>${Auth.ROLES[u.role]}</b><span>${e} · ${p}</span></button>` : '';
  }).join('') || '<p class="muted sm">Password bawaan sudah diganti.</p>';
  const email = document.getElementById('email'), pw = document.getElementById('password');
  document.querySelectorAll('#demo button').forEach(b => b.addEventListener('click', () => { email.value = b.dataset.e; pw.value = b.dataset.p; }));
  document.getElementById('show').addEventListener('change', e => { pw.type = e.target.checked ? 'text' : 'password'; });
  document.getElementById('login').addEventListener('submit', e => {
    e.preventDefault();
    const btn = e.target.querySelector('button'), err = document.getElementById('err');
    btn.disabled = true; btn.textContent = 'Memeriksa…'; err.textContent = '';
    try { Auth.login(email.value, pw.value); location.href = './admin.html'; }
    catch (x) { err.textContent = x.message; btn.disabled = false; btn.textContent = 'Masuk'; }
  });
});

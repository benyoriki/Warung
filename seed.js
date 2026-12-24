/** seed.js — data demo awal. Hanya dipakai saat belum ada data atau saat "Reset Demo". */
const Seed = (() => {
  function build(s) {
    let seed = 20261224;                      // acak deterministik agar demo konsisten
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const rand = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    const pick = a => a[rand(0, a.length - 1)];
    const at = (daysAgo, hour) => {
      const d = new Date(); d.setDate(d.getDate() - daysAgo); d.setHours(hour, rand(0, 59), 0, 0);
      return (d > new Date() ? new Date(Date.now() - rand(1, 90) * 60000) : d).toISOString();
    };
    const day = iso => { const d = new Date(iso); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; };
    const seq = {};
    const docNo = (p, iso) => { const k = `${p}-${day(iso)}`; seq[k] = (seq[k] || 0) + 1; return `${k}-${String(seq[k]).padStart(4, '0')}`; };

    s.branches = [
      ['BR-001', 'Cabang Utama', 'Jl. Merdeka No. 1, Jakarta Pusat', '628111111111', 'Budi Santoso'],
      ['BR-002', 'Cabang Bogor', 'Jl. Pajajaran No. 22, Bogor', '628222222222', 'Siti Aminah'],
      ['BR-003', 'Cabang Depok', 'Jl. Margonda Raya No. 88, Depok', '628555555555', 'Dedi Kurniawan']
    ].map(([id, name, address, whatsapp, headName]) => ({ id, name, address, whatsapp, headName, status: 'aktif' }));

    s.users = [
      ['USR-1', 'Pemilik Toko', 'superadmin@warung', 'super123', 'superadmin'],
      ['USR-2', 'Admin Toko', 'admin@warung', 'admin123', 'admin'],
      ['USR-3', 'Kasir Rina', 'kasir@warung', 'kasir123', 'kasir'],
      ['USR-4', 'Gudang Andi', 'gudang@warung', 'gudang123', 'gudang']
    ].map(([id, name, email, password, role]) => ({ id, name, email, password, role, branchId: 'BR-001', status: 'aktif' }));

    s.suppliers = [
      ['SUP-1', 'PT Sumber Makmur Distribusi', '628121212121', 'Jakarta'],
      ['SUP-2', 'CV Berkah Sejahtera', '628131313131', 'Bogor'],
      ['SUP-3', 'PT Anugrah Pangan', '628141414141', 'Bandung']
    ].map(([id, name, contact, address]) => ({ id, name, contact, address }));

    s.customers = [
      ['CUS-1', 'Budi Santoso', '6281234567890', 'Jl. Merdeka No.123, Jakarta'],
      ['CUS-2', 'Dewi Lestari', '6281298765432', 'Jl. Melati No. 8, Jakarta']
    ].map(([id, name, whatsapp, address]) => ({ id, name, whatsapp, address, password: 'demo1234' }));

    const promoNames = ['Indomie Goreng', 'Minyak Goreng Bimoli 2L', 'Mie Sedaap Goreng', 'Aqua Air Mineral 600ml'];
    s.products = CATALOG.map((r, i) => {
      const [name, category, subcategory, brand, unit, purchasePrice, sellingPrice, size] = r;
      const promo = promoNames.includes(name) || rnd() < 0.11;
      const pct = pick([10, 15, 20, 25]);
      let discountPrice = promo ? Math.max(Math.round(sellingPrice * (100 - pct) / 10000) * 100, 500) : null;
      if (discountPrice >= sellingPrice) discountPrice = null;
      const minimumStock = rand(5, 12);
      let main = rand(40, 160);
      if (i % 37 === 5) main = rand(1, minimumStock);
      if (i % 71 === 9) main = 0;
      const created = i >= CATALOG.length - 14 ? at(rand(0, 6), 9) : at(rand(20, 120), 9);
      return {
        id: 'PRD-' + String(i + 1).padStart(4, '0'), sku: 'WS' + String(i + 1).padStart(5, '0'),
        barcode: '899' + String(1000000 + i), name, category, subcategory, brand, unit, size,
        description: `${name} (${size}). Cocok untuk kebutuhan sehari-hari keluarga.`,
        purchasePrice, sellingPrice, promo: !!discountPrice, discountPrice, minimumStock,
        branchStock: { 'BR-001': main, 'BR-002': rand(0, 40), 'BR-003': rand(0, 40) },
        stock: 0, image: '', featured: rnd() < 0.08, status: 'aktif', supplier: pick(s.suppliers).id,
        createdAt: created, updatedAt: created
      };
    });
    s.products.forEach(p => { p.stock = Object.values(p.branchStock).reduce((a, b) => a + b, 0); });

    // Penjualan 30 hari terakhir (stok di atas dianggap posisi SETELAH penjualan ini).
    const sellable = s.products.filter(p => p.category !== 'Rokok');
    const popular = sellable.filter(p => ['Indomie Goreng', 'Aqua Air Mineral 600ml', 'Telur Ayam 1kg', 'Beras Pulen Cap Padi 5kg', 'Minyak Goreng Bimoli 2L', 'Gula Pasir Gulaku 1kg', 'Teh Pucuk Harum 350ml'].includes(p.name));
    for (let daysAgo = 29; daysAgo >= 0; daysAgo--) {
      const count = daysAgo < 7 ? rand(9, 16) : rand(5, 10);
      for (let n = 0; n < count; n++) {
        const createdAt = at(daysAgo, rand(7, 20));
        const items = [];
        for (let j = rand(1, 5); j > 0; j--) {
          const p = rnd() < 0.35 ? pick(popular) : pick(sellable);
          if (items.some(x => x.productId === p.id)) continue;
          const price = p.promo ? p.discountPrice : p.sellingPrice;
          const qty = rand(1, 3);
          items.push({ productId: p.id, name: p.name, price, cost: p.purchasePrice, qty, lineTotal: price * qty });
        }
        const subtotal = items.reduce((a, x) => a + x.lineTotal, 0);
        const paymentMethod = pick(['Tunai', 'Tunai', 'Tunai', 'Transfer', 'QRIS']);
        const number = docNo('TRX', createdAt);
        s.transactions.push({ id: 'T' + number, transactionNumber: number, items, subtotal, discount: 0, tax: 0, deliveryFee: 0, total: subtotal, paymentMethod, cashReceived: subtotal, change: 0, cashierId: 'USR-3', cashierName: 'Kasir Rina', branchId: 'BR-001', channel: 'kasir', status: 'selesai', createdAt });
        s.cash.push({ id: 'C' + number, docNumber: docNo('KM', createdAt), type: 'masuk', category: 'Penjualan', description: 'Penjualan ' + number, amount: subtotal, method: paymentMethod, branchId: 'BR-001', staffName: 'Kasir Rina', createdAt });
      }
    }
    const cash = (type, category, description, amount, daysAgo) => {
      const createdAt = at(daysAgo, 8);
      s.cash.push({ id: DB.uid('C'), docNumber: docNo(type === 'masuk' ? 'KM' : 'KK', createdAt), type, category, description, amount, method: 'Tunai', branchId: 'BR-001', staffName: 'Pemilik Toko', createdAt });
    };
    cash('masuk', 'Modal Kas', 'Setoran modal awal', 15000000, 30);
    cash('keluar', 'Listrik', 'Token listrik toko', 450000, 18);
    cash('keluar', 'Operasional', 'Kantong belanja & kertas struk', 180000, 9);
    cash('keluar', 'Transport', 'Ongkos ambil barang', 75000, 3);

    for (let i = 0; i < 6; i++) {
      const p = pick(sellable), qty = rand(20, 48), createdAt = at(rand(1, 20), 10), doc = docNo('BM', createdAt);
      s.movements.push({ id: DB.uid('M'), type: 'masuk', reason: 'Pembelian', productId: p.id, quantity: qty, branchId: 'BR-001', supplierId: p.supplier, docNumber: doc, userName: 'Gudang Andi', note: '', createdAt });
      cash('keluar', 'Pembelian Barang', `Pembelian ${p.name} (${doc})`, qty * p.purchasePrice, rand(1, 20));
    }

    ['Pesanan masuk', 'Diproses', 'Disiapkan'].forEach((status, i) => {
      const createdAt = at(0, 8 + i), c = s.customers[i % 2];
      const items = [popular[i], popular[i + 2]].filter(Boolean).map(p => {
        const price = p.promo ? p.discountPrice : p.sellingPrice;
        return { productId: p.id, name: p.name, price, cost: p.purchasePrice, qty: 2, lineTotal: price * 2 };
      });
      const subtotal = items.reduce((a, x) => a + x.lineTotal, 0);
      const number = docNo('ORD', createdAt);
      s.orders.push({ id: 'O' + number, orderId: number, customerId: c.id, customerName: c.name, whatsapp: c.whatsapp, address: '', note: '', items, subtotal, discount: 0, tax: 0, deliveryFee: 0, grandTotal: subtotal, paymentMethod: 'Tunai', fulfillmentType: 'Ambil Sendiri', branchId: 'BR-001', status, stockApplied: true, paid: false, createdAt });
    });
    s.transactions.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return s;
  }
  return { build };
})();

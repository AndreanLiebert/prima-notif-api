const admin = require('firebase-admin');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY)),
    databaseURL: "https://primaekskavator-7b962-default-rtdb.asia-southeast1.firebasedatabase.app"
  });
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).send('Method not allowed');

  const { pesananId, statusBaru } = req.body || {};
  if (!pesananId || !statusBaru) {
    return res.status(400).send('pesananId dan statusBaru wajib diisi');
  }

  try {
    const db = admin.database();

    const pesananSnap = await db.ref(`/pesanan/${pesananId}`).get();
    const pesanan = pesananSnap.val();
    if (!pesanan) return res.status(404).send('Pesanan tidak ditemukan');

    const usersSnap = await db.ref('/users').get();

    let fcmTokenCustomer = null;
    const fcmTokenPetugas = [];

    usersSnap.forEach((userSnap) => {
      const user = userSnap.val();
      if (user.email === pesanan.emailCustomer && user.fcmToken) {
        fcmTokenCustomer = user.fcmToken;
      }
      if (user.role === 'petugas' && user.fcmToken) {
        fcmTokenPetugas.push(user.fcmToken);
      }
    });

    const namaCustomer = pesanan.namaCustomer || 'Customer';

    // Pesan untuk CUSTOMER (notif status pesanan miliknya)
    const pesanCustomer = {
      menunggu_pembayaran: "Pesanan kamu diterima! Silakan cek invoice dan lakukan pembayaran.",
      bukti_dikirim: "Bukti pembayaran kamu sudah diterima, menunggu konfirmasi petugas.",
      proses: "Pembayaran dikonfirmasi! Pesanan kamu sedang diproses.",
      selesai: "Pekerjaan selesai! Terima kasih telah menggunakan jasa Prima Ekskavator.",
      ditolak: "Maaf, pesanan kamu ditolak. Silakan hubungi petugas untuk info lebih lanjut.",
    };

    // Pesan untuk PETUGAS/ADMIN (notif ada aktivitas baru dari customer)
    const pesanPetugas = {
      menunggu: `📦 Pesanan baru dari ${namaCustomer}, mohon segera diproses.`,
      bukti_dikirim: `💰 ${namaCustomer} sudah mengirim bukti pembayaran, mohon dikonfirmasi.`,
    };

    const kirim = [];

    // Kirim ke customer jika status ini relevan untuknya
    const bodyCustomer = pesanCustomer[statusBaru];
    if (bodyCustomer && fcmTokenCustomer) {
      kirim.push(
        admin.messaging().send({
          token: fcmTokenCustomer,
          notification: { title: "Prima Ekskavator", body: bodyCustomer },
          android: { priority: "high", notification: { sound: "default" } }
        }).catch((e) => console.error('Gagal kirim ke customer:', e))
      );
    }

    // Kirim ke semua petugas jika status ini relevan untuk mereka
    const bodyPetugas = pesanPetugas[statusBaru];
    if (bodyPetugas && fcmTokenPetugas.length > 0) {
      fcmTokenPetugas.forEach((token) => {
        kirim.push(
          admin.messaging().send({
            token,
            notification: { title: "Prima Ekskavator - Admin", body: bodyPetugas },
            android: { priority: "high", notification: { sound: "default" } }
          }).catch((e) => console.error('Gagal kirim ke petugas:', e))
        );
      });
    }

    if (kirim.length === 0) {
      return res.status(200).send('Tidak ada penerima relevan untuk status ini, notifikasi dilewati');
    }

    await Promise.all(kirim);
    return res.status(200).send(`Notifikasi terkirim (${kirim.length} penerima)`);
  } catch (err) {
    console.error('Gagal kirim notifikasi:', err);
    return res.status(500).send('Gagal kirim notifikasi');
  }
};

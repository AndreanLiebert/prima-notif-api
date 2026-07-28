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
    let fcmToken = null;
    usersSnap.forEach((userSnap) => {
      const user = userSnap.val();
      if (user.email === pesanan.emailCustomer) {
        fcmToken = user.fcmToken || null;
      }
    });

    if (!fcmToken) return res.status(200).send('Token tidak ditemukan, notifikasi dilewati');

    const pesanNotif = {
      menunggu_pembayaran: "Pesanan kamu diterima! Silakan cek invoice dan lakukan pembayaran.",
      bukti_dikirim: "Bukti pembayaran kamu sudah diterima, menunggu konfirmasi petugas.",
      proses: "Pembayaran dikonfirmasi! Pesanan kamu sedang diproses.",
      selesai: "Pekerjaan selesai! Terima kasih telah menggunakan jasa Prima Ekskavator.",
      ditolak: "Maaf, pesanan kamu ditolak. Silakan hubungi petugas untuk info lebih lanjut.",
    };

    const body = pesanNotif[statusBaru];
    if (!body) return res.status(200).send('Status tidak dikenali, notifikasi dilewati');

    await admin.messaging().send({
      token: fcmToken,
      notification: { title: "Prima Ekskavator", body },
      android: { priority: "high", notification: { sound: "default" } }
    });

    return res.status(200).send('Notifikasi terkirim');
  } catch (err) {
    console.error('Gagal kirim notifikasi:', err);
    return res.status(500).send('Gagal kirim notifikasi');
  }
};

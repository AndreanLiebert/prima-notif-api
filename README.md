# Prima Notif API (alternatif gratis pengganti Firebase Cloud Functions)

Server kecil ini menggantikan Cloud Function `kirimNotifikasiStatusPesanan` yang butuh
plan Blaze. Dipanggil langsung oleh app Android (petugas) setiap kali status pesanan
berubah, lalu server ini yang mengirim push notification lewat FCM.

## Cara deploy (gratis, tanpa kartu kredit)

1. **Ambil Service Account Key**
   - Firebase Console → ⚙️ Project Settings → tab **Service accounts**
   - Klik **Generate new private key** → simpan file JSON-nya

2. **Install Vercel CLI & login**
   ```bash
   npm install -g vercel
   vercel login
   ```

3. **Install dependency & deploy**
   ```bash
   cd prima-notif-api
   npm install
   vercel --prod
   ```

4. **Set environment variable**
   - Buka dashboard Vercel → project ini → **Settings → Environment Variables**
   - Tambahkan:
     - Key: `FIREBASE_SERVICE_ACCOUNT_KEY`
     - Value: seluruh isi file JSON service account tadi (paste apa adanya)
   - Redeploy: `vercel --prod`

5. **Catat URL hasil deploy**, contoh:
   `https://prima-notif-api.vercel.app/api/kirim-notifikasi`

## Hubungkan ke app Android

Di file `app/src/main/java/com/mercusuar/primaekskavator/utils/NotifikasiHelper.java`,
ganti baris:
```java
private static final String ENDPOINT_URL = "https://GANTI-DENGAN-URL-VERCEL-ANDA.vercel.app/api/kirim-notifikasi";
```
dengan URL asli hasil deploy Anda di langkah 5.

## Cara test manual (tanpa app)

```bash
curl -X POST https://prima-notif-api.vercel.app/api/kirim-notifikasi \
  -H "Content-Type: application/json" \
  -d '{"pesananId":"ID_PESANAN_ASLI","statusBaru":"proses"}'
```
Pastikan `pesananId` ada di Realtime Database dan customer terkait sudah punya
`fcmToken` tersimpan di `/users/{uid}/fcmToken` (otomatis tersimpan saat app
customer pernah login & buka app minimal sekali).

# Panduan Aplikasi Android WebView (HTML Switcher)

Proyek ini adalah sistem canggih untuk membungkus aplikasi web (HTML, CSS, JS) menjadi aplikasi Android, lengkap dengan berbagai fitur otomatisasi, integrasi hardware, dan auto-update tanpa perlu mengupdate APK.

---

## 📂 1. Lokasi Aset Web Kamu (Cara Ganti Tampilan)

Agar aplikasi Android menampilkan web buatanmu, masukkan semua file kodinganmu (`index.html`, folder `css`, folder `js`, gambar, dll) ke dalam folder ini:

👉 **`app/src/main/assets/`**

> **Penting:** Pastikan file utamanya bernama tepat `index.html`. 
Tampilan menu bawaan (Bar "Admin", "Reload", dsb) sudah disembunyikan agar aplikasi web-mu tampil **Full Screen**.

---

## 🔄 2. Fitur "Pull to Refresh" (Tarik untuk Muat Ulang)

Aplikasi ini sudah dilengkapi fitur layaknya aplikasi modern. Jika user menscroll mentok ke atas lalu menarik layar ke bawah, aplikasi akan me-refresh halaman (*reload*).

---

## 🌐 3. Fitur AUTO-UPDATE Diam-diam via GitHub

Kamu bisa membuat APK yang otomatis meng-update dirinya sendiri dari internet tanpa harus menyuruh klien mendownload ulang APK!

Di dalam folder assets, ada sebuah file teks khusus:
👉 **`app/src/main/assets/github_link.txt`**

**Cara kerjanya:**
- Buka file `github_link.txt` tersebut.
- Hapus isi teksnya, dan **tempel link repositori GitHub** milikmu (contoh: `https://github.com/akunmu/aplikasi-kasir`).
- *Build* APK-nya.
- **Hasilnya:** Ketika user membuka aplikasi di HP, aplikasi akan langsung menampilkan kodingan lokal agar tidak *blank*. Di waktu bersamaan (secara diam-diam di *background*), aplikasi akan mengecek dan mendownload ZIP versi terbaru dari GitHub-mu. Jika selesai didownload, layar otomatis me-refresh diri ke versi paling baru!

> Jika file `github_link.txt` dikosongkan, fitur ini tidak akan menyala dan aplikasi hanya akan memakai kodingan offline yang ditanam di folder `assets`.

---

## 🎨 4. Mengganti Icon Aplikasi Otomatis

Kamu tidak perlu repot membuat icon berukuran kecil dan besar. Cukup siapkan satu gambar icon milikmu (disarankan resolusi 1024x1024 px, format PNG/JPG).

1. Buka folder root proyek: **`GANTI_ICON_APLIKASI_DISINI/`**
2. Hapus file `icon.png` bawaan, lalu masukkan gambar milikmu (harus dinamai `icon.png` atau `icon.jpg`).
3. Saat kamu klik "Sync" atau "Build" di Android Studio, skrip otomatis akan mengecilkan dan memotong gambarmu menjadi semua ukuran icon standar Android (mdpi, hdpi, xxhdpi, dll).

---

## 🏷️ 5. Mengganti Nama Aplikasi & Package Name

Tidak perlu membongkar kodingan Java untuk mengganti nama. 

1. Buka file: **`GANTI_NAMA_PACKAGE_DISINI/app_config.properties`**
2. Edit sesuai keinginanmu. Contoh:
   ```properties
   app_name=Kasir Toko Saya
   package_name=com.tokosaya.kasir
   ```
Nama `app_name` akan muncul di layar HP (Launcher Android), sedangkan `package_name` digunakan untuk ID sistem di Google Play / Android.

---

## ☁️ 6. Integrasi Supabase (Penyimpanan Source Code Awan)

Aplikasi ini mendukung penyimpanan dan pemanggilan kodingan mentah (HTML/ZIP) dari database Supabase milikmu. File akan dipisah secara otomatis berdasarkan gabungan `app_name` + `package_name`.

- Project ID bawaan: `ofdlqyrbrhxkocqpbali`
- Table bawaan: `android_web_apps`

Fitur ini berguna bagi pengembang tingkat lanjut jika ingin menyimpan snapshot versi aplikasi di database. (*Saat ini menu Supabase diakses dari menu Admin lama yang di-hidden, namun teknologinya tetap ada di kode sumber*).

---

## 🖨️ 7. Cetak Struk Bluetooth dari HTML (Javascript Bridge)

WebView ini punya jembatan (*bridge*) khusus agar Javascript di HTML kamu bisa memerintah HP Android menyalakan Bluetooth dan mencetak struk kasir!

Printer prioritas bawaannya adalah **`RPP02N-FF57`**, lalu fallback ke perangkat berawalan `pos`, `printer`, `58`, `80`, dll.

**Kode JS yang bisa dipanggil dari web:**
```javascript
// Cek kesiapan Bluetooth & Printer
Android.checkPrinter();
Android.isPrinterReady();
Android.requestBluetoothPermission();

// Perintah Cetak Teks (Otomatis ditambahkan spasi & dikirim ke printer thermal)
Android.printReceipt("Toko ABC\nBarang 1 x 5.000\nTotal 5.000\n\n\n");
Android.printRawText("Isi struk...");

// Mencetak objek JSON (Otomatis di-format menjadi struk)
Android.printShoppingList(JSON.stringify({ 
   title: "STRUK", 
   items: [ { name: "Beras", qty: 2, unit: "kg" } ] 
}));
```
Izin aplikasi (Bluetooth, Scan Bluetooth, Location) untuk Android 12+ sudah otomatis ditangani.

---

## 🛜 8. Fitur Kontrol WiFi Anak (TP-Link)
*(Advanced)* Aplikasi memiliki kemampuan hardcoded untuk login ke router TP-Link (default `192.168.0.1`), membuat MAC rules, dan melakukan blokir akses. Fitur ini cocok jika aplikasi WebView kamu dikustomisasi untuk kontrol internet warnet / keluarga.

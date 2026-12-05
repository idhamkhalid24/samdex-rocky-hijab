Ganti nama aplikasi dan package name di folder ini.

Edit file:
app_config.properties

Contoh:
app_name=Kasir Toko A
package_name=com.tokoa.kasir

Aturan package_name:
- Pakai huruf, angka, underscore, dan titik.
- Minimal 2 bagian dipisah titik.
- Setiap bagian mulai dengan huruf.
- Contoh benar:
  com.tokoa.kasir
  id.alfajri.kasir_toko
  com.usaha.adminlite

Saat build:
- Nama aplikasi di launcher mengikuti app_name.
- Package name APK mengikuti package_name.
- Supabase otomatis save/load berdasarkan app_name + package_name.

Catatan:
Kalau package_name diganti, Android menganggapnya aplikasi berbeda, jadi bisa ter-install berdampingan dengan build lama.

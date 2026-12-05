# Update Kontrol WiFi - Lihat MAC Yang Diblokir

Update ini menambahkan tombol baru di menu:

Admin → Kontrol WiFi Anak TP-Link → Lihat MAC Yang Diblokir

Fungsi tombol:
- Mengambil daftar RULE dari router: POST /cgi?5&1
- Mengambil daftar Host/MAC dari router: POST /cgi?5 INTERNAL_HOST
- Mencocokkan `internalHostRef` pada rule dengan `entryName` di Host List
- Menampilkan MAC yang sedang aktif diblokir (`enable=1`)
- Menampilkan juga rule blokir yang sudah dibuat tapi sedang nonaktif (`enable=0`)

Fitur lama tetap dipertahankan:
- Import ZIP
- Tempel HTML
- Pakai aset bawaan
- Link/GitHub
- Supabase
- Bluetooth printer
- Cek DHCP Client dan centang multi perangkat
- Buat Host + Rule blokir
- Logout Router

Catatan:
- `enable=1` berarti perangkat sedang diblokir.
- `enable=0` berarti rule ada, tapi blokir sedang dibuka/nonaktif.
- MAC ditampilkan dari Host List berdasarkan nama Host (`internalHostRef`).

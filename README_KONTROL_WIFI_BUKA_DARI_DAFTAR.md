# Update Kontrol WiFi - Buka/Blokir dari Daftar

Update ini menambahkan tombol aksi langsung dari daftar MAC yang diblokir.

## Cara pakai

1. Buka aplikasi.
2. Masuk Admin → Kontrol WiFi Anak TP-Link.
3. Tekan **Lihat / Buka MAC Yang Diblokir**.
4. Aplikasi akan mengambil Rules dan Host dari router.
5. Pilih item, contoh `#13 Blokir_iPhone`.
6. Kalau rule sedang aktif, tombol dialog akan menjadi **BUKA BLOKIR perangkat ini**.
7. Kalau rule sedang nonaktif, tombol dialog akan menjadi **BLOKIR perangkat ini**.

## Kenapa update ini dibuat

Sebelumnya perlu mengisi manual:
- Nomor Rule
- Nama Rule
- Nama Host
- Schedule

Kalau huruf besar-kecil berbeda, router bisa menolak dengan error `[error]9805`.
Sekarang aplikasi memakai data asli yang dibaca dari router, jadi user tidak perlu mengetik manual lagi.

## Endpoint yang dipakai

- Baca rules: `POST /cgi?5&1`
- Baca hosts: `POST /cgi?5`
- Update rule: `POST /cgi?2`

Payload update rule tetap memakai format firmware TP-Link WR840N:

```text
[RULE#<nomor>,0,0,0,0,0#0,0,0,0,0,0]0,8
ruleName=<nama rule asli>
internalHostRef=<host asli>
externalHostRef=<target asli/kosong>
scheduleRef=<schedule asli>
action=<action asli, default 1>
enable=1 atau 0
direction=<direction asli, default 1>
protocol=<protocol asli, default 3>
```

Fitur lama tetap dipertahankan: import ZIP, tempel HTML, link/GitHub, Supabase, Bluetooth printer, DHCP multi-centang, tambah Host + Rule, dan logout router.

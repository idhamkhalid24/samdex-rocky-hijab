# Update Kontrol WiFi Anak TP-Link

Fitur lama tetap dipertahankan:
- Import aplikasi ZIP
- Tempel HTML
- Pakai aset bawaan
- Link / GitHub
- Simpan / load Supabase
- Bluetooth printer

Fitur baru ada di:
Admin → Kontrol WiFi Anak TP-Link

Fitur yang ditambahkan:
- Cek DHCP Client List dari router
- Tampilkan perangkat online: hostName, IPAddress, MACAddress
- Pilih perangkat dari DHCP
- Buat Host MAC otomatis di Access Control → Host
- Buat Rule blokir otomatis di Access Control → Rule
- Blokir / buka blokir rule manual
- Cek Host terdaftar
- Cek Rules Access Control
- Logout Router
- Buka router di Chrome

Endpoint TP-Link WR840N yang dipakai:
- DHCP Client List: POST /cgi?5, LAN_HOST_ENTRY
- Host List: POST /cgi?5, INTERNAL_HOST
- Add Host MAC: POST /cgi?3, INTERNAL_HOST
- Add Rule: POST /cgi?3, RULE
- Edit Rule enable/disable: POST /cgi?2, RULE#nomor
- Logout: POST /cgi?8, /cgi/logout

Catatan:
- Default IP router: 192.168.0.1
- Default username/password: admin/admin
- Default schedule: tv anak
- Default rule manual: RULE#5, Blokir_tv_anak, Host tv anak

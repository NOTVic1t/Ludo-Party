# Ludo Party — Truth or Dare Edition

Ludo klasik untuk 4-8 pemain, 1 device (hotseat/pass-and-play), dengan truth-or-dare
yang settingnya bisa diatur. Vanilla JS (ES modules), tanpa framework/build tool,
siap deploy ke GitHub Pages.

## Jalanin lokal

Browser memblokir ES module (`import`/`export`) kalau file dibuka langsung via
double-click (`file://`). Serve lewat HTTP server ringan:

```bash
cd ludo-party
python3 -m http.server 8080
# buka http://localhost:8080
```

Atau pakai extension "Live Server" di VS Code.

## Deploy ke GitHub Pages

Push folder ini ke repo, aktifkan GitHub Pages dari branch/folder yang sesuai. Tidak
ada build step — file statis langsung jalan.

## Struktur

```
index.html
css/style.css
js/
  main.js               orkestrasi layar + turn state machine
  board-generator.js     geometri papan radial N-arm (murni data, no DOM)
  board-render.js        render SVG papan + posisi/animasi pawn
  game-state.js           model player/pawn/turn + ranking
  movement.js             aturan gerak, capture, safe-zone, finish
  dice.js                 RNG dadu + rotasi kubus 3D
  challenge-engine.js     evaluasi trigger + draw card
  settings.js             UI Settings (toggle, CRUD challenge, import/export)
  storage.js              localStorage + export/import JSON
  data/default-challenges.js  20 truth + 20 dare seed (editable)
```

## Cara kerja papan (N=4..8)

Papan bukan grid kotak klasik (15x15) — itu cuma bisa mewakili simetri 4 arah.
Sebagai gantinya: satu ring bersama sepanjang `13 × N` sel mengelilingi pusat,
tiap warna "punya" 13 sel berturutan sebagai titik masuknya (persis rasio klasik).
Kotak aman ada di posisi entry dan entry+8 tiap warna (sama seperti Ludo asli).
Setelah muter hampir 1 ring penuh, pion masuk ke jalur pribadi (home stretch)
6 sel menuju pusat — warna lain gak pernah lewat situ. N=4 otomatis mirip papan
plus klasik karena 4 lengan diletakkan di 90°/180°/270°/0°.

## Setting yang tersedia (in-app, via tombol gerigi)

- Trigger truth/dare: capture, landing di safe-zone, roll 6, random chance —
  masing-masing toggle independen.
- Penalty skip: mundur N langkah (default 3, adjustable).
- Challenge manager: tambah/edit/hapus truth & dare, export/import JSON, reset default.

Semua data disimpan di `localStorage` browser (per-device, tidak sinkron antar device).

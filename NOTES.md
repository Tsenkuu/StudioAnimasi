# Catatan Proyek: Goddard & Apollo 11 (Versi Lengkap 73,80 Detik)

- **Format**: 9:16 vertikal, 1440×2560 (2K), 30 fps, 2.214 frame (73,80 detik).
- **Audio**:
  - `voice/voice.wav` (73,74 s, 48 kHz, gain asli tidak diubah) + `voice/words.json` (162 kata dari SRT).
  - `audio/space_audio.py`: musik orisinal + SFX + *ducking* -3 dB per kata → `audio/out/mix.wav` (VO -17,93 LUFS, musik -28,77 LUFS, SFX -31,93 LUFS, mix -17,63 LUFS, -1,19 dBTP).
- **Adegan (7 Shot)**:
  1. `0,00–6,40 s` (f 0–192): Hook — roket jatuh ke kebun kubis, kilat putih `FLASH_AT = 190`.
  2. `6,40–16,50 s` (f 192–495): Latar 1926 di Massachusetts, Goddard menekan tombol peluncuran (`12,6 s`).
  3. `16,50–25,40 s` (f 495–762): Roket melesat ke langit melewati awan.
  4. `25,40–35,80 s` (f 762–1074): Bahan bakar habis (`25,5 s`), jatuh ke kebun kubis (`29,2 s`), *relief* (`33,4 s`).
  5. `35,80–46,10 s` (f 1074–1383): *Golden* — dua editor *The New York Times* 1920 menertawakan Goddard.
  6. `46,10–61,30 s` (f 1383–1839): Penjelasan fisika dengan globe Bumi 3D & roket mini mengorbit (`40.000 km/jam`).
  7. `61,30–73,80 s` (f 1839–2214): *Golden* — Apollo 11 meluncur (`62,6 s`) & papan ralat *The New York Times* 1969 (`CORRECTION — WE REGRET ERROR`).
- **Output final**: `out/Goddard_Roket_2K.mp4`

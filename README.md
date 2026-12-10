# 🎬 StudioAnimasi — Pembuat Video Kartun 3D Stickman Otomatis

> Buat video animasi pendek maupun panjang bergaya **tokoh stickman 2D di dunia 3D berwarna** (seperti *Ricks Clips*), lengkap dengan **Wizard Langkah demi Langkah**, **AI Pembuat Ide & Naskah**, **Text-to-Speech (Google AI Studio, ElevenLabs, OpenAI)**, **Musik & SFX Orisinal**, serta **MCP Server** untuk **Antigravity, Claude, dan ChatGPT**!

---

## ✨ Alur Kerja Sistem (Super Mudah untuk Pemula)

```mermaid
flowchart LR
    A["1. Cari Ide & Ukuran<br/>(9:16 / 16:9, Durasi, Gaya)"] --> B["2. Buat Naskah & Teks VO<br/>(Gemini / Claude / ChatGPT)"]
    B --> C["3. Buat Suara (VO) & SRT<br/>(Google TTS / ElevenLabs / Upload)"]
    C --> D["4. Produksi & Render 2K<br/>(Musik + SFX + Still + MP4 2K)"]
```

---

## 🛠️ Persiapan Awal (Sekali Saja)

Pastikan di komputer Anda sudah terpasang:
1. **Node.js** (versi 20 atau lebih baru) — [nodejs.org](https://nodejs.org/)
2. **Python 3.10+** — [python.org](https://www.python.org/)
3. **FFmpeg** — di Windows bisa install lewat terminal: `winget install Gyan.FFmpeg`

Lalu buka folder proyek ini di terminal dan jalankan:

```bash
npm install
pip install numpy scipy
```

---

## 🚀 Cara Menjalankan Web Studio

### Cara Paling Mudah (Windows)
1. **Klik ganda** file `start-studio.bat` di folder proyek.
2. Browser akan terbuka otomatis ke alamat **`http://127.0.0.1:3456`**.

### Atau Lewat Terminal
```bash
npm run web-studio
```

---

## 📖 Panduan Menggunakan Studio (4 Langkah Mudah)

### Langkah 1 — Ide & Pengaturan Video
1. Masukkan **Topik / Kata Kunci** (contoh: *fakta unik luar angkasa* atau *sejarah penemuan aneh*).
2. Pilih **Ukuran / Format**:
   - `9:16 Vertikal` → untuk **YouTube Shorts, TikTok, Instagram Reels** (1440×2560 pada ekspor 2K).
   - `16:9 Landscape` → untuk **YouTube reguler** (2560×1440 pada ekspor 2K).
3. Pilih **Target Durasi** (10 detik hingga 10 menit) dan **Gaya Video**.
4. Klik **✨ Cari 5 Ide Pakai AI** (atau klik **📋 Salin Prompt** jika ingin meminta ide ke Antigravity/ChatGPT/Claude secara manual).

### Langkah 2 — Naskah & Teks VO
1. Tempel judul ide yang Anda suka ke kolom **Ide Terpilih**.
2. Klik **✨ Buat Naskah + `<ekspresi>` Pakai AI** untuk menghasilkan naskah lengkap beserta panduan ekspresi suara (`<datar>`, `<semangat>`, `<kaget>`, dll.).
3. Edit seperlunya lalu klik **💾 Simpan ke SCRIPT.md**.

### Langkah 3 — Buat VO Audio & Subtitle (`.srt`)
Anda punya 2 pilihan mudah:
- **Opsi A — Otomatis Pakai AI TTS**:
  Pilih provider (**Google AI Studio / Gemini TTS**, **ElevenLabs**, atau **OpenAI TTS**), lalu klik **🎙 Render VO + SRT Otomatis (TTS)**. Sistem akan otomatis membuat `voice/voice.wav`, `voice/words.json`, dan `voice/generated.srt`.
- **Opsi B — Pakai Rekaman Suara Sendiri**:
  Unggah file `.wav`/`.mp3` rekaman Anda dan file `.srt` (jika ada).

### Langkah 4 — Produksi & Render Final 2K
1. Klik **1. ♪ Sintesis Musik & SFX** → membuat musik orisinal + efek suara yang otomatis mengecil (*ducking*) saat suara VO berbicara.
2. Klik **2. 🖼 Render Still** → melihat gambar cuplikan tiap adegan di galeri sebelah kanan.
3. Klik **3. ▶ Render Preview (0.5x)** → render cepat untuk mengecek gerakan dan suara.
4. Klik **4. ★ Render Final 2K** → ekspor video tajam 2K siap upload!
5. Klik **5. ✓ Jalankan QA** → memastikan tidak ada *frame* rusak dan volume suara sesuai standar.

> 💡 **Ingin cek adegan 3D per frame secara interaktif?** Klik tombol **Live 3D (Remotion)** di pojok kanan atas!

---

## 🔑 Cara Memasukkan API Key (Opsional)

Klik tombol **⚙ API & MCP** di pojok kanan atas Web Studio untuk memasukkan kunci API Anda:
- **Google AI Studio (Gemini) API Key** → untuk cari ide, buat naskah, dan **Gemini TTS**.
- **ElevenLabs API Key & Voice ID** → untuk suara Voice-Over yang sangat natural.
- **OpenAI (ChatGPT) API Key** → untuk ide, naskah, dan **OpenAI TTS**.
- **Anthropic (Claude) API Key** → untuk ide dan naskah.

*Catatan Keamanan: Semua API Key disimpan secara lokal di `.env.studio.json` dan tidak akan pernah ikut ter-upload ke GitHub.*

---

## 🤖 Menghubungkan ke Antigravity, Claude, atau ChatGPT (MCP Server)

StudioAnimasi dilengkapi **MCP Server** (`mcp/server.mjs`) agar AI agent Anda bisa langsung mengontrol studio (cek status, ubah format/naskah, generate VO, sintesis audio, dan render video).

Salin konfigurasi berikut (atau klik **Salin Config MCP** di menu **⚙ API & MCP**):

```json
{
  "mcpServers": {
    "studio-animasi": {
      "command": "node",
      "args": ["C:/path/ke/StudioAnimasi/mcp/server.mjs"]
    }
  }
}
```

### Tools MCP yang Tersedia
| Tool | Fungsi |
|---|---|
| `studio_status` | Mengecek format aktif, kesiapan VO/mix, dan daftar video hasil render |
| `studio_set_project` | Mengubah format (`9:16` / `16:9`) dan menyimpan `SCRIPT.md` |
| `studio_generate_vo` | Membuat `voice/voice.wav` + `voice/words.json` via Gemini/ElevenLabs/OpenAI TTS |
| `studio_synthesize_audio` | Menggabungkan musik orisinal + SFX + VO (`audio/out/mix.wav`) |
| `studio_render` | Merender `stills`, `preview`, atau `final` 2K MP4 |

---

## 📁 Struktur Folder Proyek

```text
StudioAnimasi/
├── studio/           # Web Studio (server.mjs, ai.mjs, index.html)
├── mcp/              # MCP Server untuk Antigravity, Claude, ChatGPT
├── src/              # Kode animasi 3D Three.js + Remotion
├── audio/            # Generator musik & SFX (Python + numpy/scipy)
├── scripts/          # Skrip render, still, dan QA
├── voice/            # Tempat voice.wav & words.json (diabaikan Git)
├── out/              # Hasil video MP4 & gambar QA (diabaikan Git)
├── start-studio.bat  # Klik ganda untuk buka Web Studio (Windows)
└── SCRIPT.md         # Naskah aktif proyek
```

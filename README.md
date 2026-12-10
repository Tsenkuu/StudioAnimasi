# 🎬 StudioAnimasi — Papan Kerja Visual (Mirip Miro) untuk Video 3D Stickman

> Buat video animasi pendek maupun panjang bergaya **tokoh stickman 2D di dunia 3D berwarna** (seperti *Ricks Clips*) lewat **Papan Kerja Visual Interaktif (mirip Miro)**!
> Seret kartu proses, hubungkan alurnya dengan kabel, pantau proses AI berjalan secara langsung (*live*), tambah *Sticky Note*, dan hemat token AI dengan **Graphify Knowledge Graph**.

---

## ✨ Fitur Utama

1. **Papan Kerja Visual Seperti Miro (`http://127.0.0.1:3456`)**
   - **Kanvas Tak Terbatas (*Pan & Zoom*)**: Geser papan bebas dan perbesar/perkecil dengan *scroll* mouse.
   - **Blank Board & Sticky Notes**: Kosongkan papan kapan saja (`⬜ Blank Board`) atau tempel catatan kuning (`🟨 Sticky Note`).
   - **Koneksi Alur Kerja (*Node & Wire*)**: Hubungkan satu proses ke proses berikutnya (klik titik kanan → titik kiri).
   - **Animasi Proses AI Langsung**: Saat AI atau render berjalan, kartu yang aktif menyala biru dan kabel alurnya bergerak animasi!
   - **Jalankan Sekaligus**: Klik **▶ Jalankan Alur Terhubung** untuk menjalankan seluruh proses dari Ide → Naskah → VO → Musik/SFX → Render 2K.

2. **Multi-AI & Text-to-Speech (TTS)**
   - **Pembuat Ide & Naskah**: **Google AI Studio (Gemini)**, **OpenAI (ChatGPT)**, atau **Anthropic (Claude)**.
   - **Pembuat Suara (VO + `.srt`)**: **Google Gemini TTS**, **ElevenLabs**, **OpenAI TTS**, atau unggah rekaman suara sendiri.

3. **Hemat Token AI dengan Graphify (`Graphify-Labs/graphify`)**
   - Klik **🧠 Graphify (Hemat Token)** di atas papan untuk memetakan seluruh kode & aset proyek menjadi graf lokal (`graphify-out/graph.html` & `GRAPH_REPORT.md`) tanpa membuang token LLM.

4. **MCP Server (`mcp/server.mjs`)**
   - Hubungkan langsung ke **Antigravity, Claude Desktop, atau ChatGPT MCP** agar AI bisa mengecek status, membaca graf hemat-token (`studio_graphify`), membuat VO, dan merender video.

---

## 🛠️ Persiapan Awal (Sekali Saja)

Pastikan di komputer Anda sudah terpasang:
1. **Node.js 20+** — [nodejs.org](https://nodejs.org/)
2. **Python 3.10+** — [python.org](https://python.org/)
3. **FFmpeg** — di Windows: `winget install Gyan.FFmpeg`

Install dependensi proyek:

```bash
npm install
python -m pip install numpy scipy graphifyy
```

---

## 🚀 Cara Menjalankan Studio

- **Windows (Paling Mudah)**: Klik ganda **`start-studio.bat`** → browser terbuka ke `http://127.0.0.1:3456`.
- **Terminal**: `npm run web-studio`

---

## 📖 Cara Menggunakan Papan Kerja (Untuk Pemula)

```mermaid
flowchart LR
    A["💡 1. Ide & Ukuran<br/>(9:16 / 16:9, Durasi)"] --> B["📝 2. Naskah & VO<br/>(Gemini/ChatGPT/Claude)"]
    B --> C["🎙 3. Buat VO & SRT<br/>(TTS / Upload Sendiri)"]
    C --> D["🎵 4. Musik & SFX<br/>(Ducking Otomatis)"]
    D --> E["🎬 5. Render & QA<br/>(Still, Preview, 2K)"]
    E --> F["📺 6. Preview Video<br/>(Tonton & Unduh)"]
```

1. **Atur API Key (Opsional)**: Klik **⚙ API & MCP** di kanan atas, isi API Key Google AI Studio / ElevenLabs / OpenAI / Claude. Semua key disimpan aman di `.env.studio.json` (tidak ikut ke GitHub).
2. **Buat Video Baru**:
   - Isi topik di kartu **💡 1. Ide & Pengaturan**, pilih ukuran (`9:16` untuk Shorts/TikTok, `16:9` untuk YouTube) dan durasi.
   - Klik **▶ Jalankan Alur Terhubung** di atas papan (atau jalankan kartu satu per satu dengan tombol `▶` di tiap kartu).
   - Pantau kartu yang menyala dan log di panel kanan (**📋 Log & Galeri**).
3. **Kustomisasi Papan**:
   - Tarik kartu ke posisi mana saja, tambah kartu dari bilah kiri, atau klik **⬜ Blank Board** untuk menyusun alur dari nol.
   - Klik **🧠 Graphify (Hemat Token)** untuk melihat peta pengetahuan proyek secara visual di `graph.html`.

---

## 🤖 Koneksi MCP (Antigravity / Claude / ChatGPT)

Salin config berikut (atau klik **Salin Config MCP** di menu **⚙ API & MCP**):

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

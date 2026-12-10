# 🎬 StudioAnimasi — Papan Kerja Visual (Mirip Miro) untuk Video 3D Stickman

> Buat video animasi pendek maupun panjang bergaya **tokoh stickman 2D di dunia 3D berwarna** (seperti *Ricks Clips*) lewat **Papan Kerja Visual Interaktif (mirip Miro)**!
> Seret kartu proses, tambah **Gambar & Video Referensi**, hubungkan alurnya dengan kabel, pantau proses AI berjalan secara langsung (*live*), tambah *Sticky Note*, dan hemat token AI dengan **Graphify Knowledge Graph**.

---

## ✨ Fitur Utama

1. **Papan Kerja Visual Seperti Miro (`http://127.0.0.1:3456`)**
   - **Kanvas Dot-Grid Tak Terbatas (*Pan & Zoom*)**: Geser papan bebas dan perbesar/perkecil dengan *scroll* mouse.
   - **Blank Board & Sticky Notes**: Kosongkan papan kapan saja (`⬜ Blank Board`) atau tempel catatan kuning (`🟨 Sticky Note`).
   - **Kartu Gambar & Video Referensi**: Tambah `🖼 Gambar Ref` (untuk karakter baru, latar 3D, gaya visual, atau properti) dan `🎞 Video Ref` (untuk referensi gaya/gerakan kamera/klip B-Roll) lengkap dengan keterangan untuk AI.
   - **Koneksi & Putus Kabel Mudah**: Seret atau klik titik kanan → titik kiri untuk menghubungkan proses. Arahkan kursor ke kabel lalu klik **`✕`** (atau tombol `🔗✕` di kartu) untuk memutus koneksi.
   - **Mode Default / Test Cepat 5 Detik**: Jika belum memasukkan VO atau API Key, klik **⚡ Test 5 Detik (Default)** di kartu Render untuk langsung menguji render video 5 detik mode sistem.

2. **Multi-AI & Text-to-Speech (TTS)**
   - **Pembuat Ide & Naskah**: **Google AI Studio (Gemini)**, **OpenAI (ChatGPT)**, atau **Anthropic (Claude)**.
   - **Pembuat Suara (VO + `.srt`)**: **Google Gemini TTS**, **ElevenLabs**, **OpenAI TTS**, atau unggah rekaman suara sendiri.

3. **Hemat Token AI dengan Graphify (`Graphify-Labs/graphify`)**
   - Klik **🧠 Graphify (Hemat Token)** di atas papan untuk memetakan seluruh kode & aset proyek menjadi graf lokal (`graphify-out/graph.html` & `GRAPH_REPORT.md`) tanpa membuang token LLM.

4. **MCP Server (`mcp/server.mjs`)**
   - Hubungkan langsung ke **Antigravity, Claude Desktop, atau ChatGPT MCP** agar AI bisa mengecek status, membaca graf hemat-token (`studio_graphify`), membuat VO, dan merender video.

---

## 🛠️ Cara Pasang & Menjalankan (Windows & Linux)

### A. Di Windows (10 / 11)
1. **Install prasyarat**:
   - **Node.js 20+**: unduh dari [nodejs.org](https://nodejs.org/) atau jalankan `winget install OpenJS.NodeJS.LTS`
   - **Python 3.10+**: unduh dari [python.org](https://www.python.org/) atau `winget install Python.Python.3.12`
   - **FFmpeg**: jalankan `winget install Gyan.FFmpeg`
2. **Clone repo & install paket**:
   ```powershell
   git clone https://github.com/Tsenkuu/StudioAnimasi.git
   cd StudioAnimasi
   npm install
   python -m pip install numpy scipy graphifyy
   ```
3. **Jalankan Web Studio**:
   - **Klik ganda `start-studio.bat`**, atau jalankan `npm run web-studio` lalu buka `http://127.0.0.1:3456`.

### B. Di Linux (Ubuntu / Debian / Arch)
1. **Install prasyarat**:
   - **Ubuntu / Debian**:
     ```bash
     sudo apt update
     sudo apt install -y nodejs npm python3 python3-pip ffmpeg git
     ```
   - **Arch Linux**:
     ```bash
     sudo pacman -S nodejs npm python python-pip ffmpeg git
     ```
2. **Clone repo & install paket**:
   ```bash
   git clone https://github.com/Tsenkuu/StudioAnimasi.git
   cd StudioAnimasi
   npm install
   python3 -m pip install --user numpy scipy graphifyy
   ```
3. **Jalankan Web Studio**:
   ```bash
   chmod +x start-studio.sh
   ./start-studio.sh
   # atau: npm run web-studio
   ```
   Lalu buka `http://127.0.0.1:3456` di browser.

---

## 📖 Cara Menggunakan Papan Kerja (Untuk Pemula)

```mermaid
flowchart LR
    R["🖼 Gambar / 🎞 Video Ref<br/>(Karakter, Latar, Gaya)"] --> A
    A["💡 1. Ide & Ukuran<br/>(9:16 / 16:9, Durasi)"] --> B["📝 2. Naskah & VO<br/>(Gemini/ChatGPT/Claude)"]
    B --> C["🎙 3. Buat VO & SRT<br/>(TTS / Upload Sendiri)"]
    C --> D["🎵 4. Musik & SFX<br/>(Ducking Otomatis)"]
    D --> E["🎬 5. Render & QA<br/>(Test 5s / Still / 2K)"]
    E --> F["📺 6. Preview Video<br/>(Tonton & Unduh)"]
```

1. **Atur API Key (Opsional)**: Klik **⚙ API & MCP** di kanan atas untuk mengisi API Key Google AI Studio / ElevenLabs / OpenAI / Claude. (Jika belum punya API Key, sistem tetap bisa dijalankan dalam **Mode Default**!).
2. **Tambah Referensi (Opsional)**: Tambah kartu **🖼 Gambar Ref** atau **🎞 Video Ref**, unggah file, isi kegunaan & keterangan, lalu hubungkan kabelnya ke kartu **Ide** atau **Naskah**.
3. **Jalankan Proses**: Klik **▶ Jalankan Alur Terhubung** di atas papan, atau jalankan tombol di tiap kartu (termasuk **⚡ Test 5 Detik (Default)** untuk uji cepat).

---

## 🤖 Koneksi MCP (Antigravity / Claude / ChatGPT)

Salin config berikut (atau klik **Salin Config MCP** di menu **⚙ API & MCP**):

```json
{
  "mcpServers": {
    "studio-animasi": {
      "command": "node",
      "args": ["/path/ke/StudioAnimasi/mcp/server.mjs"]
    }
  }
}
```

// Zero-dependency local Web Studio server for StudioAnimasi (Miro-style Board + Remotion + AI/TTS + Graphify + MCP).
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn, execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { loadKeys, saveKeys, generateText, generateSpeech } from "./ai.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PORT = Number(process.env.STUDIO_PORT || 3456);

const FORMAT_FILE = path.join(ROOT, "src", "videos", "space", "format.ts");
const SCRIPT_FILE = path.join(ROOT, "SCRIPT.md");
const WORDS_FILE = path.join(ROOT, "voice", "words.json");
const BOARD_FILE = path.join(__dirname, "board.json");

let activeJob = null;
let remotionProc = null;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mp4": "video/mp4",
  ".wav": "audio/wav",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".md": "text/plain; charset=utf-8",
};

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function readBody(req, limit = 150 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > limit) { reject(new Error("Payload too large")); req.destroy(); return; }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function serveFile(req, res, filePath) {
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404); res.end("Not found"); return;
  }
  const stat = fs.statSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const type = MIME[ext] || "application/octet-stream";
  const range = req.headers.range;
  if (range) {
    const [s0, s1] = range.replace(/bytes=/, "").split("-");
    const start = parseInt(s0, 10);
    const end = s1 ? parseInt(s1, 10) : stat.size - 1;
    res.writeHead(206, {
      "Content-Range": `bytes ${start}-${end}/${stat.size}`,
      "Accept-Ranges": "bytes",
      "Content-Length": end - start + 1,
      "Content-Type": type,
    });
    const stream = fs.createReadStream(filePath, { start, end });
    res.on("close", () => stream.destroy());
    stream.pipe(res);
  } else {
    res.writeHead(200, { "Content-Length": stat.size, "Content-Type": type, "Accept-Ranges": "bytes" });
    const stream = fs.createReadStream(filePath);
    res.on("close", () => stream.destroy());
    stream.pipe(res);
  }
}

function listMedia() {
  const outDir = path.join(ROOT, "out");
  const videos = [], images = [];
  const walk = (dir, rel = "") => {
    if (!fs.existsSync(dir)) return;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.name === "_chunks") continue;
      const full = path.join(dir, ent.name);
      const r = rel ? `${rel}/${ent.name}` : ent.name;
      if (ent.isDirectory()) walk(full, r);
      else if (ent.name.endsWith(".mp4")) {
        const st = fs.statSync(full);
        videos.push({ name: ent.name, path: `out/${r}`, sizeMB: +(st.size / 1048576).toFixed(2), mtime: st.mtimeMs });
      } else if (/\.(jpg|jpeg|png)$/i.test(ent.name)) {
        images.push({ name: r, path: `out/${r}`, mtime: fs.statSync(full).mtimeMs });
      }
    }
  };
  walk(outDir);
  videos.sort((a, b) => b.mtime - a.mtime);
  images.sort((a, b) => b.mtime - a.mtime);
  return { videos, images };
}

function getFormat() {
  if (!fs.existsSync(FORMAT_FILE)) return "9:16";
  const txt = fs.readFileSync(FORMAT_FILE, "utf8");
  const m = txt.match(/FORMAT\s*=\s*"(9:16|16:9)"/);
  return m ? m[1] : "9:16";
}

function startJob(name, cmd, args, cwd = ROOT, nodeId = null, extraEnv = {}) {
  if (activeJob && activeJob.status === "running") {
    return { ok: false, error: `Tugas "${activeJob.name}" masih berjalan.` };
  }
  const job = { id: Date.now(), name, nodeId, status: "running", log: [`$ ${cmd} ${args.join(" ")}`], code: null, startedAt: Date.now() };
  activeJob = job;
  const child = spawn(cmd, args, { cwd, shell: true, env: { ...process.env, ...extraEnv } });
  const pushLog = (chunk) => {
    const lines = chunk.toString().split(/\r?\n/).filter(Boolean);
    for (const l of lines) {
      job.log.push(l);
      if (job.log.length > 250) job.log.shift();
    }
  };
  child.stdout.on("data", pushLog);
  child.stderr.on("data", pushLog);
  child.on("close", (code) => {
    job.code = code;
    job.status = code === 0 ? "done" : "error";
    job.log.push(`Selesai (exit code ${code})`);
  });
  return { ok: true, job };
}

function parseSrtToWords(srtText) {
  const clean = srtText.replace(/\(Disalin oleh TurboScribe\.[^)]+\)\s*/g, "");
  const blocks = clean.trim().split(/\r?\n\s*\r?\n/);
  const t2s = (ts) => {
    const [h, m, s] = ts.replace(",", ".").split(":");
    return Number(h) * 3600 + Number(m) * 60 + Number(s);
  };
  const words = [];
  for (const b of blocks) {
    const lines = b.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length < 3) continue;
    const m = lines[1].match(/(\d+:\d+:\d+,\d+)\s*-->\s*(\d+:\d+:\d+,\d+)/);
    if (!m) continue;
    const t0 = t2s(m[1]), t1 = t2s(m[2]);
    const toks = lines.slice(2).join(" ").split(/\s+/).filter(Boolean);
    if (!toks.length) continue;
    const dt = (t1 - t0) / toks.length;
    toks.forEach((w, i) => {
      words.push({ start: +(t0 + i * dt).toFixed(3), end: +(t0 + (i + 1) * dt).toFixed(3), word: w });
    });
  }
  return words;
}

function buildSrtAndWordsFromText(text, durSec) {
  const clean = text.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  const toks = clean.split(/\s+/).filter(Boolean);
  const dt = toks.length ? durSec / toks.length : 0.3;
  const words = toks.map((w, i) => ({ start: +(i * dt).toFixed(3), end: +((i + 1) * dt).toFixed(3), word: w }));
  const fmtTs = (sec) => {
    const h = String(Math.floor(sec / 3600)).padStart(2, "0");
    const m = String(Math.floor((sec % 3600) / 60)).padStart(2, "0");
    const s = String(Math.floor(sec % 60)).padStart(2, "0");
    const ms = String(Math.round((sec % 1) * 1000)).padStart(3, "0");
    return `${h}:${m}:${s},${ms}`;
  };
  let srt = "", idx = 1;
  for (let i = 0; i < words.length; i += 8) {
    const chunk = words.slice(i, i + 8);
    srt += `${idx++}\n${fmtTs(chunk[0].start)} --> ${fmtTs(chunk[chunk.length - 1].end)}\n${chunk.map((x) => x.word).join(" ")}\n\n`;
  }
  return { words, srt };
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host}`);
    const p = url.pathname;

    if (p === "/" && req.method === "GET") return serveFile(req, res, path.join(__dirname, "index.html"));

    if (p.startsWith("/files/") && req.method === "GET") {
      const rel = decodeURIComponent(p.slice(7));
      const target = path.resolve(ROOT, rel);
      const allowed = [
        path.join(ROOT, "out"),
        path.join(ROOT, "audio", "out"),
        path.join(ROOT, "voice"),
        path.join(ROOT, "assets"),
        path.join(ROOT, "graphify-out"),
      ];
      if (!allowed.some((d) => target.startsWith(d))) {
        res.writeHead(403); res.end("Forbidden"); return;
      }
      return serveFile(req, res, target);
    }

    if (p === "/api/state" && req.method === "GET") {
      const media = listMedia();
      const script = fs.existsSync(SCRIPT_FILE) ? fs.readFileSync(SCRIPT_FILE, "utf8") : "";
      const wordsCount = fs.existsSync(WORDS_FILE) ? (JSON.parse(fs.readFileSync(WORDS_FILE, "utf8")).words || []).length : 0;
      const hasVoice = fs.existsSync(path.join(ROOT, "voice", "voice.wav"));
      const hasMix = fs.existsSync(path.join(ROOT, "audio", "out", "mix.wav"));
      const hasGraphify = fs.existsSync(path.join(ROOT, "graphify-out", "graph.html"));
      const graphReport = fs.existsSync(path.join(ROOT, "graphify-out", "GRAPH_REPORT.md"))
        ? fs.readFileSync(path.join(ROOT, "graphify-out", "GRAPH_REPORT.md"), "utf8") : "";
      const mcpConfig = {
        mcpServers: {
          "studio-animasi": { command: "node", args: [path.join(ROOT, "mcp", "server.mjs")] },
        },
      };
      return sendJson(res, 200, { format: getFormat(), script, wordsCount, hasVoice, hasMix, hasGraphify, graphReport, mcpConfig, ...media, job: activeJob });
    }

    if (p === "/api/board" && req.method === "GET") {
      if (!fs.existsSync(BOARD_FILE)) return sendJson(res, 200, { board: null });
      return sendJson(res, 200, { board: JSON.parse(fs.readFileSync(BOARD_FILE, "utf8")) });
    }
    if (p === "/api/board" && req.method === "POST") {
      const body = JSON.parse((await readBody(req)).toString("utf8"));
      fs.writeFileSync(BOARD_FILE, JSON.stringify(body, null, 2), "utf8");
      return sendJson(res, 200, { ok: true });
    }

    if (p === "/api/keys" && req.method === "GET") return sendJson(res, 200, loadKeys(ROOT));
    if (p === "/api/keys" && req.method === "POST") {
      const body = JSON.parse((await readBody(req)).toString("utf8"));
      return sendJson(res, 200, { ok: true, keys: saveKeys(ROOT, body) });
    }

    if (p === "/api/format" && req.method === "POST") {
      const body = JSON.parse((await readBody(req)).toString("utf8"));
      if (body.format !== "9:16" && body.format !== "16:9") return sendJson(res, 400, { error: "Invalid format" });
      const txt = fs.readFileSync(FORMAT_FILE, "utf8");
      fs.writeFileSync(FORMAT_FILE, txt.replace(/FORMAT\s*=\s*"(9:16|16:9)"/, `FORMAT = "${body.format}"`), "utf8");
      return sendJson(res, 200, { ok: true, format: body.format });
    }

    if (p === "/api/script" && req.method === "POST") {
      const body = JSON.parse((await readBody(req)).toString("utf8"));
      fs.writeFileSync(SCRIPT_FILE, String(body.script || ""), "utf8");
      return sendJson(res, 200, { ok: true });
    }

    if (p === "/api/ai/ideas" && req.method === "POST") {
      const { provider, topic, duration, style, format, refs } = JSON.parse((await readBody(req)).toString("utf8"));
      const keys = loadKeys(ROOT);
      const hasKey = (provider === "gemini" && keys.geminiKey) || (provider === "openai" && keys.openaiKey) || (provider === "claude" && keys.anthropicKey);
      if (!hasKey) {
        return sendJson(res, 200, {
          ok: true,
          text: `[Mode Default Sistem - Tanpa API Key]\n1. Eksperimen Roket Kebun Kubis (${duration}, ${format})\n   Hook: Roket pertama di dunia cuma terbang 2,5 detik sebelum menancap di kebun kubis!\n2. Misteri Kecepatan Lepas Bumi\n   Hook: Kenapa roket harus melaju 40.000 km/jam untuk keluar dari Bumi?\n${refs ? `\nReferensi terhubung:\n${refs}` : ""}`,
        });
      }
      const prompt = `Berikan 5 ide cerita animasi pendek bergaya "${style}" (format ${format}, durasi sekitar ${duration}) tentang topik: "${topic || "fakta unik sejarah atau sains"}".${refs ? `\nGunakan referensi terhubung berikut:\n${refs}` : ""}
Untuk setiap ide, tulis: Judul singkat, Hook 1 kalimat yang bikin penasaran, dan Fakta nyata utamanya. Gunakan Bahasa Indonesia yang santai dan menarik.`;
      const text = await generateText({ provider, keys, prompt });
      return sendJson(res, 200, { ok: true, text });
    }

    if (p === "/api/ai/script" && req.method === "POST") {
      const { provider, idea, duration, style, format, refs } = JSON.parse((await readBody(req)).toString("utf8"));
      const keys = loadKeys(ROOT);
      const hasKey = (provider === "gemini" && keys.geminiKey) || (provider === "openai" && keys.openaiKey) || (provider === "claude" && keys.anthropicKey);
      if (!hasKey) {
        return sendJson(res, 200, {
          ok: true,
          text: `# Naskah Default Sistem (${duration}, ${format})\n\n<datar> Tahukah kamu? Roket luar angkasa pertama di dunia cuma terbang dua setengah detik, lalu jatuh ke kebun kubis.\n<semangat> Namun dari kegagalan kecil itulah manusia akhirnya bisa mendarat di Bulan.${refs ? `\n\n## Referensi Terhubung\n${refs}` : ""}`,
        });
      }
      const prompt = `Tulis naskah Voice-Over lengkap Bahasa Indonesia untuk video animasi "${style}" (format ${format}, target durasi ${duration}).
Topik/Ide: ${idea}${refs ? `\nReferensi visual/karakter/video terhubung:\n${refs}` : ""}
Aturan:
- Kecepatan bicara ~2.8 kata/detik.
- Sertakan tag ekspresi di awal kalimat seperti <datar>, <semangat>, <kaget>, <heran>, <ironis>, <serius>, <santai>.
- Ikuti alur: 1) Hook singkat, 2) Latar, 3) Eskalasi, 4) Momen gagal/kejutan, 5) Penjelasan singkat, 6) Penutup twist.
- Tulis juga tabel fakta & sumber singkat di bagian atas (format Markdown).`;
      const text = await generateText({ provider, keys, prompt });
      return sendJson(res, 200, { ok: true, text });
    }

    if (p === "/api/upload-asset" && req.method === "POST") {
      const buf = await readBody(req);
      const kind = url.searchParams.get("kind") === "video" ? "vid" : "img";
      const ext = (url.searchParams.get("ext") || (kind === "video" ? ".mp4" : ".png")).replace(/[^a-zA-Z0-9.]/g, "");
      const assetsDir = path.join(ROOT, "assets");
      fs.mkdirSync(assetsDir, { recursive: true });
      const fname = `${kind}_${Date.now()}${ext}`;
      fs.writeFileSync(path.join(assetsDir, fname), buf);
      return sendJson(res, 200, { ok: true, path: `assets/${fname}` });
    }

    if (p === "/api/tts" && req.method === "POST") {
      const { provider, text, voice } = JSON.parse((await readBody(req)).toString("utf8"));
      const { buf, ext } = await generateSpeech({ provider, keys: loadKeys(ROOT), text, voice });
      const tmpIn = path.join(ROOT, "voice", `tts_tmp${ext}`);
      const outWav = path.join(ROOT, "voice", "voice.wav");
      fs.writeFileSync(tmpIn, buf);
      execSync(`ffmpeg -y -i "${tmpIn}" -ar 48000 -ac 1 "${outWav}"`, { stdio: "ignore" });
      fs.unlinkSync(tmpIn);
      const dur = parseFloat(execSync(`ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${outWav}"`).toString().trim()) || 10;
      const { words, srt } = buildSrtAndWordsFromText(text, dur);
      fs.writeFileSync(WORDS_FILE, JSON.stringify({ words }, null, 2), "utf8");
      fs.writeFileSync(path.join(ROOT, "voice", "generated.srt"), srt, "utf8");
      return sendJson(res, 200, { ok: true, durationSec: +dur.toFixed(2), wordsCount: words.length, srt });
    }

    if (p === "/api/upload-vo" && req.method === "POST") {
      const buf = await readBody(req);
      const ext = url.searchParams.get("ext") || ".wav";
      const tmpIn = path.join(ROOT, "voice", `upload_tmp${ext}`);
      const outWav = path.join(ROOT, "voice", "voice.wav");
      fs.writeFileSync(tmpIn, buf);
      execSync(`ffmpeg -y -i "${tmpIn}" -ar 48000 -ac 1 "${outWav}"`, { stdio: "ignore" });
      fs.unlinkSync(tmpIn);
      return sendJson(res, 200, { ok: true });
    }

    if (p === "/api/upload-srt" && req.method === "POST") {
      const text = (await readBody(req)).toString("utf8");
      const words = parseSrtToWords(text);
      fs.writeFileSync(WORDS_FILE, JSON.stringify({ words }, null, 2), "utf8");
      return sendJson(res, 200, { ok: true, wordsCount: words.length });
    }

    if (p === "/api/graphify" && req.method === "POST") {
      return sendJson(res, 200, startJob("Build Graphify Knowledge Graph", "python", ["scripts/run_graphify.py"], ROOT, "graphify"));
    }

    if (p === "/api/run" && req.method === "POST") {
      const body = JSON.parse((await readBody(req)).toString("utf8"));
      const action = body.action;
      if (action === "audio") return sendJson(res, 200, startJob("Sintesis Audio Mix", "python", ["space_audio.py"], path.join(ROOT, "audio"), body.nodeId || "audio"));
      if (action === "stills") {
        const frames = (body.frames || "135,390,620,880,1200,1550,1920,2100").replace(/[^0-9,]/g, "");
        return sendJson(res, 200, startJob("Render Still Uji Coba", "node", ["scripts/stills.mjs", "out/studio_stills/v_", frames, "0.5"], ROOT, body.nodeId || "render"));
      }
      if (action === "preview") return sendJson(res, 200, startJob("Render Preview (0.5x)", "node", ["scripts/render.mjs", "out/preview_studio.mp4", "0.5"], ROOT, body.nodeId || "render"));
      if (action === "test5s") {
        fs.mkdirSync(path.join(ROOT, "out", "test5s"), { recursive: true });
        return sendJson(res, 200, startJob("Test Render 5 Detik (Mode Sistem)", "node", ["scripts/render.mjs", "out/test5s/Test_5s_Default.mp4", "0.5"], ROOT, body.nodeId || "render", { FILM_MAXFRAMES: "150" }));
      }
      if (action === "final") {
        const name = (body.filename || "Final_Studio_2K.mp4").replace(/[^a-zA-Z0-9_.-]/g, "");
        return sendJson(res, 200, startJob("Render Final 2K", "node", ["scripts/render.mjs", `out/${name}`, "4/3"], ROOT, body.nodeId || "render"));
      }
      if (action === "qa") {
        const target = body.video || "out/Goddard_Roket_2K.mp4";
        return sendJson(res, 200, startJob("Jalankan QA", "python", ["-I", "scripts/qa.py", target, "out/qa_studio", "out/shots.json"], ROOT, body.nodeId || "render"));
      }
      if (action === "remotion") {
        if (!remotionProc) {
          remotionProc = spawn("npx", ["remotion", "studio", "--port", "3000"], { cwd: ROOT, shell: true, detached: true, stdio: "ignore" });
          remotionProc.on("exit", () => { remotionProc = null; });
        }
        return sendJson(res, 200, { ok: true, url: "http://localhost:3000" });
      }
      return sendJson(res, 400, { error: "Unknown action" });
    }

    res.writeHead(404); res.end("Not found");
  } catch (err) {
    sendJson(res, 500, { error: String(err.message || err) });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`StudioAnimasi Web Studio running at http://127.0.0.1:${PORT}`);
});

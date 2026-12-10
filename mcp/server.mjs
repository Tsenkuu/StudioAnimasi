// Zero-dependency MCP (Model Context Protocol) stdio server for StudioAnimasi.
// Compatible with Antigravity, Claude Desktop, Cursor, and ChatGPT MCP clients.
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { loadKeys, generateSpeech } from "../studio/ai.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const TOOLS = [
  {
    name: "studio_status",
    description: "Get current StudioAnimasi project status (format, script, VO readiness, rendered videos).",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "studio_set_project",
    description: "Set video format (9:16 or 16:9) and/or update SCRIPT.md.",
    inputSchema: {
      type: "object",
      properties: {
        format: { type: "string", enum: ["9:16", "16:9"] },
        script: { type: "string" },
      },
    },
  },
  {
    name: "studio_generate_vo",
    description: "Generate Voice-Over audio (voice/voice.wav) and timed words.json from script text using Gemini TTS, ElevenLabs, or OpenAI TTS.",
    inputSchema: {
      type: "object",
      properties: {
        provider: { type: "string", enum: ["gemini", "elevenlabs", "openai"] },
        text: { type: "string" },
        voice: { type: "string" },
      },
      required: ["provider", "text"],
    },
  },
  {
    name: "studio_synthesize_audio",
    description: "Synthesize original music + SFX + VO mix into audio/out/mix.wav.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "studio_render",
    description: "Render stills, preview (0.5x), or final 2K (4/3x) MP4 video.",
    inputSchema: {
      type: "object",
      properties: {
        mode: { type: "string", enum: ["stills", "preview", "final"] },
        frames: { type: "string", description: "Comma-separated frame numbers for stills mode" },
        filename: { type: "string", description: "Output filename inside out/ for final mode" },
      },
      required: ["mode"],
    },
  },
  {
    name: "studio_graphify",
    description: "Build or query the Graphify knowledge graph (graphify-out/GRAPH_REPORT.md) to save LLM tokens.",
    inputSchema: {
      type: "object",
      properties: {
        rebuild: { type: "boolean", description: "Rebuild AST graph before reading report" },
      },
    },
  },
];

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + "\n");
}

function estimateWordsJson(text, durSec) {
  const clean = text.replace(/<[^>]+>/g, "").trim();
  const toks = clean.split(/\s+/).filter(Boolean);
  const dt = toks.length ? durSec / toks.length : 0.3;
  return {
    words: toks.map((w, i) => ({
      start: +(i * dt).toFixed(3),
      end: +((i + 1) * dt).toFixed(3),
      word: w,
    })),
  };
}

async function handleTool(name, args = {}) {
  if (name === "studio_status") {
    const fmtTxt = fs.existsSync(path.join(ROOT, "src/videos/space/format.ts"))
      ? fs.readFileSync(path.join(ROOT, "src/videos/space/format.ts"), "utf8") : "";
    const format = fmtTxt.match(/FORMAT\s*=\s*"(9:16|16:9)"/)?.[1] || "9:16";
    const hasVoice = fs.existsSync(path.join(ROOT, "voice/voice.wav"));
    const hasMix = fs.existsSync(path.join(ROOT, "audio/out/mix.wav"));
    const videos = fs.existsSync(path.join(ROOT, "out"))
      ? fs.readdirSync(path.join(ROOT, "out")).filter((f) => f.endsWith(".mp4")) : [];
    return { format, hasVoice, hasMix, videos };
  }

  if (name === "studio_set_project") {
    if (args.format) {
      const ff = path.join(ROOT, "src/videos/space/format.ts");
      fs.writeFileSync(ff, fs.readFileSync(ff, "utf8").replace(/FORMAT\s*=\s*"(9:16|16:9)"/, `FORMAT = "${args.format}"`), "utf8");
    }
    if (args.script !== undefined) {
      fs.writeFileSync(path.join(ROOT, "SCRIPT.md"), args.script, "utf8");
    }
    return { ok: true };
  }

  if (name === "studio_generate_vo") {
    const keys = loadKeys(ROOT);
    const { buf, ext } = await generateSpeech({ provider: args.provider, keys, text: args.text, voice: args.voice });
    const tmpIn = path.join(ROOT, "voice", `mcp_tmp${ext}`);
    const outWav = path.join(ROOT, "voice", "voice.wav");
    fs.writeFileSync(tmpIn, buf);
    execSync(`ffmpeg -y -i "${tmpIn}" -ar 48000 -ac 1 "${outWav}"`, { stdio: "ignore" });
    fs.unlinkSync(tmpIn);
    const dur = parseFloat(execSync(`ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${outWav}"`).toString().trim()) || 10;
    const wordsObj = estimateWordsJson(args.text, dur);
    fs.writeFileSync(path.join(ROOT, "voice/words.json"), JSON.stringify(wordsObj, null, 2), "utf8");
    return { ok: true, durationSec: +dur.toFixed(2), wordsCount: wordsObj.words.length };
  }

  if (name === "studio_synthesize_audio") {
    const out = execSync("python space_audio.py", { cwd: path.join(ROOT, "audio") }).toString();
    return { ok: true, output: out.trim() };
  }

  if (name === "studio_render") {
    if (args.mode === "stills") {
      const frames = (args.frames || "135,390,620,880,1200,1550,1920,2100").replace(/[^0-9,]/g, "");
      const out = execSync(`node scripts/stills.mjs out/mcp_stills/v_ ${frames} 0.5`, { cwd: ROOT }).toString();
      return { ok: true, output: out.trim() };
    }
    if (args.mode === "preview") {
      const out = execSync("node scripts/render.mjs out/preview_mcp.mp4 0.5", { cwd: ROOT }).toString();
      return { ok: true, output: out.trim() };
    }
    if (args.mode === "final") {
      const fn = (args.filename || "Final_MCP_2K.mp4").replace(/[^a-zA-Z0-9_.-]/g, "");
      const out = execSync(`node scripts/render.mjs out/${fn} 4/3`, { cwd: ROOT }).toString();
      return { ok: true, output: out.trim() };
    }
  }

  if (name === "studio_graphify") {
    if (args.rebuild || !fs.existsSync(path.join(ROOT, "graphify-out/GRAPH_REPORT.md"))) {
      execSync("python scripts/run_graphify.py", { cwd: ROOT });
    }
    const report = fs.readFileSync(path.join(ROOT, "graphify-out/GRAPH_REPORT.md"), "utf8");
    return { ok: true, report };
  }

  throw new Error("Unknown tool: " + name);
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", async (line) => {
  if (!line.trim()) return;
  let req;
  try { req = JSON.parse(line); } catch { return; }
  const { id, method, params } = req;

  if (method === "initialize") {
    send({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "studio-animasi-mcp", version: "1.0.0" },
      },
    });
  } else if (method === "tools/list") {
    send({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
  } else if (method === "tools/call") {
    try {
      const res = await handleTool(params.name, params.arguments);
      send({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] } });
    } catch (err) {
      send({ jsonrpc: "2.0", id, result: { isError: true, content: [{ type: "text", text: String(err.message || err) }] } });
    }
  } else if (id !== undefined) {
    send({ jsonrpc: "2.0", id, result: {} });
  }
});

// Multi-provider AI (Idea/Script) & TTS (Voice-Over) helpers for 3D Stickman Web Studio.
// Supports Google AI Studio (Gemini), OpenAI (ChatGPT), Anthropic (Claude), and ElevenLabs.
import fs from "node:fs";
import path from "node:path";

export function loadKeys(root) {
  const f = path.join(root, ".env.studio.json");
  if (!fs.existsSync(f)) return { geminiKey: "", openaiKey: "", anthropicKey: "", elevenlabsKey: "", elevenVoiceId: "21m00Tcm4TlvDq8ikWAM" };
  try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return {}; }
}

export function saveKeys(root, keys) {
  const f = path.join(root, ".env.studio.json");
  const cur = loadKeys(root);
  const next = { ...cur, ...keys };
  fs.writeFileSync(f, JSON.stringify(next, null, 2), "utf8");
  return next;
}

export async function generateText({ provider, keys, prompt }) {
  if (provider === "gemini") {
    if (!keys.geminiKey) throw new Error("Google AI Studio (Gemini) API Key belum diisi di Pengaturan API.");
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(keys.geminiKey)}`;
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error?.message || "Gemini API error");
    return d.candidates?.[0]?.content?.parts?.[0]?.text || "";
  }
  if (provider === "openai") {
    if (!keys.openaiKey) throw new Error("OpenAI (ChatGPT) API Key belum diisi di Pengaturan API.");
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${keys.openaiKey}` },
      body: JSON.stringify({ model: "gpt-4o-mini", messages: [{ role: "user", content: prompt }] }),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error?.message || "OpenAI API error");
    return d.choices?.[0]?.message?.content || "";
  }
  if (provider === "claude") {
    if (!keys.anthropicKey) throw new Error("Anthropic (Claude) API Key belum diisi di Pengaturan API.");
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": keys.anthropicKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({ model: "claude-3-5-haiku-latest", max_tokens: 2048, messages: [{ role: "user", content: prompt }] }),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error?.message || "Claude API error");
    return d.content?.[0]?.text || "";
  }
  throw new Error("Provider AI tidak dikenal: " + provider);
}

export async function generateSpeech({ provider, keys, text, voice }) {
  const cleanText = text.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  if (!cleanText) throw new Error("Teks VO kosong.");

  if (provider === "elevenlabs") {
    if (!keys.elevenlabsKey) throw new Error("ElevenLabs API Key belum diisi di Pengaturan API.");
    const vid = voice || keys.elevenVoiceId || "21m00Tcm4TlvDq8ikWAM";
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(vid)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "xi-api-key": keys.elevenlabsKey },
      body: JSON.stringify({ text: cleanText, model_id: "eleven_multilingual_v2" }),
    });
    if (!r.ok) throw new Error(`ElevenLabs error: ${await r.text()}`);
    return { buf: Buffer.from(await r.arrayBuffer()), ext: ".mp3" };
  }

  if (provider === "openai") {
    if (!keys.openaiKey) throw new Error("OpenAI API Key belum diisi di Pengaturan API.");
    const r = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${keys.openaiKey}` },
      body: JSON.stringify({ model: "gpt-4o-mini-tts", voice: voice || "onyx", input: cleanText }),
    });
    if (!r.ok) throw new Error(`OpenAI TTS error: ${await r.text()}`);
    return { buf: Buffer.from(await r.arrayBuffer()), ext: ".mp3" };
  }

  if (provider === "gemini") {
    if (!keys.geminiKey) throw new Error("Google AI Studio (Gemini) API Key belum diisi di Pengaturan API.");
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-tts:generateContent?key=${encodeURIComponent(keys.geminiKey)}`;
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: cleanText }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice || "Kore" } } },
        },
      }),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error?.message || "Gemini TTS error");
    const inline = d.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    const b64 = inline?.data;
    if (!b64) throw new Error("Gemini TTS tidak mengembalikan data audio.");
    const raw = Buffer.from(b64, "base64");
    if (inline?.mimeType?.includes("wav") || raw.subarray(0, 4).toString() === "RIFF") {
      return { buf: raw, ext: ".wav" };
    }
    // Wrap raw 24kHz 16-bit mono PCM in a WAV header
    const wav = Buffer.alloc(44 + raw.length);
    wav.write("RIFF", 0); wav.writeUInt32LE(36 + raw.length, 4); wav.write("WAVEfmt ", 8);
    wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(24000, 24); wav.writeUInt32LE(48000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
    wav.write("data", 36); wav.writeUInt32LE(raw.length, 40);
    raw.copy(wav, 44);
    return { buf: wav, ext: ".wav" };
  }

  throw new Error("Provider TTS tidak dikenal: " + provider);
}

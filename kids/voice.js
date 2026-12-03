/* «Лео учит» — голос. Общий для игр (index.html) и истории (story.html).
 *
 * Как говорит игра:
 *   1. Если взрослый записал эту фразу своим голосом («Голос мамы») — играет запись.
 *      Длинная фраза делится на предложения: если записаны все, они играют подряд.
 *   2. Иначе — синтез речи: в приложении Android TextToSpeech (через мост), в браузере — Web Speech.
 *      Голос, скорость и тон выбираются в «Для родителей».
 *
 * Записи хранятся только на этом устройстве: в приложении — в его личной папке, в браузере — в IndexedDB.
 * Ничего не отправляется в интернет.
 */
(function () {
  const LSK = (k) => "kids." + k;
  const lsGet = (k, d) => { try { const v = localStorage.getItem(LSK(k)); return v == null ? d : JSON.parse(v); } catch { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(LSK(k), JSON.stringify(v)); } catch {} };

  const DEF = { voice: "", rate: 0.9, tone: 1.0, useRec: true };
  let cfg = Object.assign({}, DEF, lsGet("voiceCfg", {}));
  const saveCfg = () => lsSet("voiceCfg", cfg);

  // ---------- текст → ключ записи ----------
  const norm = (s) => String(s).toLowerCase().replace(/ё/g, "е").replace(/<[^>]+>/g, " ")
    .replace(/[^\p{L}\p{N} ]+/gu, " ").replace(/\s+/g, " ").trim();
  const sentences = (s) => String(s).replace(/<[^>]+>/g, " ").split(/(?<=[.!?…])\s+/).map(x => x.trim()).filter(x => norm(x));
  const keyOf = (lang, text) => lang + "|" + norm(text);
  // для TTS: без смайликов и тегов
  const clean = (s) => String(s).replace(/<[^>]+>/g, " ").replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}️‍]/gu, "").replace(/\s+/g, " ").trim();

  // ---------- список записанных фраз (общий для обоих хранилищ) ----------
  let clips = lsGet("clips", {}); // key -> {text, ms}
  const saveClips = () => lsSet("clips", clips);

  // ---------- «что звучит чаще всего» — чтобы записывать сначала важное ----------
  let heard = lsGet("heard", {}); // key -> {text, n}
  let heardDirty = false;
  function noteHeard(lang, text) {
    for (const s of sentences(text)) {
      const k = keyOf(lang, s); if (!norm(s) || norm(s).length > 160) continue;
      const h = heard[k] || (heard[k] = { text: clean(s), n: 0 }); h.n++; heardDirty = true;
    }
    const ks = Object.keys(heard);
    if (ks.length > 400) { ks.sort((a, b) => heard[a].n - heard[b].n).slice(0, ks.length - 400).forEach(k => delete heard[k]); }
  }
  setInterval(() => { if (heardDirty) { heardDirty = false; lsSet("heard", heard); } }, 3000);
  addEventListener("pagehide", () => { if (heardDirty) lsSet("heard", heard); });

  // ---------- хранилище записей ----------
  const NATIVE = !!window.AndroidVoice;
  let dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => { try { const r = indexedDB.open("leo-voice", 1); r.onupgradeneeded = () => r.result.createObjectStore("clips"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } });
    return dbp;
  }
  const idb = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const tx = d.transaction("clips", mode); const st = tx.objectStore("clips"); const r = fn(st); tx.oncomplete = () => res(r && r.result); tx.onerror = () => rej(tx.error); }); };

  // ---------- воспроизведение ----------
  let audio = null, playToken = 0;
  function stopAll() {
    playToken++;
    try { if (audio) { audio.pause(); audio = null; } } catch {}
    try { if (window.AndroidVoice) AndroidVoice.stopPlay(); } catch {}
    try { if (window.AndroidTTS) AndroidTTS.stop(); } catch {}
    try { if ("speechSynthesis" in window) speechSynthesis.cancel(); } catch {}
  }
  async function playClip(key, token) {
    if (NATIVE) {
      let ms = 0; try { ms = AndroidVoice.play(key); } catch {}
      if (ms <= 0) return false;
      await new Promise(r => setTimeout(r, ms + 120)); return token === playToken;
    }
    const blob = await idb("readonly", st => st.get(key)).catch(() => null);
    if (!blob || token !== playToken) return false;
    const url = URL.createObjectURL(blob);
    try {
      audio = new Audio(url);
      await new Promise((res) => { audio.onended = res; audio.onerror = res; audio.play().catch(res); });
    } finally { URL.revokeObjectURL(url); }
    return token === playToken;
  }

  // ---------- синтез ----------
  let webVoices = [];
  function loadWebVoices() { try { webVoices = speechSynthesis.getVoices() || []; } catch { webVoices = []; } }
  if ("speechSynthesis" in window) { loadWebVoices(); try { speechSynthesis.onvoiceschanged = loadWebVoices; } catch {} }

  function tts(text, lang, pitch) {
    const t = clean(text); if (!t) return;
    const p = Math.max(0.5, Math.min(2, pitch * cfg.tone)), rate = cfg.rate;
    if (window.AndroidTTS) {
      try { if (AndroidTTS.speak2) { AndroidTTS.speak2(t, lang, p, rate, cfg.voice || ""); return; } AndroidTTS.speak(t, lang, p); return; } catch {}
    }
    if (!("speechSynthesis" in window)) return;
    try {
      speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t);
      u.lang = lang === "ru" ? "ru-RU" : "de-DE"; u.rate = rate; u.pitch = p;
      const v = cfg.voice && webVoices.find(x => x.voiceURI === cfg.voice); if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch {}
  }

  /** Говорит фразу. pitch — тон персонажа (лев ниже, лисёнок выше). Возвращает Promise, который завершается после записи (для TTS — сразу). */
  async function say(text, lang, pitch = 1.1) {
    if (!text) return;
    noteHeard(lang, text);
    stopAll(); const token = playToken;
    if (cfg.useRec) {
      const parts = sentences(text), keys = parts.map(p => keyOf(lang, p));
      const whole = keyOf(lang, text);
      if (clips[whole] && parts.length > 1) { await playClip(whole, token); return; }
      if (keys.length && keys.every(k => clips[k])) {
        for (const k of keys) { if (!(await playClip(k, token))) return; }
        return;
      }
    }
    tts(text, lang, pitch);
  }

  /** Список голосов для языка: [{id, name, local}] */
  async function voices(lang) {
    if (window.AndroidTTS && AndroidTTS.voices) {
      for (let i = 0; i < 12; i++) { // TTS в Android запускается не сразу
        try { const a = JSON.parse(AndroidTTS.voices(lang) || "[]"); if (a.length) return a; } catch {}
        await new Promise(r => setTimeout(r, 250));
      }
      return [];
    }
    loadWebVoices(); if (!webVoices.length) { await new Promise(r => setTimeout(r, 600)); loadWebVoices(); }
    const pre = lang === "ru" ? "ru" : "de";
    return webVoices.filter(v => (v.lang || "").toLowerCase().startsWith(pre)).map(v => ({ id: v.voiceURI, name: v.name, local: v.localService }));
  }

  // ---------- запись ----------
  let rec = null; // {key, text, t0, mr?, chunks?, stream?}
  async function recStart(lang, text) {
    stopAll();
    const key = keyOf(lang, text);
    if (NATIVE) {
      let r = ""; try { r = AndroidVoice.recStart(key); } catch (e) { r = "error"; }
      if (r !== "ok") return r || "error"; // "permission" — Android спросил разрешение на микрофон
      rec = { key, text: clean(text), t0: Date.now() }; return "ok";
    }
    if (!navigator.mediaDevices || !window.MediaRecorder) return "unsupported";
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const mr = new MediaRecorder(stream); const chunks = [];
      mr.ondataavailable = (e) => e.data && e.data.size && chunks.push(e.data);
      mr.start(); rec = { key, text: clean(text), t0: Date.now(), mr, chunks, stream }; return "ok";
    } catch (e) { return "permission"; }
  }
  async function recStop() {
    const r = rec; rec = null; if (!r) return false;
    const ms = Date.now() - r.t0;
    if (NATIVE) {
      let ok = false; try { ok = AndroidVoice.recStop(); } catch {}
      if (!ok || ms < 300) { try { AndroidVoice.del(r.key); } catch {} return false; }
    } else {
      await new Promise(res => { r.mr.onstop = res; try { r.mr.stop(); } catch { res(); } });
      r.stream.getTracks().forEach(t => t.stop());
      if (ms < 300 || !r.chunks.length) return false;
      const blob = new Blob(r.chunks, { type: r.chunks[0].type || "audio/webm" });
      try { await idb("readwrite", st => st.put(blob, r.key)); } catch { return false; }
    }
    clips[r.key] = { text: r.text, ms }; saveClips(); return true;
  }
  const recording = () => !!rec;
  async function del(lang, text) {
    const key = keyOf(lang, text); delete clips[key]; saveClips();
    if (NATIVE) { try { AndroidVoice.del(key); } catch {} } else { try { await idb("readwrite", st => st.delete(key)); } catch {} }
  }
  async function delAll() {
    for (const k of Object.keys(clips)) { if (NATIVE) { try { AndroidVoice.del(k); } catch {} } }
    if (!NATIVE) { try { await idb("readwrite", st => st.clear()); } catch {} }
    clips = {}; saveClips();
  }
  const has = (lang, text) => !!clips[keyOf(lang, text)];
  const play = async (lang, text) => { stopAll(); return playClip(keyOf(lang, text), playToken); };
  const count = (lang) => Object.keys(clips).filter(k => k.startsWith(lang + "|")).length;
  /** Фразы для записи: сначала обязательные (base), потом те, что звучали чаще всего. */
  function phrases(lang, base) {
    const out = [], seen = new Set();
    const add = (t) => { const k = keyOf(lang, t); if (!norm(t) || seen.has(k)) return; seen.add(k); out.push({ text: clean(t), key: k, n: (heard[k] || {}).n || 0 }); };
    (base || []).forEach(t => sentences(t).forEach(add));
    Object.entries(heard).filter(([k]) => k.startsWith(lang + "|")).sort((a, b) => b[1].n - a[1].n).forEach(([, h]) => add(h.text));
    Object.values(clips).forEach(c => add(c.text));
    return out;
  }

  window.Voice = {
    say, stop: stopAll, voices, norm,
    get cfg() { return cfg; }, set(k, v) { cfg[k] = v; saveCfg(); },
    recStart, recStop, recording, has, play, del, delAll, count, phrases, native: NATIVE,
  };
})();

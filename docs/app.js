// ============================================================================
// ENIGMA LAB V4 — Moteur Historique I & M4 + Cockpit 3D + Pas-à-pas + Menu Turing
// ============================================================================

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

const ROTOR_SPECS = {
  I:     { wiring: "EKMFLGDQVZNTOWYHXUSPAIBRCJ", notches: ["Q"],      label: "I (Encoche Q)" },
  II:    { wiring: "AJDKSIRUXBLHWTMCQGZNPYFVOE", notches: ["E"],      label: "II (Encoche E)" },
  III:   { wiring: "BDFHJLCPRTXVZNYEIWGAKMUSQO", notches: ["V"],      label: "III (Encoche V)" },
  IV:    { wiring: "ESOVPZJAYQUIRHXLNFTGKDCMWB", notches: ["J"],      label: "IV (Encoche J)" },
  V:     { wiring: "VZBRGITYUPSDNHLXAWMJQOFECK", notches: ["Z"],      label: "V (Encoche Z)" },
  VI:    { wiring: "JPGVOUMFYQBENHZRDKASXLICTW", notches: ["Z", "M"], label: "VI (Encoches Z, M)" },
  VII:   { wiring: "NZJHGRCXMYSWBOUFAIVLPEKQDT", notches: ["Z", "M"], label: "VII (Encoches Z, M)" },
  VIII:  { wiring: "FKQHTLXOCBJSPDZRAMEWNIUYGV", notches: ["Z", "M"], label: "VIII (Encoches Z, M)" },
  Beta:  { wiring: "LEYJVCNIXWPBQMDRTAKZGFUHOS", notches: [],         label: "Beta (β)" },
  Gamma: { wiring: "FSOKANUERHMBTIYCWLQPZXVGJD", notches: [],         label: "Gamma (γ)" },
};

const REFLECTOR_SPECS = {
  "UKW-B":      "YRUHQSLDPXNGOKMIEBFZCWVJAT",
  "UKW-C":      "FVPJIAOYEDRZXWGCTKUQSBNMHL",
  "UKW-B thin": "ENKQAUYWJICOPBLMDXZVFTHRGS",
  "UKW-C thin": "RDOBJNTKVEHMLFCWZAXGYIPSUQ",
};

const KEYBOARD_ROWS = ["QWERTZUIO", "ASDFGHJK", "PYXCVBNML"];
const PAIR_COLORS = [
  "#f0b429", "#38bdf8", "#34d399", "#f472b6", "#a78bfa",
  "#fb923c", "#2dd4bf", "#facc15", "#60a5fa", "#f87171",
  "#a3e635", "#c084fc", "#e879f9"
];

const mod = (n, m) => ((n % m) + m) % m;
const idxOf = (ch) => ch.charCodeAt(0) - 65;
const chOf = (i) => ALPHABET[mod(i, 26)];

function normalizeFrenchText(str) {
  return str
    .replace(/œ/gi, "OE")
    .replace(/æ/gi, "AE")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z]/g, "");
}

// ============================================================================
// SYNTHÉTISEUR AUDIO MÉCANIQUE (Web Audio API)
// ============================================================================
class MechanicalSound {
  constructor() { this.enabled = true; this.ctx = null; }
  _ensureCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
  }
  playKeyClack(rotorsMoved = 1) {
    if (!this.enabled) return;
    this._ensureCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const bufSize = Math.floor(this.ctx.sampleRate * 0.032);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.22));
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass"; filter.frequency.value = 1900; filter.Q.value = 1.4;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    noise.connect(filter).connect(gain).connect(this.ctx.destination);
    noise.start(now);

    for (let r = 0; r < rotorsMoved; r++) {
      const t = now + 0.012 + r * 0.016;
      const osc = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(240 - r * 35, t);
      osc.frequency.exponentialRampToValueAtTime(75, t + 0.03);
      og.gain.setValueAtTime(0.16, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
      osc.connect(og).connect(this.ctx.destination);
      osc.start(t); osc.stop(t + 0.035);
    }
  }
  playPlugClick(connected = true) {
    if (!this.enabled) return;
    this._ensureCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(connected ? 420 : 300, now);
    osc.frequency.exponentialRampToValueAtTime(connected ? 680 : 180, now + 0.045);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now); osc.stop(now + 0.055);
  }
}

const sfx = new MechanicalSound();

// ============================================================================
// MOTEUR ENIGMA I & M4
// ============================================================================
class Rotor {
  constructor(name, position = 0, ring = 0) {
    this.name = name;
    const spec = ROTOR_SPECS[name];
    this.fwd = [...spec.wiring].map(idxOf);
    this.bwd = new Array(26);
    this.fwd.forEach((out, i) => (this.bwd[out] = i));
    this.notches = spec.notches.map(idxOf);
    this.notchLetters = spec.notches;
    this.position = mod(position, 26);
    this.ring = mod(ring, 26);
  }
  atNotch() { return this.notches.includes(this.position); }
  step() { this.position = mod(this.position + 1, 26); }
  forward(x) {
    const shift = mod(this.position - this.ring, 26);
    return mod(this.fwd[mod(x + shift, 26)] - shift, 26);
  }
  backward(x) {
    const shift = mod(this.position - this.ring, 26);
    return mod(this.bwd[mod(x + shift, 26)] - shift, 26);
  }
}

class EnigmaEngine {
  constructor({
    model = "I",
    rotorNames = ["I", "II", "III"],
    greekRotor = "Beta",
    reflectorName = "UKW-B",
    positions = [0, 0, 0],
    greekPosition = 0,
    rings = [0, 0, 0],
    greekRing = 0,
    pairs = []
  } = {}) {
    this.model = model;
    this.greek = model === "M4" ? new Rotor(greekRotor, greekPosition, greekRing) : null;
    this.rotors = [
      new Rotor(rotorNames[0], positions[0], rings[0]),
      new Rotor(rotorNames[1], positions[1], rings[1]),
      new Rotor(rotorNames[2], positions[2], rings[2]),
    ];
    this.reflectorName = reflectorName;
    this.reflector = [...REFLECTOR_SPECS[reflectorName]].map(idxOf);
    this.setPlugboard(pairs);
  }
  setPlugboard(pairs) {
    this.pairs = pairs;
    this.pb = Array.from({ length: 26 }, (_, i) => i);
    for (const [a, b] of pairs) {
      const ia = idxOf(a), ib = idxOf(b);
      this.pb[ia] = ib;
      this.pb[ib] = ia;
    }
  }
  stepRotors() {
    const [L, M, R] = this.rotors;
    const mNotch = M.atNotch();
    const rNotch = R.atNotch();
    let doubleStep = false, movedCount = 1;
    if (mNotch) { L.step(); M.step(); R.step(); doubleStep = true; movedCount = 3; }
    else if (rNotch) { M.step(); R.step(); movedCount = 2; }
    else { R.step(); }
    return { doubleStep, movedCount };
  }
  encryptLetter(letter) {
    const stepInfo = this.stepRotors();
    const [L, M, R] = this.rotors;
    const x = idxOf(letter);
    const pbIn = this.pb[x];
    const rFwd = R.forward(pbIn);
    const mFwd = M.forward(rFwd);
    const lFwd = L.forward(mFwd);
    const gFwd = this.greek ? this.greek.forward(lFwd) : lFwd;
    const ref  = this.reflector[gFwd];
    const gBwd = this.greek ? this.greek.backward(ref) : ref;
    const lBwd = L.backward(gBwd);
    const mBwd = M.backward(lBwd);
    const rBwd = R.backward(mBwd);
    const pbOut = this.pb[rBwd];

    return {
      input: letter,
      output: chOf(pbOut),
      doubleStep: stepInfo.doubleStep,
      movedCount: stepInfo.movedCount,
      model: this.model,
      positionsSnapshot: [L.position, M.position, R.position],
      greekPosSnapshot: this.greek ? this.greek.position : 0,
      ringsSnapshot: [L.ring, M.ring, R.ring],
      greekRingSnapshot: this.greek ? this.greek.ring : 0,
      steps: {
        pbIn: chOf(pbIn), rFwd: chOf(rFwd), mFwd: chOf(mFwd), lFwd: chOf(lFwd),
        gFwd: this.greek ? chOf(gFwd) : null, ref: chOf(ref),
        gBwd: this.greek ? chOf(gBwd) : null, lBwd: chOf(lBwd), mBwd: chOf(mBwd), rBwd: chOf(rBwd),
      }
    };
  }
  processText(text) {
    let out = "";
    for (const ch of text) { if (ch >= "A" && ch <= "Z") out += this.encryptLetter(ch).output; }
    return out;
  }
}

// ============================================================================
// ÉTAT GLOBAL & PONT BIDIRECTIONNEL 3D
// ============================================================================
const state = {
  model: "I",
  rotorNames: ["I", "II", "III"],
  greekRotor: "Beta",
  reflector: "UKW-B",
  positions: [0, 0, 0],
  greekPosition: 0,
  rings: [0, 0, 0],
  greekRing: 0,
  pairs: [["A","D"], ["F","T"], ["H","L"], ["J","K"]],
  selectedPbLetter: null,
  savedKey: { positions: [0, 0, 0], greekPosition: 0 },
  tapeIn: "",
  tapeOut: "",
  lastBatchPlain: "",
  lastBatchCipher: "",
  lastTrace: null,
  stepMode: false,
  currentStepIdx: 0,
  animTimer: null,
  challenge: { active: false, secretPos: "", startTime: 0, timerHandle: null }
};

let engine = new EnigmaEngine(state);

function get3DCfg() {
  return {
    model: state.model,
    rotorNames: state.rotorNames,
    greekRotor: state.greekRotor,
    reflector: state.reflector,
    positions: [...state.positions],
    greekPosition: state.greekPosition,
    rings: [...state.rings],
    greekRing: state.greekRing,
    pairs: state.pairs,
    selectedPbLetter: state.selectedPbLetter,
  };
}

function sync3D() {
  if (window.Enigma3D) window.Enigma3D.syncConfig(get3DCfg());
}

window.onEnigma3DReady = (viewer) => {
  sync3D();
  viewer.setTheme(document.documentElement.getAttribute("data-theme") || "vintage");
};
window.onEnigma3DKeyClick = (ch) => handleKeyPress(ch, true);
window.onEnigma3DRotorClick = (slot, dir) => {
  if (slot === "greek") state.greekPosition = mod(state.greekPosition + dir, 26);
  else state.positions[slot] = mod(state.positions[slot] + dir, 26);
  sfx.playKeyClack(1);
  rebuildEngine();
};
window.onEnigma3DPlugClick = (ch) => togglePlugLetter(ch);

function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.add("hidden"), 2600);
}

function formatOutput(str) {
  if (!str) return "—";
  return document.getElementById("chk-group5").checked ? str.replace(/(.{5})/g, "$1 ").trim() : str;
}

function currentKeyLabel(posArr = state.positions, gPos = state.greekPosition) {
  const base = posArr.map(chOf).join("");
  return state.model === "M4" ? chOf(gPos) + base : base;
}

function saveCurrentKey(silent = false) {
  state.savedKey = { positions: [...state.positions], greekPosition: state.greekPosition };
  document.getElementById("saved-key-label").textContent = currentKeyLabel(state.savedKey.positions, state.savedKey.greekPosition);
  if (!silent) showToast("📌 Clé de départ mémorisée : " + currentKeyLabel());
}

function restoreSavedKey(silent = false) {
  state.positions = [...state.savedKey.positions];
  state.greekPosition = state.savedKey.greekPosition;
  rebuildEngine();
  if (!silent) showToast("⏪ Rotors replacés sur la clé : " + currentKeyLabel());
}

function rebuildEngine() {
  engine = new EnigmaEngine({
    model: state.model, rotorNames: state.rotorNames, greekRotor: state.greekRotor,
    reflectorName: state.reflector, positions: state.positions, greekPosition: state.greekPosition,
    rings: state.rings, greekRing: state.greekRing, pairs: state.pairs,
  });
  renderRotorDisplays();
  renderCockpitHUD();
  renderCircuit(state.lastTrace);
  sync3D();
}

// ============================================================================
// CONSTRUCTION DES ÉTAPES PÉDAGOGIQUES (MODE PAS-À-PAS FIGÉ + FORMULES)
// ============================================================================
function buildStageDescriptors(trace) {
  if (!trace) return [];
  const isM4 = trace.model === "M4";
  const pos = trace.positionsSnapshot || state.positions;
  const rng = trace.ringsSnapshot || state.rings;
  const rotorFormula = (label, rName, inCh, outCh, p, r, isFwd) => {
    const shift = mod(p - r, 26);
    const iVal = idxOf(inCh);
    const ent = mod(iVal + shift, 26);
    return `<strong>${label} (${rName})</strong> : <code>${inCh} → ${outCh}</code><br/>Décalage = (pos ${chOf(p)} − bague ${chOf(r)}) = <code>+${shift}</code><br/>Contact interne : <code>(${iVal} + ${shift}) mod 26 = ${ent} (${chOf(ent)})</code> ${isFwd ? "→ câblage aller" : "→ câblage inverse"}`;
  };

  const stages = [
    {
      tag: `PB:${trace.steps.pbIn}`, kind: "fwd",
      html: `<strong>Touche ${trace.input} → Steckerbrett</strong> : <code>${trace.input} → ${trace.steps.pbIn}</code><br/>${trace.input === trace.steps.pbIn ? "Aucun câble sur cette lettre : le courant file vers l'ETW." : "Échangée par un câble physique sur le Steckerbrett !"}`
    },
    {
      tag: `D:${trace.steps.rFwd}`, kind: "fwd",
      html: rotorFormula("Rotor Droit (Aller)", state.rotorNames[2], trace.steps.pbIn, trace.steps.rFwd, pos[2], rng[2], true)
    },
    {
      tag: `M:${trace.steps.mFwd}`, kind: "fwd",
      html: rotorFormula("Rotor Milieu (Aller)", state.rotorNames[1], trace.steps.rFwd, trace.steps.mFwd, pos[1], rng[1], true)
    },
    {
      tag: `G:${trace.steps.lFwd}`, kind: "fwd",
      html: rotorFormula("Rotor Gauche (Aller)", state.rotorNames[0], trace.steps.mFwd, trace.steps.lFwd, pos[0], rng[0], true)
    },
  ];

  if (isM4) {
    stages.push({
      tag: `4e:${trace.steps.gFwd}`, kind: "fwd",
      html: rotorFormula("4e Rotor M4 (Aller)", state.greekRotor, trace.steps.lFwd, trace.steps.gFwd, trace.greekPosSnapshot, trace.greekRingSnapshot, true)
    });
  }

  const refIn = isM4 ? trace.steps.gFwd : trace.steps.lFwd;
  stages.push({
    tag: `UKW:${trace.steps.ref}`, kind: "ref",
    html: `<strong>Réflecteur (${state.reflector})</strong> : <code>${refIn} ↔ ${trace.steps.ref}</code><br/>Renvoie le signal dans les rotors en sens inverse. Comme <code>UKW(x) ≠ x</code>, une lettre ne peut jamais se coder en elle-même !`
  });

  if (isM4) {
    stages.push({
      tag: `4e⁻¹:${trace.steps.gBwd}`, kind: "bwd",
      html: rotorFormula("4e Rotor M4 (Retour)", state.greekRotor, trace.steps.ref, trace.steps.gBwd, trace.greekPosSnapshot, trace.greekRingSnapshot, false)
    });
  }

  const lBwdIn = isM4 ? trace.steps.gBwd : trace.steps.ref;
  stages.push(
    {
      tag: `G⁻¹:${trace.steps.lBwd}`, kind: "bwd",
      html: rotorFormula("Rotor Gauche (Retour)", state.rotorNames[0], lBwdIn, trace.steps.lBwd, pos[0], rng[0], false)
    },
    {
      tag: `M⁻¹:${trace.steps.mBwd}`, kind: "bwd",
      html: rotorFormula("Rotor Milieu (Retour)", state.rotorNames[1], trace.steps.lBwd, trace.steps.mBwd, pos[1], rng[1], false)
    },
    {
      tag: `D⁻¹:${trace.steps.rBwd}`, kind: "bwd",
      html: rotorFormula("Rotor Droit (Retour)", state.rotorNames[2], trace.steps.mBwd, trace.steps.rBwd, pos[2], rng[2], false)
    },
    {
      tag: `Lampe:${trace.output}`, kind: "bwd",
      html: `<strong>Stecker Retour → Lampe ${trace.output}</strong> : <code>${trace.steps.rBwd} → ${trace.output}</code><br/>Le courant allume l'ampoule <strong>${trace.output}</strong> !`
    }
  );
  return stages;
}

function updateStepInspector() {
  const detailEl = document.getElementById("hud-step-detail");
  const chainEl = document.getElementById("hud-chain");
  const badgeEl = document.getElementById("step-badge");

  if (!state.lastTrace) {
    detailEl.innerHTML = "Appuyez sur une touche (clavier ou 3D) pour illuminer les fils internes.";
    chainEl.innerHTML = "";
    return;
  }

  const stages = buildStageDescriptors(state.lastTrace);
  const idx = state.stepMode ? Math.max(0, Math.min(stages.length - 1, state.currentStepIdx)) : stages.length - 1;
  state.currentStepIdx = idx;

  badgeEl.textContent = `Étape ${idx + 1} / ${stages.length}`;
  detailEl.innerHTML = state.stepMode
    ? stages[idx].html
    : `<strong>Circuit complet :</strong> <code>${state.lastTrace.input} → ${state.lastTrace.output}</code><br/>${state.lastTrace.doubleStep ? "⚡ <strong>Double-stepping déclenché !</strong> Les 3 rotors ont tourné ensemble." : `Rotors avancés : ${state.lastTrace.movedCount}`}`;

  chainEl.innerHTML = stages.map((s, i) => {
    const cls = `cp-node ${s.kind} ${state.stepMode && i === idx ? "focus" : ""}`;
    return `<span class="${cls}">${s.tag}</span>`;
  }).join("");

  if (window.Enigma3D) {
    window.Enigma3D.animateSignal(state.lastTrace, get3DCfg(), state.stepMode ? idx : null);
  }
}

// ============================================================================
// RENDU HUD COCKPIT + ROTORS 2D + CIRCUIT 2D
// ============================================================================
function renderCockpitHUD() {
  const container = document.getElementById("hud-rotors-mini");
  const rows = [];
  if (state.model === "M4") {
    rows.push({ slot: "greek", label: state.greekRotor.slice(0, 4), pos: chOf(state.greekPosition), atNotch: false });
  }
  for (let i = 0; i < 3; i++) {
    rows.push({
      slot: i,
      label: `${["G","M","D"][i]}:${state.rotorNames[i]}`,
      pos: chOf(state.positions[i]),
      atNotch: engine.rotors[i].atNotch(),
    });
  }
  container.innerHTML = rows.map((r) => `
    <div class="cp-rotor-row">
      <span class="cp-rotor-name">${r.label}</span>
      <div class="cp-rotor-ctl">
        <button class="cp-mini-btn" data-hud-slot="${r.slot}" data-hud-dir="-1">−</button>
        <span class="cp-pos-box ${r.atNotch ? "notch" : ""}">${r.pos}</span>
        <button class="cp-mini-btn" data-hud-slot="${r.slot}" data-hud-dir="1">+</button>
      </div>
    </div>
  `).join("");

  container.querySelectorAll("[data-hud-slot]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const s = btn.dataset.hudSlot === "greek" ? "greek" : parseInt(btn.dataset.hudSlot, 10);
      const d = parseInt(btn.dataset.hudDir, 10);
      window.onEnigma3DRotorClick(s, d);
    });
  });

  document.getElementById("hud-pb-count").textContent = state.pairs.length;
  const pbMini = document.getElementById("hud-pairs-mini");
  pbMini.innerHTML = state.pairs.length
    ? state.pairs.map(([a, b], idx) =>
        `<span class="cp-pair-pill" style="background:${PAIR_COLORS[idx % PAIR_COLORS.length]}" data-pb-rm="${a}">${a}-${b}</span>`
      ).join("")
    : `<span class="cp-hint">Aucun câble branché</span>`;
  pbMini.querySelectorAll("[data-pb-rm]").forEach((el) => {
    el.addEventListener("click", () => togglePlugLetter(el.dataset.pbRm));
  });
}

function populateRotorSelectors() {
  const available = state.model === "M4"
    ? ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"]
    : ["I", "II", "III", "IV", "V"];

  for (let i = 0; i < 3; i++) {
    const sel = document.getElementById(`rotor-type-${i}`);
    if (!available.includes(state.rotorNames[i])) state.rotorNames[i] = available[i];
    sel.innerHTML = available
      .map((r) => `<option value="${r}" ${r === state.rotorNames[i] ? "selected" : ""}>${ROTOR_SPECS[r].label}</option>`)
      .join("");
  }

  const refSel = document.getElementById("reflector-select");
  const refs = state.model === "M4" ? ["UKW-B thin", "UKW-C thin"] : ["UKW-B", "UKW-C"];
  if (!refs.includes(state.reflector)) state.reflector = refs[0];
  refSel.innerHTML = refs.map((r) => `<option value="${r}" ${r === state.reflector ? "selected" : ""}>${r}</option>`).join("");

  document.getElementById("slot-greek").classList.toggle("hidden", state.model !== "M4");
  document.getElementById("model-badge").textContent = state.model === "M4" ? "ENIGMA M4" : "ENIGMA I";
  document.getElementById("chassis-title").textContent = state.model === "M4"
    ? "CHIFFRIERMASCHINE ENIGMA M4 (U-BOOT) — VUE ÉCORCHÉ 3D"
    : "CHIFFRIERMASCHINE ENIGMA I — VUE ÉCORCHÉ 3D";
  document.getElementById("btn-mode-i").classList.toggle("active", state.model === "I");
  document.getElementById("btn-mode-m4").classList.toggle("active", state.model === "M4");
}

function renderRotorDisplays() {
  for (let i = 0; i < 3; i++) {
    const p = engine.rotors[i].position;
    state.positions[i] = p;
    document.getElementById(`pos-prev-${i}`).textContent = chOf(p - 1);
    document.getElementById(`pos-display-${i}`).textContent = chOf(p);
    document.getElementById(`pos-next-${i}`).textContent = chOf(p + 1);
    const pill = document.getElementById(`notch-pill-${i}`);
    const notches = engine.rotors[i].notchLetters;
    const isAtNotch = engine.rotors[i].atNotch();
    pill.textContent = isAtNotch ? `🔴 Sur encoche (${notches.join("/")}) !` : `Encoche : ${notches.join(" / ")}`;
    pill.classList.toggle("at-notch", isAtNotch);
  }
  if (state.model === "M4" && engine.greek) {
    const gp = engine.greek.position;
    state.greekPosition = gp;
    document.getElementById("pos-prev-greek").textContent = chOf(gp - 1);
    document.getElementById("pos-display-greek").textContent = chOf(gp);
    document.getElementById("pos-next-greek").textContent = chOf(gp + 1);
  }
  document.getElementById("saved-key-label").textContent = currentKeyLabel(state.savedKey.positions, state.savedKey.greekPosition);
}

function renderCircuit(trace = null) {
  const svg = document.getElementById("circuit-svg");
  const isM4 = state.model === "M4";
  const blocks = isM4
    ? [
        { x: 18,  w: 112, label: state.reflector, pos: "", color: "#ef5350" },
        { x: 158, w: 112, label: `${state.greekRotor} (4e)`, pos: chOf(state.greekPosition), color: "#a78bfa" },
        { x: 298, w: 112, label: `Rotor ${state.rotorNames[0]}`, pos: chOf(state.positions[0]), color: "#60a5fa" },
        { x: 438, w: 112, label: `Rotor ${state.rotorNames[1]}`, pos: chOf(state.positions[1]), color: "#60a5fa" },
        { x: 578, w: 112, label: `Rotor ${state.rotorNames[2]}`, pos: chOf(state.positions[2]), color: "#60a5fa" },
        { x: 718, w: 112, label: "Plugboard", pos: `${state.pairs.length}p`, color: "#34d399" },
        { x: 858, w: 160, label: "Clavier / Lampe", pos: "", color: "#f0b429" },
      ]
    : [
        { x: 32,  w: 130, label: state.reflector, pos: "", color: "#ef5350" },
        { x: 196, w: 130, label: `Rotor ${state.rotorNames[0]} (G)`, pos: chOf(state.positions[0]), color: "#60a5fa" },
        { x: 360, w: 130, label: `Rotor ${state.rotorNames[1]} (M)`, pos: chOf(state.positions[1]), color: "#60a5fa" },
        { x: 524, w: 130, label: `Rotor ${state.rotorNames[2]} (D)`, pos: chOf(state.positions[2]), color: "#60a5fa" },
        { x: 688, w: 130, label: "Plugboard", pos: `${state.pairs.length}p`, color: "#34d399" },
        { x: 852, w: 156, label: "Clavier / Lampe", pos: "", color: "#f0b429" },
      ];

  let html = `
    <defs>
      <marker id="arrow-gold" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L0,6 L7,3 z" fill="#f0b429" /></marker>
      <marker id="arrow-cyan" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L0,6 L7,3 z" fill="#38bdf8" /></marker>
    </defs>
  `;
  blocks.forEach((b) => {
    html += `
      <rect x="${b.x}" y="20" width="${b.w}" height="178" rx="10" fill="#171411" stroke="${b.color}" stroke-width="1.8" />
      <text x="${b.x + b.w / 2}" y="44" fill="#f3eadc" font-size="12" font-weight="800" text-anchor="middle">${b.label}</text>
      ${b.pos ? `<text x="${b.x + b.w / 2}" y="62" fill="${b.color}" font-size="11" font-family="monospace" font-weight="700" text-anchor="middle">[${b.pos}]</text>` : ""}
    `;
  });

  if (trace && trace.model === state.model) {
    const lastIdx = blocks.length - 1;
    const fwdVals = isM4
      ? [trace.input, trace.steps.pbIn, trace.steps.rFwd, trace.steps.mFwd, trace.steps.lFwd, trace.steps.gFwd]
      : [trace.input, trace.steps.pbIn, trace.steps.rFwd, trace.steps.mFwd, trace.steps.lFwd];
    const bwdVals = isM4
      ? [trace.steps.ref, trace.steps.gBwd, trace.steps.lBwd, trace.steps.mBwd, trace.steps.rBwd, trace.output]
      : [trace.steps.ref, trace.steps.lBwd, trace.steps.mBwd, trace.steps.rBwd, trace.output];

    const kb = blocks[lastIdx];
    html += `
      <circle cx="${kb.x + kb.w / 2}" cy="96" r="17" fill="#28211b" stroke="#f0b429" stroke-width="2" />
      <text x="${kb.x + kb.w / 2}" y="101" fill="#ffd670" font-size="14" font-weight="900" text-anchor="middle">${trace.input}</text>
      <circle cx="${kb.x + kb.w / 2}" cy="156" r="17" fill="#f0b429" stroke="#fff3c4" stroke-width="2" />
      <text x="${kb.x + kb.w / 2}" y="161" fill="#111" font-size="14" font-weight="900" text-anchor="middle">${trace.output}</text>
    `;
    for (let i = lastIdx; i > 0; i--) {
      const x1 = blocks[i].x, x2 = blocks[i - 1].x + blocks[i - 1].w;
      html += `
        <line class="flow-gold" x1="${x1}" y1="96" x2="${x2 + 6}" y2="96" stroke="#f0b429" stroke-width="3" marker-end="url(#arrow-gold)" />
        <text x="${(x1 + x2) / 2}" y="86" fill="#ffd670" font-size="13" font-weight="900" text-anchor="middle">${fwdVals[lastIdx - i]}</text>
      `;
    }
    const ukw = blocks[0], cx = ukw.x + ukw.w / 2;
    const entryRef = isM4 ? trace.steps.gFwd : trace.steps.lFwd;
    html += `
      <path d="M ${cx + 26} 96 C ${cx - 32} 96, ${cx - 32} 156, ${cx + 26} 156" fill="none" stroke="#ef5350" stroke-width="3.2" />
      <text x="${cx + 12}" y="130" fill="#ff9c9a" font-size="13" font-weight="900" text-anchor="middle">${entryRef}→${trace.steps.ref}</text>
    `;
    for (let i = 0; i < lastIdx; i++) {
      const x1 = blocks[i].x + blocks[i].w, x2 = blocks[i + 1].x;
      html += `
        <line class="flow-cyan" x1="${x1}" y1="156" x2="${x2 - 6}" y2="156" stroke="#38bdf8" stroke-width="3" marker-end="url(#arrow-cyan)" />
        <text x="${(x1 + x2) / 2}" y="176" fill="#38bdf8" font-size="13" font-weight="900" text-anchor="middle">${bwdVals[i]}</text>
      `;
    }
    document.getElementById("trace-summary").textContent = isM4
      ? `${trace.input} → PB:${trace.steps.pbIn} → D:${trace.steps.rFwd} → M:${trace.steps.mFwd} → G:${trace.steps.lFwd} → 4e:${trace.steps.gFwd} → UKW:${trace.steps.ref} → 4e⁻¹:${trace.steps.gBwd} → G⁻¹:${trace.steps.lBwd} → M⁻¹:${trace.steps.mBwd} → D⁻¹:${trace.steps.rBwd} → ${trace.output}`
      : `${trace.input} → PB:${trace.steps.pbIn} → D:${trace.steps.rFwd} → M:${trace.steps.mFwd} → G:${trace.steps.lFwd} → UKW:${trace.steps.ref} → G⁻¹:${trace.steps.lBwd} → M⁻¹:${trace.steps.mBwd} → D⁻¹:${trace.steps.rBwd} → ${trace.output}`;
  }
  svg.innerHTML = html;
}

// ============================================================================
// CLAVIER, FRAPPE & STECKERBRETT
// ============================================================================
function buildKeyboards() {
  const lampboard = document.getElementById("lampboard");
  const keyboard = document.getElementById("keyboard");
  lampboard.innerHTML = ""; keyboard.innerHTML = "";
  KEYBOARD_ROWS.forEach((row) => {
    const lRow = document.createElement("div"); lRow.className = "key-row";
    const kRow = document.createElement("div"); kRow.className = "key-row";
    for (const ch of row) {
      const lamp = document.createElement("div"); lamp.className = "lamp"; lamp.id = `lamp-${ch}`; lamp.textContent = ch;
      lRow.appendChild(lamp);
      const key = document.createElement("button"); key.className = "key"; key.id = `key-${ch}`; key.textContent = ch;
      key.addEventListener("click", () => handleKeyPress(ch, true));
      kRow.appendChild(key);
    }
    lampboard.appendChild(lRow); keyboard.appendChild(kRow);
  });
}

let keyReleaseTimer = null, dsBadgeTimer = null;

function handleKeyPress(ch, appendToOutput = true) {
  const trace = engine.encryptLetter(ch);
  state.lastTrace = trace;
  state.currentStepIdx = 0;

  sfx.playKeyClack(trace.movedCount);
  renderRotorDisplays();
  renderCockpitHUD();
  renderCircuit(trace);

  document.getElementById("hud-in").textContent = trace.input;
  document.getElementById("hud-out").textContent = trace.output;

  updateStepInspector();

  if (trace.doubleStep) {
    const badge = document.getElementById("step-event-badge");
    badge.classList.remove("hidden");
    clearTimeout(dsBadgeTimer);
    dsBadgeTimer = setTimeout(() => badge.classList.add("hidden"), 2600);
  }

  if (appendToOutput) {
    state.tapeIn += ch;
    state.tapeOut += trace.output;
    state.lastBatchPlain = state.tapeIn;
    state.lastBatchCipher = state.tapeOut;
    document.getElementById("tape-in").textContent = state.tapeIn || "—";
    document.getElementById("tape-out").textContent = formatOutput(state.tapeOut);
  }

  document.querySelectorAll(".lamp.lit").forEach((el) => el.classList.remove("lit"));
  document.querySelectorAll(".key.pressed").forEach((el) => el.classList.remove("pressed"));
  const keyEl = document.getElementById(`key-${ch}`);
  const lampEl = document.getElementById(`lamp-${trace.output}`);
  if (keyEl) keyEl.classList.add("pressed");
  if (lampEl) lampEl.classList.add("lit");
  clearTimeout(keyReleaseTimer);
  keyReleaseTimer = setTimeout(() => { if (keyEl) keyEl.classList.remove("pressed"); }, 220);
  return trace;
}

function renderPlugboard() {
  const grid = document.getElementById("plugboard-grid");
  const list = document.getElementById("plugboard-pairs");
  grid.innerHTML = ""; list.innerHTML = "";

  const colorMap = {};
  state.pairs.forEach(([a, b], idx) => {
    const col = PAIR_COLORS[idx % PAIR_COLORS.length];
    colorMap[a] = col; colorMap[b] = col;
    const chip = document.createElement("span");
    chip.className = "pair-chip"; chip.style.background = col;
    chip.textContent = `${a}↔${b} ✕`;
    chip.addEventListener("click", () => togglePlugLetter(a));
    list.appendChild(chip);
  });

  document.getElementById("pb-count").textContent = `${state.pairs.length} / 13`;

  KEYBOARD_ROWS.forEach((row) => {
    const rDiv = document.createElement("div"); rDiv.className = "stecker-row";
    for (const ch of row) {
      const btn = document.createElement("button");
      btn.className = "pb-socket"; btn.id = `pb-${ch}`;
      btn.innerHTML = `<span class="pb-letter">${ch}</span><span class="pb-holes"><span class="pb-hole"></span><span class="pb-hole"></span></span>`;
      if (colorMap[ch]) { btn.classList.add("paired"); btn.style.borderColor = colorMap[ch]; btn.style.color = colorMap[ch]; }
      if (state.selectedPbLetter === ch) btn.classList.add("selected");
      btn.addEventListener("click", () => togglePlugLetter(ch));
      rDiv.appendChild(btn);
    }
    grid.appendChild(rDiv);
  });

  renderCockpitHUD();
  requestAnimationFrame(drawPlugboardCables);
  sync3D();
}

function drawPlugboardCables() {
  const wrapper = document.getElementById("stecker-wrapper");
  const svg = document.getElementById("plugboard-cables");
  if (!wrapper || !svg) return;
  const wRect = wrapper.getBoundingClientRect();
  if (wRect.width === 0 || wRect.height === 0) return;

  svg.setAttribute("viewBox", `0 0 ${wRect.width} ${wRect.height}`);
  let paths = "";
  state.pairs.forEach(([a, b], idx) => {
    const elA = document.getElementById(`pb-${a}`), elB = document.getElementById(`pb-${b}`);
    if (!elA || !elB) return;
    const rA = elA.getBoundingClientRect(), rB = elB.getBoundingClientRect();
    const x1 = rA.left - wRect.left + rA.width / 2, y1 = rA.top - wRect.top + rA.height * 0.68;
    const x2 = rB.left - wRect.left + rB.width / 2, y2 = rB.top - wRect.top + rB.height * 0.68;
    const sag = Math.min(70, 18 + Math.abs(x2 - x1) * 0.15 + (idx % 3) * 8);
    const cx = (x1 + x2) / 2, cy = Math.max(y1, y2) + sag;
    const col = PAIR_COLORS[idx % PAIR_COLORS.length];
    paths += `
      <path d="M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}" fill="none" stroke="rgba(0,0,0,0.55)" stroke-width="5" stroke-linecap="round" />
      <path d="M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}" fill="none" stroke="${col}" stroke-width="2.8" stroke-linecap="round" opacity="0.92" />
    `;
  });
  svg.innerHTML = paths;
}

function togglePlugLetter(ch) {
  const existingIdx = state.pairs.findIndex(([a, b]) => a === ch || b === ch);
  if (existingIdx !== -1) {
    state.pairs.splice(existingIdx, 1); state.selectedPbLetter = null; sfx.playPlugClick(false);
    showToast(`🔌 Câble retiré (${ch})`);
  } else if (state.selectedPbLetter === null) {
    state.selectedPbLetter = ch; sfx.playPlugClick(true);
    showToast(`🔌 Douille ${ch} sélectionnée : cliquez sur une 2e lettre`);
  } else if (state.selectedPbLetter === ch) {
    state.selectedPbLetter = null;
  } else if (state.pairs.length < 13) {
    const pair = [state.selectedPbLetter, ch];
    state.pairs.push(pair); state.selectedPbLetter = null; sfx.playPlugClick(true);
    showToast(`🔌 Câble branché : ${pair[0]} ↔ ${pair[1]}`);
  }
  engine.setPlugboard(state.pairs);
  renderPlugboard();
  renderCircuit(state.lastTrace);
}

// ============================================================================
// CHIFFREMENT / DÉCHIFFREMENT & ANIMATION 3D
// ============================================================================
function stopAnimation() {
  if (state.animTimer) {
    clearInterval(state.animTimer);
    state.animTimer = null;
    document.getElementById("btn-animate").textContent = "🎬 Animer en 3D";
  }
}

function runEncrypt() {
  stopAnimation();
  const clean = normalizeFrenchText(document.getElementById("msg-input").value);
  if (!clean) return showToast("Saisissez d'abord un message à chiffrer.");
  saveCurrentKey(true);
  state.tapeIn = ""; state.tapeOut = "";
  let lastTrace = null;
  for (const ch of clean) {
    lastTrace = engine.encryptLetter(ch);
    state.tapeIn += ch;
    state.tapeOut += lastTrace.output;
  }
  state.lastBatchPlain = clean;
  state.lastBatchCipher = state.tapeOut;
  state.lastTrace = lastTrace;

  sfx.playKeyClack(2);
  renderRotorDisplays();
  renderCockpitHUD();
  if (lastTrace) {
    renderCircuit(lastTrace);
    document.getElementById("hud-in").textContent = lastTrace.input;
    document.getElementById("hud-out").textContent = lastTrace.output;
    updateStepInspector();
  }
  document.getElementById("tape-in").textContent = state.tapeIn;
  document.getElementById("tape-out").textContent = formatOutput(state.tapeOut);
  showToast(`🔒 Chiffré (${clean.length} lettres) · Clé ${currentKeyLabel(state.savedKey.positions, state.savedKey.greekPosition)} mémorisée`);
}

function runDecrypt() {
  stopAnimation();
  let src = normalizeFrenchText(document.getElementById("msg-input").value);
  if (!src || src === state.lastBatchPlain) src = state.tapeOut || src;
  if (!src) return showToast("Saisissez ou chiffrez d'abord un message.");

  restoreSavedKey(true);
  state.tapeIn = ""; state.tapeOut = "";
  let lastTrace = null;
  for (const ch of src) {
    lastTrace = engine.encryptLetter(ch);
    state.tapeIn += ch;
    state.tapeOut += lastTrace.output;
  }
  state.lastTrace = lastTrace;
  sfx.playKeyClack(2);
  renderRotorDisplays();
  renderCockpitHUD();
  if (lastTrace) {
    renderCircuit(lastTrace);
    document.getElementById("hud-in").textContent = lastTrace.input;
    document.getElementById("hud-out").textContent = lastTrace.output;
    updateStepInspector();
  }
  document.getElementById("tape-in").textContent = state.tapeIn;
  document.getElementById("tape-out").textContent = formatOutput(state.tapeOut);
  showToast(`🔓 Déchiffré depuis la clé mémorisée (${currentKeyLabel(state.savedKey.positions, state.savedKey.greekPosition)}) !`);
}

function runStepAnimation() {
  if (state.animTimer) return stopAnimation();
  const clean = normalizeFrenchText(document.getElementById("msg-input").value);
  if (!clean) return showToast("Saisissez un message dans la barre pour l'animer en 3D !");
  if (state.stepMode) toggleStepMode(false);
  saveCurrentKey(true);
  state.tapeIn = ""; state.tapeOut = "";
  document.getElementById("tape-in").textContent = "";
  document.getElementById("tape-out").textContent = "";

  const delay = parseInt(document.getElementById("anim-speed").value, 10);
  let i = 0;
  document.getElementById("btn-animate").textContent = "⏹ Stop 3D";
  state.animTimer = setInterval(() => {
    if (i >= clean.length) { stopAnimation(); showToast("🎬 Animation 3D terminée !"); return; }
    handleKeyPress(clean[i], true);
    i++;
  }, delay);
}

function toggleStepMode(forceVal = null) {
  state.stepMode = forceVal !== null ? forceVal : !state.stepMode;
  const btn = document.getElementById("btn-step-mode");
  btn.classList.toggle("active", state.stepMode);
  btn.textContent = state.stepMode ? "🔬 Pas-à-pas figé : ON" : "🔬 Pas-à-pas figé : OFF";
  document.getElementById("btn-step-prev").classList.toggle("hidden", !state.stepMode);
  document.getElementById("btn-step-next").classList.toggle("hidden", !state.stepMode);
  document.getElementById("step-badge").classList.toggle("hidden", !state.stepMode);
  if (state.stepMode && !state.lastTrace) {
    handleKeyPress("A", true);
  } else {
    state.currentStepIdx = 0;
    updateStepInspector();
  }
}

// ============================================================================
// PRÉRÉGLAGES, PARTAGE URL (#cfg=...) & LIEN DÉFI SECRET (#mission=...)
// ============================================================================
function applyPreset(name) {
  stopAnimation();
  if (name === "default") {
    state.model = "I"; state.rotorNames = ["I", "II", "III"]; state.reflector = "UKW-B";
    state.positions = [0, 0, 0]; state.rings = [0, 0, 0]; state.pairs = [];
    document.getElementById("msg-input").value = "AAAAA";
  } else if (name === "doublestep") {
    state.model = "I"; state.rotorNames = ["I", "II", "III"]; state.reflector = "UKW-B";
    state.positions = [idxOf("A"), idxOf("D"), idxOf("U")]; state.rings = [0, 0, 0]; state.pairs = [];
    document.getElementById("msg-input").value = "AAAA";
    if (window.Enigma3D) window.Enigma3D.setCameraPreset("rotors");
    showToast("⚡ Cliquez sur « Animer en 3D » pour voir les cliquets & rotors ADU → ADV → AEW → BFX !");
  } else if (name === "barbarossa") {
    state.model = "I"; state.rotorNames = ["II", "IV", "V"]; state.reflector = "UKW-B";
    state.positions = [idxOf("B"), idxOf("L"), idxOf("A")]; state.rings = [idxOf("B"), idxOf("U"), idxOf("L")];
    state.pairs = [["A","V"], ["B","S"], ["C","G"], ["D","L"], ["F","U"], ["H","Z"]];
    document.getElementById("msg-input").value = "AUFKLARUNGSABTEILUNG";
  } else if (name === "uboat") {
    state.model = "M4"; state.greekRotor = "Beta"; state.rotorNames = ["VI", "III", "VIII"]; state.reflector = "UKW-B thin";
    state.greekPosition = idxOf("N"); state.positions = [idxOf("A"), idxOf("O"), idxOf("I")];
    state.greekRing = 0; state.rings = [0, 11, 4];
    state.pairs = [["A","E"], ["B","F"], ["C","M"], ["D","Q"], ["H","U"], ["J","N"], ["L","X"], ["P","R"]];
    document.getElementById("msg-input").value = "KRIEGSMARINE ATLANTIK";
  } else if (name === "random") {
    const pool = state.model === "M4" ? ["I","II","III","IV","V","VI","VII","VIII"] : ["I","II","III","IV","V"];
    state.rotorNames = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
    state.positions = [0,1,2].map(() => Math.floor(Math.random() * 26));
    state.rings = [0,1,2].map(() => Math.floor(Math.random() * 26));
    if (state.model === "M4") {
      state.greekRotor = Math.random() < 0.5 ? "Beta" : "Gamma";
      state.greekPosition = Math.floor(Math.random() * 26);
    }
    const letters = [...ALPHABET].sort(() => Math.random() - 0.5);
    state.pairs = [];
    for (let k = 0; k < 6; k++) state.pairs.push([letters[2*k], letters[2*k+1]]);
  }
  syncSelectorsFromState();
  saveCurrentKey(true);
  rebuildEngine();
  renderPlugboard();
  if (name !== "doublestep") showToast("Feuille de clé chargée en 3D !");
}

function syncSelectorsFromState() {
  populateRotorSelectors();
  document.getElementById("rotor-type-greek").value = state.greekRotor;
  document.getElementById("ring-greek").value = state.greekRing;
  for (let i = 0; i < 3; i++) {
    document.getElementById(`rotor-type-${i}`).value = state.rotorNames[i];
    document.getElementById(`ring-${i}`).value = state.rings[i];
  }
  document.getElementById("reflector-select").value = state.reflector;
}

function encodeConfigToUrl() {
  const payload = {
    m: state.model, r: state.rotorNames, g: state.greekRotor, u: state.reflector,
    p: state.positions, gp: state.greekPosition, rg: state.rings, grg: state.greekRing,
    pb: state.pairs.map((x) => x.join("")),
  };
  const b64 = btoa(JSON.stringify(payload));
  const url = `${window.location.origin}${window.location.pathname}#cfg=${b64}`;
  navigator.clipboard.writeText(url).then(() => showToast("🔗 Lien de configuration copié !"), () => showToast("Lien généré !"));
  window.location.hash = `cfg=${b64}`;
}

function createSecretMissionUrl() {
  const plain = normalizeFrenchText(document.getElementById("msg-input").value) || "WETTERBERICHTNORMANDIE";
  const crib = plain.slice(0, Math.min(10, Math.max(5, Math.floor(plain.length * 0.5))));
  const secretPos = [...state.positions];
  const m = new EnigmaEngine({
    model: "I", rotorNames: state.rotorNames, reflectorName: state.reflector.replace(" thin", ""),
    positions: secretPos, rings: state.rings, pairs: state.pairs,
  });
  const cipher = m.processText(plain);
  const payload = {
    r: state.rotorNames, u: state.reflector.replace(" thin", ""),
    rg: state.rings, pb: state.pairs.map((x) => x.join("")),
    ct: cipher, cb: crib, sp: secretPos.map(chOf).join("")
  };
  const url = `${window.location.origin}${window.location.pathname}#mission=${btoa(JSON.stringify(payload))}`;
  navigator.clipboard.writeText(url).then(
    () => showToast(`🎯 Lien Défi Secret copié ! (Indice : "${crib}")`),
    () => showToast("🎯 Lien Défi Secret prêt dans l'URL !")
  );
  window.location.hash = `mission=${btoa(JSON.stringify(payload))}`;
}

function loadFromUrlHash() {
  const hash = window.location.hash;
  if (hash.startsWith("#cfg=")) {
    try {
      const cfg = JSON.parse(atob(hash.slice(5)));
      if (cfg.m === "I" || cfg.m === "M4") state.model = cfg.m;
      if (Array.isArray(cfg.r) && cfg.r.length === 3) state.rotorNames = cfg.r;
      if (cfg.g) state.greekRotor = cfg.g;
      if (cfg.u) state.reflector = cfg.u;
      if (Array.isArray(cfg.p) && cfg.p.length === 3) state.positions = cfg.p;
      if (typeof cfg.gp === "number") state.greekPosition = cfg.gp;
      if (Array.isArray(cfg.rg) && cfg.rg.length === 3) state.rings = cfg.rg;
      if (typeof cfg.grg === "number") state.greekRing = cfg.grg;
      if (Array.isArray(cfg.pb)) state.pairs = cfg.pb.map((s) => [s[0], s[1]]);
      showToast("🔗 Configuration chargée depuis le lien !");
    } catch (_) {}
  } else if (hash.startsWith("#mission=")) {
    try {
      const ms = JSON.parse(atob(hash.slice(9)));
      state.model = "I";
      state.rotorNames = ms.r || ["I","II","III"];
      state.reflector = ms.u || "UKW-B";
      state.rings = ms.rg || [0,0,0];
      state.pairs = (ms.pb || []).map((s) => [s[0], s[1]]);
      state.positions = [0, 0, 0]; // On masque la vraie position !
      setTimeout(() => {
        document.getElementById("crib-cipher").value = ms.ct || "";
        document.getElementById("crib-word").value = ms.cb || "";
        document.getElementById("challenge-desc").innerHTML =
          `🎯 <strong>MISSION SECRÈTE REÇUE !</strong> Un correspondant vous a envoyé un message intercepté avec l'indice (crib) <code>${ms.cb}</code>. Lancez la Bombe pour trouver sa clé secrète !`;
        switchTab("cryptanalysis");
        previewCribAlignments();
        startMissionTimer(ms.sp || "");
      }, 200);
    } catch (_) {}
  }
}

// ============================================================================
// LABO CRYPTANALYSE : GRAPHE DE TURING (MENU), BOMBE, REJEWSKI, IC, CHRONO
// ============================================================================
function renderTuringMenuGraph(ct, cb, offset) {
  const wrap = document.getElementById("turing-menu-wrap");
  const svg = document.getElementById("turing-menu-svg");
  const info = document.getElementById("turing-menu-info");
  if (offset === null || offset === undefined) { wrap.classList.add("hidden"); return; }

  const edges = [];
  const adj = {};
  const nodesSet = new Set();

  for (let j = 0; j < cb.length; j++) {
    const a = ct[offset + j];
    const b = cb[j];
    const posNum = offset + j + 1;
    edges.push({ a, b, posNum, inCycle: false });
    nodesSet.add(a); nodesSet.add(b);
    if (!adj[a]) adj[a] = [];
    if (!adj[b]) adj[b] = [];
    adj[a].push({ to: b, edgeIdx: j });
    adj[b].push({ to: a, edgeIdx: j });
  }

  // Détection des arêtes appartenant à au moins un cycle (boucle fermée de Turing)
  edges.forEach((e, idx) => {
    // BFS de e.a vers e.b sans emprunter l'arête idx
    const q = [e.a];
    const vis = new Set([e.a]);
    while (q.length > 0) {
      const cur = q.shift();
      if (cur === e.b) { e.inCycle = true; break; }
      for (const nb of (adj[cur] || [])) {
        if (nb.edgeIdx === idx) continue;
        if (!vis.has(nb.to)) { vis.add(nb.to); q.push(nb.to); }
      }
    }
  });

  const nodes = [...nodesSet].sort();
  const N = nodes.length;
  const cx = 440, cy = 150, rx = 310, ry = 105;
  const coords = {};
  nodes.forEach((ch, i) => {
    const ang = (i / N) * Math.PI * 2 - Math.PI / 2;
    coords[ch] = { x: cx + rx * Math.cos(ang), y: cy + ry * Math.sin(ang) };
  });

  const cycleEdgesCount = edges.filter((e) => e.inCycle).length;
  info.textContent = `Alignement #${offset} · ${N} lettres · ${edges.length} liaisons · ${cycleEdgesCount} arête(s) en boucle fermée`;

  let html = "";
  edges.forEach((e) => {
    const p1 = coords[e.a], p2 = coords[e.b];
    const mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2;
    const col = e.inCycle ? "#f0b429" : "#4b6280";
    const sw = e.inCycle ? 3 : 1.6;
    html += `
      <line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="${col}" stroke-width="${sw}" opacity="${e.inCycle ? 0.95 : 0.65}" />
      <rect x="${mx - 12}" y="${my - 9}" width="24" height="16" rx="4" fill="#0d1117" stroke="${col}" stroke-width="1" />
      <text x="${mx}" y="${my + 3}" fill="${e.inCycle ? "#ffd670" : "#94a3b8"}" font-size="10" font-family="monospace" font-weight="800" text-anchor="middle">${e.posNum}</text>
    `;
  });

  nodes.forEach((ch) => {
    const p = coords[ch];
    const hasCycle = (adj[ch] || []).some((nb) => edges[nb.edgeIdx].inCycle);
    html += `
      <circle cx="${p.x}" cy="${p.y}" r="18" fill="${hasCycle ? "#2c2210" : "#151c28"}" stroke="${hasCycle ? "#ffd670" : "#38bdf8"}" stroke-width="2.2" />
      <text x="${p.x}" y="${p.y + 5}" fill="#f8fafc" font-size="14" font-family="monospace" font-weight="900" text-anchor="middle">${ch}</text>
    `;
  });

  svg.innerHTML = html;
  wrap.classList.remove("hidden");
}

function previewCribAlignments() {
  const ct = normalizeFrenchText(document.getElementById("crib-cipher").value);
  const cb = normalizeFrenchText(document.getElementById("crib-word").value);
  const box = document.getElementById("crib-align-box");
  if (!ct || !cb || cb.length > ct.length) {
    box.classList.add("hidden");
    document.getElementById("turing-menu-wrap").classList.add("hidden");
    return [];
  }
  const valid = []; let rowsHtml = "";
  for (let off = 0; off <= ct.length - cb.length; off++) {
    let clashes = 0, rendered = "";
    for (let j = 0; j < cb.length; j++) {
      if (ct[off + j] === cb[j]) { clashes++; rendered += `<span class="clash">${cb[j]}</span>`; }
      else rendered += cb[j];
    }
    if (clashes === 0) valid.push(off);
    rowsHtml += `<div class="align-row ${clashes === 0 ? "clickable" : ""}" data-align-off="${off}">
      <span class="${clashes === 0 ? "align-ok" : "align-bad"}">${clashes === 0 ? "✅ VALIDE (Voir Menu)" : "❌ " + clashes + " choc(s)"}</span>
      <span>Décalage ${String(off).padStart(2, "0")} :</span>
      <span>${ct.slice(off, off + cb.length)} / ${rendered}</span>
    </div>`;
  }
  box.innerHTML = rowsHtml;
  box.classList.remove("hidden");

  box.querySelectorAll(".align-row.clickable").forEach((row) => {
    row.addEventListener("click", () => renderTuringMenuGraph(ct, cb, parseInt(row.dataset.alignOff, 10)));
  });

  if (valid.length > 0) renderTuringMenuGraph(ct, cb, valid[0]);
  else document.getElementById("turing-menu-wrap").classList.add("hidden");
  return valid;
}

function runCribAttack() {
  const ct = normalizeFrenchText(document.getElementById("crib-cipher").value);
  const cb = normalizeFrenchText(document.getElementById("crib-word").value);
  const out = document.getElementById("crib-output");
  const actions = document.getElementById("crib-hits-actions");
  actions.innerHTML = "";
  if (!ct || !cb || cb.length > ct.length) { out.textContent = "Saisissez un message chiffré au moins aussi long que le crib."; return; }

  const validOffsets = previewCribAlignments();
  if (validOffsets.length === 0) { out.textContent = "Aucun alignement possible : collisions E(x) = x partout !"; return; }

  const t0 = performance.now();
  const maxEnd = Math.max(...validOffsets) + cb.length;
  const hits = [];
  const m = new EnigmaEngine({
    model: state.model, rotorNames: state.rotorNames, greekRotor: state.greekRotor,
    reflectorName: state.reflector, positions: [0,0,0], greekPosition: state.greekPosition,
    rings: state.rings, greekRing: state.greekRing, pairs: state.pairs,
  });

  for (let p0 = 0; p0 < 26; p0++) {
    for (let p1 = 0; p1 < 26; p1++) {
      for (let p2 = 0; p2 < 26; p2++) {
        m.rotors[0].position = p0; m.rotors[1].position = p1; m.rotors[2].position = p2;
        const prefix = m.processText(ct.slice(0, maxEnd));
        for (const off of validOffsets) {
          if (prefix.slice(off, off + cb.length) === cb) {
            m.rotors[0].position = p0; m.rotors[1].position = p1; m.rotors[2].position = p2;
            hits.push({ pos: chOf(p0) + chOf(p1) + chOf(p2), posArr: [p0,p1,p2], off, fullPlain: m.processText(ct) });
          }
        }
      }
    }
  }

  const ms = (performance.now() - t0).toFixed(0);
  if (hits.length === 0) {
    out.textContent = `Balayage terminé en ${ms} ms (${validOffsets.length} alignement(s) valide(s)).\nAucune correspondance avec les réglages actuels.`;
    return;
  }

  renderTuringMenuGraph(ct, cb, hits[0].off);
  const lines = hits.map((h) => `✅ Position trouvée : ${h.pos} (décalage ${h.off})\n   Message déchiffré : ${h.fullPlain}`);
  out.textContent = `Bombe terminée en ${ms} ms ! (${validOffsets.length} alignement(s) sur 17 576 clés)\n\n` + lines.join("\n\n");

  hits.slice(0, 3).forEach((h) => {
    const b = document.createElement("button");
    b.className = "btn cyan sm";
    b.textContent = `⚙️ Appliquer la clé ${h.pos} sur la machine 3D`;
    b.addEventListener("click", () => {
      state.positions = [...h.posArr]; saveCurrentKey(true); rebuildEngine(); switchTab("simulator");
      showToast(`Clé ${h.pos} appliquée sur la machine 3D !`);
    });
    actions.appendChild(b);
  });

  if (state.challenge.active && (!state.challenge.secretPos || hits.some((h) => h.pos === state.challenge.secretPos))) {
    clearInterval(state.challenge.timerHandle);
    const elapsed = ((Date.now() - state.challenge.startTime) / 1000).toFixed(1);
    const foundPos = state.challenge.secretPos || hits[0].pos;
    state.challenge.active = false;
    const status = document.getElementById("challenge-status");
    status.textContent = `🏆 CASSÉ EN ${elapsed}s ! (Clé ${foundPos})`;
    status.classList.add("win");
    showToast(`🏆 Bravo ! Code cassé en ${elapsed} secondes !`);
  }
}

function startMissionTimer(secretPos, label = "mission") {
  clearInterval(state.challenge.timerHandle);
  state.challenge = { active: true, secretPos, startTime: Date.now(), timerHandle: null };
  const status = document.getElementById("challenge-status");
  status.classList.remove("win"); status.textContent = `En cours (${label})`;
  state.challenge.timerHandle = setInterval(() => {
    const sec = Math.floor((Date.now() - state.challenge.startTime) / 1000);
    document.getElementById("challenge-timer").textContent = `⏱ ${String(Math.floor(sec/60)).padStart(2,"0")}:${String(sec%60).padStart(2,"0")}`;
  }, 250);
}

function startChallenge(level) {
  state.model = "I"; state.rotorNames = ["I", "II", "III"]; state.reflector = "UKW-B"; state.rings = [0,0,0];
  state.pairs = level === "easy" ? [] : [["A","D"], ["F","T"], ["H","L"], ["J","K"], ["M","O"], ["Q","V"]];
  syncSelectorsFromState(); renderPlugboard();

  const randPos = [0,1,2].map(() => Math.floor(Math.random() * 26));
  const secretPos = randPos.map(chOf).join("");
  const plain = level === "hard" ? "XSIGNALXRADIOWETTERBERICHTVOMKANALXFIN" : "WETTERBERICHTVOMNORMANDIEXX";
  const m = new EnigmaEngine({ model: "I", rotorNames: state.rotorNames, reflectorName: state.reflector, positions: randPos, rings: state.rings, pairs: state.pairs });

  document.getElementById("crib-cipher").value = m.processText(plain);
  document.getElementById("crib-word").value = "WETTERBERICHT";
  document.getElementById("crib-hits-actions").innerHTML = "";
  document.getElementById("crib-output").textContent = `Défi [${level.toUpperCase()}] lancé ! Le chronomètre tourne.`;
  previewCribAlignments();
  startMissionTimer(secretPos, level);
}

function computeRejewskiData(pairs) {
  const perms = [{}, {}, {}];
  for (const ch of ALPHABET) {
    const m = new EnigmaEngine({
      model: state.model, rotorNames: state.rotorNames, greekRotor: state.greekRotor,
      reflectorName: state.reflector, positions: state.positions, greekPosition: state.greekPosition,
      rings: state.rings, greekRing: state.greekRing, pairs,
    });
    const enc = m.processText(ch.repeat(6));
    perms[0][enc[0]] = enc[3]; perms[1][enc[1]] = enc[4]; perms[2][enc[2]] = enc[5];
  }
  const extract = (perm) => {
    const visited = new Set(), cycles = [];
    for (const start of ALPHABET) {
      if (visited.has(start)) continue;
      let cur = start; const chain = [];
      while (!visited.has(cur)) { visited.add(cur); chain.push(cur); cur = perm[cur]; }
      cycles.push(chain);
    }
    cycles.sort((a, b) => a.length - b.length);
    return cycles;
  };
  return { AD: extract(perms[0]), BE: extract(perms[1]), CF: extract(perms[2]) };
}

function runRejewskiDemo() {
  const withoutPB = computeRejewskiData([]);
  const withPB = computeRejewskiData(state.pairs);
  const lens = (d) => ({ AD: d.AD.map((c) => c.length), BE: d.BE.map((c) => c.length), CF: d.CF.map((c) => c.length) });
  const l1 = lens(withoutPB), l2 = lens(withPB);
  const same = JSON.stringify(l1) === JSON.stringify(l2);

  document.getElementById("rejewski-output").textContent =
`Réglages : ${state.model === "M4" ? "Enigma M4" : "Enigma I"} | Rotors ${state.rotorNames.join("-")} | ${state.reflector} | Position ${currentKeyLabel()} | ${state.pairs.length} câble(s)

Sans Plugboard :
  AD : [${l1.AD.join(", ")}]
  BE : [${l1.BE.join(", ")}]
  CF : [${l1.CF.join(", ")}]

Avec votre Plugboard actuel :
  AD : [${l2.AD.join(", ")}]
  BE : [${l2.BE.join(", ")}]
  CF : [${l2.CF.join(", ")}]

Verdict : ${same ? "✅ IDENTIQUES ! Le Plugboard est totalement neutralisé." : "Différents"}`;

  document.getElementById("rejewski-visual").innerHTML = ["AD", "BE", "CF"].map((k) => {
    const chips = withPB[k].map((c) => `<span class="cycle-pill">(${c.join(" → ")}) <strong>[${c.length}]</strong></span>`).join("");
    return `<div class="cycle-group"><div class="cycle-group-title">Cycles disjoints — Permutation ${k}</div><div class="cycle-chips">${chips}</div></div>`;
  }).join("");
}

function calcIC(text) {
  const n = text.length; if (n < 2) return 0;
  const counts = new Array(26).fill(0);
  for (const ch of text) counts[idxOf(ch)]++;
  let num = 0; for (const c of counts) num += c * (c - 1);
  return num / (n * (n - 1));
}

function renderFreqChart(elId, text, cssClass) {
  const el = document.getElementById(elId);
  const counts = new Array(26).fill(0);
  for (const ch of text) counts[idxOf(ch)]++;
  const maxC = Math.max(1, ...counts);
  el.innerHTML = counts.map((c, i) => {
    const pct = Math.round((c / maxC) * 100);
    const freqPct = text.length ? ((c / text.length) * 100).toFixed(1) : "0.0";
    return `<div class="freq-col" title="${chOf(i)} : ${c} (${freqPct}%)"><div class="freq-bar ${cssClass}" style="height:${pct}%"></div><span class="freq-lbl">${chOf(i)}</span></div>`;
  }).join("");
}

function runFrequencyAnalysis(plainText, cipherText) {
  if (!plainText || plainText.length < 10) return showToast("Chiffrez d'abord un message (ou cliquez sur le texte de démo).");
  document.getElementById("ic-plain").textContent = calcIC(plainText).toFixed(4).replace(".", ",");
  document.getElementById("ic-cipher").textContent = calcIC(cipherText).toFixed(4).replace(".", ",");
  renderFreqChart("chart-plain", plainText, "plain");
  renderFreqChart("chart-cipher", cipherText, "cipher");
}

function switchTab(tabName) {
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === tabName));
  document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${tabName}`));
  if (tabName === "simulator") {
    requestAnimationFrame(() => {
      drawPlugboardCables();
      if (window.Enigma3D) window.Enigma3D.resize();
    });
  }
}

// ============================================================================
// INITIALISATION DOM V4
// ============================================================================
document.addEventListener("DOMContentLoaded", () => {
  ["greek", "0", "1", "2"].forEach((slot) => {
    const sel = document.getElementById(`ring-${slot}`);
    for (let k = 0; k < 26; k++) {
      const opt = document.createElement("option");
      opt.value = k; opt.textContent = `${chOf(k)} (${String(k + 1).padStart(2, "0")})`;
      sel.appendChild(opt);
    }
    sel.addEventListener("change", (e) => {
      const v = parseInt(e.target.value, 10);
      if (slot === "greek") state.greekRing = v;
      else state.rings[parseInt(slot, 10)] = v;
      rebuildEngine();
    });
  });

  loadFromUrlHash();
  populateRotorSelectors();
  syncSelectorsFromState();

  for (let i = 0; i < 3; i++) {
    document.getElementById(`rotor-type-${i}`).addEventListener("change", (e) => { state.rotorNames[i] = e.target.value; rebuildEngine(); });
  }
  document.getElementById("rotor-type-greek").addEventListener("change", (e) => { state.greekRotor = e.target.value; rebuildEngine(); });
  document.getElementById("reflector-select").addEventListener("change", (e) => { state.reflector = e.target.value; rebuildEngine(); });

  document.querySelectorAll(".step-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const slot = btn.dataset.slot === "greek" ? "greek" : parseInt(btn.dataset.slot, 10);
      window.onEnigma3DRotorClick(slot, parseInt(btn.dataset.dir, 10));
    });
  });

  // Contrôles 3D V4 (Caméra, Écorché, Bloom, Couvercle, Ralenti, Orbite, Cockpit, Vue Éclatée, Pas-à-pas)
  document.querySelectorAll("[data-cam]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-cam]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      if (window.Enigma3D) window.Enigma3D.setCameraPreset(btn.dataset.cam);
    });
  });

  let cutawayOn = true;
  document.getElementById("btn-3d-cutaway").addEventListener("click", (e) => {
    cutawayOn = !cutawayOn;
    e.target.classList.toggle("active", cutawayOn);
    e.target.textContent = cutawayOn ? "👁️ Écorché" : "📦 Fermé";
    if (window.Enigma3D) window.Enigma3D.setCutaway(cutawayOn);
  });

  let bloomOn = true;
  document.getElementById("btn-3d-bloom").addEventListener("click", (e) => {
    bloomOn = !bloomOn;
    e.target.classList.toggle("active", bloomOn);
    if (window.Enigma3D) window.Enigma3D.setBloom(bloomOn);
  });

  let lidOpen = true;
  document.getElementById("btn-3d-lid").addEventListener("click", (e) => {
    lidOpen = !lidOpen;
    e.target.classList.toggle("active", lidOpen);
    if (window.Enigma3D) window.Enigma3D.setLidOpen(lidOpen);
  });

  let slowOn = false;
  document.getElementById("btn-3d-slowmo").addEventListener("click", (e) => {
    slowOn = !slowOn;
    e.target.classList.toggle("active", slowOn);
    if (window.Enigma3D) window.Enigma3D.setSlowMotion(slowOn);
  });

  let orbitOn = false;
  document.getElementById("btn-3d-orbit").addEventListener("click", (e) => {
    orbitOn = !orbitOn;
    e.target.classList.toggle("active", orbitOn);
    if (window.Enigma3D) window.Enigma3D.setAutoRotate(orbitOn);
  });

  document.getElementById("btn-cockpit-mode").addEventListener("click", (e) => {
    const card = document.getElementById("stage-3d-card");
    const isFull = card.classList.toggle("cockpit-fullscreen");
    e.target.classList.toggle("active", isFull);
    e.target.textContent = isFull ? "↙️ Quitter Cockpit" : "🖥️ Cockpit";
    requestAnimationFrame(() => { if (window.Enigma3D) window.Enigma3D.resize(); });
  });

  document.getElementById("explode-slider").addEventListener("input", (e) => {
    const pct = parseInt(e.target.value, 10);
    document.getElementById("explode-val").textContent = `${pct}%`;
    if (window.Enigma3D) window.Enigma3D.setExplode(pct / 100);
  });

  document.getElementById("btn-step-mode").addEventListener("click", () => toggleStepMode());
  document.getElementById("btn-step-prev").addEventListener("click", () => {
    state.currentStepIdx = Math.max(0, state.currentStepIdx - 1);
    updateStepInspector();
  });
  document.getElementById("btn-step-next").addEventListener("click", () => {
    const maxS = buildStageDescriptors(state.lastTrace).length - 1;
    state.currentStepIdx = Math.min(maxS, state.currentStepIdx + 1);
    updateStepInspector();
  });

  let hudVisible = true;
  document.getElementById("btn-toggle-hud").addEventListener("click", (e) => {
    hudVisible = !hudVisible;
    e.target.classList.toggle("active", hudVisible);
    document.getElementById("hud-left-panel").classList.toggle("hidden", !hudVisible);
    document.getElementById("hud-right-panel").classList.toggle("hidden", !hudVisible);
  });

  // Modèle I/M4, Son, Thème
  document.querySelectorAll(".pill-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.model = btn.dataset.model;
      state.lastTrace = null;
      populateRotorSelectors(); syncSelectorsFromState(); saveCurrentKey(true); rebuildEngine();
      showToast(state.model === "M4" ? "⚓ Enigma M4 (4 rotors) chargée en 3D !" : "⚙️ Enigma I (3 rotors) chargée en 3D");
    });
  });
  document.getElementById("btn-sound").addEventListener("click", (e) => {
    sfx.enabled = !sfx.enabled;
    e.target.classList.toggle("active", sfx.enabled);
    e.target.textContent = sfx.enabled ? "🔊 Son ON" : "🔇 Muet";
  });
  document.getElementById("btn-theme").addEventListener("click", (e) => {
    const html = document.documentElement;
    const next = html.getAttribute("data-theme") === "cyber" ? "vintage" : "cyber";
    html.setAttribute("data-theme", next);
    e.target.textContent = next === "vintage" ? "🪵 Vintage 1941" : "💠 Cyber Lab";
    if (window.Enigma3D) window.Enigma3D.setTheme(next);
    requestAnimationFrame(drawPlugboardCables);
  });

  document.querySelectorAll("[data-preset]").forEach((btn) => btn.addEventListener("click", () => applyPreset(btn.dataset.preset)));
  document.getElementById("btn-share-url").addEventListener("click", encodeConfigToUrl);
  document.getElementById("btn-create-mission").addEventListener("click", createSecretMissionUrl);
  document.getElementById("btn-save-key").addEventListener("click", () => saveCurrentKey(false));
  document.getElementById("btn-restore-key").addEventListener("click", () => restoreSavedKey(false));
  document.getElementById("btn-reset-pos").addEventListener("click", () => { state.positions = [0,0,0]; state.greekPosition = 0; rebuildEngine(); });

  document.getElementById("btn-encrypt").addEventListener("click", runEncrypt);
  document.getElementById("btn-decrypt").addEventListener("click", runDecrypt);
  document.getElementById("btn-animate").addEventListener("click", runStepAnimation);
  document.getElementById("chk-group5").addEventListener("change", () => { document.getElementById("tape-out").textContent = formatOutput(state.tapeOut); });
  document.getElementById("btn-clear-all").addEventListener("click", () => {
    stopAnimation(); state.tapeIn = ""; state.tapeOut = "";
    document.getElementById("msg-input").value = "";
    document.getElementById("tape-in").textContent = "—";
    document.getElementById("tape-out").textContent = "—";
  });
  document.getElementById("btn-copy-out").addEventListener("click", () => {
    if (!state.tapeOut) return showToast("Rien à copier.");
    navigator.clipboard.writeText(formatOutput(state.tapeOut)).then(() => showToast("📋 Résultat copié !"));
  });
  document.getElementById("btn-swap-io").addEventListener("click", () => {
    if (!state.tapeOut) return;
    document.getElementById("msg-input").value = state.tapeOut;
    showToast("🔁 Texte placé en entrée.");
  });
  document.getElementById("btn-send-crypt").addEventListener("click", () => {
    if (state.tapeOut) document.getElementById("crib-cipher").value = state.tapeOut;
    switchTab("cryptanalysis");
    if (state.lastBatchPlain && state.lastBatchCipher) runFrequencyAnalysis(state.lastBatchPlain, state.lastBatchCipher);
  });

  document.getElementById("btn-pb-preset6").addEventListener("click", () => {
    state.pairs = [["A","D"], ["F","T"], ["H","L"], ["J","K"], ["M","O"], ["Q","V"]];
    state.selectedPbLetter = null; sfx.playPlugClick(true); engine.setPlugboard(state.pairs); renderPlugboard(); renderCircuit(state.lastTrace);
  });
  document.getElementById("btn-pb-preset10").addEventListener("click", () => {
    state.pairs = [["A","M"], ["F","I"], ["N","V"], ["P","S"], ["T","U"], ["W","Z"], ["B","G"], ["C","R"], ["D","K"], ["E","Y"]];
    state.selectedPbLetter = null; sfx.playPlugClick(true); engine.setPlugboard(state.pairs); renderPlugboard(); renderCircuit(state.lastTrace);
  });
  document.getElementById("btn-pb-clear").addEventListener("click", () => {
    state.pairs = []; state.selectedPbLetter = null; sfx.playPlugClick(false); engine.setPlugboard(state.pairs); renderPlugboard(); renderCircuit(state.lastTrace);
  });

  document.querySelectorAll(".tab").forEach((tab) => tab.addEventListener("click", () => switchTab(tab.dataset.tab)));
  document.getElementById("btn-run-rejewski").addEventListener("click", runRejewskiDemo);
  document.getElementById("btn-preview-crib").addEventListener("click", previewCribAlignments);
  document.getElementById("btn-run-crib").addEventListener("click", runCribAttack);
  document.querySelectorAll("[data-challenge]").forEach((btn) => btn.addEventListener("click", () => startChallenge(btn.dataset.challenge)));
  document.getElementById("btn-run-freq").addEventListener("click", () => runFrequencyAnalysis(state.lastBatchPlain, state.lastBatchCipher));
  document.getElementById("btn-demo-freq").addEventListener("click", () => {
    const sample = normalizeFrenchText(
      "LA MACHINE ENIGMA EST UNE MACHINE ELECTROMECANIQUE PORTATIVE SERVANT AU CHIFFREMENT ET AU DECHIFFREMENT DE L INFORMATION " +
      "INVENTEE PAR L ALLEMAND ARTHUR SCHERBIUS ELLE FUT LARGEMENT UTILISEE PAR LES ARMEES ALLEMANDES DURANT LA SECONDE GUERRE MONDIALE " +
      "LES MATHEMATICIENS POLONAIS MARIAN REJEWSKI JERZY ROZYCKI ET HENRYK ZYGALSKI PUIS L EQUIPE D ALAN TURING A BLETCHLEY PARK ONT REUSSI A CASSER SON CHIFFREMENT"
    );
    const m = new EnigmaEngine({
      model: state.model, rotorNames: state.rotorNames, greekRotor: state.greekRotor, reflectorName: state.reflector,
      positions: state.positions, greekPosition: state.greekPosition, rings: state.rings, greekRing: state.greekRing, pairs: state.pairs,
    });
    runFrequencyAnalysis(sample, m.processText(sample));
  });

  // Clavier physique avec vrai maintien mécanique 3D (keydown / keyup) + Échap pour quitter Cockpit
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const card = document.getElementById("stage-3d-card");
      if (card.classList.contains("cockpit-fullscreen")) {
        card.classList.remove("cockpit-fullscreen");
        document.getElementById("btn-cockpit-mode").classList.remove("active");
        document.getElementById("btn-cockpit-mode").textContent = "🖥️ Cockpit";
        if (window.Enigma3D) window.Enigma3D.resize();
      }
      return;
    }
    const tag = document.activeElement.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (!document.getElementById("tab-simulator").classList.contains("active")) return;
    if (e.repeat) return;
    const ch = e.key.toUpperCase();
    if (ch.length === 1 && ch >= "A" && ch <= "Z" && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (window.Enigma3D) window.Enigma3D.setKeyHeld(ch, true);
      handleKeyPress(ch, true);
    }
  });

  document.addEventListener("keyup", (e) => {
    const ch = e.key.toUpperCase();
    if (ch.length === 1 && ch >= "A" && ch <= "Z" && window.Enigma3D) {
      window.Enigma3D.setKeyHeld(ch, false);
    }
  });

  window.addEventListener("resize", drawPlugboardCables);
  buildKeyboards();
  saveCurrentKey(true);
  rebuildEngine();
  renderPlugboard();
});

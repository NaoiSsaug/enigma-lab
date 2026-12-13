// ============================================================================
// ENIGMA LAB — Moteur historique Enigma I + Tracé SVG + Cryptanalyse (JS)
// ============================================================================

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

const ROTOR_SPECS = {
  I:   { wiring: "EKMFLGDQVZNTOWYHXUSPAIBRCJ", notch: "Q" },
  II:  { wiring: "AJDKSIRUXBLHWTMCQGZNPYFVOE", notch: "E" },
  III: { wiring: "BDFHJLCPRTXVZNYEIWGAKMUSQO", notch: "V" },
  IV:  { wiring: "ESOVPZJAYQUIRHXLNFTGKDCMWB", notch: "J" },
  V:   { wiring: "VZBRGITYUPSDNHLXAWMJQOFECK", notch: "Z" },
};

const REFLECTOR_SPECS = {
  "UKW-B": "YRUHQSLDPXNGOKMIEBFZCWVJAT",
  "UKW-C": "FVPJIAOYEDRZXWGCTKUQSBNMHL",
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

class Rotor {
  constructor(name, position = 0, ring = 0) {
    this.name = name;
    const spec = ROTOR_SPECS[name];
    this.fwd = [...spec.wiring].map(idxOf);
    this.bwd = new Array(26);
    this.fwd.forEach((out, i) => (this.bwd[out] = i));
    this.notch = idxOf(spec.notch);
    this.position = mod(position, 26);
    this.ring = mod(ring, 26);
  }
  atNotch() { return this.position === this.notch; }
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
  constructor(rotorNames = ["I", "II", "III"], reflectorName = "UKW-B", positions = [0, 0, 0], rings = [0, 0, 0], pairs = []) {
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
    if (mNotch) {
      L.step(); M.step(); R.step();
    } else if (rNotch) {
      M.step(); R.step();
    } else {
      R.step();
    }
  }

  encryptLetter(letter) {
    this.stepRotors();
    const [L, M, R] = this.rotors;
    const x = idxOf(letter);
    const pbIn = this.pb[x];
    const rFwd = R.forward(pbIn);
    const mFwd = M.forward(rFwd);
    const lFwd = L.forward(mFwd);
    const ref  = this.reflector[lFwd];
    const lBwd = L.backward(ref);
    const mBwd = M.backward(lBwd);
    const rBwd = R.backward(mBwd);
    const pbOut = this.pb[rBwd];

    return {
      input: letter,
      output: chOf(pbOut),
      steps: {
        pbIn: chOf(pbIn),
        rFwd: chOf(rFwd),
        mFwd: chOf(mFwd),
        lFwd: chOf(lFwd),
        ref:  chOf(ref),
        lBwd: chOf(lBwd),
        mBwd: chOf(mBwd),
        rBwd: chOf(rBwd),
      }
    };
  }

  processText(text) {
    let out = "";
    for (const ch of text.toUpperCase()) {
      if (ch >= "A" && ch <= "Z") out += this.encryptLetter(ch).output;
    }
    return out;
  }
}

// ============================================================================
// ÉTAT DE L'INTERFACE
// ============================================================================
let state = {
  rotorNames: ["I", "II", "III"],
  reflector: "UKW-B",
  positions: [0, 0, 0],
  rings: [0, 0, 0],
  pairs: [],
  selectedPbLetter: null,
  tapeIn: "",
  tapeOut: "",
};

let engine = new EnigmaEngine(state.rotorNames, state.reflector, state.positions, state.rings, state.pairs);

function rebuildEngine() {
  engine = new EnigmaEngine(state.rotorNames, state.reflector, state.positions, state.rings, state.pairs);
  renderRotorDisplays();
}

function renderRotorDisplays() {
  for (let i = 0; i < 3; i++) {
    state.positions[i] = engine.rotors[i].position;
    document.getElementById(`pos-display-${i}`).textContent = chOf(state.positions[i]);
  }
}

function groupByFive(str) {
  return str.replace(/(.{5})/g, "$1 ").trim() || "—";
}

function renderTape() {
  document.getElementById("tape-in").textContent = groupByFive(state.tapeIn);
  document.getElementById("tape-out").textContent = groupByFive(state.tapeOut);
}

// ============================================================================
// VISUALISEUR SVG DU CIRCUIT ÉLECTRIQUE
// ============================================================================
function renderCircuit(trace = null) {
  const svg = document.getElementById("circuit-svg");
  const blocks = [
    { x: 35,  label: state.reflector, color: "#f87171" },
    { x: 185, label: `Rotor ${state.rotorNames[0]} (G)`, color: "#60a5fa" },
    { x: 335, label: `Rotor ${state.rotorNames[1]} (M)`, color: "#60a5fa" },
    { x: 485, label: `Rotor ${state.rotorNames[2]} (D)`, color: "#60a5fa" },
    { x: 635, label: "Plugboard", color: "#34d399" },
    { x: 785, label: "Clavier / Lampe", color: "#f0b429" },
  ];

  let html = `
    <defs>
      <marker id="arrow-gold" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
        <path d="M0,0 L0,6 L7,3 z" fill="#f0b429" />
      </marker>
      <marker id="arrow-cyan" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
        <path d="M0,0 L0,6 L7,3 z" fill="#38bdf8" />
      </marker>
    </defs>
  `;

  blocks.forEach((b) => {
    html += `
      <rect x="${b.x}" y="22" width="125" height="176" rx="10" fill="#161b22" stroke="${b.color}" stroke-width="1.8" />
      <text x="${b.x + 62}" y="46" fill="#e6edf3" font-size="12" font-weight="700" text-anchor="middle">${b.label}</text>
    `;
  });

  if (trace) {
    const fwdVals = [trace.input, trace.steps.pbIn, trace.steps.rFwd, trace.steps.mFwd, trace.steps.lFwd];
    const bwdVals = [trace.steps.ref, trace.steps.lBwd, trace.steps.mBwd, trace.steps.rBwd, trace.output];

    // Flèches aller (droite -> gauche, y=92)
    for (let i = 5; i > 0; i--) {
      const x1 = blocks[i].x;
      const x2 = blocks[i - 1].x + 125;
      const val = fwdVals[5 - i];
      html += `
        <line x1="${x1}" y1="92" x2="${x2 + 5}" y2="92" stroke="#f0b429" stroke-width="3" marker-end="url(#arrow-gold)" />
        <text x="${(x1 + x2) / 2}" y="82" fill="#f0b429" font-size="13" font-weight="800" text-anchor="middle">${val}</text>
      `;
    }

    // Arc réflecteur
    html += `
      <path d="M 97 92 C 55 92, 55 152, 97 152" fill="none" stroke="#f87171" stroke-width="3" />
      <text x="97" y="126" fill="#f87171" font-size="13" font-weight="800" text-anchor="middle">${trace.steps.lFwd}→${trace.steps.ref}</text>
    `;

    // Flèches retour (gauche -> droite, y=152)
    for (let i = 0; i < 5; i++) {
      const x1 = blocks[i].x + 125;
      const x2 = blocks[i + 1].x;
      const val = bwdVals[i];
      html += `
        <line x1="${x1}" y1="152" x2="${x2 - 5}" y2="152" stroke="#38bdf8" stroke-width="3" marker-end="url(#arrow-cyan)" />
        <text x="${(x1 + x2) / 2}" y="172" fill="#38bdf8" font-size="13" font-weight="800" text-anchor="middle">${val}</text>
      `;
    }

    document.getElementById("trace-summary").textContent =
      `${trace.input} → [PB:${trace.steps.pbIn}] → [D:${trace.steps.rFwd}] → [M:${trace.steps.mFwd}] → [G:${trace.steps.lFwd}] → [UKW:${trace.steps.ref}] → [G⁻¹:${trace.steps.lBwd}] → [M⁻¹:${trace.steps.mBwd}] → [D⁻¹:${trace.steps.rBwd}] → ${trace.output}`;
  }

  svg.innerHTML = html;
}

// ============================================================================
// CLAVIER, LAMPBOARD & PLUGBOARD
// ============================================================================
function buildKeyboards() {
  const lampboard = document.getElementById("lampboard");
  const keyboard = document.getElementById("keyboard");
  KEYBOARD_ROWS.forEach((row) => {
    const lRow = document.createElement("div");
    lRow.className = "key-row";
    const kRow = document.createElement("div");
    kRow.className = "key-row";
    for (const ch of row) {
      const lamp = document.createElement("div");
      lamp.className = "lamp";
      lamp.id = `lamp-${ch}`;
      lamp.textContent = ch;
      lRow.appendChild(lamp);

      const key = document.createElement("button");
      key.className = "key";
      key.id = `key-${ch}`;
      key.textContent = ch;
      key.addEventListener("click", () => handleKeyPress(ch));
      kRow.appendChild(key);
    }
    lampboard.appendChild(lRow);
    keyboard.appendChild(kRow);
  });
}

let lampTimer = null;
function handleKeyPress(ch) {
  const trace = engine.encryptLetter(ch);
  renderRotorDisplays();
  state.tapeIn += ch;
  state.tapeOut += trace.output;
  renderTape();
  renderCircuit(trace);

  document.querySelectorAll(".lamp.lit").forEach((el) => el.classList.remove("lit"));
  document.querySelectorAll(".key.pressed").forEach((el) => el.classList.remove("pressed"));

  const keyEl = document.getElementById(`key-${ch}`);
  const lampEl = document.getElementById(`lamp-${trace.output}`);
  if (keyEl) keyEl.classList.add("pressed");
  if (lampEl) lampEl.classList.add("lit");

  clearTimeout(lampTimer);
  lampTimer = setTimeout(() => {
    if (keyEl) keyEl.classList.remove("pressed");
  }, 260);
}

function renderPlugboard() {
  const grid = document.getElementById("plugboard-grid");
  const list = document.getElementById("plugboard-pairs");
  grid.innerHTML = "";
  list.innerHTML = "";

  const colorMap = {};
  state.pairs.forEach(([a, b], idx) => {
    const col = PAIR_COLORS[idx % PAIR_COLORS.length];
    colorMap[a] = col;
    colorMap[b] = col;
    const chip = document.createElement("span");
    chip.className = "pair-chip";
    chip.style.background = col;
    chip.textContent = `${a} ↔ ${b}`;
    list.appendChild(chip);
  });

  for (const ch of ALPHABET) {
    const btn = document.createElement("button");
    btn.className = "pb-btn";
    btn.textContent = ch;
    if (colorMap[ch]) {
      btn.classList.add("paired");
      btn.style.background = colorMap[ch];
    }
    if (state.selectedPbLetter === ch) btn.classList.add("selected");
    btn.addEventListener("click", () => togglePlugLetter(ch));
    grid.appendChild(btn);
  }
}

function togglePlugLetter(ch) {
  const existingIdx = state.pairs.findIndex(([a, b]) => a === ch || b === ch);
  if (existingIdx !== -1) {
    state.pairs.splice(existingIdx, 1);
    state.selectedPbLetter = null;
  } else if (state.selectedPbLetter === null) {
    state.selectedPbLetter = ch;
  } else if (state.selectedPbLetter === ch) {
    state.selectedPbLetter = null;
  } else if (state.pairs.length < 13) {
    state.pairs.push([state.selectedPbLetter, ch]);
    state.selectedPbLetter = null;
  }
  engine.setPlugboard(state.pairs);
  renderPlugboard();
}

// ============================================================================
// LABO CRYPTANALYSE (REJEWSKI + CRIB)
// ============================================================================
function computeRejewskiCycles(rotorNames, reflector, positions, rings, pairs) {
  const perms = [{}, {}, {}];
  for (const ch of ALPHABET) {
    const m = new EnigmaEngine(rotorNames, reflector, positions, rings, pairs);
    const enc = m.processText(ch.repeat(6));
    perms[0][enc[0]] = enc[3];
    perms[1][enc[1]] = enc[4];
    perms[2][enc[2]] = enc[5];
  }
  const lengths = (perm) => {
    const visited = new Set();
    const res = [];
    for (const start of ALPHABET) {
      if (visited.has(start)) continue;
      let cur = start, len = 0;
      while (!visited.has(cur)) {
        visited.add(cur);
        cur = perm[cur];
        len++;
      }
      res.push(len);
    }
    return res.sort((a, b) => a - b);
  };
  return { AD: lengths(perms[0]), BE: lengths(perms[1]), CF: lengths(perms[2]) };
}

function runRejewskiDemo() {
  const posStr = state.positions.map(chOf).join("");
  const cWithout = computeRejewskiCycles(state.rotorNames, state.reflector, state.positions, state.rings, []);
  const cWith = computeRejewskiCycles(state.rotorNames, state.reflector, state.positions, state.rings, state.pairs);
  const same = JSON.stringify(cWithout) === JSON.stringify(cWith);

  document.getElementById("rejewski-output").textContent =
`Réglages testés : Rotors ${state.rotorNames.join("-")} | ${state.reflector} | Positions ${posStr} | ${state.pairs.length} câble(s) Plugboard

Sans Plugboard :
  AD : [${cWithout.AD.join(", ")}]
  BE : [${cWithout.BE.join(", ")}]
  CF : [${cWithout.CF.join(", ")}]

Avec votre Plugboard actuel :
  AD : [${cWith.AD.join(", ")}]
  BE : [${cWith.BE.join(", ")}]
  CF : [${cWith.CF.join(", ")}]

Verdict mathématique : ${same ? "IDENTIQUES ! Le Plugboard est totalement neutralisé." : "Différents"}`;
}

function runCribAttack() {
  const ct = document.getElementById("crib-cipher").value.toUpperCase().replace(/[^A-Z]/g, "");
  const cb = document.getElementById("crib-word").value.toUpperCase().replace(/[^A-Z]/g, "");
  const out = document.getElementById("crib-output");

  if (!ct || !cb || cb.length > ct.length) {
    out.textContent = "Veuillez saisir un message chiffré au moins aussi long que le mot probable (crib).";
    return;
  }

  const validOffsets = [];
  for (let off = 0; off <= ct.length - cb.length; off++) {
    let ok = true;
    for (let j = 0; j < cb.length; j++) {
      if (ct[off + j] === cb[j]) { ok = false; break; }
    }
    if (ok) validOffsets.push(off);
  }

  if (validOffsets.length === 0) {
    out.textContent = "Aucun alignement possible : le crib entre en collision (E(x) = x) partout !";
    return;
  }

  const t0 = performance.now();
  const maxEnd = Math.max(...validOffsets) + cb.length;
  const hits = [];
  const m = new EnigmaEngine(state.rotorNames, state.reflector, [0, 0, 0], state.rings, state.pairs);

  for (let p0 = 0; p0 < 26; p0++) {
    for (let p1 = 0; p1 < 26; p1++) {
      for (let p2 = 0; p2 < 26; p2++) {
        m.rotors[0].position = p0;
        m.rotors[1].position = p1;
        m.rotors[2].position = p2;
        const prefix = m.processText(ct.slice(0, maxEnd));
        for (const off of validOffsets) {
          if (prefix.slice(off, off + cb.length) === cb) {
            m.rotors[0].position = p0;
            m.rotors[1].position = p1;
            m.rotors[2].position = p2;
            const fullPlain = m.processText(ct);
            hits.push({ pos: chOf(p0) + chOf(p1) + chOf(p2), off, fullPlain });
          }
        }
      }
    }
  }

  const ms = (performance.now() - t0).toFixed(0);
  if (hits.length === 0) {
    out.textContent = `Balayage des 17 576 positions terminé en ${ms} ms (alignements valides : ${validOffsets.join(", ")}).
Aucune correspondance avec les rotors/plugboard actuellement configurés.`;
  } else {
    const lines = hits.map((h) => `✅ Positions : ${h.pos} (décalage ${h.off})
   Déchiffré : ${h.fullPlain}`);
    out.textContent = `Attaque réussie en ${ms} ms ! (${validOffsets.length} alignement(s) testé(s) sur 17 576 clés)

` + lines.join("\n\n");
  }
}

// ============================================================================
// INITIALISATION & ÉVÉNEMENTS
// ============================================================================
document.addEventListener("DOMContentLoaded", () => {
  // Remplir les sélecteurs de bagues A..Z
  for (let i = 0; i < 3; i++) {
    const sel = document.getElementById(`ring-${i}`);
    for (let k = 0; k < 26; k++) {
      const opt = document.createElement("option");
      opt.value = k;
      opt.textContent = `${chOf(k)} (${String(k + 1).padStart(2, "0")})`;
      sel.appendChild(opt);
    }
    sel.addEventListener("change", (e) => {
      state.rings[i] = parseInt(e.target.value, 10);
      rebuildEngine();
    });
    document.getElementById(`rotor-type-${i}`).addEventListener("change", (e) => {
      state.rotorNames[i] = e.target.value;
      rebuildEngine();
      renderCircuit();
    });
  }

  document.getElementById("reflector-select").addEventListener("change", (e) => {
    state.reflector = e.target.value;
    rebuildEngine();
    renderCircuit();
  });

  document.querySelectorAll(".step-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const slot = parseInt(btn.dataset.slot, 10);
      const dir = parseInt(btn.dataset.dir, 10);
      state.positions[slot] = mod(state.positions[slot] + dir, 26);
      rebuildEngine();
    });
  });

  document.getElementById("btn-reset-pos").addEventListener("click", () => {
    state.positions = [0, 0, 0];
    rebuildEngine();
    renderCircuit();
  });

  document.getElementById("btn-clear-tape").addEventListener("click", () => {
    state.tapeIn = "";
    state.tapeOut = "";
    renderTape();
  });

  document.getElementById("btn-batch-run").addEventListener("click", () => {
    const input = document.getElementById("batch-input").value.toUpperCase().replace(/[^A-Z]/g, "");
    for (const ch of input) handleKeyPress(ch);
    document.getElementById("batch-input").value = "";
  });

  document.getElementById("btn-pb-preset").addEventListener("click", () => {
    state.pairs = [["A","D"], ["F","T"], ["H","L"], ["J","K"], ["M","O"], ["Q","V"]];
    state.selectedPbLetter = null;
    engine.setPlugboard(state.pairs);
    renderPlugboard();
  });

  document.getElementById("btn-pb-clear").addEventListener("click", () => {
    state.pairs = [];
    state.selectedPbLetter = null;
    engine.setPlugboard(state.pairs);
    renderPlugboard();
  });

  // Onglets
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById(`tab-${tab.dataset.tab}`).classList.add("active");
    });
  });

  // Cryptanalyse
  document.getElementById("btn-run-rejewski").addEventListener("click", runRejewskiDemo);
  document.getElementById("btn-run-crib").addEventListener("click", runCribAttack);
  document.getElementById("btn-gen-challenge").addEventListener("click", () => {
    const randPos = [Math.floor(Math.random() * 26), Math.floor(Math.random() * 26), Math.floor(Math.random() * 26)];
    const m = new EnigmaEngine(state.rotorNames, state.reflector, randPos, state.rings, state.pairs);
    const plain = "WETTERBERICHTVOMNORMANDIE";
    document.getElementById("crib-cipher").value = m.processText(plain);
    document.getElementById("crib-word").value = "WETTERBERICHT";
    document.getElementById("crib-output").textContent =
      "Défi généré avec une position secrète aléatoire ! Cliquez sur « Lancer l'attaque » pour la casser.";
  });

  // Clavier physique (uniquement quand on n'écrit pas dans un champ texte)
  document.addEventListener("keydown", (e) => {
    if (document.activeElement.tagName === "INPUT" || document.activeElement.tagName === "TEXTAREA") return;
    const simulatorActive = document.getElementById("tab-simulator").classList.contains("active");
    if (!simulatorActive) return;
    const ch = e.key.toUpperCase();
    if (ch.length === 1 && ch >= "A" && ch <= "Z" && !e.ctrlKey && !e.metaKey && !e.altKey) {
      handleKeyPress(ch);
    }
  });

  buildKeyboards();
  renderPlugboard();
  renderRotorDisplays();
  renderCircuit();
});

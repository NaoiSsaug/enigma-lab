import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const KEYBOARD_ROWS = ["QWERTZUIO", "ASDFGHJK", "PYXCVBNML"];

const ROTOR_SPECS = {
  I:     { wiring: "EKMFLGDQVZNTOWYHXUSPAIBRCJ", notches: ["Q"] },
  II:    { wiring: "AJDKSIRUXBLHWTMCQGZNPYFVOE", notches: ["E"] },
  III:   { wiring: "BDFHJLCPRTXVZNYEIWGAKMUSQO", notches: ["V"] },
  IV:    { wiring: "ESOVPZJAYQUIRHXLNFTGKDCMWB", notches: ["J"] },
  V:     { wiring: "VZBRGITYUPSDNHLXAWMJQOFECK", notches: ["Z"] },
  VI:    { wiring: "JPGVOUMFYQBENHZRDKASXLICTW", notches: ["Z", "M"] },
  VII:   { wiring: "NZJHGRCXMYSWBOUFAIVLPEKQDT", notches: ["Z", "M"] },
  VIII:  { wiring: "FKQHTLXOCBJSPDZRAMEWNIUYGV", notches: ["Z", "M"] },
  Beta:  { wiring: "LEYJVCNIXWPBQMDRTAKZGFUHOS", notches: [] },
  Gamma: { wiring: "FSOKANUERHMBTIYCWLQPZXVGJD", notches: [] },
};

const PAIR_COLORS = [
  0xf0b429, 0x38bdf8, 0x34d399, 0xf472b6, 0xa78bfa,
  0xfb923c, 0x2dd4bf, 0xfacc15, 0x60a5fa, 0xf87171,
  0xa3e635, 0xc084fc, 0xe879f9
];

const mod = (n, m) => ((n % m) + m) % m;
const idxOf = (ch) => ch.charCodeAt(0) - 65;

// ============================================================================
// TEXTURES PROCÉDURALES (Bois chêne, anneau alphabet 26 lettres, touches/lampes)
// ============================================================================
function createWoodTexture() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#5c391e";
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin(y * 0.04) * 14 + Math.cos(y * 0.13) * 6;
    const tone = 68 + Math.floor(wave + (Math.random() * 14 - 7));
    ctx.fillStyle = `rgb(${tone + 26}, ${Math.floor(tone * 0.68)}, ${Math.floor(tone * 0.34)})`;
    ctx.fillRect(0, y, 512, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRotorRingTexture(notches = []) {
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 128;
  const ctx = c.getContext("2d");

  // Fond ivoire / laiton vieilli
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, "#8f7a56");
  grad.addColorStop(0.18, "#e9dfc5");
  grad.addColorStop(0.5, "#f7f0dc");
  grad.addColorStop(0.82, "#e9dfc5");
  grad.addColorStop(1, "#7c6848");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 128);

  const step = 1024 / 26;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (let i = 0; i < 26; i++) {
    const ch = ALPHABET[i];
    const x = (i + 0.5) * step;
    ctx.strokeStyle = "rgba(60,40,15,0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, 128);
    ctx.stroke();

    const isNotch = notches.includes(ch);
    if (isNotch) {
      ctx.fillStyle = "rgba(220, 38, 38, 0.25)";
      ctx.fillRect(i * step + 1, 6, step - 2, 116);
    }

    ctx.fillStyle = isNotch ? "#b91c1c" : "#18130d";
    ctx.font = "bold 56px 'Courier New', monospace";
    ctx.fillText(ch, x, 66);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createKeyCapTexture(letter, isLamp = false, lit = false) {
  const c = document.createElement("canvas");
  c.width = 128; c.height = 128;
  const ctx = c.getContext("2d");

  if (isLamp) {
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    if (lit) {
      g.addColorStop(0, "#fffef0");
      g.addColorStop(0.55, "#ffd452");
      g.addColorStop(1, "#d97706");
    } else {
      g.addColorStop(0, "#29231d");
      g.addColorStop(1, "#120f0c");
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = lit ? "#1a0e00" : "#7c6f5e";
  } else {
    ctx.fillStyle = "#191614";
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = "#b8afa0";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(64, 64, 56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#f5efe6";
  }

  ctx.font = "bold 66px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(letter, 64, 68);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================================
// CLASSE PRINCIPALE : ENIGMA 3D VIEWER
// ============================================================================
class Enigma3DViewer {
  constructor(container) {
    this.container = container;
    this.cutaway = true;
    this.autoRotate = false;
    this.signalSpeed = 1.0; // 1.0 = normal, 0.45 = ralenti pédagogique
    this.theme = "vintage";

    this.rotorMeshes = []; // { slotKey, group, coreGroup, ringMesh, x, name, targetCoreAngle, targetRingAngle, currentCoreAngle, currentRingAngle }
    this.keyMeshes = {};   // letter -> { cap, group, baseY, pos }
    this.lampMeshes = {};  // letter -> { cap, matOff, matOn, pos }
    this.pbSockets = {};   // letter -> THREE.Vector3 (world pos)
    this.currentLitLamp = null;

    this.activeSignalObjects = [];
    this.activePulses = []; // { curve, mesh, t, speed, phase, color }

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.pointerDownPos = { x: 0, y: 0 };

    this.rotorCenterY = 2.65;
    this.rotorCenterZ = -3.7;
    this.contactRadius = 1.18;
    this.rotorHalfW = 0.56;

    this._initScene();
    this._buildMachineChassis();
    this._buildLampboardAndKeyboard();
    this._buildPlugboardSockets();
    this._bindEvents();

    // Caméra par défaut : Vue écorché 3/4 façon maquette
    this.setCameraPreset("hero");
    this._animate();
  }

  _initScene() {
    const w = Math.max(300, this.container.clientWidth);
    const h = Math.max(320, this.container.clientHeight);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x13100d);
    this.scene.fog = new THREE.FogExp2(0x13100d, 0.016);

    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 120);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.container.innerHTML = "";
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 6.5;
    this.controls.maxDistance = 30;
    this.controls.maxPolarAngle = Math.PI * 0.49;

    // Éclairage studio chaleureux
    const hemi = new THREE.HemisphereLight(0xfff3dc, 0x2a1f16, 0.85);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffe9c4, 1.85);
    keyLight.position.set(10, 16, 12);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.85);
    rimLight.position.set(-12, 10, -10);
    this.scene.add(rimLight);

    // Lumière dynamique au-dessus de la lampe allumée
    this.lampGlowLight = new THREE.PointLight(0xffcc44, 0, 7.5, 2);
    this.lampGlowLight.position.set(0, 3.0, 0);
    this.scene.add(this.lampGlowLight);

    // Lumière subtile sur le bloc rotors
    this.rotorSpotLight = new THREE.PointLight(0xffb84d, 0.9, 10, 2);
    this.rotorSpotLight.position.set(0, 5.2, -3.5);
    this.scene.add(this.rotorSpotLight);

    // Groupes dynamiques
    this.rotorsGroup = new THREE.Group();
    this.scene.add(this.rotorsGroup);

    this.cablesGroup = new THREE.Group();
    this.scene.add(this.cablesGroup);

    this.signalGroup = new THREE.Group();
    this.scene.add(this.signalGroup);
  }

  _buildMachineChassis() {
    const woodTex = createWoodTexture();
    const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.62, metalness: 0.08 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1b1917, roughness: 0.48, metalness: 0.55 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a441, roughness: 0.3, metalness: 0.85 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.28, metalness: 0.88 });

    // Sol discret sous la boîte
    const desk = new THREE.Mesh(
      new THREE.PlaneGeometry(70, 70),
      new THREE.MeshStandardMaterial({ color: 0x110e0b, roughness: 0.9, metalness: 0.05 })
    );
    desk.rotation.x = -Math.PI / 2;
    desk.position.y = -0.05;
    desk.receiveShadow = true;
    this.scene.add(desk);

    // Base en bois de chêne (14.6 x 15.6)
    const base = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.5, 15.6), woodMat);
    base.position.set(0, 0.25, 0.3);
    base.receiveShadow = true;
    this.scene.add(base);

    // Parois bois (gauche, droite, arrière)
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.6, 15.6), woodMat);
    leftWall.position.set(-7.05, 2.05, 0.3);
    leftWall.castShadow = true;
    this.scene.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.6, 15.6), woodMat);
    rightWall.position.set(7.05, 2.05, 0.3);
    rightWall.castShadow = true;
    this.scene.add(rightWall);

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(14.6, 3.6, 0.55), woodMat);
    backWall.position.set(0, 2.05, -7.25);
    backWall.castShadow = true;
    this.scene.add(backWall);

    // Couvercle ouvert incliné vers l'arrière
    const lidGroup = new THREE.Group();
    lidGroup.position.set(0, 3.85, -7.35);
    lidGroup.rotation.x = -Math.PI * 0.62;
    const lidPanel = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.45, 13.5), woodMat);
    lidPanel.position.set(0, 0.22, 6.75);
    lidGroup.add(lidPanel);
    const lidRimL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.3, 13.5), woodMat);
    lidRimL.position.set(-7.05, 0.65, 6.75);
    lidGroup.add(lidRimL);
    const lidRimR = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.3, 13.5), woodMat);
    lidRimR.position.set(7.05, 0.65, 6.75);
    lidGroup.add(lidRimR);
    this.scene.add(lidGroup);

    // Charnières en laiton
    [-4.5, 4.5].forEach((hx) => {
      const hinge = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 0.35), brassMat);
      hinge.position.set(hx, 3.85, -7.2);
      this.scene.add(hinge);
    });

    // Plaque supérieure métallique (devient translucide en mode Écorché 3D !)
    this.topDeckMat = new THREE.MeshPhysicalMaterial({
      color: 0x1d1b18,
      roughness: 0.4,
      metalness: 0.5,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    const topDeck = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.16, 10.2), this.topDeckMat);
    topDeck.position.set(0, 1.82, 2.1);
    this.scene.add(topDeck);

    // Panneau avant du Steckerbrett (vertical)
    const pbFront = new THREE.Mesh(new THREE.BoxGeometry(13.5, 1.8, 0.25), darkMetalMat);
    pbFront.position.set(0, 1.15, 7.25);
    this.scene.add(pbFront);

    // Berceau arrière des rotors + axe métallique central
    const rotorBay = new THREE.Mesh(new THREE.BoxGeometry(13.5, 1.1, 4.8), darkMetalMat);
    rotorBay.position.set(0, 0.95, this.rotorCenterZ);
    this.scene.add(rotorBay);

    const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 12.6, 20), steelMat);
    spindle.rotation.z = Math.PI / 2;
    spindle.position.set(0, this.rotorCenterY, this.rotorCenterZ);
    this.scene.add(spindle);

    // Compartiment pile 4.5V (à droite des rotors, détail authentique)
    const batteryBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 1.8, 3.4),
      new THREE.MeshStandardMaterial({ color: 0x9c5520, roughness: 0.5, metalness: 0.2 })
    );
    batteryBox.position.set(5.85, 2.0, -3.5);
    this.scene.add(batteryBox);

    // Capot des rotors (visible uniquement quand mode Écorché = OFF)
    this.rotorHoodMat = new THREE.MeshPhysicalMaterial({
      color: 0x201e1c,
      roughness: 0.45,
      metalness: 0.6,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
    });
    const rotorHood = new THREE.Mesh(new THREE.BoxGeometry(10.6, 2.2, 4.4), this.rotorHoodMat);
    rotorHood.position.set(-0.6, 3.35, this.rotorCenterZ);
    this.scene.add(rotorHood);

    // Vis laiton décoratives
    [[-6.4, 7.0], [6.4, 7.0], [-6.4, -6.5], [6.4, -6.5]].forEach(([sx, sz]) => {
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 12), brassMat);
      screw.position.set(sx, 1.95, sz);
      this.scene.add(screw);
    });
  }

  _buildLampboardAndKeyboard() {
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xc2b8a8, roughness: 0.28, metalness: 0.85 });
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x8e959c, roughness: 0.35, metalness: 0.8 });

    // 1. Lampboard (milieu)
    const lampZRows = [-0.85, 0.15, 1.15];
    KEYBOARD_ROWS.forEach((row, rIdx) => {
      const count = row.length;
      for (let i = 0; i < count; i++) {
        const ch = row[i];
        const x = (i - (count - 1) / 2) * 1.28;
        const z = lampZRows[rIdx];
        const y = 1.95;

        const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.12, 20), rimMat);
        ring.position.set(x, y, z);
        this.scene.add(ring);

        const texOff = createKeyCapTexture(ch, true, false);
        const texOn = createKeyCapTexture(ch, true, true);
        const matOff = new THREE.MeshStandardMaterial({ map: texOff, roughness: 0.25, metalness: 0.1 });
        const matOn = new THREE.MeshStandardMaterial({
          map: texOn,
          emissive: new THREE.Color(0xffb830),
          emissiveMap: texOn,
          emissiveIntensity: 2.2,
          roughness: 0.15,
        });

        const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.16, 20), matOff);
        bulb.position.set(x, y + 0.04, z);
        this.scene.add(bulb);

        this.lampMeshes[ch] = {
          bulb,
          matOff,
          matOn,
          pos: new THREE.Vector3(x, y + 0.12, z),
        };
      }
    });

    // 2. Clavier mécanique cliquable (avant)
    const keyZRows = [2.95, 4.1, 5.25];
    KEYBOARD_ROWS.forEach((row, rIdx) => {
      const count = row.length;
      for (let i = 0; i < count; i++) {
        const ch = row[i];
        const x = (i - (count - 1) / 2) * 1.32;
        const z = keyZRows[rIdx];
        const baseY = 2.38;

        const grp = new THREE.Group();
        grp.position.set(x, baseY, z);

        // Tige de piston visible en vue écorché
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.35, 10), stemMat);
        stem.position.y = -0.7;
        grp.add(stem);

        // Cerclage chromé
        const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.49, 0.18, 22), rimMat);
        grp.add(bezel);

        // Capuchon avec lettre
        const capTex = createKeyCapTexture(ch, false, false);
        const capMat = new THREE.MeshStandardMaterial({ map: capTex, roughness: 0.35, metalness: 0.15 });
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.21, 22), capMat);
        cap.position.y = 0.02;
        cap.userData.enigmaKey = ch;
        grp.add(cap);

        this.scene.add(grp);
        this.keyMeshes[ch] = {
          group: grp,
          cap,
          baseY,
          targetY: baseY,
          pos: new THREE.Vector3(x, baseY - 0.5, z),
        };
      }
    });
  }

  _buildPlugboardSockets() {
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a74a, roughness: 0.3, metalness: 0.85 });
    const rowY = [1.55, 0.92];
    const half1 = ALPHABET.slice(0, 13);
    const half2 = ALPHABET.slice(13);

    [half1, half2].forEach((row, rIdx) => {
      for (let i = 0; i < row.length; i++) {
        const ch = row[i];
        const x = (i - 6) * 0.96;
        const y = rowY[rIdx];
        const z = 7.42;

        const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 12), brassMat);
        socket.rotation.x = Math.PI / 2;
        socket.position.set(x, y, z);
        this.scene.add(socket);

        this.pbSockets[ch] = new THREE.Vector3(x, y, z + 0.12);
      }
    });
  }

  // Coordonnée monde d'un contact (0..25) sur un plan X donné autour de l'axe des rotors
  _contactWorldPos(x, contactIdx, radius = this.contactRadius) {
    const angle = (contactIdx / 26) * Math.PI * 2;
    return new THREE.Vector3(
      x,
      this.rotorCenterY + radius * Math.cos(angle),
      this.rotorCenterZ + radius * Math.sin(angle)
    );
  }

  // Construit les 3 (ou 4) rotors + réflecteur + ETW
  syncConfig(cfg) {
    // Nettoyer anciens rotors si modèle ou types changent
    const signature = `${cfg.model}|${cfg.greekRotor}|${cfg.rotorNames.join(",")}|${cfg.reflector}`;
    const needRebuild = this._lastSignature !== signature;
    this._lastSignature = signature;

    if (needRebuild) {
      while (this.rotorsGroup.children.length > 0) {
        this.rotorsGroup.remove(this.rotorsGroup.children[0]);
      }
      this.rotorMeshes = [];
      this._buildRotorStack(cfg);
    }

    // Met à jour les angles cibles des rotors (rotation douce dans _animate)
    const isM4 = cfg.model === "M4";
    this.rotorMeshes.forEach((rm) => {
      if (rm.slotKey === "greek" && isM4) {
        const shift = mod(cfg.greekPosition - cfg.greekRing, 26);
        rm.targetCoreAngle = -(shift / 26) * Math.PI * 2;
        rm.targetRingAngle = -(cfg.greekPosition / 26) * Math.PI * 2;
      } else if (typeof rm.slotKey === "number") {
        const i = rm.slotKey;
        const shift = mod(cfg.positions[i] - cfg.rings[i], 26);
        rm.targetCoreAngle = -(shift / 26) * Math.PI * 2;
        rm.targetRingAngle = -(cfg.positions[i] / 26) * Math.PI * 2;
      }
    });

    // Met à jour les câbles 3D du Steckerbrett
    this._rebuildPlugboardCables(cfg.pairs || []);
  }

  _buildRotorStack(cfg) {
    const isM4 = cfg.model === "M4";
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc99a3e, roughness: 0.3, metalness: 0.85 });
    const copperWireMat = new THREE.MeshStandardMaterial({
      color: 0xb86b35,
      roughness: 0.35,
      metalness: 0.75,
      transparent: true,
      opacity: 0.45,
    });
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: 0x3b2c1d,
      roughness: 0.25,
      metalness: 0.1,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });

    // Positions X le long de l'axe
    this.xLayout = isM4
      ? { ukw: -4.45, greek: -2.85, 0: -1.15, 1: 0.65, 2: 2.45, etw: 4.15 }
      : { ukw: -3.9,  0: -1.65, 1: 0.45, 2: 2.55, etw: 4.35 };

    // 1. Réflecteur UKW (gauche)
    const ukwGroup = new THREE.Group();
    ukwGroup.position.set(this.xLayout.ukw, this.rotorCenterY, this.rotorCenterZ);
    const ukwCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(1.58, 1.58, 0.85, 32),
      new THREE.MeshStandardMaterial({ color: 0x4b443e, roughness: 0.4, metalness: 0.72, transparent: true, opacity: 0.55 })
    );
    ukwCyl.rotation.z = Math.PI / 2;
    ukwGroup.add(ukwCyl);
    // 26 broches de contact côté droit du réflecteur
    for (let k = 0; k < 26; k++) {
      const a = (k / 26) * Math.PI * 2;
      const pin = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), brassMat);
      pin.position.set(0.45, this.contactRadius * Math.cos(a), this.contactRadius * Math.sin(a));
      ukwGroup.add(pin);
    }
    this.rotorsGroup.add(ukwGroup);

    // 2. Roue d'entrée ETW (droite, fixe)
    const etwCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.55, 0.45, 32),
      new THREE.MeshStandardMaterial({ color: 0x302b27, roughness: 0.45, metalness: 0.7 })
    );
    etwCyl.rotation.z = Math.PI / 2;
    etwCyl.position.set(this.xLayout.etw, this.rotorCenterY, this.rotorCenterZ);
    this.rotorsGroup.add(etwCyl);

    // 3. Les rotors (3 ou 4)
    const slotsToBuild = isM4
      ? [
          { slotKey: "greek", name: cfg.greekRotor, pos: cfg.greekPosition, ring: cfg.greekRing, halfW: 0.42 },
          { slotKey: 0, name: cfg.rotorNames[0], pos: cfg.positions[0], ring: cfg.rings[0], halfW: 0.52 },
          { slotKey: 1, name: cfg.rotorNames[1], pos: cfg.positions[1], ring: cfg.rings[1], halfW: 0.52 },
          { slotKey: 2, name: cfg.rotorNames[2], pos: cfg.positions[2], ring: cfg.rings[2], halfW: 0.52 },
        ]
      : [
          { slotKey: 0, name: cfg.rotorNames[0], pos: cfg.positions[0], ring: cfg.rings[0], halfW: 0.58 },
          { slotKey: 1, name: cfg.rotorNames[1], pos: cfg.positions[1], ring: cfg.rings[1], halfW: 0.58 },
          { slotKey: 2, name: cfg.rotorNames[2], pos: cfg.positions[2], ring: cfg.rings[2], halfW: 0.58 },
        ];

    slotsToBuild.forEach((s) => {
      const x = this.xLayout[s.slotKey];
      const spec = ROTOR_SPECS[s.name];
      const group = new THREE.Group();
      group.position.set(x, this.rotorCenterY, this.rotorCenterZ);

      // Cœur câblé qui tourne de -(position - ring)
      const coreGroup = new THREE.Group();
      const coreCyl = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, s.halfW * 2, 32), coreMat);
      coreCyl.rotation.z = Math.PI / 2;
      coreGroup.add(coreCyl);

      // 26 broches de chaque côté + les 26 vrais fils internes en cuivre !
      const fwd = [...spec.wiring].map(idxOf);
      for (let e = 0; e < 26; e++) {
        const w = fwd[e];
        const aIn = (e / 26) * Math.PI * 2;
        const aOut = (w / 26) * Math.PI * 2;

        const pIn = new THREE.Vector3(s.halfW, this.contactRadius * Math.cos(aIn), this.contactRadius * Math.sin(aIn));
        const pOut = new THREE.Vector3(-s.halfW, this.contactRadius * Math.cos(aOut), this.contactRadius * Math.sin(aOut));

        // Broches laiton
        const pinIn = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), brassMat);
        pinIn.position.copy(pIn);
        coreGroup.add(pinIn);

        const pinOut = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), brassMat);
        pinOut.position.copy(pOut);
        coreGroup.add(pinOut);

        // Fil interne en cuivre courbé vers le centre
        const midAngle = (aIn + aOut) * 0.5;
        const midR = 0.42 + ((e % 5) * 0.13);
        const pMid = new THREE.Vector3(0, midR * Math.cos(midAngle), midR * Math.sin(midAngle));
        const curve = new THREE.CatmullRomCurve3([pIn, pMid, pOut]);
        const wireGeo = new THREE.TubeGeometry(curve, 12, 0.016, 4, false);
        coreGroup.add(new THREE.Mesh(wireGeo, copperWireMat));
      }
      group.add(coreGroup);

      // Bague extérieure avec les 26 lettres A..Z (tourne de -position)
      const ringTex = createRotorRingTexture(spec.notches);
      const ringMat = new THREE.MeshStandardMaterial({ map: ringTex, roughness: 0.45, metalness: 0.15 });
      const ringGeo = new THREE.CylinderGeometry(1.66, 1.66, 0.34, 48, 1, true);
      // Oriente le cylindre le long de X et aligne le texte de façon lisible face à l'utilisateur
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.z = Math.PI / 2;
      const ringPivot = new THREE.Group();
      ringPivot.position.x = s.halfW * 0.62;
      ringPivot.add(ringMesh);
      group.add(ringPivot);

      // Molette crantée métallique
      const gear = new THREE.Mesh(
        new THREE.CylinderGeometry(1.74, 1.74, 0.14, 26),
        new THREE.MeshStandardMaterial({ color: 0x3b3530, roughness: 0.4, metalness: 0.8 })
      );
      gear.rotation.z = Math.PI / 2;
      gear.position.x = -s.halfW * 0.72;
      group.add(gear);

      const initShift = mod(s.pos - s.ring, 26);
      const cAng = -(initShift / 26) * Math.PI * 2;
      const rAng = -(s.pos / 26) * Math.PI * 2;
      coreGroup.rotation.x = cAng;
      ringPivot.rotation.x = rAng;

      this.rotorsGroup.add(group);
      this.rotorMeshes.push({
        slotKey: s.slotKey,
        name: s.name,
        x,
        halfW: s.halfW,
        group,
        coreGroup,
        ringPivot,
        currentCoreAngle: cAng,
        targetCoreAngle: cAng,
        currentRingAngle: rAng,
        targetRingAngle: rAng,
      });
    });
  }

  _rebuildPlugboardCables(pairs) {
    while (this.cablesGroup.children.length > 0) {
      this.cablesGroup.remove(this.cablesGroup.children[0]);
    }

    pairs.forEach(([a, b], idx) => {
      const pA = this.pbSockets[a];
      const pB = this.pbSockets[b];
      if (!pA || !pB) return;

      const dist = pA.distanceTo(pB);
      const mid = new THREE.Vector3(
        (pA.x + pB.x) / 2,
        Math.min(pA.y, pB.y) - (0.35 + dist * 0.12),
        7.85 + (idx % 4) * 0.18
      );
      const curve = new THREE.CatmullRomCurve3([
        pA.clone(),
        pA.clone().add(new THREE.Vector3(0, 0, 0.4)),
        mid,
        pB.clone().add(new THREE.Vector3(0, 0, 0.4)),
        pB.clone(),
      ]);
      const col = PAIR_COLORS[idx % PAIR_COLORS.length];
      const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.4, metalness: 0.25 });
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.065, 8, false), mat);
      this.cablesGroup.add(tube);

      // Fiches cylindriques
      [pA, pB].forEach((pt) => {
        const plug = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.35, 10), mat);
        plug.rotation.x = Math.PI / 2;
        plug.position.set(pt.x, pt.y, pt.z + 0.12);
        this.cablesGroup.add(plug);
      });
    });
  }

  // ============================================================================
  // ANIMATION DU TRAJET ÉLECTRIQUE 3D (ALLER OR -> RÉFLECTEUR ROUGE -> RETOUR CYAN)
  // ============================================================================
  animateSignal(trace, cfg) {
    this.syncConfig(cfg);

    // 1. Enfoncer la touche 3D et allumer la lampe 3D
    const kObj = this.keyMeshes[trace.input];
    if (kObj) {
      kObj.group.position.y = kObj.baseY - 0.32;
      kObj.targetY = kObj.baseY;
    }

    if (this.currentLitLamp && this.lampMeshes[this.currentLitLamp]) {
      const prev = this.lampMeshes[this.currentLitLamp];
      prev.bulb.material = prev.matOff;
    }
    const lObj = this.lampMeshes[trace.output];
    if (lObj) {
      lObj.bulb.material = lObj.matOn;
      this.currentLitLamp = trace.output;
      this.lampGlowLight.position.set(lObj.pos.x, lObj.pos.y + 0.7, lObj.pos.z);
      this.lampGlowLight.intensity = 4.2;
    }

    // 2. Nettoyer l'ancien trajet lumineux
    while (this.signalGroup.children.length > 0) {
      const obj = this.signalGroup.children[0];
      if (obj.geometry) obj.geometry.dispose();
      this.signalGroup.remove(obj);
    }
    this.activePulses = [];

    const isM4 = cfg.model === "M4";
    const xL = this.xLayout;
    const hw = isM4 ? 0.52 : 0.58;
    const hwG = 0.42;

    const addGlowPath = (points, colorHex, radius = 0.048, delayPhase = 0) => {
      const curve = new THREE.CatmullRomCurve3(points);
      const geo = new THREE.TubeGeometry(curve, 36, radius, 8, false);
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.92,
      });
      this.signalGroup.add(new THREE.Mesh(geo, mat));

      // Halo externe translucide
      const haloGeo = new THREE.TubeGeometry(curve, 36, radius * 2.1, 8, false);
      const haloMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      });
      this.signalGroup.add(new THREE.Mesh(haloGeo, haloMat));

      // Étincelle animée qui parcourt la courbe
      const spark = new THREE.Mesh(
        new THREE.SphereGeometry(radius * 2.4, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      this.signalGroup.add(spark);
      this.activePulses.push({ curve, mesh: spark, t: -delayPhase, speed: 0.85 * this.signalSpeed });
    };

    // --- PHASE 1 : ALLER (OR / AMBRE 0xffb830) ---
    const fwdPoints = [];
    if (kObj) fwdPoints.push(kObj.pos.clone());
    const pbInSocket = this.pbSockets[trace.input];
    const pbOutSocket = this.pbSockets[trace.steps.pbIn];
    if (pbInSocket) fwdPoints.push(new THREE.Vector3(pbInSocket.x, 1.35, 6.8));
    if (trace.input !== trace.steps.pbIn && pbOutSocket) {
      fwdPoints.push(pbInSocket.clone().add(new THREE.Vector3(0, 0, 0.35)));
      fwdPoints.push(pbOutSocket.clone().add(new THREE.Vector3(0, 0, 0.35)));
    }

    const idxPbIn = idxOf(trace.steps.pbIn);
    const idxRFwd = idxOf(trace.steps.rFwd);
    const idxMFwd = idxOf(trace.steps.mFwd);
    const idxLFwd = idxOf(trace.steps.lFwd);
    const idxGFwd = isM4 ? idxOf(trace.steps.gFwd) : idxLFwd;
    const idxRef  = idxOf(trace.steps.ref);

    // Entrée côté droit ETW -> Rotor Droit -> Rotor Milieu -> Rotor Gauche (-> 4e Rotor)
    fwdPoints.push(new THREE.Vector3(xL.etw + 0.6, 1.5, 2.2));
    fwdPoints.push(this._contactWorldPos(xL.etw, idxPbIn));
    fwdPoints.push(this._contactWorldPos(xL[2] + hw, idxPbIn));
    fwdPoints.push(this._contactWorldPos(xL[2], (idxPbIn + idxRFwd) * 0.5, 0.55));
    fwdPoints.push(this._contactWorldPos(xL[2] - hw, idxRFwd));
    fwdPoints.push(this._contactWorldPos(xL[1] + hw, idxRFwd));
    fwdPoints.push(this._contactWorldPos(xL[1], (idxRFwd + idxMFwd) * 0.5, 0.62));
    fwdPoints.push(this._contactWorldPos(xL[1] - hw, idxMFwd));
    fwdPoints.push(this._contactWorldPos(xL[0] + hw, idxMFwd));
    fwdPoints.push(this._contactWorldPos(xL[0], (idxMFwd + idxLFwd) * 0.5, 0.58));
    fwdPoints.push(this._contactWorldPos(xL[0] - hw, idxLFwd));
    if (isM4) {
      fwdPoints.push(this._contactWorldPos(xL.greek + hwG, idxLFwd));
      fwdPoints.push(this._contactWorldPos(xL.greek, (idxLFwd + idxGFwd) * 0.5, 0.65));
      fwdPoints.push(this._contactWorldPos(xL.greek - hwG, idxGFwd));
    }
    fwdPoints.push(this._contactWorldPos(xL.ukw + 0.45, idxGFwd));
    addGlowPath(fwdPoints, 0xffb830, 0.052, 0.0);

    // --- PHASE 2 : BOUCLE DANS LE RÉFLECTEUR UKW (ROUGE VIF 0xff4d4d) ---
    const refP1 = this._contactWorldPos(xL.ukw + 0.45, idxGFwd);
    const refMid = new THREE.Vector3(xL.ukw - 0.55, this.rotorCenterY, this.rotorCenterZ);
    const refP2 = this._contactWorldPos(xL.ukw + 0.45, idxRef);
    addGlowPath([refP1, refMid, refP2], 0xff4d4d, 0.06, 0.5);

    // --- PHASE 3 : RETOUR (CYAN ÉLECTRIQUE 0x38bdf8) ---
    const idxGBwd = isM4 ? idxOf(trace.steps.gBwd) : idxRef;
    const idxLBwd = idxOf(trace.steps.lBwd);
    const idxMBwd = idxOf(trace.steps.mBwd);
    const idxRBwd = idxOf(trace.steps.rBwd);

    const bwdPoints = [this._contactWorldPos(xL.ukw + 0.45, idxRef)];
    if (isM4) {
      bwdPoints.push(this._contactWorldPos(xL.greek - hwG, idxRef));
      bwdPoints.push(this._contactWorldPos(xL.greek, (idxRef + idxGBwd) * 0.5, 0.8));
      bwdPoints.push(this._contactWorldPos(xL.greek + hwG, idxGBwd));
    }
    bwdPoints.push(this._contactWorldPos(xL[0] - hw, idxGBwd));
    bwdPoints.push(this._contactWorldPos(xL[0], (idxGBwd + idxLBwd) * 0.5, 0.78));
    bwdPoints.push(this._contactWorldPos(xL[0] + hw, idxLBwd));
    bwdPoints.push(this._contactWorldPos(xL[1] - hw, idxLBwd));
    bwdPoints.push(this._contactWorldPos(xL[1], (idxLBwd + idxMBwd) * 0.5, 0.82));
    bwdPoints.push(this._contactWorldPos(xL[1] + hw, idxMBwd));
    bwdPoints.push(this._contactWorldPos(xL[2] - hw, idxMBwd));
    bwdPoints.push(this._contactWorldPos(xL[2], (idxMBwd + idxRBwd) * 0.5, 0.76));
    bwdPoints.push(this._contactWorldPos(xL[2] + hw, idxRBwd));
    bwdPoints.push(this._contactWorldPos(xL.etw, idxRBwd));

    // Retour vers le Steckerbrett si branché, puis jusqu'à la lampe allumée
    bwdPoints.push(new THREE.Vector3(xL.etw + 0.9, 1.9, -0.5));
    if (trace.steps.rBwd !== trace.output) {
      const sIn = this.pbSockets[trace.steps.rBwd];
      const sOut = this.pbSockets[trace.output];
      if (sIn && sOut) {
        bwdPoints.push(sIn.clone().add(new THREE.Vector3(0, 0.25, 0.35)));
        bwdPoints.push(sOut.clone().add(new THREE.Vector3(0, 0.25, 0.35)));
      }
    }
    if (lObj) {
      bwdPoints.push(new THREE.Vector3(lObj.pos.x, lObj.pos.y + 0.35, lObj.pos.z));
      bwdPoints.push(lObj.pos.clone());
    }
    addGlowPath(bwdPoints, 0x38bdf8, 0.052, 0.75);
  }

  // ============================================================================
  // CAMÉRA, ÉCORCHÉ, THÈME & INTERACTION SOURIS (CLIC SUR TOUCHES 3D)
  // ============================================================================
  setCameraPreset(preset) {
    const targets = {
      hero:    { pos: [10.5, 11.2, 12.2], target: [0.0, 1.8, 0.2] },
      rotors:  { pos: [0.2, 5.8, 2.4],    target: [-0.2, 2.6, -3.7] },
      top:     { pos: [0.0, 17.5, 4.2],   target: [0.0, 1.5, 0.4] },
      stecker: { pos: [0.0, 3.2, 14.8],   target: [0.0, 1.3, 6.2] },
    };
    const t = targets[preset] || targets.hero;
    this.camera.position.set(...t.pos);
    this.controls.target.set(...t.target);
    this.controls.update();
  }

  setCutaway(enabled) {
    this.cutaway = enabled;
    this.topDeckMat.opacity = enabled ? 0.30 : 0.96;
    this.topDeckMat.depthWrite = !enabled;
    this.rotorHoodMat.opacity = enabled ? 0.10 : 0.92;
    this.rotorHoodMat.depthWrite = !enabled;
  }

  setAutoRotate(enabled) {
    this.autoRotate = enabled;
    this.controls.autoRotate = enabled;
    this.controls.autoRotateSpeed = 1.1;
  }

  setSlowMotion(slow) {
    this.signalSpeed = slow ? 0.38 : 1.0;
  }

  setTheme(theme) {
    this.theme = theme;
    const bg = theme === "cyber" ? 0x090e18 : 0x13100d;
    this.scene.background.setHex(bg);
    this.scene.fog.color.setHex(bg);
  }

  resize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w > 0 && h > 0) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    }
  }

  _bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener("pointerdown", (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    });
    dom.addEventListener("pointerup", (e) => {
      const moved = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (moved > 6) return; // C'était une rotation caméra, pas un clic sur une touche

      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);

      const caps = Object.values(this.keyMeshes).map((k) => k.cap);
      const hits = this.raycaster.intersectObjects(caps, false);
      if (hits.length > 0) {
        const ch = hits[0].object.userData.enigmaKey;
        if (ch && typeof window.onEnigma3DKeyClick === "function") {
          window.onEnigma3DKeyClick(ch);
        }
      }
    });

    window.addEventListener("resize", () => this.resize());
  }

  _lerpAngle(cur, target, alpha) {
    let diff = target - cur;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return cur + diff * alpha;
  }

  _animate() {
    requestAnimationFrame(() => this._animate());

    // Rotation fluide des rotors 3D
    for (const rm of this.rotorMeshes) {
      rm.currentCoreAngle = this._lerpAngle(rm.currentCoreAngle, rm.targetCoreAngle, 0.16);
      rm.currentRingAngle = this._lerpAngle(rm.currentRingAngle, rm.targetRingAngle, 0.16);
      rm.coreGroup.rotation.x = rm.currentCoreAngle;
      rm.ringPivot.rotation.x = rm.currentRingAngle;
    }

    // Remontée élastique des touches 3D
    for (const k of Object.values(this.keyMeshes)) {
      if (Math.abs(k.group.position.y - k.targetY) > 0.002) {
        k.group.position.y += (k.targetY - k.group.position.y) * 0.18;
      }
    }

    // Animation continue des étincelles électriques le long du trajet or / rouge / cyan
    const dt = 0.016;
    for (const p of this.activePulses) {
      p.t += dt * p.speed;
      if (p.t > 1.2) p.t = -0.25;
      if (p.t >= 0 && p.t <= 1) {
        p.mesh.visible = true;
        p.curve.getPointAt(p.t, p.mesh.position);
      } else {
        p.mesh.visible = false;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

// Initialisation automatique dès que le conteneur 3D est prêt
function mount3D() {
  const container = document.getElementById("enigma-3d-canvas");
  if (!container) return;
  try {
    const viewer = new Enigma3DViewer(container);
    window.Enigma3D = viewer;
    if (typeof window.onEnigma3DReady === "function") {
      window.onEnigma3DReady(viewer);
    }
  } catch (err) {
    container.innerHTML = `<div class="webgl-fallback">Vue 3D indisponible sur ce navigateur (${err.message}). Tous les contrôles 2D ci-dessous restent 100 % fonctionnels.</div>`;
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mount3D);
} else {
  mount3D();
}

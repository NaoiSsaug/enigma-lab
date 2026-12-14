import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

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
// TEXTURES PROCÉDURALES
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
    ctx.strokeStyle = "rgba(60,40,15,0.38)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, 128);
    ctx.stroke();

    const isNotch = notches.includes(ch);
    if (isNotch) {
      ctx.fillStyle = "rgba(220, 38, 38, 0.28)";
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
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.45, "#ffe066");
      g.addColorStop(1, "#e67e00");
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
    ctx.strokeStyle = "#c8bfb0";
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

function createSocketLabelTexture(letter) {
  const c = document.createElement("canvas");
  c.width = 64; c.height = 64;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 64, 64);
  ctx.fillStyle = "#f0d499";
  ctx.font = "bold 40px 'Courier New', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(letter, 32, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================================
// MOTEUR 3D ENIGMA V4
// ============================================================================
class Enigma3DViewer {
  constructor(container) {
    this.container = container;
    this.cutaway = true;
    this.autoRotate = false;
    this.bloomEnabled = true;
    this.signalSpeed = 1.0;
    this.explodeAmount = 0.0; // 0.0 -> 1.0
    this.lidOpen = true;
    this.theme = "vintage";

    this.rotorMeshes = [];
    this.ukwGroup = null;
    this.etwMesh = null;
    this.keyMeshes = {};
    this.lampMeshes = {};
    this.pbSockets = {};
    this.pbSocketMeshes = {};
    this.pawlGroups = []; // 3 cliquets mécaniques (G, M, D)
    this.steppingBar = null;
    this.steppingBarTargetY = 0.92;

    this.currentLitLamp = null;
    this.hoveredObj = null;
    this.hoveredOrigEmissive = null;

    this.lastTrace = null;
    this.lastCfg = null;
    this.stepFilterIdx = null; // null = tout le circuit, entier = mode pas-à-pas figé
    this.activePulses = [];

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.pointerDownPos = { x: 0, y: 0 };

    this.rotorCenterY = 2.7;
    this.rotorCenterZ = -3.7;
    this.contactRadius = 1.18;

    // Matériaux partagés pour l'illumination réelle des fils de cuivre internes
    this.matCopperBase = new THREE.MeshStandardMaterial({
      color: 0xb86b35,
      roughness: 0.38,
      metalness: 0.78,
      transparent: true,
      opacity: 0.36,
    });
    this.matCopperGold = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: new THREE.Color(0xffaa00),
      emissiveIntensity: 3.4,
      roughness: 0.15,
      metalness: 0.2,
    });
    this.matCopperCyan = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: new THREE.Color(0x0ea5e9),
      emissiveIntensity: 3.4,
      roughness: 0.15,
      metalness: 0.2,
    });
    this.matPinBase = new THREE.MeshStandardMaterial({ color: 0xc99a3e, roughness: 0.3, metalness: 0.85 });
    this.matPinGold = new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: new THREE.Color(0xffb830), emissiveIntensity: 3.5 });
    this.matPinCyan = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: new THREE.Color(0x38bdf8), emissiveIntensity: 3.5 });

    this._initScene();
    this._buildMachineChassis();
    this._buildMechanicalLinkage();
    this._buildLampboardAndKeyboard();
    this._buildPlugboardSockets();
    this._bindEvents();

    this.setCameraPreset("hero");
    this._animate();
  }

  _initScene() {
    const w = Math.max(300, this.container.clientWidth);
    const h = Math.max(340, this.container.clientHeight);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x110e0b);
    this.scene.fog = new THREE.FogExp2(0x110e0b, 0.015);

    this.camera = new THREE.PerspectiveCamera(39, w / h, 0.1, 140);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.container.innerHTML = "";
    this.container.appendChild(this.renderer.domElement);

    // Post-processing Bloom (avec fallback sécurisé)
    this.composer = null;
    this.bloomPass = null;
    try {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.45, 0.55, 0.82);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    } catch (_) {
      this.composer = null;
    }

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 5.5;
    this.controls.maxDistance = 34;
    this.controls.maxPolarAngle = Math.PI * 0.49;

    // Éclairage studio
    this.scene.add(new THREE.HemisphereLight(0xfff1d6, 0x241a12, 0.85));

    const keyLight = new THREE.DirectionalLight(0xffe7bd, 1.75);
    keyLight.position.set(11, 17, 12);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.85);
    rimLight.position.set(-12, 11, -10);
    this.scene.add(rimLight);

    this.lampGlowLight = new THREE.PointLight(0xffcc44, 0, 8.0, 2);
    this.lampGlowLight.position.set(0, 3.0, 0);
    this.scene.add(this.lampGlowLight);

    this.rotorSpotLight = new THREE.PointLight(0xffb84d, 0.9, 12, 2);
    this.rotorSpotLight.position.set(0, 5.5, -3.5);
    this.scene.add(this.rotorSpotLight);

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
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a441, roughness: 0.28, metalness: 0.86 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.26, metalness: 0.88 });

    const desk = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 80),
      new THREE.MeshStandardMaterial({ color: 0x0f0c09, roughness: 0.92, metalness: 0.05 })
    );
    desk.rotation.x = -Math.PI / 2;
    desk.position.y = -0.05;
    desk.receiveShadow = true;
    this.scene.add(desk);

    const base = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.5, 15.8), woodMat);
    base.position.set(0, 0.25, 0.3);
    base.receiveShadow = true;
    this.scene.add(base);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.65, 15.8), woodMat);
    leftWall.position.set(-7.15, 2.08, 0.3);
    leftWall.castShadow = true;
    this.scene.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.65, 15.8), woodMat);
    rightWall.position.set(7.15, 2.08, 0.3);
    rightWall.castShadow = true;
    this.scene.add(rightWall);

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(14.8, 3.65, 0.55), woodMat);
    backWall.position.set(0, 2.08, -7.35);
    backWall.castShadow = true;
    this.scene.add(backWall);

    // Couvercle bois articulé (ouvert/fermé en douceur !)
    this.lidGroup = new THREE.Group();
    this.lidGroup.position.set(0, 3.9, -7.4);
    this.lidTargetRot = -Math.PI * 0.62;
    this.lidGroup.rotation.x = this.lidTargetRot;

    const lidPanel = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.45, 15.2), woodMat);
    lidPanel.position.set(0, 0.22, 7.6);
    this.lidGroup.add(lidPanel);
    const lidRimL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.15, 15.2), woodMat);
    lidRimL.position.set(-7.15, 0.58, 7.6);
    this.lidGroup.add(lidRimL);
    const lidRimR = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.15, 15.2), woodMat);
    lidRimR.position.set(7.15, 0.58, 7.6);
    this.lidGroup.add(lidRimR);
    this.scene.add(this.lidGroup);

    [-4.6, 4.6].forEach((hx) => {
      const hinge = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 0.35), brassMat);
      hinge.position.set(hx, 3.9, -7.3);
      this.scene.add(hinge);
    });

    // Platine supérieure (translucide en vue Écorché)
    this.topDeckMat = new THREE.MeshPhysicalMaterial({
      color: 0x1d1b18,
      roughness: 0.4,
      metalness: 0.5,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const topDeck = new THREE.Mesh(new THREE.BoxGeometry(13.7, 0.15, 10.2), this.topDeckMat);
    topDeck.position.set(0, 1.85, 2.1);
    this.scene.add(topDeck);

    // Panneau Steckerbrett
    const pbFront = new THREE.Mesh(new THREE.BoxGeometry(13.7, 1.85, 0.26), darkMetalMat);
    pbFront.position.set(0, 1.18, 7.32);
    this.scene.add(pbFront);

    // Berceau rotors + axe central extensible (pour la vue éclatée)
    const rotorBay = new THREE.Mesh(new THREE.BoxGeometry(13.7, 0.9, 4.8), darkMetalMat);
    rotorBay.position.set(0, 0.85, this.rotorCenterZ);
    this.scene.add(rotorBay);

    this.spindleMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 13.6, 20), steelMat);
    this.spindleMesh.rotation.z = Math.PI / 2;
    this.spindleMesh.position.set(0, this.rotorCenterY, this.rotorCenterZ);
    this.scene.add(this.spindleMesh);

    // Compartiment pile 4.5V
    const batteryBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 1.8, 3.4),
      new THREE.MeshStandardMaterial({ color: 0x9c5520, roughness: 0.5, metalness: 0.2 })
    );
    batteryBox.position.set(6.0, 2.0, -3.5);
    this.scene.add(batteryBox);

    // Capot des rotors (opaque uniquement quand Écorché OFF)
    this.rotorHoodMat = new THREE.MeshPhysicalMaterial({
      color: 0x201e1c,
      roughness: 0.45,
      metalness: 0.6,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
    });
    const rotorHood = new THREE.Mesh(new THREE.BoxGeometry(10.8, 2.25, 4.4), this.rotorHoodMat);
    rotorHood.position.set(-0.6, 3.4, this.rotorCenterZ);
    this.scene.add(rotorHood);

    [[-6.5, 7.0], [6.5, 7.0], [-6.5, -6.6], [6.5, -6.6]].forEach(([sx, sz]) => {
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 12), brassMat);
      screw.position.set(sx, 1.98, sz);
      this.scene.add(screw);
    });
  }

  // ============================================================================
  // TRINGLERIE MÉCANIQUE INTERNE (Barre d'entraînement + 3 cliquets / pawls)
  // ============================================================================
  _buildMechanicalLinkage() {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xb0b8c2, roughness: 0.28, metalness: 0.88 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a441, roughness: 0.3, metalness: 0.85 });

    // Barre transversale sous les leviers du clavier qui actionne les cliquets
    this.steppingBar = new THREE.Group();
    this.steppingBar.position.set(0, 0.92, 1.9);

    const mainBar = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.16, 0.28), steelMat);
    this.steppingBar.add(mainBar);

    // Deux bielles latérales remontant vers l'arrière (sous les rotors)
    [-5.4, 5.4].forEach((bx) => {
      const rod = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 5.4), steelMat);
      rod.position.set(bx, 0.1, -2.6);
      this.steppingBar.add(rod);
    });
    // Barre arrière porte-cliquets
    const rearBar = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.18, 0.26), brassMat);
    rearBar.position.set(0, 0.25, -5.2);
    this.steppingBar.add(rearBar);
    this.scene.add(this.steppingBar);

    // 3 cliquets articulés (Gauche, Milieu, Droite) qui poussent les roues crantées
    this.pawlGroups = [];
    for (let i = 0; i < 3; i++) {
      const pGrp = new THREE.Group();
      pGrp.position.set(-1.65 + i * 2.1, 1.25, this.rotorCenterZ - 1.55);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.35, 0.18), steelMat);
      arm.position.set(0, 0.65, 0.25);
      arm.rotation.x = 0.28;
      pGrp.add(arm);

      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.42), brassMat);
      tooth.position.set(0, 1.25, 0.55);
      pGrp.add(tooth);

      pGrp.userData = { targetKick: 0, curKick: 0, baseX: -1.65 + i * 2.1 };
      this.scene.add(pGrp);
      this.pawlGroups.push(pGrp);
    }
  }

  _buildLampboardAndKeyboard() {
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xc8bfb0, roughness: 0.26, metalness: 0.85 });
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x9aa2aa, roughness: 0.32, metalness: 0.82 });
    const leverMat = new THREE.MeshStandardMaterial({ color: 0x7b838c, roughness: 0.35, metalness: 0.8 });
    const glassDomeMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.1,
      metalness: 0.05,
      transmission: 0.65,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });

    // 1. Lampboard avec ampoules bombées en verre & filament
    const lampZRows = [-0.85, 0.15, 1.15];
    KEYBOARD_ROWS.forEach((row, rIdx) => {
      const count = row.length;
      for (let i = 0; i < count; i++) {
        const ch = row[i];
        const x = (i - (count - 1) / 2) * 1.28;
        const z = lampZRows[rIdx];
        const y = 1.98;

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
          emissiveIntensity: 3.1,
          roughness: 0.15,
        });

        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.12, 20), matOff);
        disc.position.set(x, y + 0.04, z);
        this.scene.add(disc);

        // Dôme en verre bombé au-dessus de chaque lettre
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(0.35, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
          glassDomeMat
        );
        dome.position.set(x, y + 0.08, z);
        this.scene.add(dome);

        this.lampMeshes[ch] = {
          bulb: disc,
          matOff,
          matOn,
          pos: new THREE.Vector3(x, y + 0.18, z),
        };
      }
    });

    // 2. Clavier mécanique cliquable avec leviers basculants sous chaque touche
    const keyZRows = [2.95, 4.1, 5.25];
    KEYBOARD_ROWS.forEach((row, rIdx) => {
      const count = row.length;
      for (let i = 0; i < count; i++) {
        const ch = row[i];
        const x = (i - (count - 1) / 2) * 1.32;
        const z = keyZRows[rIdx];
        const baseY = 2.42;

        const grp = new THREE.Group();
        grp.position.set(x, baseY, z);

        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.38, 10), stemMat);
        stem.position.y = -0.7;
        grp.add(stem);

        const bezelMat = rimMat.clone();
        const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.49, 0.18, 22), bezelMat);
        bezel.userData.enigmaKey = ch;
        grp.add(bezel);

        const capTex = createKeyCapTexture(ch, false, false);
        const capMat = new THREE.MeshStandardMaterial({ map: capTex, roughness: 0.35, metalness: 0.15 });
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.21, 22), capMat);
        cap.position.y = 0.02;
        cap.userData.enigmaKey = ch;
        grp.add(cap);

        this.scene.add(grp);

        // Levier basculant (rocker arm) sous la platine, articulé à l'arrière
        const leverPivot = new THREE.Group();
        leverPivot.position.set(x, 1.05, z - 1.35);
        const leverArm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 1.55), leverMat);
        leverArm.position.set(0, 0, 0.72);
        leverPivot.add(leverArm);
        this.scene.add(leverPivot);

        this.keyMeshes[ch] = {
          group: grp,
          cap,
          bezel,
          leverPivot,
          baseY,
          targetY: baseY,
          held: false,
          pos: new THREE.Vector3(x, baseY - 0.55, z),
        };
      }
    });
  }

  _buildPlugboardSockets() {
    const rowY = [1.58, 0.92];
    const half1 = ALPHABET.slice(0, 13);
    const half2 = ALPHABET.slice(13);

    [half1, half2].forEach((row, rIdx) => {
      for (let i = 0; i < row.length; i++) {
        const ch = row[i];
        const x = (i - 6) * 0.96;
        const y = rowY[rIdx];
        const z = 7.46;

        const mat = new THREE.MeshStandardMaterial({ color: 0xd9a74a, roughness: 0.3, metalness: 0.85 });
        const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.24, 14), mat);
        socket.rotation.x = Math.PI / 2;
        socket.position.set(x, y, z);
        socket.userData.pbLetter = ch;
        this.scene.add(socket);

        // Étiquette lettre gravée juste au-dessus de la douille
        const lbl = new THREE.Mesh(
          new THREE.PlaneGeometry(0.32, 0.32),
          new THREE.MeshBasicMaterial({ map: createSocketLabelTexture(ch), transparent: true })
        );
        lbl.position.set(x, y + 0.26, z + 0.04);
        this.scene.add(lbl);

        this.pbSockets[ch] = new THREE.Vector3(x, y, z + 0.14);
        this.pbSocketMeshes[ch] = socket;
      }
    });
  }

  // ============================================================================
  // CALCUL DE DISPOSITION X (PREND EN COMPTE LA VUE ÉCLATÉE 0..1)
  // ============================================================================
  _computeXLayout(isM4) {
    const exp = this.explodeAmount;
    if (isM4) {
      const base = { ukw: -4.45, greek: -2.85, 0: -1.15, 1: 0.65, 2: 2.45, etw: 4.15 };
      const shift = { ukw: -2.6, greek: -1.5, 0: -0.5, 1: 0.5, 2: 1.5, etw: 2.5 };
      const res = {};
      for (const k of Object.keys(base)) res[k] = base[k] + shift[k] * exp;
      return res;
    } else {
      const base = { ukw: -3.9, 0: -1.65, 1: 0.45, 2: 2.55, etw: 4.35 };
      const shift = { ukw: -2.4, 0: -1.0, 1: 0.1, 2: 1.2, etw: 2.4 };
      const res = {};
      for (const k of Object.keys(base)) res[k] = base[k] + shift[k] * exp;
      return res;
    }
  }

  _contactWorldPos(x, contactIdx, radius = this.contactRadius) {
    const angle = (contactIdx / 26) * Math.PI * 2;
    return new THREE.Vector3(
      x,
      this.rotorCenterY + radius * Math.cos(angle),
      this.rotorCenterZ + radius * Math.sin(angle)
    );
  }

  syncConfig(cfg) {
    this.lastCfg = cfg;
    const isM4 = cfg.model === "M4";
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

    this._applyExplodeLayout(isM4);

    // Angles cibles des rotors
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

    this._rebuildPlugboardCables(cfg.pairs || [], cfg.selectedPbLetter || null);
  }

  _applyExplodeLayout(isM4) {
    this.xLayout = this._computeXLayout(isM4);
    if (this.ukwGroup) this.ukwGroup.position.x = this.xLayout.ukw;
    if (this.etwMesh) this.etwMesh.position.x = this.xLayout.etw;
    if (this.spindleMesh) {
      this.spindleMesh.scale.y = 1 + this.explodeAmount * 0.48;
    }
    this.rotorMeshes.forEach((rm) => {
      rm.x = this.xLayout[rm.slotKey];
      rm.group.position.x = rm.x;
    });
    // Aligne les 3 cliquets sous les 3 rotors mobiles
    for (let i = 0; i < 3; i++) {
      if (this.pawlGroups[i] && this.xLayout[i] !== undefined) {
        this.pawlGroups[i].position.x = this.xLayout[i] - 0.35;
      }
    }
  }

  _buildRotorStack(cfg) {
    const isM4 = cfg.model === "M4";
    this.xLayout = this._computeXLayout(isM4);

    const coreMat = new THREE.MeshPhysicalMaterial({
      color: 0x3b2c1d,
      roughness: 0.22,
      metalness: 0.1,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });

    // 1. Réflecteur UKW
    this.ukwGroup = new THREE.Group();
    this.ukwGroup.position.set(this.xLayout.ukw, this.rotorCenterY, this.rotorCenterZ);
    const ukwCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(1.58, 1.58, 0.85, 32),
      new THREE.MeshStandardMaterial({ color: 0x4b443e, roughness: 0.4, metalness: 0.72, transparent: true, opacity: 0.5 })
    );
    ukwCyl.rotation.z = Math.PI / 2;
    this.ukwGroup.add(ukwCyl);
    for (let k = 0; k < 26; k++) {
      const a = (k / 26) * Math.PI * 2;
      const pin = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), this.matPinBase);
      pin.position.set(0.45, this.contactRadius * Math.cos(a), this.contactRadius * Math.sin(a));
      this.ukwGroup.add(pin);
    }
    this.rotorsGroup.add(this.ukwGroup);

    // 2. Roue d'entrée ETW
    this.etwMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.55, 0.42, 32),
      new THREE.MeshStandardMaterial({ color: 0x302b27, roughness: 0.45, metalness: 0.7 })
    );
    this.etwMesh.rotation.z = Math.PI / 2;
    this.etwMesh.position.set(this.xLayout.etw, this.rotorCenterY, this.rotorCenterZ);
    this.rotorsGroup.add(this.etwMesh);

    // 3. Les rotors (3 ou 4) avec stockage de chacun des 26 fils de cuivre
    const slots = isM4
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

    slots.forEach((s) => {
      const x = this.xLayout[s.slotKey];
      const spec = ROTOR_SPECS[s.name];
      const group = new THREE.Group();
      group.position.set(x, this.rotorCenterY, this.rotorCenterZ);

      const coreGroup = new THREE.Group();
      const coreCyl = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, s.halfW * 2, 32), coreMat);
      coreCyl.rotation.z = Math.PI / 2;
      coreGroup.add(coreCyl);

      const fwd = [...spec.wiring].map(idxOf);
      const bwd = new Array(26);
      fwd.forEach((w, e) => { bwd[w] = e; });

      const wireMeshes = new Array(26);
      const pinInMeshes = new Array(26);
      const pinOutMeshes = new Array(26);

      for (let e = 0; e < 26; e++) {
        const w = fwd[e];
        const aIn = (e / 26) * Math.PI * 2;
        const aOut = (w / 26) * Math.PI * 2;

        const pIn = new THREE.Vector3(s.halfW, this.contactRadius * Math.cos(aIn), this.contactRadius * Math.sin(aIn));
        const pOut = new THREE.Vector3(-s.halfW, this.contactRadius * Math.cos(aOut), this.contactRadius * Math.sin(aOut));

        const pinIn = new THREE.Mesh(new THREE.SphereGeometry(0.06, 7, 7), this.matPinBase);
        pinIn.position.copy(pIn);
        coreGroup.add(pinIn);
        pinInMeshes[e] = pinIn;

        const pinOut = new THREE.Mesh(new THREE.SphereGeometry(0.06, 7, 7), this.matPinBase);
        pinOut.position.copy(pOut);
        coreGroup.add(pinOut);
        pinOutMeshes[w] = pinOut;

        const midAngle = (aIn + aOut) * 0.5;
        const midR = 0.40 + ((e % 5) * 0.14);
        const pMid = new THREE.Vector3(0, midR * Math.cos(midAngle), midR * Math.sin(midAngle));
        const curve = new THREE.CatmullRomCurve3([pIn, pMid, pOut]);
        const wireGeo = new THREE.TubeGeometry(curve, 14, 0.022, 5, false);
        const wireMesh = new THREE.Mesh(wireGeo, this.matCopperBase);
        coreGroup.add(wireMesh);
        wireMeshes[e] = wireMesh;
      }
      group.add(coreGroup);

      // Bague extérieure A..Z
      const ringTex = createRotorRingTexture(spec.notches);
      const ringMat = new THREE.MeshStandardMaterial({ map: ringTex, roughness: 0.42, metalness: 0.15 });
      const ringMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.66, 1.66, 0.34, 48, 1, true), ringMat);
      ringMesh.rotation.z = Math.PI / 2;
      ringMesh.userData.rotorSlot = s.slotKey;
      const ringPivot = new THREE.Group();
      ringPivot.position.x = s.halfW * 0.62;
      ringPivot.add(ringMesh);
      group.add(ringPivot);

      // Molette crantée cliquable directement en 3D !
      const gearMat = new THREE.MeshStandardMaterial({ color: 0x453e37, roughness: 0.38, metalness: 0.82 });
      const gear = new THREE.Mesh(new THREE.CylinderGeometry(1.76, 1.76, 0.16, 26), gearMat);
      gear.rotation.z = Math.PI / 2;
      gear.position.x = -s.halfW * 0.72;
      gear.userData.rotorSlot = s.slotKey;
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
        gear,
        ringMesh,
        fwd,
        bwd,
        wireMeshes,
        pinInMeshes,
        pinOutMeshes,
        currentCoreAngle: cAng,
        targetCoreAngle: cAng,
        currentRingAngle: rAng,
        targetRingAngle: rAng,
      });
    });
  }

  _rebuildPlugboardCables(pairs, selectedLetter = null) {
    while (this.cablesGroup.children.length > 0) {
      this.cablesGroup.remove(this.cablesGroup.children[0]);
    }

    // Met en surbrillance éventuelle la douille sélectionnée en 3D
    for (const [ch, mesh] of Object.entries(this.pbSocketMeshes)) {
      if (ch === selectedLetter) {
        mesh.material.emissive.setHex(0xffb830);
        mesh.material.emissiveIntensity = 1.6;
      } else {
        mesh.material.emissive.setHex(0x000000);
        mesh.material.emissiveIntensity = 0;
      }
    }

    pairs.forEach(([a, b], idx) => {
      const pA = this.pbSockets[a];
      const pB = this.pbSockets[b];
      if (!pA || !pB) return;

      const dist = pA.distanceTo(pB);
      const mid = new THREE.Vector3(
        (pA.x + pB.x) / 2,
        Math.min(pA.y, pB.y) - (0.35 + dist * 0.12),
        7.92 + (idx % 4) * 0.18
      );
      const curve = new THREE.CatmullRomCurve3([
        pA.clone(),
        pA.clone().add(new THREE.Vector3(0, 0, 0.38)),
        mid,
        pB.clone().add(new THREE.Vector3(0, 0, 0.38)),
        pB.clone(),
      ]);
      const col = PAIR_COLORS[idx % PAIR_COLORS.length];
      const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.38, metalness: 0.25 });
      this.cablesGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.068, 8, false), mat));

      [pA, pB].forEach((pt) => {
        const plug = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.35, 10), mat);
        plug.rotation.x = Math.PI / 2;
        plug.position.set(pt.x, pt.y, pt.z + 0.12);
        this.cablesGroup.add(plug);
      });
    });
  }

  // Remet tous les 26 fils internes des rotors à leur matériau cuivre normal
  _resetRotorInternalWires() {
    for (const rm of this.rotorMeshes) {
      for (let i = 0; i < 26; i++) {
        rm.wireMeshes[i].material = this.matCopperBase;
        rm.pinInMeshes[i].material = this.matPinBase;
        rm.pinOutMeshes[i].material = this.matPinBase;
      }
    }
  }

  // Enfoncement / relâchement physique d'une touche 3D (avec levier + barre)
  setKeyHeld(ch, isHeld) {
    const kObj = this.keyMeshes[ch];
    if (!kObj) return;
    kObj.held = isHeld;
    kObj.targetY = isHeld ? kObj.baseY - 0.34 : kObj.baseY;
    if (isHeld) {
      this.steppingBarTargetY = 0.62;
    } else {
      const anyHeld = Object.values(this.keyMeshes).some((k) => k.held);
      if (!anyHeld) this.steppingBarTargetY = 0.92;
    }
  }

  // ============================================================================
  // ANIMATION COMPLÈTE : MÉCANIQUE + VRAIS FILS CUIVRE ILLUMINÉS + FAISCEAUX
  // ============================================================================
  animateSignal(trace, cfg, stepFilterIdx = null) {
    this.lastTrace = trace;
    this.lastCfg = cfg;
    this.stepFilterIdx = stepFilterIdx;
    this.syncConfig(cfg);

    // 1. Impulsion mécanique sur la touche, la barre d'entraînement et les cliquets
    const kObj = this.keyMeshes[trace.input];
    if (kObj) {
      kObj.group.position.y = kObj.baseY - 0.36;
      if (!kObj.held) kObj.targetY = kObj.baseY;
    }
    this.steppingBar.position.y = 0.60;
    this.steppingBarTargetY = 0.92;

    // Cliquet 2 (droit) frappe toujours ; cliquet 1 si movedCount >= 2 ; cliquet 0 si doubleStep (movedCount === 3)
    const moved = trace.movedCount || 1;
    if (this.pawlGroups[2]) this.pawlGroups[2].userData.curKick = 0.45;
    if (this.pawlGroups[1] && moved >= 2) this.pawlGroups[1].userData.curKick = 0.45;
    if (this.pawlGroups[0] && moved >= 3) this.pawlGroups[0].userData.curKick = 0.52;

    // 2. Allumer l'ampoule 3D (si pas en pas-à-pas ou si on est à l'étape finale)
    if (this.currentLitLamp && this.lampMeshes[this.currentLitLamp]) {
      this.lampMeshes[this.currentLitLamp].bulb.material = this.lampMeshes[this.currentLitLamp].matOff;
    }
    const isM4 = cfg.model === "M4";
    const totalStages = isM4 ? 12 : 10;
    const showLamp = stepFilterIdx === null || stepFilterIdx >= totalStages - 1;
    const lObj = this.lampMeshes[trace.output];
    if (lObj && showLamp) {
      lObj.bulb.material = lObj.matOn;
      this.currentLitLamp = trace.output;
      this.lampGlowLight.position.set(lObj.pos.x, lObj.pos.y + 0.75, lObj.pos.z);
      this.lampGlowLight.intensity = 4.6;
    } else {
      this.lampGlowLight.intensity = 0;
    }

    this._renderSignalGeometry(trace, cfg, stepFilterIdx);
  }

  _renderSignalGeometry(trace, cfg, stepFilterIdx = null) {
    this._resetRotorInternalWires();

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

    const getRotorMesh = (slotKey) => this.rotorMeshes.find((r) => r.slotKey === slotKey);
    const showStage = (stageIdx) => stepFilterIdx === null || stageIdx <= stepFilterIdx;
    const isFocusStage = (stageIdx) => stepFilterIdx !== null && stageIdx === stepFilterIdx;

    const addBeam = (points, colorHex, radius = 0.044, phase = 0, focus = false) => {
      if (points.length < 2) return;
      const curve = new THREE.CatmullRomCurve3(points);
      const r = focus ? radius * 1.45 : radius;
      const mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: new THREE.Color(colorHex),
        emissiveIntensity: focus ? 3.8 : 2.2,
        roughness: 0.2,
      });
      this.signalGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 22, r, 7, false), mat));

      const spark = new THREE.Mesh(
        new THREE.SphereGeometry(r * 2.2, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      this.signalGroup.add(spark);
      this.activePulses.push({ curve, mesh: spark, t: -phase, speed: 0.9 * this.signalSpeed });
    };

    const highlightInternalRotorWire = (slotKey, posVal, ringVal, externalSignalInIdx, isForward) => {
      const rm = getRotorMesh(slotKey);
      if (!rm) return;
      const shift = mod(posVal - ringVal, 26);
      const internalEntry = mod(externalSignalInIdx + shift, 26);
      if (isForward) {
        const wireIdx = internalEntry;
        const outPin = rm.fwd[wireIdx];
        rm.wireMeshes[wireIdx].material = this.matCopperGold;
        rm.pinInMeshes[wireIdx].material = this.matPinGold;
        rm.pinOutMeshes[outPin].material = this.matPinGold;
      } else {
        const wireIdx = rm.bwd[internalEntry];
        rm.wireMeshes[wireIdx].material = this.matCopperCyan;
        rm.pinInMeshes[wireIdx].material = this.matPinCyan;
        rm.pinOutMeshes[internalEntry].material = this.matPinCyan;
      }
    };

    const idxPbIn = idxOf(trace.steps.pbIn);
    const idxRFwd = idxOf(trace.steps.rFwd);
    const idxMFwd = idxOf(trace.steps.mFwd);
    const idxLFwd = idxOf(trace.steps.lFwd);
    const idxGFwd = isM4 ? idxOf(trace.steps.gFwd) : idxLFwd;
    const idxRef  = idxOf(trace.steps.ref);
    const idxGBwd = isM4 ? idxOf(trace.steps.gBwd) : idxRef;
    const idxLBwd = idxOf(trace.steps.lBwd);
    const idxMBwd = idxOf(trace.steps.mBwd);
    const idxRBwd = idxOf(trace.steps.rBwd);

    let st = 0;

    // ÉTAPE 0 : Touche -> Steckerbrett -> ETW
    if (showStage(st)) {
      const pts = [];
      const kObj = this.keyMeshes[trace.input];
      if (kObj) pts.push(kObj.pos.clone());
      const sIn = this.pbSockets[trace.input];
      const sOut = this.pbSockets[trace.steps.pbIn];
      if (sIn) pts.push(new THREE.Vector3(sIn.x, 1.35, 6.8));
      if (trace.input !== trace.steps.pbIn && sOut) {
        pts.push(sIn.clone().add(new THREE.Vector3(0, 0, 0.35)));
        pts.push(sOut.clone().add(new THREE.Vector3(0, 0, 0.35)));
      }
      pts.push(new THREE.Vector3(xL.etw + 0.65, 1.5, 2.1));
      pts.push(this._contactWorldPos(xL.etw, idxPbIn));
      pts.push(this._contactWorldPos(xL[2] + hw, idxPbIn));
      addBeam(pts, 0xffb830, 0.046, 0.0, isFocusStage(st));
    }
    st++;

    // ÉTAPE 1 : Rotor Droit (Aller) — VRAI FIL DE CUIVRE ILLUMINÉ + pont vers Rotor Milieu
    if (showStage(st)) {
      highlightInternalRotorWire(2, cfg.positions[2], cfg.rings[2], idxPbIn, true);
      addBeam([
        this._contactWorldPos(xL[2] - hw, idxRFwd),
        this._contactWorldPos(xL[1] + hw, idxRFwd)
      ], 0xffb830, 0.044, 0.15, isFocusStage(st));
    }
    st++;

    // ÉTAPE 2 : Rotor Milieu (Aller)
    if (showStage(st)) {
      highlightInternalRotorWire(1, cfg.positions[1], cfg.rings[1], idxRFwd, true);
      addBeam([
        this._contactWorldPos(xL[1] - hw, idxMFwd),
        this._contactWorldPos(xL[0] + hw, idxMFwd)
      ], 0xffb830, 0.044, 0.25, isFocusStage(st));
    }
    st++;

    // ÉTAPE 3 : Rotor Gauche (Aller)
    if (showStage(st)) {
      highlightInternalRotorWire(0, cfg.positions[0], cfg.rings[0], idxMFwd, true);
      const nextX = isM4 ? (xL.greek + hwG) : (xL.ukw + 0.45);
      addBeam([
        this._contactWorldPos(xL[0] - hw, idxLFwd),
        this._contactWorldPos(nextX, idxLFwd)
      ], 0xffb830, 0.044, 0.35, isFocusStage(st));
    }
    st++;

    // ÉTAPE 3b (M4 uniquement) : 4e Rotor Beta/Gamma (Aller)
    if (isM4) {
      if (showStage(st)) {
        highlightInternalRotorWire("greek", cfg.greekPosition, cfg.greekRing, idxLFwd, true);
        addBeam([
          this._contactWorldPos(xL.greek - hwG, idxGFwd),
          this._contactWorldPos(xL.ukw + 0.45, idxGFwd)
        ], 0xffb830, 0.044, 0.42, isFocusStage(st));
      }
      st++;
    }

    // ÉTAPE 4 : Réflecteur UKW (Boucle Rouge)
    if (showStage(st)) {
      const p1 = this._contactWorldPos(xL.ukw + 0.45, idxGFwd);
      const pMid = new THREE.Vector3(xL.ukw - 0.62, this.rotorCenterY, this.rotorCenterZ);
      const p2 = this._contactWorldPos(xL.ukw + 0.45, idxRef);
      addBeam([p1, pMid, p2], 0xff4d4d, 0.056, 0.50, isFocusStage(st));
    }
    st++;

    // ÉTAPE 4b (M4 uniquement) : 4e Rotor (Retour)
    if (isM4) {
      if (showStage(st)) {
        addBeam([
          this._contactWorldPos(xL.ukw + 0.45, idxRef),
          this._contactWorldPos(xL.greek - hwG, idxRef)
        ], 0x38bdf8, 0.044, 0.58, isFocusStage(st));
        highlightInternalRotorWire("greek", cfg.greekPosition, cfg.greekRing, idxRef, false);
        addBeam([
          this._contactWorldPos(xL.greek + hwG, idxGBwd),
          this._contactWorldPos(xL[0] - hw, idxGBwd)
        ], 0x38bdf8, 0.044, 0.62, isFocusStage(st));
      }
      st++;
    } else {
      if (showStage(st)) {
        addBeam([
          this._contactWorldPos(xL.ukw + 0.45, idxRef),
          this._contactWorldPos(xL[0] - hw, idxRef)
        ], 0x38bdf8, 0.044, 0.60, isFocusStage(st));
      }
    }

    // ÉTAPE 5 : Rotor Gauche⁻¹ (Retour)
    if (showStage(st)) {
      highlightInternalRotorWire(0, cfg.positions[0], cfg.rings[0], idxGBwd, false);
      addBeam([
        this._contactWorldPos(xL[0] + hw, idxLBwd),
        this._contactWorldPos(xL[1] - hw, idxLBwd)
      ], 0x38bdf8, 0.044, 0.68, isFocusStage(st));
    }
    st++;

    // ÉTAPE 6 : Rotor Milieu⁻¹ (Retour)
    if (showStage(st)) {
      highlightInternalRotorWire(1, cfg.positions[1], cfg.rings[1], idxLBwd, false);
      addBeam([
        this._contactWorldPos(xL[1] + hw, idxMBwd),
        this._contactWorldPos(xL[2] - hw, idxMBwd)
      ], 0x38bdf8, 0.044, 0.76, isFocusStage(st));
    }
    st++;

    // ÉTAPE 7 : Rotor Droit⁻¹ (Retour)
    if (showStage(st)) {
      highlightInternalRotorWire(2, cfg.positions[2], cfg.rings[2], idxMBwd, false);
      addBeam([
        this._contactWorldPos(xL[2] + hw, idxRBwd),
        this._contactWorldPos(xL.etw, idxRBwd)
      ], 0x38bdf8, 0.044, 0.84, isFocusStage(st));
    }
    st++;

    // ÉTAPE 8 : Retour ETW -> Steckerbrett -> Lampe
    if (showStage(st)) {
      const pts = [
        this._contactWorldPos(xL.etw, idxRBwd),
        new THREE.Vector3(xL.etw + 0.9, 1.95, -0.5),
      ];
      if (trace.steps.rBwd !== trace.output) {
        const sIn = this.pbSockets[trace.steps.rBwd];
        const sOut = this.pbSockets[trace.output];
        if (sIn && sOut) {
          pts.push(sIn.clone().add(new THREE.Vector3(0, 0.25, 0.35)));
          pts.push(sOut.clone().add(new THREE.Vector3(0, 0.25, 0.35)));
        }
      }
      const lObj = this.lampMeshes[trace.output];
      if (lObj) {
        pts.push(new THREE.Vector3(lObj.pos.x, lObj.pos.y + 0.38, lObj.pos.z));
        pts.push(lObj.pos.clone());
      }
      addBeam(pts, 0x38bdf8, 0.046, 0.92, isFocusStage(st));
    }
  }

  // ============================================================================
  // CONTRÔLES EXTERNES (Caméra, Écorché, Vue Éclatée, Bloom, Couvercle, Pas-à-pas)
  // ============================================================================
  setCameraPreset(preset) {
    const targets = {
      hero:    { pos: [10.8, 11.4, 12.6], target: [0.0, 1.8, 0.2] },
      rotors:  { pos: [0.4, 5.9, 2.8],    target: [-0.2, 2.65, -3.7] },
      mech:    { pos: [-8.5, 4.6, 4.5],   target: [0.0, 1.5, 1.0] },
      top:     { pos: [0.0, 18.2, 4.0],   target: [0.0, 1.5, 0.4] },
      stecker: { pos: [0.0, 3.0, 14.8],   target: [0.0, 1.3, 6.2] },
    };
    const t = targets[preset] || targets.hero;
    this.camera.position.set(...t.pos);
    this.controls.target.set(...t.target);
    this.controls.update();
  }

  setCutaway(enabled) {
    this.cutaway = enabled;
    this.topDeckMat.opacity = enabled ? 0.26 : 0.96;
    this.topDeckMat.depthWrite = !enabled;
    this.rotorHoodMat.opacity = enabled ? 0.08 : 0.92;
    this.rotorHoodMat.depthWrite = !enabled;
  }

  setExplode(amount01) {
    this.explodeAmount = Math.max(0, Math.min(1, amount01));
    if (this.lastCfg) {
      this._applyExplodeLayout(this.lastCfg.model === "M4");
      if (this.lastTrace) {
        this._renderSignalGeometry(this.lastTrace, this.lastCfg, this.stepFilterIdx);
      }
    }
  }

  setLidOpen(open) {
    this.lidOpen = open;
    this.lidTargetRot = open ? -Math.PI * 0.62 : 0.0;
  }

  setBloom(enabled) {
    this.bloomEnabled = enabled;
  }

  setAutoRotate(enabled) {
    this.autoRotate = enabled;
    this.controls.autoRotate = enabled;
    this.controls.autoRotateSpeed = 1.0;
  }

  setSlowMotion(slow) {
    this.signalSpeed = slow ? 0.35 : 1.0;
    for (const p of this.activePulses) p.speed = 0.9 * this.signalSpeed;
  }

  setTheme(theme) {
    this.theme = theme;
    const bg = theme === "cyber" ? 0x080d17 : 0x110e0b;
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
      if (this.composer) this.composer.setSize(w, h);
    }
  }

  // ============================================================================
  // INTERACTIONS SOURIS 3D : SURVOL + CLIC TOUCHES + CLIC ROTORS + CLIC STECKER
  // ============================================================================
  _getInteractiveObjects() {
    const list = [];
    for (const k of Object.values(this.keyMeshes)) {
      list.push(k.cap, k.bezel);
    }
    for (const rm of this.rotorMeshes) {
      list.push(rm.gear, rm.ringMesh);
    }
    for (const s of Object.values(this.pbSocketMeshes)) {
      list.push(s);
    }
    return list;
  }

  _bindEvents() {
    const dom = this.renderer.domElement;

    dom.addEventListener("pointermove", (e) => {
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);

      const hits = this.raycaster.intersectObjects(this._getInteractiveObjects(), false);
      const hitObj = hits.length > 0 ? hits[0].object : null;

      if (this.hoveredObj !== hitObj) {
        if (this.hoveredObj && this.hoveredObj.material && this.hoveredObj.material.emissive && !this.hoveredObj.userData.pbLetter) {
          this.hoveredObj.material.emissive.setHex(0x000000);
        }
        this.hoveredObj = hitObj;
        if (hitObj) {
          dom.style.cursor = "pointer";
          if (hitObj.material && hitObj.material.emissive && !hitObj.userData.pbLetter) {
            hitObj.material.emissive.setHex(0x553b10);
          }
        } else {
          dom.style.cursor = "grab";
        }
      }
    });

    dom.addEventListener("pointerdown", (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    });

    dom.addEventListener("pointerup", (e) => {
      const moved = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (moved > 6) return;

      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);

      const hits = this.raycaster.intersectObjects(this._getInteractiveObjects(), false);
      if (hits.length === 0) return;

      const ud = hits[0].object.userData;
      if (ud.enigmaKey && typeof window.onEnigma3DKeyClick === "function") {
        window.onEnigma3DKeyClick(ud.enigmaKey);
      } else if (ud.rotorSlot !== undefined && typeof window.onEnigma3DRotorClick === "function") {
        const dir = e.shiftKey || e.button === 2 ? -1 : 1;
        window.onEnigma3DRotorClick(ud.rotorSlot, dir);
      } else if (ud.pbLetter && typeof window.onEnigma3DPlugClick === "function") {
        window.onEnigma3DPlugClick(ud.pbLetter);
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

    // 1. Rotation douce des rotors
    for (const rm of this.rotorMeshes) {
      rm.currentCoreAngle = this._lerpAngle(rm.currentCoreAngle, rm.targetCoreAngle, 0.16);
      rm.currentRingAngle = this._lerpAngle(rm.currentRingAngle, rm.targetRingAngle, 0.16);
      rm.coreGroup.rotation.x = rm.currentCoreAngle;
      rm.ringPivot.rotation.x = rm.currentRingAngle;
    }

    // 2. Couvercle bois articulé
    if (this.lidGroup) {
      this.lidGroup.rotation.x += (this.lidTargetRot - this.lidGroup.rotation.x) * 0.1;
    }

    // 3. Touches 3D + leviers basculants sous le clavier
    for (const k of Object.values(this.keyMeshes)) {
      if (Math.abs(k.group.position.y - k.targetY) > 0.002) {
        k.group.position.y += (k.targetY - k.group.position.y) * 0.22;
      }
      const depth = k.baseY - k.group.position.y;
      k.leverPivot.rotation.x = depth * 0.72;
    }

    // 4. Barre d'entraînement & cliquets mécaniques (pawls)
    if (this.steppingBar) {
      this.steppingBar.position.y += (this.steppingBarTargetY - this.steppingBar.position.y) * 0.18;
    }
    for (const p of this.pawlGroups) {
      p.userData.curKick += (0 - p.userData.curKick) * 0.14;
      p.rotation.x = -p.userData.curKick;
    }

    // 5. Étincelles électriques animées
    const dt = 0.016;
    for (const p of this.activePulses) {
      p.t += dt * p.speed;
      if (p.t > 1.25) p.t = -0.2;
      if (p.t >= 0 && p.t <= 1) {
        p.mesh.visible = true;
        p.curve.getPointAt(p.t, p.mesh.position);
      } else {
        p.mesh.visible = false;
      }
    }

    this.controls.update();
    if (this.composer && this.bloomEnabled) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }
}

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
    container.innerHTML = `<div class="webgl-fallback">Vue 3D indisponible sur ce navigateur (${err.message}). Les panneaux 2D ci-dessous restent 100 % fonctionnels.</div>`;
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mount3D);
} else {
  mount3D();
}

import * as THREE from "three";
import {
  BULLSEYE_SCROLL,
  BULLSEYE_X,
  PORTFOLIO_PROJECTS,
  PortfolioProject,
} from "@/data/projects";

export interface SceneTelemetry {
  progress: number;
  distanceMeters: number;
  velocityMs: number;
  phase: "aim" | "fire" | "whip" | "range" | "bullseye";
  activeProjectId: string | null;
  activeProjectProximity: number;
  bullseyeHit: boolean;
}

interface TargetRig {
  project: PortfolioProject;
  group: THREE.Group;
  frameMat: THREE.MeshToonMaterial;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  shockwave: THREE.Mesh;
  shockwaveMat: THREE.MeshBasicMaterial;
  hitSprite: THREE.Sprite;
  hitSpriteMat: THREE.SpriteMaterial;
  impactSparks: THREE.Points;
  impactSparkVelocities: Float32Array;
  impactSparkPositions: Float32Array;
  impactActive: boolean;
  impactTime: number;
  hasTriggered: boolean;
  recoilAngle: number;
}

interface PathStop {
  progress: number;
  u: number;
}

interface PuffParticle {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vel: THREE.Vector3;
  basePos: THREE.Vector3;
  phase: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/** Crisp 4-band toon gradient map (NearestFilter => razor-sharp cel shading) */
function createToonGradient(): THREE.DataTexture {
  const colors = new Uint8Array([
    58, 58, 58, 255, // deep comic shadow
    126, 126, 126, 255, // mid shadow
    205, 205, 205, 255, // lit body
    255, 255, 255, 255, // bright cel highlight
  ]);
  const tex = new THREE.DataTexture(colors, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/** Procedural Borderlands-style ink cross-hatch + panel wear texture */
function createHatchTexture(
  baseHex: string,
  hatchAlpha = 0.22,
  scratches = true
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Diagonal comic cross-hatching
  ctx.strokeStyle = `rgba(10, 10, 14, ${hatchAlpha})`;
  ctx.lineWidth = 2;
  for (let i = -size; i < size * 2; i += 14) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - size * 0.55, size);
    ctx.stroke();
  }

  // Subtle cross-hatch pass in opposite direction for texture grit
  ctx.strokeStyle = `rgba(10, 10, 14, ${hatchAlpha * 0.45})`;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < size * 1.5; i += 28) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i + 45);
    ctx.stroke();
  }

  if (scratches) {
    ctx.strokeStyle = "rgba(10, 10, 14, 0.45)";
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 8; i++) {
      const sx = (i * 37) % size;
      const sy = (i * 71) % size;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 26, sy + 8);
      ctx.stroke();
    }
    // Crisp bright edge highlight streaks
    ctx.strokeStyle = "rgba(255, 250, 230, 0.16)";
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, size - 8, size - 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Sun-baked desert wasteland floor texture with painted range lines & ink cracks */
function createDesertGroundTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#b5693d";
  ctx.fillRect(0, 0, size, size);

  // Stylized warm dust bands
  ctx.fillStyle = "rgba(218, 138, 72, 0.35)";
  ctx.fillRect(0, 40, size, 120);
  ctx.fillStyle = "rgba(122, 54, 28, 0.35)";
  ctx.fillRect(0, 290, size, 90);

  // Ink-drawn ground cracks
  ctx.strokeStyle = "rgba(18, 12, 10, 0.6)";
  ctx.lineWidth = 3;
  const cracks = [
    [[20, 40], [90, 88], [140, 72], [210, 125]],
    [[290, 210], [340, 255], [410, 240], [470, 310]],
    [[60, 360], [130, 395], [160, 460]],
    [[350, 60], [385, 130], [450, 145]],
  ];
  for (const pts of cracks) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  }

  // Subtle halftone grit dots
  ctx.fillStyle = "rgba(22, 12, 8, 0.16)";
  for (let y = 16; y < size; y += 32) {
    for (let x = 16; x < size; x += 32) {
      ctx.beginPath();
      ctx.arc(x + ((y / 32) % 2) * 16, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 7);
  return tex;
}

/** Bold comic-book sunset sky dome texture (vivid amber/orange/teal Pandora horizon) */
function createComicSkyTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, "#122138");
  grad.addColorStop(0.28, "#26445f");
  grad.addColorStop(0.48, "#b84f32");
  grad.addColorStop(0.64, "#ea8b2e");
  grad.addColorStop(0.76, "#facc15");
  grad.addColorStop(1.0, "#7c321d");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Stylized halftone comic sky dots along upper zenith
  ctx.fillStyle = "rgba(10, 14, 24, 0.22)";
  for (let y = 12; y < 220; y += 18) {
    const r = Math.max(1.2, (1 - y / 220) * 4.4);
    for (let x = 10; x < w; x += 22) {
      ctx.beginPath();
      ctx.arc(x + ((y / 18) % 2) * 11, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Stepped cel-shaded clouds with bold ink underside
  const clouds = [
    { x: 180, y: 180, s: 1.1 },
    { x: 480, y: 145, s: 1.35 },
    { x: 780, y: 195, s: 1.0 },
    { x: 920, y: 150, s: 0.85 },
  ];
  for (const c of clouds) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(c.s, c.s);
    ctx.fillStyle = "#fde68a";
    ctx.strokeStyle = "#161114";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-75, 18);
    ctx.lineTo(82, 18);
    ctx.quadraticCurveTo(90, -14, 52, -16);
    ctx.quadraticCurveTo(36, -48, 0, -34);
    ctx.quadraticCurveTo(-40, -52, -52, -14);
    ctx.quadraticCurveTo(-84, -12, -75, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Flat shadow stripe inside cloud
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(-68, 4, 142, 11);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Crisp comic-book onomatopoeia pop-art sprite ("BANG!", "PIERCED!", "BULLSEYE!") */
function createComicWordSprite(
  word: string,
  fill: string,
  burstColor: string
): THREE.SpriteMaterial {
  const w = 512;
  const h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  const cx = w / 2;
  const cy = h / 2;

  // Jagged starburst polygon behind the comic word
  ctx.beginPath();
  const spikes = 14;
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const rx = i % 2 === 0 ? 228 : 138;
    const ry = i % 2 === 0 ? 112 : 66;
    const px = cx + Math.cos(a) * rx;
    const py = cy + Math.sin(a) * ry;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = burstColor;
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = "#0a0a0c";
  ctx.stroke();

  // Hard offset comic drop shadow text
  ctx.font = "900 italic 86px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#0a0a0c";
  ctx.fillText(word, cx + 8, cy + 8);

  // Main outlined comic word
  ctx.lineWidth = 14;
  ctx.strokeStyle = "#0a0a0c";
  ctx.strokeText(word, cx, cy);
  ctx.fillStyle = fill;
  ctx.fillText(word, cx, cy);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0,
  });
}

/** Graphic-novel cel-shaded project target board */
function createTargetTexture(project: PortfolioProject): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 680;
  const ctx = canvas.getContext("2d")!;
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;

  // Crisp comic panel backing
  ctx.fillStyle = "rgba(22, 18, 22, 0.88)";
  ctx.fillRect(24, 24, canvas.width - 48, canvas.height - 48);

  // Halftone corner accent triangles
  ctx.fillStyle = project.accentColor;
  ctx.globalAlpha = 0.22;
  for (let y = 32; y < 220; y += 22) {
    for (let x = 32; x < 340 - y; x += 22) {
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Diagonal comic hazard stripes at top & bottom corners
  ctx.fillStyle = "#0a0a0c";
  ctx.fillRect(24, 24, canvas.width - 48, 86);
  ctx.fillStyle = project.accentColor;
  ctx.fillRect(24, 108, canvas.width - 48, 8);

  // Thick comic black outer ink border + colored inner border
  ctx.strokeStyle = "#0a0a0c";
  ctx.lineWidth = 22;
  ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);
  ctx.strokeStyle = project.accentColor;
  ctx.lineWidth = 7;
  ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);

  // Bold inked concentric target rings
  const ringDefs = [
    { r: 238, stroke: "#f8fafc", width: 10 },
    { r: 186, stroke: "#0a0a0c", width: 14 },
    { r: 186, stroke: project.accentColor, width: 6 },
    { r: 136, stroke: "#f8fafc", width: 7 },
    { r: 92, stroke: "#0a0a0c", width: 16 },
    { r: 92, stroke: project.accentColor, width: 8 },
  ];
  for (const ring of ringDefs) {
    ctx.beginPath();
    ctx.arc(cx, cy + 10, ring.r, 0, Math.PI * 2);
    ctx.strokeStyle = ring.stroke;
    ctx.lineWidth = ring.width;
    ctx.stroke();
  }

  // Hollow out the very center so camera flies right through cleanly
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.beginPath();
  ctx.arc(cx, cy + 10, 82, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Top banner metadata
  ctx.fillStyle = project.accentColor;
  ctx.font = "900 italic 34px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`TARGET // ${project.index}`, 58, 79);

  ctx.textAlign = "right";
  ctx.fillStyle = "#fef3c7";
  ctx.font = "800 26px ui-monospace, monospace";
  ctx.fillText(`${project.category.toUpperCase()} • ${project.year}`, canvas.width - 58, 78);

  // Bottom title ribbon
  ctx.fillStyle = "#0a0a0c";
  ctx.fillRect(46, canvas.height - 148, canvas.width - 92, 108);
  ctx.strokeStyle = project.accentColor;
  ctx.lineWidth = 5;
  ctx.strokeRect(46, canvas.height - 148, canvas.width - 92, 108);

  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 italic 50px system-ui, sans-serif";
  ctx.fillText(project.title.toUpperCase(), cx, canvas.height - 96);

  ctx.fillStyle = project.accentColor;
  ctx.font = "800 25px ui-monospace, monospace";
  ctx.fillText(project.subtitle.toUpperCase(), cx, canvas.height - 56);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Bold inked Borderlands-style Bullseye target texture */
function createBullseyeTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const c = size / 2;

  const rings: { r: number; fill: string }[] = [
    { r: 504, fill: "#0a0a0c" },
    { r: 476, fill: "#facc15" },
    { r: 438, fill: "#0a0a0c" },
    { r: 422, fill: "#faf3e0" },
    { r: 344, fill: "#0a0a0c" },
    { r: 328, fill: "#18181b" },
    { r: 256, fill: "#0a0a0c" },
    { r: 242, fill: "#faf3e0" },
    { r: 178, fill: "#0a0a0c" },
    { r: 164, fill: "#dc2626" },
    { r: 108, fill: "#0a0a0c" },
    { r: 94, fill: "#f97316" },
    { r: 52, fill: "#0a0a0c" },
    { r: 40, fill: "#fef08a" },
  ];

  for (const r of rings) {
    ctx.beginPath();
    ctx.arc(c, c, r.r, 0, Math.PI * 2);
    ctx.fillStyle = r.fill;
    ctx.fill();
  }

  // Hand-inked comic distress marks & scratches
  ctx.strokeStyle = "rgba(10,10,12,0.5)";
  ctx.lineWidth = 4;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * 180, c + Math.sin(a) * 180);
    ctx.lineTo(c + Math.cos(a) * 410, c + Math.sin(a) * 410);
    ctx.stroke();
  }

  // Bold score stencils
  ctx.font = "900 italic 44px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#0a0a0c";
  ctx.fillText("8", c + 382, c);
  ctx.fillStyle = "#faf3e0";
  ctx.fillText("9", c + 290, c);
  ctx.fillStyle = "#0a0a0c";
  ctx.fillText("10", c, c - 208);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export class BulletPortfolioScene {
  private container: HTMLElement;
  private onTelemetry: (telemetry: SceneTelemetry) => void;

  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private clock = new THREE.Clock();
  private rafId: number | null = null;
  private disposed = false;

  private toonGradient: THREE.DataTexture;
  private inkOutlineMat: THREE.MeshBasicMaterial;

  // Scroll & mouse state
  private targetProgress = 0;
  private currentProgress = 0;
  private mouseTarget = new THREE.Vector2(0, 0);
  private mouseCurrent = new THREE.Vector2(0, 0);
  private lastTelemetryTime = 0;

  // Flight path
  private curve!: THREE.CatmullRomCurve3;
  private pathStops: PathStop[] = [];
  private muzzlePos = new THREE.Vector3(-2.62, 1.56, 0);

  // Shooter & Gun rig (Borderlands Vault-Hunter Gunslinger)
  private shooterGroup = new THREE.Group();
  private torsoGroup = new THREE.Group();
  private scarfSegments: THREE.Mesh[] = [];
  private coatLeft!: THREE.Mesh;
  private coatRight!: THREE.Mesh;
  private rightArmPivot = new THREE.Group();
  private leftArmPivot = new THREE.Group();
  private gunGroup = new THREE.Group();
  private gunSlide!: THREE.Mesh;
  private laserBeam!: THREE.Mesh;
  private laserMat!: THREE.MeshBasicMaterial;
  private muzzleFlashGroup = new THREE.Group();
  private muzzleLight!: THREE.PointLight;
  private muzzleShockRing!: THREE.Mesh;
  private muzzleShockMat!: THREE.MeshBasicMaterial;
  private shellCasing!: THREE.Mesh;
  private bangSprite!: THREE.Sprite;
  private bangSpriteMat!: THREE.SpriteMaterial;
  private smokePuffs: PuffParticle[] = [];

  // World animated props
  private banners: THREE.Mesh[] = [];
  private spinFans: THREE.Group[] = [];
  private giantSunHalo!: THREE.Mesh;

  // Bullet rig
  private bulletGroup = new THREE.Group();
  private bulletLight!: THREE.PointLight;
  private machCones: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  private tracerTrail!: THREE.Line;
  private tracerPositions!: Float32Array;
  private tracerCount = 46;

  // Targets & Bullseye
  private targets: TargetRig[] = [];
  private bullseyeGroup = new THREE.Group();
  private bullseyeHalo!: THREE.Mesh;
  private bullseyeSprite!: THREE.Sprite;
  private bullseyeSpriteMat!: THREE.SpriteMaterial;
  private bullseyeShockwaves: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  private bullseyeSparks!: THREE.Points;
  private bullseyeSparkVelocities!: Float32Array;
  private bullseyeSparkPositions!: Float32Array;
  private bullseyeHitTriggered = false;
  private bullseyeImpactTime = 0;
  private bullseyeRecoil = 0;

  // Atmospheric cel dust & comic speed lines
  private dustParticles!: THREE.Points;
  private speedLines!: THREE.LineSegments;
  private speedLineMat!: THREE.LineBasicMaterial;

  // Temp vectors
  private tmpBulletPos = new THREE.Vector3();
  private tmpTangent = new THREE.Vector3();
  private tmpUp = new THREE.Vector3(0, 1, 0);
  private tmpRight = new THREE.Vector3();
  private tmpCamPos = new THREE.Vector3();
  private tmpLookAt = new THREE.Vector3();
  private tmpPrevPos = new THREE.Vector3();
  private tmpSideCamPos = new THREE.Vector3();
  private tmpSideLookAt = new THREE.Vector3();
  private tmpChaseCamPos = new THREE.Vector3();
  private tmpChaseLookAt = new THREE.Vector3();
  private tmpFinalCamPos = new THREE.Vector3();
  private tmpFinalLookAt = new THREE.Vector3();
  private tmpQuat = new THREE.Quaternion();
  private forwardX = new THREE.Vector3(1, 0, 0);

  constructor(
    container: HTMLElement,
    onTelemetry: (telemetry: SceneTelemetry) => void
  ) {
    this.container = container;
    this.onTelemetry = onTelemetry;

    this.toonGradient = createToonGradient();
    this.inkOutlineMat = new THREE.MeshBasicMaterial({
      color: "#09080b",
      side: THREE.BackSide,
    });

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#2b1c26");
    this.scene.fog = new THREE.FogExp2("#a85232", 0.0085);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 320);
    this.camera.position.set(-0.2, 1.56, 8.8);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
      alpha: false,
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.NoToneMapping;

    container.innerHTML = "";
    container.appendChild(this.renderer.domElement);

    this.buildLighting();
    this.buildPath();
    this.buildWorld();
    this.buildShooter();
    this.buildBullet();
    this.buildTargets();
    this.buildBullseye();
    this.buildAtmosphere();

    window.addEventListener("resize", this.handleResize);
    window.addEventListener("mousemove", this.handleMouseMove, { passive: true });

    this.animate();
  }

  /** Helper: add crisp Borderlands inverted-hull ink outline to any mesh */
  private addOutline(mesh: THREE.Mesh, thickness = 1.06): THREE.Mesh {
    const outline = new THREE.Mesh(mesh.geometry, this.inkOutlineMat);
    outline.scale.setScalar(thickness);
    mesh.add(outline);
    return mesh;
  }

  private toonMat(
    color: string,
    opts?: { map?: THREE.Texture; emissive?: string; emissiveIntensity?: number }
  ): THREE.MeshToonMaterial {
    return new THREE.MeshToonMaterial({
      color,
      gradientMap: this.toonGradient,
      map: opts?.map,
      emissive: opts?.emissive ? new THREE.Color(opts.emissive) : undefined,
      emissiveIntensity: opts?.emissiveIntensity ?? 0,
    });
  }

  public setTargetProgress(progress: number): void {
    this.targetProgress = clamp(progress, 0, 1);
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener("resize", this.handleResize);
    window.removeEventListener("mousemove", this.handleMouseMove);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  };

  private handleMouseMove = (e: MouseEvent): void => {
    const nx = (e.clientX / window.innerWidth) * 2 - 1;
    const ny = (e.clientY / window.innerHeight) * 2 - 1;
    this.mouseTarget.set(nx, ny);
  };

  private buildLighting(): void {
    // High-contrast graphic-novel lighting for crisp cel bands
    const ambient = new THREE.AmbientLight("#ffd4a3", 0.72);
    this.scene.add(ambient);

    const sunDir = new THREE.DirectionalLight("#fff2cc", 2.45);
    sunDir.position.set(18, 22, 16);
    this.scene.add(sunDir);

    const coolRim = new THREE.DirectionalLight("#38bdf8", 1.25);
    coolRim.position.set(-16, 8, -14);
    this.scene.add(coolRim);

    const bullseyeLight = new THREE.PointLight("#fde047", 2.5, 42);
    bullseyeLight.position.set(BULLSEYE_X - 6, 4.5, 2.5);
    this.scene.add(bullseyeLight);
  }

  private buildPath(): void {
    const pts: THREE.Vector3[] = [
      this.muzzlePos.clone(),
      new THREE.Vector3(3.8, 1.56, 0),
      new THREE.Vector3(14.5, 1.56, 0),
      new THREE.Vector3(23.5, 1.62, -0.35),
      ...PORTFOLIO_PROJECTS.map(
        (p) => new THREE.Vector3(p.rangeX, p.offsetY, p.offsetZ)
      ),
      new THREE.Vector3(130.5, 1.6, 0.14),
      new THREE.Vector3(BULLSEYE_X - 0.18, 1.6, 0),
    ];

    this.curve = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.36);

    const samples = 1200;
    const findUForX = (targetX: number): number => {
      let bestU = 0;
      let bestDiff = Infinity;
      for (let i = 0; i <= samples; i++) {
        const u = i / samples;
        const p = this.curve.getPointAt(u);
        const diff = Math.abs(p.x - targetX);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestU = u;
        }
      }
      return bestU;
    };

    this.pathStops = [
      { progress: 0.0, u: 0.0 },
      { progress: 0.05, u: 0.0 },
      { progress: 0.15, u: findUForX(14.5) },
      { progress: 0.23, u: findUForX(23.5) },
      ...PORTFOLIO_PROJECTS.map((p) => ({
        progress: p.scrollAt,
        u: findUForX(p.rangeX),
      })),
      { progress: BULLSEYE_SCROLL, u: 1.0 },
      { progress: 1.0, u: 1.0 },
    ];
  }

  private getCurveU(progress: number): number {
    const p = clamp(progress, 0, 1);
    for (let i = 0; i < this.pathStops.length - 1; i++) {
      const a = this.pathStops[i];
      const b = this.pathStops[i + 1];
      if (p >= a.progress && p <= b.progress) {
        const span = b.progress - a.progress;
        if (span <= 0) return a.u;
        const t = (p - a.progress) / span;
        if (i === 1) return lerp(a.u, b.u, easeOutCubic(t));
        return lerp(a.u, b.u, t);
      }
    }
    return 1.0;
  }

  /** Transform the entire world into a vibrant Borderlands cel-shaded desert firing canyon */
  private buildWorld(): void {
    // Sky dome with cel clouds & vivid sunset gradient
    const skyTex = createComicSkyTexture();
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(240, 32, 20),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    );
    skyDome.position.set(68, 12, 0);
    this.scene.add(skyDome);

    // Giant graphic-novel desert sun hovering down-range behind the Bullseye
    const sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(22, 40),
      new THREE.MeshBasicMaterial({ color: "#fef08a", fog: false })
    );
    sunDisc.rotation.y = -Math.PI / 2;
    sunDisc.position.set(175, 19, -8);
    this.scene.add(sunDisc);

    this.giantSunHalo = new THREE.Mesh(
      new THREE.RingGeometry(24.5, 26.2, 48),
      new THREE.MeshBasicMaterial({
        color: "#0a0a0c",
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        fog: false,
      })
    );
    this.giantSunHalo.rotation.y = -Math.PI / 2;
    this.giantSunHalo.position.set(174.5, 19, -8);
    this.scene.add(this.giantSunHalo);

    // Sun-baked cracked desert canyon floor
    const floorTex = createDesertGroundTexture();
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 76),
      this.toonMat("#e29d67", { map: floorTex })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(72, -0.02, 0);
    this.scene.add(floor);

    // Bold inked dusty firing-lane road stripe
    const roadMat = this.toonMat("#333036");
    const road = new THREE.Mesh(new THREE.BoxGeometry(176, 0.04, 7.2), roadMat);
    road.position.set(70, 0.0, 0);
    this.scene.add(road);

    const stripeMat = new THREE.MeshBasicMaterial({ color: "#facc15" });
    for (let x = -4; x <= 140; x += 6) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 0.16), stripeMat);
      dash.position.set(x, 0.015, 0);
      this.scene.add(dash);
    }

    // Elevated inked concrete/steel firing platform under the gunslinger
    const deckTex = createHatchTexture("#4b5563", 0.25, true);
    const deck = this.addOutline(
      new THREE.Mesh(
        new THREE.BoxGeometry(6.2, 0.26, 4.4),
        this.toonMat("#64748b", { map: deckTex })
      ),
      1.025
    );
    deck.position.set(-5.2, -0.05, 0);
    this.scene.add(deck);

    // Caution strip along deck edge
    const cautionMat = new THREE.MeshBasicMaterial({ color: "#facc15" });
    const deckEdge = new THREE.Mesh(new THREE.BoxGeometry(6.26, 0.1, 0.12), cautionMat);
    deckEdge.position.set(-5.2, 0.04, 2.22);
    this.scene.add(deckEdge);

    // Layered cel-shaded canyon mesas & jagged rocks flanking both sides
    const mesaMat = this.toonMat("#a84a2d", {
      map: createHatchTexture("#a84a2d", 0.28, false),
    });
    const darkRockMat = this.toonMat("#6e2e20", {
      map: createHatchTexture("#6e2e20", 0.3, false),
    });

    for (let i = 0; i < 24; i++) {
      const x = -14 + i * 7.8;
      for (const side of [-1, 1]) {
        const z = side * (9.5 + (i % 3) * 3.8 + Math.sin(i * 1.7) * 1.8);
        const h = 5 + ((i * 19) % 11);
        const rTop = 1.6 + (i % 3) * 0.9;
        const rBot = 3.2 + (i % 4) * 1.1;
        const geo = new THREE.CylinderGeometry(rTop, rBot, h, 6);
        const mesa = this.addOutline(
          new THREE.Mesh(geo, i % 2 === 0 ? mesaMat : darkRockMat),
          1.03
        );
        mesa.position.set(x, h / 2 - 0.2, z);
        mesa.rotation.y = (i * 1.3 + side) % Math.PI;
        this.scene.add(mesa);
      }
    }

    // Distant towering mesa silhouettes for massive depth parallax
    const farMesaMat = new THREE.MeshBasicMaterial({ color: "#5e2722" });
    for (let i = 0; i < 12; i++) {
      const x = -8 + i * 16;
      for (const side of [-1, 1]) {
        const farMesa = this.addOutline(
          new THREE.Mesh(new THREE.CylinderGeometry(5.5, 9.5, 22 + (i % 3) * 7, 5), farMesaMat),
          1.02
        );
        farMesa.position.set(x, 9, side * 30);
        this.scene.add(farMesa);
      }
    }

    // Stylized rusted steel gantry arches + fluttering comic range banners + spinning wind fans
    const steelTex = createHatchTexture("#3f4956", 0.28, true);
    const steelMat = this.toonMat("#526071", { map: steelTex });
    const hazardMat = this.toonMat("#facc15");
    const rustBarrelMat = this.toonMat("#d94826", {
      map: createHatchTexture("#d94826", 0.22, true),
    });
    const bannerColors = ["#facc15", "#38bdf8", "#fb7185", "#f97316"];

    for (let x = 16; x <= 130; x += 14) {
      const arch = new THREE.Group();
      arch.position.set(x, 0, 0);

      const leftPillar = this.addOutline(
        new THREE.Mesh(new THREE.BoxGeometry(0.46, 7.2, 0.46), steelMat),
        1.05
      );
      leftPillar.position.set(0, 3.5, -6.0);
      const rightPillar = this.addOutline(
        new THREE.Mesh(new THREE.BoxGeometry(0.46, 7.2, 0.46), steelMat),
        1.05
      );
      rightPillar.position.set(0, 3.5, 6.0);
      const topBeam = this.addOutline(
        new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.52, 12.8), steelMat),
        1.04
      );
      topBeam.position.set(0, 6.8, 0);

      // Diagonal hazard struts
      const hazardBand = this.addOutline(
        new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.28, 3.6), hazardMat),
        1.05
      );
      hazardBand.position.set(0, 6.8, 0);

      // Animated fluttering pennant banner hanging from each gantry
      const bannerGeo = new THREE.PlaneGeometry(0.12, 2.2, 1, 4);
      const bannerMat = new THREE.MeshBasicMaterial({
        color: bannerColors[(x / 14) % bannerColors.length],
        side: THREE.DoubleSide,
      });
      const banner = new THREE.Mesh(bannerGeo, bannerMat);
      banner.position.set(-0.25, 5.4, -4.6);
      banner.rotation.y = Math.PI / 2;
      this.banners.push(banner);

      const bannerR = new THREE.Mesh(bannerGeo, bannerMat);
      bannerR.position.set(-0.25, 5.4, 4.6);
      bannerR.rotation.y = Math.PI / 2;
      this.banners.push(bannerR);

      // Spinning industrial range fan mounted on alternating pillars
      if ((x / 14) % 2 === 0) {
        const fanGroup = new THREE.Group();
        fanGroup.position.set(-0.34, 4.2, 5.3);
        const hub = this.addOutline(
          new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.18, 8).rotateZ(Math.PI / 2), hazardMat),
          1.08
        );
        fanGroup.add(hub);
        for (let b = 0; b < 4; b++) {
          const blade = this.addOutline(
            new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 0.22), steelMat),
            1.08
          );
          blade.rotation.x = (b * Math.PI) / 2;
          blade.position.y = Math.cos((b * Math.PI) / 2) * 0.45;
          blade.position.z = Math.sin((b * Math.PI) / 2) * 0.45;
          fanGroup.add(blade);
        }
        this.spinFans.push(fanGroup);
        arch.add(fanGroup);
      }

      // Ink-outlined explosive red barrels near gantry bases for unmistakable Borderlands flavor
      const barrel = this.addOutline(
        new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.02, 12), rustBarrelMat),
        1.06
      );
      barrel.position.set(0.6, 0.51, x % 28 === 0 ? -5.1 : 5.1);
      arch.add(leftPillar, rightPillar, topBeam, hazardBand, banner, bannerR, barrel);
      this.scene.add(arch);
    }

    // Extra foreground barrels near the shooter for instant visual richness
    for (const [bx, bz] of [
      [-6.8, -1.85],
      [-6.2, -2.35],
      [-3.5, -2.6],
    ]) {
      const b = this.addOutline(
        new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.96, 12), rustBarrelMat),
        1.07
      );
      b.position.set(bx, 0.48, bz);
      this.scene.add(b);
    }

    // Stylized drifting smoke puffs rising behind the shooter deck
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? "#fde68a" : "#e2e8f0",
        transparent: true,
        opacity: 0.45,
      });
      const puff = this.addOutline(
        new THREE.Mesh(new THREE.DodecahedronGeometry(0.28 + (i % 3) * 0.14, 0), mat),
        1.08
      );
      const basePos = new THREE.Vector3(-2.55, 1.56, (i % 2 === 0 ? 1 : -1) * 0.08);
      puff.position.copy(basePos);
      puff.visible = false;
      this.smokePuffs.push({
        mesh: puff,
        mat,
        vel: new THREE.Vector3(0.4 + i * 0.28, 0.55 + (i % 3) * 0.35, (Math.random() - 0.5) * 0.45),
        basePos,
        phase: i * 0.08,
      });
      this.scene.add(puff);
    }
  }

  /** Heroic Borderlands Vault-Hunter Gunslinger + Stylized Heavy Hand-Cannon */
  private buildShooter(): void {
    this.shooterGroup.position.set(-5.2, 0.08, 0);

    const coatMat = this.toonMat("#991b1b", {
      map: createHatchTexture("#991b1b", 0.26, true),
    });
    const jacketTrimMat = this.toonMat("#facc15");
    const pantsMat = this.toonMat("#27272a", {
      map: createHatchTexture("#27272a", 0.28, true),
    });
    const armorMat = this.toonMat("#475569", {
      map: createHatchTexture("#475569", 0.26, true),
    });
    const skinMat = this.toonMat("#f1c29b");
    const hairMat = this.toonMat("#18181b");
    const scarfMat = this.toonMat("#f59e0b", {
      map: createHatchTexture("#f59e0b", 0.2, false),
    });
    const gunBodyMat = this.toonMat("#334155", {
      map: createHatchTexture("#334155", 0.3, true),
    });
    const gunAccentMat = this.toonMat("#facc15");
    const gunCoreMat = new THREE.MeshBasicMaterial({ color: "#38bdf8" });

    // === Legs in wide heroic gunslinger stance ===
    const makeBoot = (x: number, z: number, tiltZ: number) => {
      const leg = new THREE.Group();
      leg.position.set(x, 0.94, z);
      leg.rotation.z = tiltZ;

      const thigh = this.addOutline(
        new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.11, 0.48, 8), pantsMat),
        1.07
      );
      thigh.position.y = -0.22;

      const kneePad = this.addOutline(
        new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.19), armorMat),
        1.08
      );
      kneePad.position.set(0.06, -0.45, 0);

      const shin = this.addOutline(
        new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.115, 0.44, 8), armorMat),
        1.07
      );
      shin.position.y = -0.68;

      const bootSole = this.addOutline(
        new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.17, 0.21), hairMat),
        1.08
      );
      bootSole.position.set(0.08, -0.88, 0);

      leg.add(thigh, kneePad, shin, bootSole);
      return leg;
    };

    const leftLeg = makeBoot(-0.28, -0.19, -0.24);
    const rightLeg = makeBoot(0.28, 0.19, 0.22);

    // === Torso (bold V-taper Vault Hunter silhouette) ===
    this.torsoGroup.position.set(0.0, 0.96, 0);
    this.torsoGroup.rotation.z = -0.11;

    const pelvis = this.addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.46), pantsMat),
      1.07
    );
    pelvis.position.y = 0.04;

    // Thick comic utility belt & glowing buckle
    const belt = this.addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.5), hairMat),
      1.07
    );
    belt.position.y = 0.14;
    const buckle = this.addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.14), jacketTrimMat),
      1.1
    );
    buckle.position.set(0.2, 0.14, 0);

    // Broad sculpted chest / crimson armored duster jacket
    const chest = this.addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.6), coatMat),
      1.06
    );
    chest.position.set(0.02, 0.44, 0);

    // Armored diagonal chest strap & ammo bandolier
    const strap = this.addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.09, 0.64), jacketTrimMat),
      1.06
    );
    strap.position.set(0.04, 0.48, 0);
    strap.rotation.x = 0.48;

    // Flared asymmetric trench coat tails (whipping behind!)
    this.coatLeft = this.addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.24), coatMat),
      1.07
    );
    this.coatLeft.position.set(-0.24, -0.16, -0.2);
    this.coatLeft.rotation.z = 0.34;

    this.coatRight = this.addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.68, 0.24), coatMat),
      1.07
    );
    this.coatRight.position.set(-0.22, -0.15, 0.2);
    this.coatRight.rotation.z = 0.3;

    // Heavy angular shoulder pauldrons
    const rPauldron = this.addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.26), armorMat),
      1.08
    );
    rPauldron.position.set(0.06, 0.68, 0.36);
    const lPauldron = this.addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.26), jacketTrimMat),
      1.08
    );
    lPauldron.position.set(0.04, 0.68, -0.36);

    // High badass scarf collar + segmented whipping comic scarf
    const collar = this.addOutline(
      new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.19, 8), scarfMat),
      1.08
    );
    collar.position.set(0.02, 0.76, 0);

    for (let s = 0; s < 4; s++) {
      const seg = this.addOutline(
        new THREE.Mesh(new THREE.BoxGeometry(0.32 - s * 0.03, 0.11, 0.19 - s * 0.02), scarfMat),
        1.09
      );
      seg.position.set(-0.28 - s * 0.26, 0.78 - s * 0.04, -0.06);
      this.scarfSegments.push(seg);
      this.torsoGroup.add(seg);
    }

    // === Stylized Head with angular jawline, spiky comic hair & glowing cel visor ===
    const headGroup = new THREE.Group();
    headGroup.position.set(0.05, 0.99, 0);

    const skull = this.addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.32, 0.28), skinMat),
      1.07
    );

    // Glowing angular cyber-visor / goggles
    const visorFrame = this.addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.095, 0.32), hairMat),
      1.08
    );
    visorFrame.position.set(0.14, 0.04, 0);
    const visorLens = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.06, 0.28),
      new THREE.MeshBasicMaterial({ color: "#38bdf8" })
    );
    visorLens.position.set(0.2, 0.04, 0);

    // Stylized spiky comic hair sweep
    const hairTop = this.addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.14, 0.31), hairMat),
      1.08
    );
    hairTop.position.set(-0.02, 0.16, 0);
    const hairSpike = this.addOutline(
      new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.32, 5), hairMat),
      1.08
    );
    hairSpike.rotation.z = 0.85;
    hairSpike.position.set(-0.18, 0.2, 0);
    const hairSpike2 = this.addOutline(
      new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 5), hairMat),
      1.08
    );
    hairSpike2.rotation.z = -0.55;
    hairSpike2.position.set(0.12, 0.22, 0.06);

    headGroup.add(skull, visorFrame, visorLens, hairTop, hairSpike, hairSpike2);

    this.torsoGroup.add(
      pelvis,
      belt,
      buckle,
      chest,
      strap,
      this.coatLeft,
      this.coatRight,
      rPauldron,
      lPauldron,
      collar,
      headGroup
    );

    // === Arms + Iconic Heavy Borderlands Hand-Cannon ===
    this.rightArmPivot.position.set(0.16, 1.56, 0.28);

    const rUpper = this.addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.17), coatMat),
      1.08
    );
    rUpper.position.set(0.3, 0, -0.04);

    const rBracer = this.addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.145, 0.155), armorMat),
      1.08
    );
    rBracer.position.set(0.84, 0, -0.14);

    const rGlove = this.addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.15), hairMat),
      1.09
    );
    rGlove.position.set(1.22, -0.02, -0.24);

    // Left support arm bracing underneath hand-cannon
    this.leftArmPivot.position.set(0.14, 1.54, -0.26);
    const lUpper = this.addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.15, 0.15), coatMat),
      1.08
    );
    lUpper.position.set(0.58, -0.04, 0.12);
    lUpper.rotation.y = -0.24;
    this.leftArmPivot.add(lUpper);

    // === Heavy Elemental Hand-Cannon (bold, chunky, instantly readable!) ===
    this.gunGroup.position.set(1.62, 0.0, -0.28);

    // Heavy lower frame & compensator
    const frame = this.addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.15, 0.13), gunBodyMat),
      1.08
    );
    frame.position.set(0.22, -0.04, 0);

    // Chunky grip
    const grip = this.addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.42, 0.12), hairMat),
      1.09
    );
    grip.position.set(-0.14, -0.22, 0);
    grip.rotation.z = -0.26;

    // Yellow hazard top slide (kicks backward on recoil!)
    this.gunSlide = this.addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.165, 0.145), gunAccentMat),
      1.08
    );
    this.gunSlide.position.set(0.24, 0.08, 0);

    // Glowing cyan elemental energy core along the barrel side
    const coreStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.048, 0.162),
      gunCoreMat
    );
    coreStrip.position.set(0.32, 0.06, 0);

    // Thick octagonal muzzle brake / compensator
    const muzzleBrake = this.addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.16), hairMat),
      1.09
    );
    muzzleBrake.position.set(0.76, 0.04, 0);

    // Oversized iron sight fin
    const sightFin = this.addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.06), gunCoreMat),
      1.12
    );
    sightFin.position.set(0.68, 0.2, 0);

    this.gunGroup.add(frame, grip, this.gunSlide, coreStrip, muzzleBrake, sightFin);

    this.rightArmPivot.add(rUpper, rBracer, rGlove, this.gunGroup);
    this.shooterGroup.add(leftLeg, rightLeg, this.torsoGroup, this.rightArmPivot, this.leftArmPivot);
    this.scene.add(this.shooterGroup);

    // Crisp red/amber laser sight slicing left-to-right before firing
    const laserGeo = new THREE.CylinderGeometry(0.014, 0.014, 18, 6);
    laserGeo.rotateZ(Math.PI / 2);
    this.laserMat = new THREE.MeshBasicMaterial({
      color: "#ef4444",
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    this.laserBeam = new THREE.Mesh(laserGeo, this.laserMat);
    this.laserBeam.position.set(this.muzzlePos.x + 9.0, this.muzzlePos.y - 0.1, 0);
    this.scene.add(this.laserBeam);

    // === Spiky Cel-Shaded Comic Muzzle Flash ===
    this.muzzleFlashGroup.position.copy(this.muzzlePos);
    const outerFlash = this.addOutline(
      new THREE.Mesh(
        new THREE.ConeGeometry(0.46, 1.85, 6).rotateZ(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: "#f97316" })
      ),
      1.08
    );
    outerFlash.position.set(0.9, 0, 0);
    const innerFlash = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 1.25, 6).rotateZ(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: "#fef08a" })
    );
    innerFlash.position.set(0.65, 0, 0);
    const starCore = this.addOutline(
      new THREE.Mesh(
        new THREE.OctahedronGeometry(0.36, 0),
        new THREE.MeshBasicMaterial({ color: "#ffffff" })
      ),
      1.12
    );
    this.muzzleFlashGroup.add(outerFlash, innerFlash, starCore);
    this.muzzleFlashGroup.visible = false;
    this.scene.add(this.muzzleFlashGroup);

    this.muzzleLight = new THREE.PointLight("#fde047", 0, 20);
    this.muzzleLight.position.set(this.muzzlePos.x + 0.4, this.muzzlePos.y, 0.5);
    this.scene.add(this.muzzleLight);

    // Bold inked "BANG!" comic pop-art sprite!
    this.bangSpriteMat = createComicWordSprite("BANG!", "#fef08a", "#ef4444");
    this.bangSprite = new THREE.Sprite(this.bangSpriteMat);
    this.bangSprite.position.set(this.muzzlePos.x + 0.65, this.muzzlePos.y + 1.05, 0.6);
    this.bangSprite.scale.set(2.4, 1.2, 1);
    this.scene.add(this.bangSprite);

    // Inked shockwave ring off the barrel
    this.muzzleShockMat = new THREE.MeshBasicMaterial({
      color: "#fef08a",
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.muzzleShockRing = new THREE.Mesh(
      new THREE.RingGeometry(0.26, 0.44, 24).rotateY(Math.PI / 2),
      this.muzzleShockMat
    );
    this.muzzleShockRing.position.copy(this.muzzlePos);
    this.scene.add(this.muzzleShockRing);

    // Ejected inked brass shell casing
    this.shellCasing = this.addOutline(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.036, 0.14, 10),
        this.toonMat("#facc15")
      ),
      1.16
    );
    this.shellCasing.visible = false;
    this.scene.add(this.shellCasing);
  }

  /** Cel-shaded ink-outlined aerodynamic bullet */
  private buildBullet(): void {
    const points: THREE.Vector2[] = [
      new THREE.Vector2(0.0, -0.36),
      new THREE.Vector2(0.095, -0.36),
      new THREE.Vector2(0.13, -0.22),
      new THREE.Vector2(0.13, 0.08),
      new THREE.Vector2(0.118, 0.2),
      new THREE.Vector2(0.086, 0.34),
      new THREE.Vector2(0.038, 0.46),
      new THREE.Vector2(0.0, 0.5),
    ];
    const bulletGeo = new THREE.LatheGeometry(points, 24);
    bulletGeo.rotateZ(-Math.PI / 2);

    const copperMesh = this.addOutline(
      new THREE.Mesh(
        bulletGeo,
        this.toonMat("#facc15", {
          map: createHatchTexture("#f59e0b", 0.2, true),
          emissive: "#b45309",
          emissiveIntensity: 0.28,
        })
      ),
      1.11
    );

    const baseRim = this.addOutline(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.128, 0.128, 0.05, 18).rotateZ(Math.PI / 2),
        this.toonMat("#fef08a")
      ),
      1.12
    );
    baseRim.position.x = -0.18;

    const tracerCore = new THREE.Mesh(
      new THREE.CircleGeometry(0.092, 18).rotateY(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: "#fffbeb", side: THREE.DoubleSide })
    );
    tracerCore.position.x = -0.365;

    // Stylized inked sonic rings trailing the bullet
    const offsets = [-0.32, -0.82, -1.42];
    offsets.forEach((offset, idx) => {
      const mat = new THREE.MeshBasicMaterial({
        color: idx === 0 ? "#fef08a" : "#38bdf8",
        transparent: true,
        opacity: idx === 0 ? 0.55 : 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.2 + idx * 0.13, 0.25 + idx * 0.15, 20).rotateY(Math.PI / 2),
        mat
      );
      ring.position.x = offset;
      this.machCones.push({ mesh: ring, mat });
      this.bulletGroup.add(ring);
    });

    this.bulletLight = new THREE.PointLight("#fde047", 2.2, 12);
    this.bulletLight.position.set(-0.25, 0, 0);

    this.bulletGroup.add(copperMesh, baseRim, tracerCore, this.bulletLight);
    this.bulletGroup.position.copy(this.muzzlePos);
    this.scene.add(this.bulletGroup);

    // Bold golden comic tracer line
    this.tracerPositions = new Float32Array(this.tracerCount * 3);
    const tracerGeo = new THREE.BufferGeometry();
    tracerGeo.setAttribute("position", new THREE.BufferAttribute(this.tracerPositions, 3));
    const tracerMat = new THREE.LineBasicMaterial({
      color: "#fef08a",
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.tracerTrail = new THREE.Line(tracerGeo, tracerMat);
    this.scene.add(this.tracerTrail);
  }

  private buildTargets(): void {
    PORTFOLIO_PROJECTS.forEach((project) => {
      const group = new THREE.Group();
      group.position.set(project.rangeX, project.offsetY, project.offsetZ);
      group.rotation.y = -Math.PI / 2;

      const board = new THREE.Mesh(
        new THREE.PlaneGeometry(5.8, 3.85),
        new THREE.MeshBasicMaterial({
          map: createTargetTexture(project),
          transparent: true,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );

      const frameMat = this.toonMat(project.accentColor, {
        emissive: project.accentColor,
        emissiveIntensity: 0.15,
      });
      const topBar = this.addOutline(new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.16, 0.18), frameMat), 1.08);
      topBar.position.y = 1.98;
      const botBar = this.addOutline(new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.16, 0.18), frameMat), 1.08);
      botBar.position.y = -1.98;
      const leftBar = this.addOutline(new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.1, 0.18), frameMat), 1.08);
      leftBar.position.x = -2.94;
      const rightBar = this.addOutline(new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.1, 0.18), frameMat), 1.08);
      rightBar.position.x = 2.94;

      // Stand reaching the desert floor
      const standMat = this.toonMat("#334155");
      const standHeight = Math.max(0.5, project.offsetY - 1.9);
      const stand = this.addOutline(
        new THREE.Mesh(new THREE.BoxGeometry(0.24, standHeight + 2.0, 0.24), standMat),
        1.08
      );
      stand.position.set(0, -1.98 - standHeight / 2, 0);

      // Center hollow accent ring
      const ringMat = new THREE.MeshBasicMaterial({
        color: project.accentColor,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 32), ringMat);
      ringMesh.position.z = 0.05;

      const shockwaveMat = new THREE.MeshBasicMaterial({
        color: "#fef08a",
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const shockwave = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.56, 32), shockwaveMat);
      shockwave.position.z = 0.1;

      // Comic word hit burst ("HIT!")
      const hitSpriteMat = createComicWordSprite("CRACK!", "#ffffff", project.accentColor);
      const hitSprite = new THREE.Sprite(hitSpriteMat);
      hitSprite.position.set(1.8, 1.85, 0.45);
      hitSprite.scale.set(2.3, 1.15, 1);

      // Impact spark burst
      const sparkCount = 46;
      const posArr = new Float32Array(sparkCount * 3);
      const velArr = new Float32Array(sparkCount * 3);
      for (let i = 0; i < sparkCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 2.6 + Math.random() * 5.8;
        velArr[i * 3] = Math.cos(a) * spd;
        velArr[i * 3 + 1] = Math.sin(a) * spd;
        velArr[i * 3 + 2] = 0.8 + Math.random() * 2.8;
      }
      const sparkGeo = new THREE.BufferGeometry();
      sparkGeo.setAttribute("position", new THREE.BufferAttribute(posArr, 3));
      const impactSparks = new THREE.Points(
        sparkGeo,
        new THREE.PointsMaterial({
          color: "#fef08a",
          size: 0.19,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        })
      );
      impactSparks.position.z = 0.16;

      group.add(
        board,
        topBar,
        botBar,
        leftBar,
        rightBar,
        stand,
        ringMesh,
        shockwave,
        hitSprite,
        impactSparks
      );
      this.scene.add(group);

      this.targets.push({
        project,
        group,
        frameMat,
        ringMesh,
        ringMat,
        shockwave,
        shockwaveMat,
        hitSprite,
        hitSpriteMat,
        impactSparks,
        impactSparkPositions: posArr,
        impactSparkVelocities: velArr,
        impactActive: false,
        impactTime: 0,
        hasTriggered: false,
        recoilAngle: 0,
      });
    });
  }

  private buildBullseye(): void {
    this.bullseyeGroup.position.set(BULLSEYE_X, 1.6, 0);
    this.bullseyeGroup.rotation.y = -Math.PI / 2;

    const tex = createBullseyeTexture();
    const disc = this.addOutline(
      new THREE.Mesh(
        new THREE.CylinderGeometry(3.4, 3.4, 0.34, 48).rotateX(Math.PI / 2),
        [
          this.toonMat("#18181b"),
          this.toonMat("#ffffff", { map: tex }),
          this.toonMat("#18181b"),
        ]
      ),
      1.045
    );

    this.bullseyeHalo = new THREE.Mesh(
      new THREE.RingGeometry(3.75, 3.98, 48),
      new THREE.MeshBasicMaterial({
        color: "#0a0a0c",
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.bullseyeHalo.position.z = 0.1;

    const post = this.addOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.46, 3.8, 0.46), this.toonMat("#334155")),
      1.08
    );
    post.position.set(0, -1.9, -0.36);

    // Big bold comic "BULLSEYE!" burst sprite!
    this.bullseyeSpriteMat = createComicWordSprite("BULLSEYE!", "#fef08a", "#dc2626");
    this.bullseyeSprite = new THREE.Sprite(this.bullseyeSpriteMat);
    this.bullseyeSprite.position.set(0.0, 3.95, 0.7);
    this.bullseyeSprite.scale.set(5.4, 2.5, 1);

    this.bullseyeGroup.add(disc, this.bullseyeHalo, post, this.bullseyeSprite);

    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i === 0 ? "#fef08a" : i === 1 ? "#f97316" : "#0a0a0c",
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.66, 36), mat);
      mesh.position.z = 0.24 + i * 0.05;
      this.bullseyeGroup.add(mesh);
      this.bullseyeShockwaves.push({ mesh, mat });
    }

    const count = 130;
    this.bullseyeSparkPositions = new Float32Array(count * 3);
    this.bullseyeSparkVelocities = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.4 + Math.random() * 9.0;
      this.bullseyeSparkVelocities[i * 3] = Math.cos(a) * spd;
      this.bullseyeSparkVelocities[i * 3 + 1] = Math.sin(a) * spd;
      this.bullseyeSparkVelocities[i * 3 + 2] = 0.8 + Math.random() * 4.5;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this.bullseyeSparkPositions, 3));
    this.bullseyeSparks = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: "#fef08a",
        size: 0.22,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    this.bullseyeSparks.position.z = 0.28;
    this.bullseyeGroup.add(this.bullseyeSparks);

    this.scene.add(this.bullseyeGroup);
  }

  private buildAtmosphere(): void {
    // Stylized golden canyon dust specks
    const count = 750;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = -12 + Math.random() * 165;
      positions[i * 3 + 1] = 0.2 + Math.random() * 7.8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 20;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    this.dustParticles = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        color: "#fef08a",
        size: 0.085,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
      })
    );
    this.scene.add(this.dustParticles);

    // Bold black-and-white graphic comic speed lines
    const lineCount = 120;
    const segPos = new Float32Array(lineCount * 6);
    for (let i = 0; i < lineCount; i++) {
      const x = 12 + Math.random() * 130;
      const y = 0.4 + Math.random() * 5.2;
      const z = (Math.random() > 0.5 ? 1 : -1) * (1.8 + Math.random() * 5.6);
      const len = 1.8 + Math.random() * 4.4;
      segPos[i * 6] = x;
      segPos[i * 6 + 1] = y;
      segPos[i * 6 + 2] = z;
      segPos[i * 6 + 3] = x + len;
      segPos[i * 6 + 4] = y;
      segPos[i * 6 + 5] = z;
    }
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute("position", new THREE.BufferAttribute(segPos, 3));
    this.speedLineMat = new THREE.LineBasicMaterial({
      color: "#fffbeb",
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.speedLines = new THREE.LineSegments(lineGeo, this.speedLineMat);
    this.scene.add(this.speedLines);
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    const prevProgress = this.currentProgress;
    this.currentProgress += (this.targetProgress - this.currentProgress) * 0.085;
    const scrollVel = Math.abs(this.currentProgress - prevProgress) / Math.max(dt, 0.001);
    this.mouseCurrent.lerp(this.mouseTarget, 0.06);

    const p = this.currentProgress;
    const u = this.getCurveU(p);

    // === 1. Alive Wasteland World Animations ===
    this.banners.forEach((b, idx) => {
      b.rotation.z = Math.sin(elapsed * 3.6 + idx * 1.4) * 0.16;
    });
    this.spinFans.forEach((fan, idx) => {
      fan.rotation.x = elapsed * (2.6 + idx * 0.4);
    });
    this.giantSunHalo.rotation.z = elapsed * 0.08;

    // === 2. Gunslinger breathing, whipping scarf, recoil, muzzle blast & comic "BANG!" ===
    const breathe = Math.sin(elapsed * 2.1) * 0.014;
    const windBlast = p >= 0.05 && p < 0.2 ? 0.26 : 0;

    this.scarfSegments.forEach((seg, idx) => {
      seg.rotation.z = Math.sin(elapsed * (6.2 + windBlast * 8) - idx * 0.9) * (0.14 + windBlast * 0.6);
      seg.position.y = 0.78 - idx * 0.04 + Math.sin(elapsed * 5.2 - idx * 0.7) * 0.05;
    });
    this.coatLeft.rotation.z = 0.34 + Math.sin(elapsed * 3.4) * 0.06 + windBlast * 0.35;
    this.coatRight.rotation.z = 0.3 + Math.sin(elapsed * 3.1 + 0.5) * 0.05 + windBlast * 0.28;

    const recoilProgress = clamp((p - 0.05) / 0.11, 0, 1);
    const recoilKick =
      p >= 0.05 ? Math.sin(recoilProgress * Math.PI) * Math.pow(1 - recoilProgress, 0.62) : 0;
    this.torsoGroup.rotation.z = -0.11 + recoilKick * 0.08;
    this.rightArmPivot.rotation.z = recoilKick * 0.28 + breathe;
    this.leftArmPivot.rotation.z = recoilKick * 0.19 + breathe;
    this.gunSlide.position.x = 0.24 - recoilKick * 0.18;

    this.laserMat.opacity = (1 - smoothstep(0.045, 0.085, p)) * (0.7 + Math.sin(elapsed * 16) * 0.12);
    this.laserBeam.visible = p < 0.095;

    // Spiky comic muzzle flash
    const flashEnv = p >= 0.048 && p <= 0.112 ? Math.sin(((p - 0.048) / 0.064) * Math.PI) : 0;
    this.muzzleFlashGroup.visible = flashEnv > 0.02;
    if (this.muzzleFlashGroup.visible) {
      const s = 0.7 + flashEnv * 1.2;
      this.muzzleFlashGroup.scale.set(s * 1.35, s, s);
      this.muzzleFlashGroup.rotation.x = elapsed * 18;
      this.muzzleLight.intensity = flashEnv * 4.5;
    } else {
      this.muzzleLight.intensity = 0;
    }

    // Pop-art "BANG!" burst right next to muzzle
    if (p > 0.048 && p < 0.155) {
      const bt = clamp((p - 0.048) / 0.107, 0, 1);
      const pop = bt < 0.25 ? easeOutCubic(bt / 0.25) : 1 - smoothstep(0.65, 1, bt);
      this.bangSpriteMat.opacity = pop;
      const sc = 0.65 + pop * 0.65;
      this.bangSprite.scale.set(2.5 * sc, 1.25 * sc, 1);
      this.bangSprite.position.y = this.muzzlePos.y + 0.92 + bt * 0.55;
    } else {
      this.bangSpriteMat.opacity = 0;
    }

    // Cel-shaded billowing gun smoke puffs
    this.smokePuffs.forEach((pf) => {
      const localT = clamp((p - 0.052 - pf.phase * 0.12) / 0.13, 0, 1);
      if (localT > 0.01 && localT < 0.98) {
        pf.mesh.visible = true;
        pf.mesh.position.copy(pf.basePos).addScaledVector(pf.vel, localT * 2.2);
        const s = 0.4 + localT * 1.6;
        pf.mesh.scale.setScalar(s);
        pf.mesh.rotation.set(localT * 2.5, localT * 3.1, 0);
        pf.mat.opacity = (1 - localT) * 0.72;
      } else {
        pf.mesh.visible = false;
      }
    });

    if (p > 0.05 && p < 0.2) {
      const st = clamp((p - 0.05) / 0.11, 0, 1);
      const sc = 0.8 + easeOutCubic(st) * 7.6;
      this.muzzleShockRing.scale.set(sc, sc, sc);
      this.muzzleShockRing.position.x = this.muzzlePos.x + st * 2.4;
      this.muzzleShockMat.opacity = (1 - st) * 0.75;
    } else {
      this.muzzleShockMat.opacity = 0;
    }

    if (p > 0.055 && p < 0.25) {
      const ct = clamp((p - 0.055) / 0.16, 0, 1);
      this.shellCasing.visible = true;
      this.shellCasing.position.set(
        -3.5 - ct * 1.85,
        1.64 + ct * 1.2 - ct * ct * 2.65,
        0.22 + ct * 0.65
      );
      this.shellCasing.rotation.set(ct * 18, ct * 10, ct * 24);
    } else {
      this.shellCasing.visible = false;
    }

    // === 3. Bullet Flight & Spin ===
    this.curve.getPointAt(u, this.tmpBulletPos);
    this.curve.getTangentAt(Math.min(u, 0.999), this.tmpTangent).normalize();

    this.bulletGroup.position.copy(this.tmpBulletPos);
    this.tmpQuat.setFromUnitVectors(this.forwardX, this.tmpTangent);
    this.bulletGroup.quaternion.copy(this.tmpQuat);
    this.bulletGroup.rotateX((elapsed * 3.8 + p * 88) * (p >= 0.05 && p < 0.97 ? 1 : 0.22));

    const inFlight = smoothstep(0.05, 0.09, p) * (1 - smoothstep(0.955, 0.98, p));
    this.machCones.forEach((cone, i) => {
      const pulse = 1 + Math.sin(elapsed * 22 + i * 1.8) * 0.12;
      cone.mesh.scale.set(pulse, pulse, pulse);
      cone.mat.opacity = inFlight * (i === 0 ? 0.62 : 0.34);
    });

    for (let i = 0; i < this.tracerCount; i++) {
      const trailU = Math.max(0, u - (i / this.tracerCount) * 0.088);
      this.curve.getPointAt(trailU, this.tmpPrevPos);
      this.tracerPositions[i * 3] = this.tmpPrevPos.x;
      this.tracerPositions[i * 3 + 1] = this.tmpPrevPos.y;
      this.tracerPositions[i * 3 + 2] = this.tmpPrevPos.z;
    }
    this.tracerTrail.geometry.attributes.position.needsUpdate = true;
    (this.tracerTrail.material as THREE.LineBasicMaterial).opacity = inFlight * 0.92;

    // === 4. Seamless Left-to-Right → Whip Behind Bullet → Bullseye Camera ===
    const aimZoom = smoothstep(0.0, 0.05, p);
    const sideTrack = smoothstep(0.05, 0.15, p);
    this.tmpSideCamPos.set(
      lerp(-0.3, lerp(-1.1, this.tmpBulletPos.x - 1.2, sideTrack), aimZoom),
      lerp(1.62, 1.56, aimZoom) + Math.sin(elapsed * 0.9) * 0.025,
      lerp(9.2, lerp(7.8, 6.2, sideTrack), aimZoom)
    );
    this.tmpSideLookAt.set(
      lerp(-1.1, lerp(-1.6, this.tmpBulletPos.x + 1.0, sideTrack), aimZoom),
      1.48,
      0
    );

    this.tmpRight.crossVectors(this.tmpTangent, this.tmpUp).normalize();
    this.tmpChaseCamPos
      .copy(this.tmpBulletPos)
      .addScaledVector(this.tmpTangent, -3.05)
      .addScaledVector(this.tmpUp, 0.38)
      .addScaledVector(this.tmpRight, this.mouseCurrent.x * 0.28);
    this.tmpChaseCamPos.y += -this.mouseCurrent.y * 0.14;

    this.tmpChaseLookAt
      .copy(this.tmpBulletPos)
      .addScaledVector(this.tmpTangent, 13.0)
      .addScaledVector(this.tmpRight, this.mouseCurrent.x * 0.55);

    const whipT = smoothstep(0.145, 0.255, p);
    if (whipT <= 0.001) {
      this.tmpCamPos.copy(this.tmpSideCamPos);
      this.tmpLookAt.copy(this.tmpSideLookAt);
    } else if (whipT >= 0.999) {
      this.tmpCamPos.copy(this.tmpChaseCamPos);
      this.tmpLookAt.copy(this.tmpChaseLookAt);
    } else {
      const sideOffset = this.tmpSideCamPos.clone().sub(this.tmpBulletPos);
      const chaseOffset = this.tmpChaseCamPos.clone().sub(this.tmpBulletPos);
      const sideAngle = Math.atan2(sideOffset.z, sideOffset.x);
      const chaseAngle = Math.atan2(chaseOffset.z, chaseOffset.x);
      const angleDiff = ((chaseAngle - sideAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const curAngle = sideAngle + angleDiff * whipT;
      const radius = lerp(
        Math.hypot(sideOffset.x, sideOffset.z),
        Math.hypot(chaseOffset.x, chaseOffset.z),
        whipT
      );
      this.tmpCamPos.set(
        this.tmpBulletPos.x + Math.cos(curAngle) * radius,
        lerp(this.tmpSideCamPos.y, this.tmpChaseCamPos.y, whipT),
        this.tmpBulletPos.z + Math.sin(curAngle) * radius
      );
      this.tmpLookAt.lerpVectors(this.tmpSideLookAt, this.tmpChaseLookAt, whipT);
    }

    const finaleT = smoothstep(0.92, 0.995, p);
    if (finaleT > 0.001) {
      this.tmpFinalCamPos.set(
        BULLSEYE_X - 7.1,
        2.15 + Math.sin(elapsed * 0.7) * 0.08,
        2.85 + this.mouseCurrent.x * 0.35
      );
      this.tmpFinalLookAt.set(BULLSEYE_X, 1.75, 0);
      this.tmpCamPos.lerp(this.tmpFinalCamPos, finaleT);
      this.tmpLookAt.lerp(this.tmpFinalLookAt, finaleT);
    }

    this.camera.position.copy(this.tmpCamPos);
    this.camera.lookAt(this.tmpLookAt);

    const targetFov = 48 + inFlight * 6.5 + Math.min(scrollVel * 8, 5) * inFlight - finaleT * 5;
    this.camera.fov = lerp(this.camera.fov, targetFov, 0.12);
    this.camera.updateProjectionMatrix();

    this.speedLineMat.opacity =
      clamp(inFlight * 0.36 + Math.min(scrollVel * 0.42, 0.45), 0, 0.72) * (1 - finaleT);

    // === 5. Target Comic Impact VFX ===
    let closestProject: PortfolioProject | null = null;
    let closestProx = 0;

    for (const t of this.targets) {
      const absDist = Math.abs(p - t.project.scrollAt);
      const prox = clamp(1 - absDist / 0.075, 0, 1);

      if (prox > closestProx) {
        closestProx = prox;
        closestProject = t.project;
      }

      t.frameMat.emissiveIntensity = 0.15 + prox * 0.65;
      t.ringMat.opacity = 0.35 + prox * 0.6;

      if (p >= t.project.scrollAt - 0.004 && !t.hasTriggered) {
        t.hasTriggered = true;
        t.impactActive = true;
        t.impactTime = 0;
        t.recoilAngle = 0.16;
      } else if (p < t.project.scrollAt - 0.025 && t.hasTriggered) {
        t.hasTriggered = false;
        t.impactActive = false;
        t.shockwaveMat.opacity = 0;
        t.hitSpriteMat.opacity = 0;
        (t.impactSparks.material as THREE.PointsMaterial).opacity = 0;
      }

      t.recoilAngle *= 0.9;
      t.group.rotation.x = t.recoilAngle;

      if (t.impactActive) {
        t.impactTime += dt;
        const st = clamp(t.impactTime / 0.95, 0, 1);
        const sScale = 1 + easeOutCubic(st) * 4.8;
        t.shockwave.scale.set(sScale, sScale, 1);
        t.shockwaveMat.opacity = (1 - st) * 0.9;

        const pop = st < 0.2 ? easeOutCubic(st / 0.2) : 1 - smoothstep(0.65, 1, st);
        t.hitSpriteMat.opacity = pop;
        t.hitSprite.scale.set(2.3 * (0.7 + pop * 0.5), 1.15 * (0.7 + pop * 0.5), 1);

        const sparkMat = t.impactSparks.material as THREE.PointsMaterial;
        sparkMat.opacity = (1 - st) * 0.95;
        const count = t.impactSparkPositions.length / 3;
        for (let i = 0; i < count; i++) {
          t.impactSparkPositions[i * 3] = t.impactSparkVelocities[i * 3] * t.impactTime * 0.65;
          t.impactSparkPositions[i * 3 + 1] =
            t.impactSparkVelocities[i * 3 + 1] * t.impactTime * 0.65 -
            1.1 * t.impactTime * t.impactTime;
          t.impactSparkPositions[i * 3 + 2] = t.impactSparkVelocities[i * 3 + 2] * t.impactTime * 0.55;
        }
        t.impactSparks.geometry.attributes.position.needsUpdate = true;

        if (st >= 1) t.impactActive = false;
      }
    }

    // === 6. Bullseye Finale ===
    this.bullseyeHalo.rotation.z = elapsed * 0.4;
    if (p >= BULLSEYE_SCROLL - 0.005 && !this.bullseyeHitTriggered) {
      this.bullseyeHitTriggered = true;
      this.bullseyeImpactTime = 0;
      this.bullseyeRecoil = 0.12;
    } else if (p < BULLSEYE_SCROLL - 0.04 && this.bullseyeHitTriggered) {
      this.bullseyeHitTriggered = false;
      this.bullseyeSpriteMat.opacity = 0;
      this.bullseyeShockwaves.forEach((s) => (s.mat.opacity = 0));
      (this.bullseyeSparks.material as THREE.PointsMaterial).opacity = 0;
    }

    this.bullseyeRecoil *= 0.89;
    this.bullseyeGroup.rotation.x = this.bullseyeRecoil;

    if (this.bullseyeHitTriggered) {
      this.bullseyeImpactTime += dt;
      const bPop = Math.min(1, this.bullseyeImpactTime / 0.25);
      this.bullseyeSpriteMat.opacity = bPop;
      const bs = 0.72 + easeOutCubic(bPop) * 0.42;
      this.bullseyeSprite.scale.set(5.6 * bs, 2.6 * bs, 1);

      this.bullseyeShockwaves.forEach((sw, idx) => {
        const delayed = Math.max(0, this.bullseyeImpactTime - idx * 0.14);
        const st = clamp(delayed / 1.35, 0, 1);
        const sScale = 1 + easeOutCubic(st) * (5.2 + idx * 1.5);
        sw.mesh.scale.set(sScale, sScale, 1);
        sw.mat.opacity = delayed > 0 ? (1 - st) * 0.85 : 0;
      });

      const spMat = this.bullseyeSparks.material as THREE.PointsMaterial;
      const sparkT = clamp(this.bullseyeImpactTime / 2.2, 0, 1);
      spMat.opacity = (1 - sparkT) * 0.95;
      const spCount = this.bullseyeSparkPositions.length / 3;
      for (let i = 0; i < spCount; i++) {
        this.bullseyeSparkPositions[i * 3] =
          this.bullseyeSparkVelocities[i * 3] * this.bullseyeImpactTime * 0.68;
        this.bullseyeSparkPositions[i * 3 + 1] =
          this.bullseyeSparkVelocities[i * 3 + 1] * this.bullseyeImpactTime * 0.68 -
          1.4 * this.bullseyeImpactTime * this.bullseyeImpactTime;
        this.bullseyeSparkPositions[i * 3 + 2] =
          this.bullseyeSparkVelocities[i * 3 + 2] * this.bullseyeImpactTime * 0.52;
      }
      this.bullseyeSparks.geometry.attributes.position.needsUpdate = true;
    }

    this.dustParticles.position.y = Math.sin(elapsed * 0.45) * 0.2;

    this.renderer.render(this.scene, this.camera);

    const now = performance.now();
    if (now - this.lastTelemetryTime > 32) {
      this.lastTelemetryTime = now;
      const distanceMeters = Math.max(0, Math.round((this.tmpBulletPos.x - this.muzzlePos.x) * 0.72));
      let phase: SceneTelemetry["phase"] = "aim";
      if (p >= 0.05 && p < 0.15) phase = "fire";
      else if (p >= 0.15 && p < 0.25) phase = "whip";
      else if (p >= 0.25 && p < 0.93) phase = "range";
      else if (p >= 0.93) phase = "bullseye";

      const velocityMs =
        p < 0.05 ? 0 : p >= BULLSEYE_SCROLL ? 0 : Math.round(920 - p * 140 + Math.sin(elapsed * 8) * 6);

      this.onTelemetry({
        progress: p,
        distanceMeters,
        velocityMs,
        phase,
        activeProjectId: closestProx > 0.28 && closestProject ? closestProject.id : null,
        activeProjectProximity: closestProx,
        bullseyeHit: p >= BULLSEYE_SCROLL - 0.01,
      });
    }
  };
}

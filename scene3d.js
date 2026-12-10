import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export class CasaNoaScene3D {
  constructor(canvas, hotspots, onReady) {
    this.canvas = canvas;
    this.hotspots = hotspots;
    this.onReady = onReady;
    this.isSunset = false;
    this.isActive = true;
    this.clock = new THREE.Clock();

    // Smooth camera animation state
    this.defaultCamPos = new THREE.Vector3(-4.5, 22.5, 27.5);
    this.defaultTarget = new THREE.Vector3(0.5, 1.1, -0.5);
    this.camAnim = null;

    // Animated elements
    this.swayingFronds = [];
    this.curtains = [];
    this.nightLights = [];
    this.emissiveBulbs = [];
    this.poolWater = null;
    this.poolCaustics = null;
    this.ringMarkers = new Map();
    this.skyUniforms = null;

    this._initRenderer();
    this._initScene();
    this._initSkyDome();
    this._initLights();
    this._buildTextures();
    this._buildEnvironment();
    this._buildEstate();
    this._buildHotspotRings();

    this._onResize = this._handleResize.bind(this);
    window.addEventListener('resize', this._onResize);
    this._handleResize();

    if (this.onReady) this.onReady();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xd8e8f2, 0.0062);

    this.camera = new THREE.PerspectiveCamera(40, 1, 0.4, 280);
    this.camera.position.copy(this.defaultCamPos);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.target.copy(this.defaultTarget);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.maxPolarAngle = Math.PI * 0.455;
    this.controls.minPolarAngle = 0.16;
    this.controls.minDistance = 6.5;
    this.controls.maxDistance = 56;
    this.controls.panSpeed = 0.85;
    this.controls.rotateSpeed = 0.72;
    this.controls.zoomSpeed = 0.9;

    this.controls.addEventListener('start', () => {
      this.camAnim = null;
    });
  }

  _initSkyDome() {
    // Smooth atmospheric Mediterranean sky gradient shader
    this.skyUniforms = {
      topColor: { value: new THREE.Color(0x5598cc) },
      midColor: { value: new THREE.Color(0x9ecce6) },
      bottomColor: { value: new THREE.Color(0xeef3f4) },
      sunDir: { value: new THREE.Vector3(0.45, 0.65, 0.35).normalize() },
      sunColor: { value: new THREE.Color(0xfff5dc) },
      sunGlow: { value: 0.35 },
    };

    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 bottomColor;
        uniform vec3 sunDir;
        uniform vec3 sunColor;
        uniform float sunGlow;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(bottomColor, midColor, smoothstep(0.0, 0.25, h));
          col = mix(col, topColor, smoothstep(0.22, 0.85, h));
          float s = max(dot(dir, sunDir), 0.0);
          col += sunColor * pow(s, 18.0) * sunGlow;
          col += sunColor * pow(s, 180.0) * 0.75;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 20), skyMat);
    this.scene.add(skyDome);
  }

  _initLights() {
    this.hemiLight = new THREE.HemisphereLight(0xdff1ff, 0x8a9574, 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5e4, 2.2);
    this.sunLight.position.set(24, 34, 18);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 96;
    const d = 27;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(0x9bd2ea, 0.45);
    this.fillLight.position.set(-22, 18, -16);
    this.scene.add(this.fillLight);
  }

  _buildTextures() {
    // 1. Casa Noa Blue & White Geometric Diamond Tile Texture
    const tileCanvas = document.createElement('canvas');
    tileCanvas.width = 256;
    tileCanvas.height = 256;
    const ctx = tileCanvas.getContext('2d');
    ctx.fillStyle = '#eeece6';
    ctx.fillRect(0, 0, 256, 256);

    const drawDiamond = (cx, cy, r, color) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r, cy);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r, cy);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };
    [[128, 128], [0, 0], [256, 0], [0, 256], [256, 256]].forEach(([cx, cy]) => {
      drawDiamond(cx, cy, 114, '#506f83');
      drawDiamond(cx, cy, 86, '#eeece6');
      drawDiamond(cx, cy, 58, '#506f83');
      drawDiamond(cx, cy, 30, '#eeece6');
    });
    // Subtle grout lines
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, 256, 256);
    ctx.beginPath();
    ctx.moveTo(128, 0); ctx.lineTo(128, 256);
    ctx.moveTo(0, 128); ctx.lineTo(256, 128);
    ctx.stroke();

    this.geoTileTex = new THREE.CanvasTexture(tileCanvas);
    this.geoTileTex.wrapS = THREE.RepeatWrapping;
    this.geoTileTex.wrapT = THREE.RepeatWrapping;
    this.geoTileTex.anisotropy = 8;
    this.geoTileTex.colorSpace = THREE.SRGBColorSpace;

    // 2. Ribbed Mediterranean Terracotta Barrel Roof Tile Texture
    const roofCanvas = document.createElement('canvas');
    roofCanvas.width = 256;
    roofCanvas.height = 256;
    const rfctx = roofCanvas.getContext('2d');
    rfctx.fillStyle = '#a85a3d';
    rfctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 16) {
      const grad = rfctx.createLinearGradient(x, 0, x + 16, 0);
      grad.addColorStop(0, '#7c3c26');
      grad.addColorStop(0.35, '#c4714f');
      grad.addColorStop(0.65, '#b66141');
      grad.addColorStop(1, '#6f3420');
      rfctx.fillStyle = grad;
      rfctx.fillRect(x, 0, 16, 256);
    }
    for (let y = 0; y < 256; y += 32) {
      rfctx.fillStyle = 'rgba(40, 18, 10, 0.25)';
      rfctx.fillRect(0, y, 256, 3);
    }
    this.terracottaTex = new THREE.CanvasTexture(roofCanvas);
    this.terracottaTex.wrapS = THREE.RepeatWrapping;
    this.terracottaTex.wrapT = THREE.RepeatWrapping;
    this.terracottaTex.repeat.set(5, 1.5);
    this.terracottaTex.anisotropy = 8;
    this.terracottaTex.colorSpace = THREE.SRGBColorSpace;

    // 3. Fine Stucco Plaster Texture (subtle Mediterranean wall grain)
    const stuccoCanvas = document.createElement('canvas');
    stuccoCanvas.width = 256;
    stuccoCanvas.height = 256;
    const sctx = stuccoCanvas.getContext('2d');
    sctx.fillStyle = '#f8f6f1';
    sctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2400; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      sctx.fillStyle = i % 2 === 0 ? 'rgba(225,218,205,0.28)' : 'rgba(255,255,255,0.35)';
      sctx.fillRect(x, y, 2, 2);
    }
    this.stuccoTex = new THREE.CanvasTexture(stuccoCanvas);
    this.stuccoTex.wrapS = THREE.RepeatWrapping;
    this.stuccoTex.wrapT = THREE.RepeatWrapping;
    this.stuccoTex.repeat.set(3, 3);
    this.stuccoTex.colorSpace = THREE.SRGBColorSpace;

    // 4. White Corrugated Tiny House Siding Texture (matches Photo #10)
    const corCanvas = document.createElement('canvas');
    corCanvas.width = 256;
    corCanvas.height = 256;
    const cctx = corCanvas.getContext('2d');
    cctx.fillStyle = '#f6f5f2';
    cctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 16) {
      cctx.fillStyle = 'rgba(180, 184, 188, 0.28)';
      cctx.fillRect(x, 0, 5, 256);
      cctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      cctx.fillRect(x + 5, 0, 5, 256);
    }
    this.corrugatedTex = new THREE.CanvasTexture(corCanvas);
    this.corrugatedTex.wrapS = THREE.RepeatWrapping;
    this.corrugatedTex.wrapT = THREE.RepeatWrapping;
    this.corrugatedTex.repeat.set(4, 1);
    this.corrugatedTex.colorSpace = THREE.SRGBColorSpace;

    // 5. Gravel Courtyard Texture
    const gravCanvas = document.createElement('canvas');
    gravCanvas.width = 256;
    gravCanvas.height = 256;
    const gctx = gravCanvas.getContext('2d');
    gctx.fillStyle = '#dfd8ca';
    gctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4500; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const s = 1 + Math.random() * 2;
      const shades = ['#d1c8b6', '#ebe5d8', '#bfb6a5', '#cbc2b1'];
      gctx.fillStyle = shades[i % shades.length];
      gctx.fillRect(x, y, s, s);
    }
    this.gravelTex = new THREE.CanvasTexture(gravCanvas);
    this.gravelTex.wrapS = THREE.RepeatWrapping;
    this.gravelTex.wrapT = THREE.RepeatWrapping;
    this.gravelTex.repeat.set(10, 10);
    this.gravelTex.anisotropy = 8;
    this.gravelTex.colorSpace = THREE.SRGBColorSpace;

    // 6. Natural Bamboo / Reed Pergola Roof Texture
    const reedCanvas = document.createElement('canvas');
    reedCanvas.width = 256;
    reedCanvas.height = 256;
    const rctx = reedCanvas.getContext('2d');
    rctx.fillStyle = '#ba9869';
    rctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 3) {
      rctx.fillStyle = y % 6 === 0 ? '#a17f50' : '#caa979';
      rctx.fillRect(0, y, 256, 2);
    }
    for (let x = 0; x < 256; x += 28) {
      rctx.fillStyle = 'rgba(72, 50, 26, 0.35)';
      rctx.fillRect(x, 0, 2, 256);
    }
    this.reedTex = new THREE.CanvasTexture(reedCanvas);
    this.reedTex.wrapS = THREE.RepeatWrapping;
    this.reedTex.wrapT = THREE.RepeatWrapping;
    this.reedTex.repeat.set(3, 3);
    this.reedTex.anisotropy = 8;
    this.reedTex.colorSpace = THREE.SRGBColorSpace;

    // 7. Warm Cedar Timber Deck Texture
    const woodCanvas = document.createElement('canvas');
    woodCanvas.width = 256;
    woodCanvas.height = 256;
    const wctx = woodCanvas.getContext('2d');
    wctx.fillStyle = '#a87d53';
    wctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) {
      wctx.fillStyle = (y / 16) % 2 === 0 ? '#b2875c' : '#9e744b';
      wctx.fillRect(0, y, 256, 14);
      wctx.fillStyle = '#68492e';
      wctx.fillRect(0, y + 14, 256, 2);
    }
    this.woodTex = new THREE.CanvasTexture(woodCanvas);
    this.woodTex.wrapS = THREE.RepeatWrapping;
    this.woodTex.wrapT = THREE.RepeatWrapping;
    this.woodTex.repeat.set(2, 2);
    this.woodTex.anisotropy = 8;
    this.woodTex.colorSpace = THREE.SRGBColorSpace;

    // 8. Lush Natural Lawn Texture
    const grassCanvas = document.createElement('canvas');
    grassCanvas.width = 256;
    grassCanvas.height = 256;
    const grctx = grassCanvas.getContext('2d');
    grctx.fillStyle = '#4c7b3a';
    grctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5500; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      grctx.fillStyle = i % 3 === 0 ? '#5b8b44' : i % 3 === 1 ? '#3e6a30' : '#64964c';
      grctx.fillRect(x, y, 2, 3);
    }
    this.grassTex = new THREE.CanvasTexture(grassCanvas);
    this.grassTex.wrapS = THREE.RepeatWrapping;
    this.grassTex.wrapT = THREE.RepeatWrapping;
    this.grassTex.repeat.set(6, 6);
    this.grassTex.anisotropy = 8;
    this.grassTex.colorSpace = THREE.SRGBColorSpace;

    // 9. Pool Underwater Caustics Texture
    const caustCanvas = document.createElement('canvas');
    caustCanvas.width = 256;
    caustCanvas.height = 256;
    const qctx = caustCanvas.getContext('2d');
    qctx.fillStyle = '#1b99a8';
    qctx.fillRect(0, 0, 256, 256);
    qctx.strokeStyle = 'rgba(145, 245, 240, 0.34)';
    qctx.lineWidth = 3;
    for (let i = 0; i < 36; i++) {
      qctx.beginPath();
      qctx.ellipse(
        Math.random() * 256,
        Math.random() * 256,
        14 + Math.random() * 22,
        10 + Math.random() * 18,
        Math.random() * Math.PI,
        0,
        Math.PI * 2
      );
      qctx.stroke();
    }
    this.causticsTex = new THREE.CanvasTexture(caustCanvas);
    this.causticsTex.wrapS = THREE.RepeatWrapping;
    this.causticsTex.wrapT = THREE.RepeatWrapping;
    this.causticsTex.repeat.set(3, 2);
    this.causticsTex.colorSpace = THREE.SRGBColorSpace;

    // Reusable Materials
    this.mat = {
      stucco: new THREE.MeshStandardMaterial({ map: this.stuccoTex, color: 0xfaf8f3, roughness: 0.86 }),
      stuccoWarm: new THREE.MeshStandardMaterial({ map: this.stuccoTex, color: 0xefe9dd, roughness: 0.88 }),
      corrugated: new THREE.MeshStandardMaterial({ map: this.corrugatedTex, color: 0xf8f7f4, roughness: 0.72 }),
      terracottaRoof: new THREE.MeshStandardMaterial({ map: this.terracottaTex, roughness: 0.82 }),
      slateBlue: new THREE.MeshStandardMaterial({ color: 0x55778c, roughness: 0.72 }),
      woodPost: new THREE.MeshStandardMaterial({ color: 0x8d633d, roughness: 0.84 }),
      woodDark: new THREE.MeshStandardMaterial({ color: 0x67472b, roughness: 0.86 }),
      woodDeck: new THREE.MeshStandardMaterial({ map: this.woodTex, roughness: 0.76 }),
      reed: new THREE.MeshStandardMaterial({ map: this.reedTex, roughness: 0.92, side: THREE.DoubleSide }),
      darkFrame: new THREE.MeshStandardMaterial({ color: 0x1b2124, roughness: 0.42, metalness: 0.4 }),
      glass: new THREE.MeshPhysicalMaterial({
        color: 0x1f3640,
        roughness: 0.08,
        metalness: 0.12,
        reflectivity: 0.9,
        transparent: true,
        opacity: 0.68,
      }),
      interiorWarm: new THREE.MeshStandardMaterial({
        color: 0xf0e4cf,
        emissive: 0xffc680,
        emissiveIntensity: 0.08,
        roughness: 0.9,
      }),
      solarPanel: new THREE.MeshStandardMaterial({ color: 0x182534, roughness: 0.22, metalness: 0.62 }),
      stoneCoping: new THREE.MeshStandardMaterial({ color: 0xe9e1cf, roughness: 0.8 }),
      cushionCoral: new THREE.MeshStandardMaterial({ color: 0xd46a55, roughness: 0.9 }),
      cushionCream: new THREE.MeshStandardMaterial({ color: 0xf4eee3, roughness: 0.9 }),
      cushionBurgundy: new THREE.MeshStandardMaterial({ color: 0x992e42, roughness: 0.88 }),
      curtain: new THREE.MeshStandardMaterial({ color: 0xfefdf9, roughness: 0.92, side: THREE.DoubleSide }),
      hedge: new THREE.MeshStandardMaterial({ color: 0x2d542b, roughness: 0.94 }),
      orangeFoliage: new THREE.MeshStandardMaterial({ color: 0x35642e, roughness: 0.88 }),
      orangeFoliageLight: new THREE.MeshStandardMaterial({ color: 0x45793a, roughness: 0.88 }),
      orangeFruit: new THREE.MeshStandardMaterial({ color: 0xf59224, roughness: 0.52 }),
      palmTrunk: new THREE.MeshStandardMaterial({ color: 0x7c5d41, roughness: 0.95 }),
      palmLeaf: new THREE.MeshStandardMaterial({ color: 0x477937, roughness: 0.78, side: THREE.DoubleSide }),
      plumbago: new THREE.MeshStandardMaterial({ color: 0x7298de, roughness: 0.82 }),
      road: new THREE.MeshStandardMaterial({ color: 0xd5cbb9, roughness: 0.92 }),
      stoneWall: new THREE.MeshStandardMaterial({ color: 0xafa492, roughness: 0.94 }),
      terracottaPot: new THREE.MeshStandardMaterial({ color: 0xc2b7a6, roughness: 0.85 }),
    };
  }

  _makeGeoTileMat(rx, ry) {
    const t = this.geoTileTex.clone();
    t.needsUpdate = true;
    t.repeat.set(rx, ry);
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.64 });
  }

  _buildEnvironment() {
    // Broad sunlit Mediterranean ground base (strictly at y = -0.15 so nothing z-fights with estate)
    const earth = new THREE.Mesh(
      new THREE.CylinderGeometry(140, 140, 2, 56),
      new THREE.MeshStandardMaterial({ color: 0xc8bd9e, roughness: 0.96 })
    );
    earth.position.y = -1.16;
    earth.receiveShadow = true;
    this.scene.add(earth);

    // Distant Montgó-inspired Mediterranean coastal ridges
    const mtnMat = new THREE.MeshStandardMaterial({ color: 0x8ea6a8, roughness: 0.95, flatShading: true });
    [
      [-52, 8.5, -75, 42, 18, 22],
      [12, 10.5, -84, 54, 22, 26],
      [68, 7.5, -58, 36, 15, 22],
      [-78, 6.5, -24, 30, 14, 28],
    ].forEach(([x, y, z, rx, ry, rz]) => {
      const m = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 7), mtnMat);
      m.position.set(x, y - 2.5, z);
      m.scale.set(rx, ry, rz);
      m.rotation.y = x * 0.1;
      this.scene.add(m);
    });

    // Clean estate gravel courtyard base (top strictly at y = 0.00)
    const estateBase = new THREE.Mesh(
      new THREE.BoxGeometry(37.6, 0.24, 29.8),
      new THREE.MeshStandardMaterial({ map: this.gravelTex, roughness: 0.94 })
    );
    estateBase.position.set(2.0, -0.12, -1.0);
    estateBase.receiveShadow = true;
    this.scene.add(estateBase);

    // Rural Lane (Camí Barranc de Lluca) curving smoothly outside west & south perimeter (y = -0.05)
    const roadMat = this.mat.road;
    const westRoad = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.1, 35.5), roadMat);
    westRoad.position.set(-19.5, -0.09, -0.2);
    westRoad.receiveShadow = true;
    this.scene.add(westRoad);

    const southRoad = new THREE.Mesh(new THREE.BoxGeometry(45.5, 0.1, 4.8), roadMat);
    southRoad.rotation.y = -0.06;
    southRoad.position.set(2.6, -0.09, 16.4);
    southRoad.receiveShadow = true;
    this.scene.add(southRoad);

    // Low traditional dry-stone wall across the lane (Photo #4)
    const oppWall = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.95, 21), this.mat.stoneWall);
    oppWall.position.set(-22.5, 0.42, -3.5);
    oppWall.castShadow = true;
    oppWall.receiveShadow = true;
    this.scene.add(oppWall);

    // === Non-overlapping Custom Shaped Lawn Zones (top cleanly at y = 0.04) ===
    const makeLawnShape = (pts, rx, ry) => {
      const shape = new THREE.Shape();
      pts.forEach(([x, z], idx) => {
        // ShapeGeometry in XY -> rotated -PI/2 around X maps (x, y) to (x, 0, -y)
        if (idx === 0) shape.moveTo(x, -z);
        else shape.lineTo(x, -z);
      });
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2);
      const tex = this.grassTex.clone();
      tex.needsUpdate = true;
      tex.repeat.set(rx, ry);
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
      mesh.position.y = 0.0;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    };

    // 1. Poolside Lawn (cleanly borders gravel courtyard on north and pool/chill-out on south-west)
    makeLawnShape([
      [-15.4, 2.0],
      [-5.5, 2.2],
      [2.6, 5.1],
      [1.2, 12.9],
      [-14.8, 12.8],
      [-15.4, 9.5],
    ], 0.35, 0.35);

    // 2. Central Palm Garden Lawn (#8) — cleanly separated between Main Villa & East Pavilion
    makeLawnShape([
      [4.2, -3.5],
      [12.8, -3.5],
      [12.8, 7.6],
      [11.2, 10.2],
      [3.5, 10.2],
      [4.2, 3.0],
    ], 0.35, 0.35);

    // Clean manicured perimeter cypress/laurel hedges (with rounded tops for softness)
    this._addHedge(-16.1, 7.4, 1.15, 11.4, 2.15);
    this._addHedge(-16.1, -9.8, 1.1, 6.4, 2.15);
    this._addHedge(-5.2, 13.4, 21.0, 1.15, 1.95);
    this._addHedge(12.2, 12.6, 13.4, 1.1, 1.95);
    this._addHedge(20.1, 0.2, 1.1, 25.0, 2.2);
  }

  _addHedge(x, z, w, d, h) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mat.hedge);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Subtle organic foliage crown bumps along top of hedge
    const isLongZ = d > w;
    const len = isLongZ ? d : w;
    const count = Math.max(3, Math.floor(len / 1.4));
    const puffGeo = new THREE.SphereGeometry(Math.min(w, d) * 0.56, 7, 6);
    for (let i = 0; i < count; i++) {
      const offset = -len / 2 + (i + 0.5) * (len / count);
      const puff = new THREE.Mesh(puffGeo, this.mat.hedge);
      puff.position.set(isLongZ ? 0 : offset, h - 0.15, isLongZ ? offset : 0);
      puff.scale.set(1, 0.65, 1);
      g.add(puff);
    }
    this.scene.add(g);
  }

  _buildEstate() {
    this._buildMainVilla();          // #3, #5, #10
    this._buildSwimmingPool();       // #2
    this._buildChillOutPergola();    // #1
    this._buildEntranceGate();       // #4
    this._buildGardenLodges();       // #6, #7 (refined: NO fake roof overhang!)
    this._buildOutdoorBBQ();         // #9
    this._buildTinyHouses();         // #11, #12, #13
    this._buildPalmTrees();          // #8 & poolside
    this._buildCitrusOrchard();      // #10 & north/east groves
  }

  _buildMainVilla() {
    const group = new THREE.Group();
    group.position.set(-1.1, 0, -2.0);
    group.rotation.y = -0.34;
    this.scene.add(group);

    // Main House White Stucco Volume (z: -4.2 .. +3.4, x: -4.8 .. +4.8, y: 0 .. 3.55)
    const house = new THREE.Mesh(new THREE.BoxGeometry(9.6, 3.55, 7.6), this.mat.stucco);
    house.position.set(0, 1.775, -0.4);
    house.castShadow = true;
    house.receiveShadow = true;
    group.add(house);

    // Crisp Recessed Flat Rooftop Parapet Rim (no overlapping planes!)
    const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.08, 4.6), this.mat.stuccoWarm);
    roofDeck.position.set(0.3, 3.59, -1.25);
    roofDeck.receiveShadow = true;
    group.add(roofDeck);

    // Low white rooftop parapet border walls
    [
      [0.3, 3.74, -3.65, 7.3, 0.32, 0.24],
      [0.3, 3.74, 1.12, 7.3, 0.32, 0.24],
      [-3.25, 3.74, -1.26, 0.24, 0.32, 4.9],
      [3.85, 3.74, -1.26, 0.24, 0.32, 4.9],
    ].forEach(([px, py, pz, w, h, d]) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mat.stucco);
      p.position.set(px, py, pz);
      p.castShadow = true;
      group.add(p);
    });

    // Cleanly Mitered Terracotta Barrel-Tile Roof Eaves (strictly positioned outside parapet, zero overlap)
    const northRoof = new THREE.Mesh(new THREE.BoxGeometry(9.9, 0.16, 1.25), this.mat.terracottaRoof);
    northRoof.position.set(0, 3.68, -4.15);
    northRoof.rotation.x = -0.22;
    northRoof.castShadow = true;
    group.add(northRoof);

    const westRoof = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.16, 4.9), this.mat.terracottaRoof);
    westRoof.position.set(-4.35, 3.68, -1.35);
    westRoof.rotation.z = 0.22;
    westRoof.castShadow = true;
    group.add(westRoof);

    // South-facing pitched roof carrying the Solar Panel Array (cleanly above house top y = 3.55, zero clipping!)
    const southRoof = new THREE.Mesh(new THREE.BoxGeometry(9.9, 0.16, 2.75), this.mat.terracottaRoof);
    southRoof.position.set(0, 3.92, 2.42);
    southRoof.rotation.x = 0.24;
    southRoof.castShadow = true;
    group.add(southRoof);

    // Sleek Solar Panel Array neatly elevated on aluminum frame rails above southRoof
    const solarGroup = new THREE.Group();
    solarGroup.position.set(0, 4.05, 2.42);
    solarGroup.rotation.x = 0.24;
    group.add(solarGroup);

    for (let row = 0; row < 2; row++) {
      for (let col = -3; col <= 3; col++) {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.05, 1.08), this.mat.darkFrame);
        frame.position.set(col * 1.3, 0.02, -0.58 + row * 1.16);
        solarGroup.add(frame);

        const cell = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.06, 1.02), this.mat.solarPanel);
        cell.position.set(col * 1.3, 0.03, -0.58 + row * 1.16);
        solarGroup.add(cell);
      }
    }

    // Recessed Interior Glow Backing + Sliding Glass Doors on South Facade (z = 3.41)
    const interiorBack = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.4, 0.08), this.mat.interiorWarm);
    interiorBack.position.set(-0.2, 1.42, 3.41);
    group.add(interiorBack);

    const glassWall = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.42, 0.06), this.mat.glass);
    glassWall.position.set(-0.2, 1.42, 3.47);
    group.add(glassWall);

    // Crisp black aluminum door frames & mullions
    const topFrame = new THREE.Mesh(new THREE.BoxGeometry(7.35, 0.1, 0.14), this.mat.darkFrame);
    topFrame.position.set(-0.2, 2.65, 3.47);
    group.add(topFrame);
    for (let i = -2; i <= 2; i++) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.48, 0.14), this.mat.darkFrame);
      mullion.position.set(-0.2 + i * 1.8, 1.42, 3.47);
      group.add(mullion);
    }

    const interiorGlow = new THREE.PointLight(0xffbe73, 0, 12);
    interiorGlow.position.set(0, 2.1, 4.6);
    group.add(interiorGlow);
    this.nightLights.push({ light: interiorGlow, maxIntensity: 4.5 });

    // === #3 Iconic Poolside Curtained Pergola Terrace (cleanly abuts house at z = 3.42 .. 7.05) ===
    const terraceFloor = new THREE.Mesh(
      new THREE.BoxGeometry(10.0, 0.22, 3.62),
      this._makeGeoTileMat(6, 2)
    );
    terraceFloor.position.set(0, 0.11, 5.23);
    terraceFloor.receiveShadow = true;
    terraceFloor.castShadow = true;
    group.add(terraceFloor);

    // White plastered terrace step trim
    const terraceCurb = new THREE.Mesh(new THREE.BoxGeometry(10.12, 0.2, 0.1), this.mat.stucco);
    terraceCurb.position.set(0, 0.1, 7.06);
    group.add(terraceCurb);

    // Timber Pergola Structure (front beam, rafters, posts, reed mat cleanly BELOW south roof eave)
    const frontBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 10.3, 10), this.mat.woodPost);
    frontBeam.rotation.z = Math.PI / 2;
    frontBeam.position.set(0, 2.88, 6.86);
    frontBeam.castShadow = true;
    group.add(frontBeam);

    [-4.8, -1.6, 1.6, 4.8].forEach((px) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 2.74, 10), this.mat.woodPost);
      post.position.set(px, 1.54, 6.86);
      post.castShadow = true;
      group.add(post);
    });

    // Cross rafters
    for (let rx = -4.6; rx <= 4.65; rx += 1.15) {
      const rafter = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 3.6, 8), this.mat.woodPost);
      rafter.rotation.x = Math.PI / 2 + 0.05;
      rafter.position.set(rx, 2.98, 5.2);
      group.add(rafter);
    }

    const pergolaRoof = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.07, 3.62), this.mat.reed);
    pergolaRoof.position.set(0, 3.04, 5.2);
    pergolaRoof.rotation.x = 0.05;
    pergolaRoof.castShadow = true;
    group.add(pergolaRoof);

    // Sculpted Tied-Back Sheer White Curtains (LatheGeometry hourglass drape — Photo #2!)
    const drapePts = [
      new THREE.Vector2(0.28, 0.0),
      new THREE.Vector2(0.24, 0.55),
      new THREE.Vector2(0.17, 1.35),
      new THREE.Vector2(0.09, 2.05),
      new THREE.Vector2(0.14, 2.48),
      new THREE.Vector2(0.11, 2.58),
    ];
    const curtainGeo = new THREE.LatheGeometry(drapePts, 12);
    curtainGeo.scale(1.0, -1.0, 0.55); // widen flat along pergola front

    [-4.0, -2.4, -0.8, 0.8, 2.4, 4.0].forEach((cx, idx) => {
      const curtain = new THREE.Mesh(curtainGeo, this.mat.curtain);
      curtain.position.set(cx, 2.86, 6.82);
      curtain.castShadow = true;
      curtain.userData.phase = idx * 0.7;
      group.add(curtain);
      this.curtains.push(curtain);
    });

    // Long Rustic Wooden Dining Table & Benches under terrace
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.1, 1.05), this.mat.woodPost);
    tableTop.position.set(1.1, 0.96, 5.15);
    tableTop.castShadow = true;
    group.add(tableTop);
    [-1.45, 1.45].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.74, 0.85), this.mat.woodDark);
      leg.position.set(1.1 + lx, 0.58, 5.15);
      group.add(leg);
    });
    [5.92, 4.38].forEach((bz) => {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.08, 0.36), this.mat.woodPost);
      bench.position.set(1.1, 0.56, bz);
      bench.castShadow = true;
      group.add(bench);
    });

    // === #5 Mediterranean Blue Curved Exterior Staircase (East flank, x = +4.82 .. +6.35) ===
    const stairGroup = new THREE.Group();
    stairGroup.position.set(4.82, 0, 0.75);
    group.add(stairGroup);

    // Clean tiled landing abutting east wall (does NOT overlap terraceFloor)
    const stairPatio = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 4.6), this._makeGeoTileMat(2, 3));
    stairPatio.position.set(1.2, 0.08, 0.1);
    stairPatio.receiveShadow = true;
    stairGroup.add(stairPatio);

    // 10 crisp Slate-Blue steps rising cleanly with zero overlap
    const stepCount = 10;
    for (let s = 0; s < stepCount; s++) {
      const stepY = 0.16 + s * 0.32;
      const stepZ = 1.75 - s * 0.34;
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.32, 0.36), this.mat.slateBlue);
      step.position.set(0.6, stepY + 0.16, stepZ);
      step.castShadow = true;
      step.receiveShadow = true;
      stairGroup.add(step);
    }

    // Sloped white stucco parapet balustrade following the stairs smoothly (Photo #3!)
    const paraShape = new THREE.Shape();
    paraShape.moveTo(-2.0, 0.0);
    paraShape.lineTo(1.9, 0.0);
    paraShape.lineTo(1.9, 1.35);
    paraShape.lineTo(-1.3, 4.15);
    paraShape.lineTo(-2.0, 4.15);
    paraShape.closePath();
    const paraGeo = new THREE.ExtrudeGeometry(paraShape, { depth: 0.22, bevelEnabled: false });
    paraGeo.rotateY(-Math.PI / 2);
    const stairWall = new THREE.Mesh(paraGeo, this.mat.stucco);
    stairWall.position.set(1.4, 0.16, 0.05);
    stairWall.castShadow = true;
    stairWall.receiveShadow = true;
    stairGroup.add(stairWall);

    // Subtle blue wooden closet door tucked under the stairs (visible in Photo #3)
    const underDoor = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.65, 0.72), this.mat.slateBlue);
    underDoor.position.set(1.42, 0.98, -0.75);
    stairGroup.add(underDoor);

    const stairGlow = new THREE.PointLight(0xffe0a6, 0, 7);
    stairGlow.position.set(0.7, 1.5, 1.6);
    stairGroup.add(stairGlow);
    this.nightLights.push({ light: stairGlow, maxIntensity: 2.2 });

    // === #10 North Citrus Pathway Border & Blue Plumbago Flowers (Photo #7) ===
    const northTileEdge = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.14, 1.1), this._makeGeoTileMat(6, 1));
    northTileEdge.position.set(0, 0.07, -4.76);
    northTileEdge.receiveShadow = true;
    group.add(northTileEdge);

    const lowWall = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.56, 0.26), this.mat.stucco);
    lowWall.position.set(0, 0.28, -6.85);
    lowWall.castShadow = true;
    group.add(lowWall);

    // Plumbago flower clusters along the low white wall
    for (let i = -4.5; i <= 4.5; i += 1.0) {
      const bush = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), this.mat.orangeFoliage);
      bush.position.set(i, 0.52, -7.15);
      bush.scale.set(1.25, 0.65, 1.05);
      group.add(bush);
      for (let b = 0; b < 3; b++) {
        const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 5), this.mat.plumbago);
        bloom.position.set(i + (b - 1) * 0.22, 0.76 + (b % 2) * 0.06, -7.05);
        group.add(bloom);
      }
    }
  }

  _buildSwimmingPool() {
    // Pin #2 — Recessed Saltwater Pool with unified coping & animated caustics (ZERO z-fighting!)
    const poolGroup = new THREE.Group();
    poolGroup.position.set(-3.6, 0, 6.9);
    poolGroup.rotation.y = -0.34;
    this.scene.add(poolGroup);

    // Outer limestone coping shape WITH semicircular Roman step bulge on west end & inner pool cutout
    const outer = new THREE.Shape();
    outer.moveTo(-4.2, -2.35);
    outer.lineTo(4.35, -2.35);
    outer.lineTo(4.35, 2.35);
    outer.lineTo(-4.2, 2.35);
    outer.lineTo(-4.2, 1.5);
    outer.absarc(-4.2, 0, 1.5, Math.PI / 2, (Math.PI * 3) / 2, false);
    outer.lineTo(-4.2, -2.35);

    const hole = new THREE.Path();
    hole.moveTo(-3.65, -1.8);
    hole.lineTo(3.8, -1.8);
    hole.lineTo(3.8, 1.8);
    hole.lineTo(-3.65, 1.8);
    hole.lineTo(-3.65, 1.05);
    hole.absarc(-3.65, 0, 1.05, Math.PI / 2, (Math.PI * 3) / 2, false);
    hole.lineTo(-3.65, -1.8);
    outer.holes.push(hole);

    const copingGeo = new THREE.ExtrudeGeometry(outer, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    copingGeo.rotateX(-Math.PI / 2);
    const coping = new THREE.Mesh(copingGeo, this.mat.stoneCoping);
    coping.position.y = 0.04;
    coping.receiveShadow = true;
    coping.castShadow = true;
    poolGroup.add(coping);

    // Underwater pool floor with shimmering caustics (cleanly below water surface)
    const basinShape = new THREE.Shape();
    basinShape.moveTo(-3.68, -1.82);
    basinShape.lineTo(3.82, -1.82);
    basinShape.lineTo(3.82, 1.82);
    basinShape.lineTo(-3.68, 1.82);
    basinShape.lineTo(-3.68, 1.07);
    basinShape.absarc(-3.68, 0, 1.07, Math.PI / 2, (Math.PI * 3) / 2, false);
    basinShape.closePath();

    const basinGeo = new THREE.ShapeGeometry(basinShape, 20);
    basinGeo.rotateX(-Math.PI / 2);
    const basinMat = new THREE.MeshStandardMaterial({
      map: this.causticsTex,
      color: 0x3ec8d2,
      roughness: 0.3,
    });
    this.poolCaustics = basinMat;
    const basin = new THREE.Mesh(basinGeo, basinMat);
    basin.position.y = 0.09;
    poolGroup.add(basin);

    // Underwater Roman steps subtly visible beneath turquoise surface
    for (let s = 0; s < 2; s++) {
      const rStep = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95 - s * 0.28, 0.95 - s * 0.28, 0.04, 16, 1, false, Math.PI, Math.PI),
        new THREE.MeshStandardMaterial({ color: 0x8be2e4, roughness: 0.35 })
      );
      rStep.position.set(-3.65, 0.12 + s * 0.03, 0);
      poolGroup.add(rStep);
    }

    // Crystal-clear animated saltwater surface (single unified mesh, y = 0.17)
    const waterGeo = new THREE.PlaneGeometry(7.46, 3.6, 26, 14);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x45d6d4,
      emissive: 0x0b4c54,
      emissiveIntensity: 0.16,
      roughness: 0.08,
      metalness: 0.06,
      transparent: true,
      opacity: 0.72,
    });
    this.poolWater = new THREE.Mesh(waterGeo, waterMat);
    this.poolWater.position.set(0.08, 0.175, 0);
    poolGroup.add(this.poolWater);

    // Matching water fill inside semicircular Roman alcove (strictly non-overlapping: x < -3.65)
    const romanWaterGeo = new THREE.CircleGeometry(1.05, 18, Math.PI / 2, Math.PI);
    romanWaterGeo.rotateX(-Math.PI / 2);
    const romanWater = new THREE.Mesh(romanWaterGeo, waterMat);
    romanWater.position.set(-3.65, 0.175, 0);
    poolGroup.add(romanWater);

    // Underwater pool light for Golden Hour
    const poolGlow = new THREE.PointLight(0x3be6dc, 0, 14);
    poolGlow.position.set(0, 0.85, 0);
    poolGroup.add(poolGlow);
    this.nightLights.push({ light: poolGlow, maxIntensity: 4.2 });

    // Sun Loungers & Straw Parasol beside the pool (Photo #1)
    const addLounger = (lx, lz, rot) => {
      const lg = new THREE.Group();
      lg.position.set(lx, 0.04, lz);
      lg.rotation.y = rot;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.12, 1.85), this.mat.stucco);
      frame.position.y = 0.24;
      frame.castShadow = true;
      lg.add(frame);
      // 4 slim white legs
      [[-0.3, -0.78], [0.3, -0.78], [-0.3, 0.78], [0.3, 0.78]].forEach(([x, z]) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.06), this.mat.stucco);
        leg.position.set(x, 0.12, z);
        lg.add(leg);
      });
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 1.24), this.mat.cushionBurgundy);
      pad.position.set(0, 0.34, 0.25);
      lg.add(pad);
      const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.62), this.mat.cushionBurgundy);
      backrest.position.set(0, 0.5, -0.58);
      backrest.rotation.x = 0.48;
      lg.add(backrest);
      poolGroup.add(lg);
    };
    addLounger(-2.2, 3.65, 0.08);
    addLounger(-0.9, 3.65, 0.02);
    addLounger(1.2, 3.65, -0.04);
    addLounger(2.5, 3.65, -0.08);

    // Thatched Straw Umbrella between left loungers
    const umb = new THREE.Group();
    umb.position.set(-1.55, 0.04, 4.0);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.25, 8), this.mat.woodPost);
    pole.position.y = 1.12;
    pole.castShadow = true;
    umb.add(pole);
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.52, 16), this.mat.reed);
    canopy.position.y = 2.3;
    canopy.castShadow = true;
    umb.add(canopy);
    poolGroup.add(umb);

    // Natural Mediterranean Limestone Boulder (Photo #1 left foreground)
    const boulder = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.7, 1),
      new THREE.MeshStandardMaterial({ color: 0x918a7e, roughness: 0.94, flatShading: true })
    );
    boulder.position.set(4.8, 0.3, 3.4);
    boulder.scale.set(1.35, 0.5, 0.95);
    boulder.castShadow = true;
    poolGroup.add(boulder);
  }

  _buildChillOutPergola() {
    // Pin #1 — Poolside Chill-Out Pergola & Hammock (Photo #5: square facing straight onto the pool!)
    const g = new THREE.Group();
    g.position.set(-11.4, 0, 4.35);
    // Align local +Z (front of sofa & daybed) squarely with the pool axis facing East-Southeast
    g.rotation.y = Math.PI / 2 - 0.34;
    this.scene.add(g);

    const floor = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.14, 3.4), this.mat.stoneCoping);
    floor.position.y = 0.09;
    floor.receiveShadow = true;
    floor.castShadow = true;
    g.add(floor);

    // 4 Peeled Timber Posts + Beams + Reed Roof
    [[-2.05, -1.45], [2.05, -1.45], [-2.05, 1.45], [2.05, 1.45]].forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 2.6, 10), this.mat.woodPost);
      post.position.set(px, 1.42, pz);
      post.castShadow = true;
      g.add(post);
    });
    [-1.45, 1.45].forEach((bz) => {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.5, 8), this.mat.woodPost);
      beam.rotation.z = Math.PI / 2;
      beam.position.set(0, 2.68, bz);
      g.add(beam);
    });
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.09, 3.65), this.mat.reed);
    roof.position.set(0, 2.76, 0);
    roof.rotation.x = 0.05;
    roof.castShadow = true;
    g.add(roof);

    // Built-in White Stucco Lounge Sofa + Coral Terracotta Cushions
    const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.56, 0.96), this.mat.stucco);
    sofaBase.position.set(0, 0.44, -0.92);
    sofaBase.castShadow = true;
    g.add(sofaBase);
    const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.96, 0.22), this.mat.stucco);
    sofaBack.position.set(0, 0.84, -1.32);
    g.add(sofaBack);
    for (let i = -1.28; i <= 1.28; i += 0.85) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.14, 0.78), this.mat.cushionCoral);
      seat.position.set(i, 0.79, -0.84);
      g.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.48, 0.2), this.mat.cushionCoral);
      back.position.set(i, 1.06, -1.12);
      back.rotation.x = -0.14;
      g.add(back);
    }

    // Slatted Wooden Daybed with Cream Mattress & Pillows
    const daybed = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.36, 0.86), this.mat.woodPost);
    daybed.position.set(-0.2, 0.34, 0.48);
    daybed.castShadow = true;
    g.add(daybed);
    const dayCush = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.16, 0.78), this.mat.cushionCream);
    dayCush.position.set(-0.2, 0.6, 0.48);
    g.add(dayCush);

    // Curved Hammock slung cleanly to the south-west (-local X) beside the pergola (Photo #5)
    const hamPost1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.35, 8), this.mat.woodPost);
    hamPost1.position.set(-2.95, 0.7, -0.95);
    g.add(hamPost1);
    const hamPost2 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.35, 8), this.mat.woodPost);
    hamPost2.position.set(-3.45, 0.7, 1.15);
    g.add(hamPost2);
    const hamCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-2.95, 1.25, -0.95),
      new THREE.Vector3(-3.2, 0.52, 0.1),
      new THREE.Vector3(-3.45, 1.25, 1.15)
    );
    const hamMesh = new THREE.Mesh(
      new THREE.TubeGeometry(hamCurve, 14, 0.22, 6, false),
      this.mat.cushionCoral
    );
    hamMesh.scale.set(1, 0.4, 1);
    hamMesh.position.y = 0.42;
    hamMesh.castShadow = true;
    g.add(hamMesh);

    this._addStringLights(g, -1.8, 1.8, 2.58, 1.32, 5);
  }

  _buildEntranceGate() {
    // Pin #4 — Main Entrance Pillars & Sky-Blue Pedestrian Gate (Photo #4)
    const g = new THREE.Group();
    g.position.set(-15.9, 0, -5.5);
    this.scene.add(g);

    const pillarGeo = new THREE.BoxGeometry(0.65, 2.25, 0.65);
    const pCoords = [-1.1, 0.25, 4.1];
    pCoords.forEach((pz) => {
      const p = new THREE.Mesh(pillarGeo, this.mat.stucco);
      p.position.set(0, 1.125, pz);
      p.castShadow = true;
      p.receiveShadow = true;
      g.add(p);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.1, 0.74), this.mat.stoneCoping);
      cap.position.set(0, 2.28, pz);
      g.add(cap);

      const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.26), this.mat.darkFrame);
      lantern.position.set(0, 2.43, pz);
      g.add(lantern);
    });

    // Sky-Blue Pedestrian Gate between first two pillars
    const blueGate = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.85, 0.92), this.mat.slateBlue);
    blueGate.position.set(0, 0.96, -0.42);
    blueGate.castShadow = true;
    g.add(blueGate);

    // Concrete Driveway Apron connecting lane to gravel courtyard
    const apron = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.06, 3.6), this.mat.stoneCoping);
    apron.position.set(-1.6, -0.01, 2.15);
    apron.receiveShadow = true;
    g.add(apron);

    const gateLight = new THREE.PointLight(0xffcf88, 0, 10);
    gateLight.position.set(0.6, 2.6, 0.25);
    g.add(gateLight);
    this.nightLights.push({ light: gateLight, maxIntensity: 3.0 });
  }

  _buildGardenLodges() {
    // Pins #6 (South Suite) & #7 (North Suite) — FAITHFUL TO PHOTO #6/#7!
    // Crisp flat-roofed white Mediterranean pavilion — NO protruding slanted roof awning!
    const g = new THREE.Group();
    g.position.set(16.4, 0, 0.1);
    g.rotation.y = 0.04;
    this.scene.add(g);

    // Main whitewashed Mediterranean pavilion (clean cubic profile, x: -1.8 .. +2.4, z: -7.1 .. +7.1)
    const building = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.05, 14.2), this.mat.stucco);
    building.position.set(0.3, 1.525, 0);
    building.castShadow = true;
    building.receiveShadow = true;
    g.add(building);

    // Subtle recessed flat roof surrounded by sleek white parapet rim (zero overlap!)
    const roofInner = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.06, 13.6), this.mat.stuccoWarm);
    roofInner.position.set(0.3, 3.08, 0);
    roofInner.receiveShadow = true;
    g.add(roofInner);

    [
      [0.3, 3.16, -6.98, 4.2, 0.22, 0.24],
      [0.3, 3.16, 6.98, 4.2, 0.22, 0.24],
      [-1.68, 3.16, 0, 0.24, 0.22, 14.2],
      [2.28, 3.16, 0, 0.24, 0.22, 14.2],
    ].forEach(([px, py, pz, w, h, d]) => {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mat.stucco);
      rim.position.set(px, py, pz);
      rim.castShadow = true;
      g.add(rim);
    });

    // Clean flat stone patio strip directly in front of the facade (top at y = 0.08)
    const patio = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 14.2), this.mat.stoneCoping);
    patio.position.set(-3.1, 0.05, 0);
    patio.receiveShadow = true;
    g.add(patio);

    // Three dark-framed recessed suite entrances along West facade (Unit #7 North, Center, Unit #6 South)
    [-3.6, 0.0, 3.7].forEach((dz) => {
      const inner = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.25, 1.85), this.mat.interiorWarm);
      inner.position.set(-1.81, 1.2, dz);
      g.add(inner);

      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.25, 1.85), this.mat.glass);
      glass.position.set(-1.85, 1.2, dz);
      g.add(glass);

      // Crisp black aluminum door frame
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 1.98), this.mat.darkFrame);
      topBar.position.set(-1.84, 2.34, dz);
      g.add(topBar);
      [-0.95, 0.0, 0.95].forEach((mz) => {
        const stile = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.3, 0.08), this.mat.darkFrame);
        stile.position.set(-1.84, 1.2, dz + mz);
        g.add(stile);
      });
    });

    // Subtle open horizontal timber trellis beams ONLY over Unit #7 doorway (matches Photo #6/#7 closely — flat, light, NO big solid slanted roof!)
    [-5.0, -2.0].forEach((pz) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 2.62, 8), this.mat.woodPost);
      post.position.set(-3.15, 1.36, pz);
      post.castShadow = true;
      g.add(post);
    });
    const trellisBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 3.4, 8), this.mat.woodPost);
    trellisBeam.rotation.x = Math.PI / 2;
    trellisBeam.position.set(-3.15, 2.66, -3.5);
    g.add(trellisBeam);
    for (let rz = -4.9; rz <= -2.1; rz += 0.45) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.05, 0.07), this.mat.woodPost);
      slat.position.set(-2.48, 2.71, rz);
      slat.castShadow = true;
      g.add(slat);
    }

    // Outdoor Bistro Chairs & Small Tables on the veranda (visible in Photo #6/#7!)
    [-4.3, -2.5, 2.6, 4.7].forEach((cz, idx) => {
      const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.5), this.mat.darkFrame);
      chairSeat.position.set(-2.65, 0.5, cz);
      chairSeat.rotation.y = idx % 2 === 0 ? 0.25 : -0.25;
      chairSeat.castShadow = true;
      g.add(chairSeat);
      const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.5), this.mat.darkFrame);
      chairBack.position.set(-2.42, 0.72, cz);
      g.add(chairBack);
    });
    [-3.4, 3.65].forEach((tz) => {
      const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 12), this.mat.stucco);
      tbl.position.set(-2.7, 0.64, tz);
      g.add(tbl);
      const tLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.14, 0.56, 8), this.mat.darkFrame);
      tLeg.position.set(-2.7, 0.36, tz);
      g.add(tLeg);
    });

    // Potted Mediterranean Olive/Lemon Plant at South end (visible right side of Photo #6/#7)
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.42, 10), this.mat.terracottaPot);
    pot.position.set(-2.4, 0.31, 6.2);
    g.add(pot);
    const shrub = new THREE.Mesh(new THREE.SphereGeometry(0.52, 8, 7), this.mat.orangeFoliageLight);
    shrub.position.set(-2.4, 0.82, 6.2);
    shrub.castShadow = true;
    g.add(shrub);

    // Warm Golden Hour wall-wash lights for both suites
    [-3.6, 3.7].forEach((lz) => {
      const light = new THREE.PointLight(0xffc985, 0, 10);
      light.position.set(-2.5, 2.25, lz);
      g.add(light);
      this.nightLights.push({ light, maxIntensity: 3.4 });
    });
  }

  _buildOutdoorBBQ() {
    // Pin #9 — Outdoor Kitchen & BBQ Pergola (Photo #9)
    const g = new THREE.Group();
    g.position.set(8.1, 0, 8.9);
    g.rotation.y = -0.14;
    this.scene.add(g);

    // Geometric Blue/White Diamond Tile Patio (cleanly raised above lawn, y = 0.04 .. 0.16)
    const patio = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.12, 4.4), this._makeGeoTileMat(4, 3));
    patio.position.y = 0.1;
    patio.receiveShadow = true;
    patio.castShadow = true;
    g.add(patio);

    // Built-in White Stucco Outdoor Kitchen Back Wall + Counter + BBQ Chimney
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.38, 0.65), this.mat.stucco);
    backWall.position.set(0, 1.35, 1.72);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    g.add(backWall);

    // Mosaic tiled niche backsplash
    const niche = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.05, 0.08), this.mat.stuccoWarm);
    niche.position.set(-0.22, 1.65, 1.38);
    g.add(niche);

    // White BBQ Chimney (right side)
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.05, 0.72), this.mat.stucco);
    chimney.position.set(1.72, 3.04, 1.72);
    chimney.castShadow = true;
    g.add(chimney);

    // Charcoal Firebox Recess
    const firebox = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.68, 0.25), this.mat.darkFrame);
    firebox.position.set(1.62, 1.42, 1.38);
    g.add(firebox);

    // Rustic Wood Storage Cabinet (left side)
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.9, 0.66), this.mat.woodPost);
    cabinet.position.set(-1.88, 1.11, 1.44);
    cabinet.castShadow = true;
    g.add(cabinet);

    // Countertop
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 0.8), this.mat.stoneCoping);
    counter.position.set(-0.05, 1.04, 1.35);
    g.add(counter);

    // Timber Pergola Posts, Beams & Slanted Reed Roof (cleanly clears chimney!)
    [[-2.45, -1.55], [2.45, -1.55], [-2.45, 1.35], [2.45, 1.35]].forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 2.75, 10), this.mat.woodPost);
      post.position.set(px, 1.52, pz);
      post.castShadow = true;
      g.add(post);
    });
    const frontBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 5.4, 10), this.mat.woodPost);
    frontBeam.rotation.z = Math.PI / 2;
    frontBeam.position.set(0, 2.86, -1.55);
    g.add(frontBeam);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.1, 3.45), this.mat.reed);
    roof.position.set(0, 2.88, -0.15);
    roof.rotation.x = -0.1;
    roof.castShadow = true;
    g.add(roof);

    // Rustic Long Wooden Table & Bench
    const table = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 1.0), this.mat.woodPost);
    table.position.set(-0.2, 0.95, -0.35);
    table.castShadow = true;
    g.add(table);
    [-1.25, 1.25].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.76, 0.78), this.mat.woodDark);
      leg.position.set(-0.2 + lx, 0.54, -0.35);
      g.add(leg);
    });
    const bench = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.09, 0.38), this.mat.woodDark);
    bench.position.set(-0.2, 0.58, -1.12);
    bench.castShadow = true;
    g.add(bench);

    this._addStringLights(g, -2.0, 2.0, 2.7, -1.35, 5);
  }

  _buildTinyHouses() {
    // === #11 Tiny House I (West — horizontal orientation, Photo #10) ===
    const th1 = new THREE.Group();
    th1.position.set(-12.7, 0, -11.7);
    this.scene.add(th1);

    // Stepped Warm Cedar Deck (zero overlap with Tiny House II!)
    const deck1 = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.32, 4.0), this.mat.woodDeck);
    deck1.position.set(0, 0.16, 0.45);
    deck1.receiveShadow = true;
    deck1.castShadow = true;
    th1.add(deck1);

    const step1 = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.16, 0.48), this.mat.woodDeck);
    step1.position.set(0, 0.08, 2.69);
    step1.receiveShadow = true;
    th1.add(step1);

    // Corrugated White Modern Tiny House Body
    const body1 = new THREE.Mesh(new THREE.BoxGeometry(5.3, 2.6, 2.65), this.mat.corrugated);
    body1.position.set(0, 1.62, -0.22);
    body1.castShadow = true;
    body1.receiveShadow = true;
    th1.add(body1);

    // Angled Wood Brackets + Reed Sun Overhang (tucked cleanly under overhang — Photo #10)
    [-2.0, 0, 2.0].forEach((bx) => {
      const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.82, 8), this.mat.woodPost);
      brace.position.set(bx, 2.6, 1.32);
      brace.rotation.x = 0.72;
      th1.add(brace);
    });
    const overhang1 = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.08, 3.65), this.mat.reed);
    overhang1.position.set(0, 2.98, 0.25);
    overhang1.rotation.x = 0.05;
    overhang1.castShadow = true;
    th1.add(overhang1);

    // Recessed Interior + Dual Black-Framed Sliding Glass Doors
    [-1.22, 1.22].forEach((gx) => {
      const inner = new THREE.Mesh(new THREE.BoxGeometry(1.92, 2.1, 0.06), this.mat.interiorWarm);
      inner.position.set(gx, 1.48, 1.11);
      th1.add(inner);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(1.92, 2.1, 0.06), this.mat.glass);
      glass.position.set(gx, 1.48, 1.15);
      th1.add(glass);
      [-0.96, 0, 0.96].forEach((mx) => {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.16, 0.12), this.mat.darkFrame);
        bar.position.set(gx + mx, 1.48, 1.15);
        th1.add(bar);
      });
    });

    // Rattan Armchair + Side Table + Cactus Planter on Deck (Photo #10)
    const chair = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.68, 0.68), this.mat.reed);
    chair.position.set(-2.0, 0.66, 1.82);
    chair.rotation.y = 0.35;
    chair.castShadow = true;
    th1.add(chair);
    const sideTbl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.45, 10), this.mat.stoneWall);
    sideTbl.position.set(-1.15, 0.54, 1.82);
    th1.add(sideTbl);
    const planter1 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.44, 10), this.mat.terracottaPot);
    planter1.position.set(0, 0.54, 1.72);
    th1.add(planter1);

    const glow1 = new THREE.PointLight(0xffca82, 0, 8);
    glow1.position.set(0, 2.1, 1.9);
    th1.add(glow1);
    this.nightLights.push({ light: glow1, maxIntensity: 2.8 });

    // === #12 Tiny House II (East — vertical orientation, Photo #8) ===
    const th2 = new THREE.Group();
    th2.position.set(-7.9, 0, -12.1);
    this.scene.add(th2);

    const deck2 = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.32, 5.5), this.mat.woodDeck);
    deck2.position.set(0.35, 0.16, 0);
    deck2.receiveShadow = true;
    deck2.castShadow = true;
    th2.add(deck2);

    const body2 = new THREE.Mesh(new THREE.BoxGeometry(2.65, 2.6, 5.1), this.mat.corrugated);
    body2.position.set(-0.18, 1.62, 0);
    body2.castShadow = true;
    body2.receiveShadow = true;
    th2.add(body2);

    const overhang2 = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.08, 5.5), this.mat.reed);
    overhang2.position.set(0.22, 2.98, 0);
    overhang2.rotation.z = -0.05;
    overhang2.castShadow = true;
    th2.add(overhang2);

    [-1.2, 1.2].forEach((gz) => {
      const inner = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.1, 1.85), this.mat.interiorWarm);
      inner.position.set(1.15, 1.48, gz);
      th2.add(inner);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.1, 1.85), this.mat.glass);
      glass.position.set(1.19, 1.48, gz);
      th2.add(glass);
    });

    // Geometric blue-white tile entry path (cleanly separated from decks, y = 0.02 .. 0.06)
    const entryTile = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.05, 3.0), this._makeGeoTileMat(2, 3));
    entryTile.position.set(3.4, 0.025, 1.35);
    entryTile.receiveShadow = true;
    th2.add(entryTile);

    const glow2 = new THREE.PointLight(0xffca82, 0, 8);
    glow2.position.set(1.8, 2.1, 0);
    th2.add(glow2);
    this.nightLights.push({ light: glow2, maxIntensity: 2.8 });

    // === #13 Tiny House Private Covered Terrace (cleanly abuts #12's NE corner — Photo #8) ===
    const t13 = new THREE.Group();
    t13.position.set(-3.7, 0, -13.5);
    this.scene.add(t13);

    const deck13 = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.32, 2.8), this.mat.woodDeck);
    deck13.position.y = 0.16;
    deck13.receiveShadow = true;
    deck13.castShadow = true;
    t13.add(deck13);

    [[-1.82, -1.22], [1.82, -1.22], [-1.82, 1.22], [1.82, 1.22]].forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 2.52, 8), this.mat.woodPost);
      post.position.set(px, 1.54, pz);
      post.castShadow = true;
      t13.add(post);
    });
    const roof13 = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.08, 3.1), this.mat.reed);
    roof13.position.y = 2.82;
    roof13.castShadow = true;
    t13.add(roof13);

    // Cushioned 2-seat Garden Sofa + Round Bistro Table & Chairs (Photo #8)
    const sofa13 = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.42, 0.82), this.mat.woodPost);
    sofa13.position.set(0.8, 0.52, -0.45);
    t13.add(sofa13);
    const cush13 = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.32, 0.68), this.mat.cushionCream);
    cush13.position.set(0.8, 0.78, -0.5);
    t13.add(cush13);

    const bistroTbl = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.05, 14), this.mat.stucco);
    bistroTbl.position.set(-0.92, 0.94, -0.2);
    t13.add(bistroTbl);
    const bistroLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.16, 0.6, 8), this.mat.darkFrame);
    bistroLeg.position.set(-0.92, 0.62, -0.2);
    t13.add(bistroLeg);

    this._addStringLights(t13, -1.6, 1.6, 2.66, 1.15, 4);
  }

  _addStringLights(parent, xStart, xEnd, y, z, count) {
    const bulbGeo = new THREE.SphereGeometry(0.075, 8, 8);
    for (let i = 0; i < count; i++) {
      const t = count > 1 ? i / (count - 1) : 0.5;
      const bx = xStart + (xEnd - xStart) * t;
      const sag = Math.sin(t * Math.PI) * 0.15;
      const mat = new THREE.MeshStandardMaterial({
        color: 0xfff3d1,
        emissive: 0xffb347,
        emissiveIntensity: 0.22,
        roughness: 0.2,
      });
      const bulb = new THREE.Mesh(bulbGeo, mat);
      bulb.position.set(bx, y - sag, z);
      parent.add(bulb);
      this.emissiveBulbs.push(mat);
    }
    const pLight = new THREE.PointLight(0xffba63, 0, 11);
    pLight.position.set((xStart + xEnd) / 2, y - 0.5, z * 0.45);
    parent.add(pLight);
    this.nightLights.push({ light: pLight, maxIntensity: 4.0 });
  }

  _buildPalmTrees() {
    // Carefully spaced so NO frond clips into any roof, pergola, or Garden Lodge wall!
    const palmCoords = [
      // West border of Central Palm Garden (#8)
      [4.5, -2.0, 5.2],
      [4.5, 0.8, 5.7],
      [4.2, 3.6, 5.0],
      // East border of Central Palm Garden (neatly spaced in front of #6 & #7 without touching facade!)
      [11.9, -2.5, 5.4],
      [12.1, 0.2, 5.6],
      [12.0, 3.0, 5.2],
      [12.2, 5.6, 4.9],
      // North palm accent
      [7.8, -5.2, 5.5],
      // Poolside palms (Photo #1 & #5)
      [-13.0, 6.8, 5.6],
      [-12.0, 10.7, 5.2],
      [-8.8, 11.4, 4.8],
      [-0.2, 11.2, 5.0],
    ];

    // Pre-build a graceful drooping arched palm frond geometry once for high performance & realism
    this._palmFrondGeo = this._createCurvedFrondGeo();

    palmCoords.forEach(([x, z, h], i) => {
      this._addPalmTree(x, z, h, i);
    });

    // Iconic Tall Norfolk Pine beside Chill-Out Pergola #1 (Photo #5)
    this._addNorfolkPine(-14.1, 1.9, 8.0);
  }

  _createCurvedFrondGeo() {
    // Graceful arched multi-segment frond tapering naturally to a drooping tip
    const segs = 7;
    const positions = [];
    const indices = [];
    const len = 2.45;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const z = t * len;
      const y = Math.sin(t * Math.PI * 0.72) * 0.62 - t * t * 0.65;
      const halfW = Math.sin(Math.pow(t, 0.7) * Math.PI) * 0.44;
      const droopY = y - halfW * 0.22;
      // Left edge, center spine, right edge
      positions.push(-halfW, droopY, z);
      positions.push(0, y, z);
      positions.push(halfW, droopY, z);
    }
    for (let i = 0; i < segs; i++) {
      const row = i * 3;
      const next = (i + 1) * 3;
      indices.push(row, next, row + 1, row + 1, next, next + 1);
      indices.push(row + 1, next + 1, row + 2, row + 2, next + 1, next + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  _addPalmTree(x, z, height, idx) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    // Gently curved natural palm trunk via TubeGeometry
    const leanX = ((idx % 3) - 1) * 0.32;
    const leanZ = (((idx + 1) % 3) - 1) * 0.28;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(leanX * 0.4, height * 0.55, leanZ * 0.4),
      new THREE.Vector3(leanX, height, leanZ)
    );
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.21, 8, false), this.mat.palmTrunk);
    trunk.castShadow = true;
    g.add(trunk);

    const crown = new THREE.Group();
    crown.position.set(leanX, height, leanZ);
    g.add(crown);

    // 11 gracefully arched fronds in two natural tiers
    for (let f = 0; f < 11; f++) {
      const angle = (f / 11) * Math.PI * 2 + idx * 0.45;
      const fg = new THREE.Group();
      fg.rotation.y = angle;
      const frond = new THREE.Mesh(this._palmFrondGeo, this.mat.palmLeaf);
      frond.rotation.x = f % 2 === 0 ? -0.18 : 0.08;
      frond.scale.setScalar(f % 2 === 0 ? 0.92 : 1.05);
      frond.castShadow = true;
      fg.add(frond);
      crown.add(fg);
    }

    crown.userData.phase = idx * 0.85;
    this.swayingFronds.push(crown);
    this.scene.add(g);
  }

  _addNorfolkPine(x, z, height) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.32, height, 8), this.mat.palmTrunk);
    trunk.position.y = height / 2;
    trunk.castShadow = true;
    g.add(trunk);

    const pineMat = new THREE.MeshStandardMaterial({ color: 0x2f5b2d, roughness: 0.9, flatShading: true });
    for (let tier = 0; tier < 6; tier++) {
      const r = 2.2 - tier * 0.3;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, 1.55, 10), pineMat);
      cone.position.y = 2.1 + tier * 1.1;
      cone.rotation.y = tier * 0.6;
      cone.castShadow = true;
      g.add(cone);
    }
    this.scene.add(g);
  }

  _buildCitrusOrchard() {
    // Organic multi-cluster Mediterranean orange trees along North & East groves
    const citrusCoords = [
      [-0.6, -13.4], [2.5, -13.6], [5.8, -12.9], [9.1, -13.6], [12.4, -12.6], [15.6, -13.3], [18.5, -12.2],
      [0.6, -10.9], [4.5, -10.4], [8.2, -9.8], [11.6, -10.2], [15.0, -9.8],
      // East orchard behind Garden Pavilion
      [22.2, -7.2], [22.4, -3.2], [22.2, 1.0], [22.5, 5.2], [22.0, 9.2],
      // Garden & courtyard accents (cleanly placed away from buildings)
      [13.4, 10.6], [3.2, 11.7], [-14.2, 9.5], [-8.4, -3.2],
    ];

    const trunkGeo = new THREE.CylinderGeometry(0.11, 0.17, 1.25, 7);
    const puffGeo = new THREE.SphereGeometry(0.88, 9, 7);
    const orangeGeo = new THREE.SphereGeometry(0.1, 6, 5);

    citrusCoords.forEach(([x, z], idx) => {
      const g = new THREE.Group();
      const s = 0.85 + (idx % 4) * 0.12;
      g.position.set(x, 0, z);
      g.scale.setScalar(s);

      const trunk = new THREE.Mesh(trunkGeo, this.mat.palmTrunk);
      trunk.position.y = 0.62;
      trunk.castShadow = true;
      g.add(trunk);

      // 4 organic overlapping foliage clusters for lush rounded crown
      const offsets = [
        [0, 2.25, 0, 1.15],
        [0.65, 1.9, 0.35, 0.85],
        [-0.6, 1.95, 0.3, 0.85],
        [0.05, 1.9, -0.62, 0.88],
      ];
      offsets.forEach(([ox, oy, oz, os], oi) => {
        const puff = new THREE.Mesh(
          puffGeo,
          oi % 2 === 0 ? this.mat.orangeFoliage : this.mat.orangeFoliageLight
        );
        puff.position.set(ox, oy, oz);
        puff.scale.setScalar(os);
        puff.castShadow = true;
        puff.receiveShadow = true;
        g.add(puff);
      });

      // Tiny bright Valencian oranges peeking out
      for (let o = 0; o < 6; o++) {
        const a = o * 1.05 + idx;
        const fruit = new THREE.Mesh(orangeGeo, this.mat.orangeFruit);
        fruit.position.set(Math.cos(a) * 1.12, 1.75 + (o % 3) * 0.32, Math.sin(a) * 1.12);
        g.add(fruit);
      }

      this.scene.add(g);
    });
  }

  _buildHotspotRings() {
    const ringGeo = new THREE.RingGeometry(0.5, 0.74, 28);
    ringGeo.rotateX(-Math.PI / 2);

    const catColors = {
      accommodation: 0xc86d51,
      pool: 0x238ea6,
      dining: 0x4b7252,
      access: 0x527387,
    };

    this.hotspots.forEach((h) => {
      const mat = new THREE.MeshBasicMaterial({
        color: catColors[h.category] || 0x14535c,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, mat);
      ring.position.set(h.pos3d.x, 0.06, h.pos3d.z);
      this.scene.add(ring);
      this.ringMarkers.set(h.id, ring);
    });
  }

  setSunsetMode(enabled) {
    this.isSunset = enabled;
    if (enabled) {
      this.skyUniforms.topColor.value.setHex(0x1b203b);
      this.skyUniforms.midColor.value.setHex(0x6d4a66);
      this.skyUniforms.bottomColor.value.setHex(0xe8905c);
      this.skyUniforms.sunDir.value.set(-0.78, 0.16, -0.45).normalize();
      this.skyUniforms.sunColor.value.setHex(0xffa458);
      this.skyUniforms.sunGlow.value = 0.75;

      this.scene.fog = new THREE.FogExp2(0x473545, 0.0075);
      this.hemiLight.color.setHex(0xffb485);
      this.hemiLight.groundColor.setHex(0x282936);
      this.hemiLight.intensity = 0.58;
      this.sunLight.color.setHex(0xff9452);
      this.sunLight.intensity = 1.45;
      this.sunLight.position.set(-30, 11, -16);
      this.fillLight.color.setHex(0x6277ad);
      this.fillLight.intensity = 0.38;
      this.renderer.toneMappingExposure = 1.04;
      this.mat.interiorWarm.emissiveIntensity = 0.85;
    } else {
      this.skyUniforms.topColor.value.setHex(0x5598cc);
      this.skyUniforms.midColor.value.setHex(0x9ecce6);
      this.skyUniforms.bottomColor.value.setHex(0xeef3f4);
      this.skyUniforms.sunDir.value.set(0.45, 0.65, 0.35).normalize();
      this.skyUniforms.sunColor.value.setHex(0xfff5dc);
      this.skyUniforms.sunGlow.value = 0.35;

      this.scene.fog = new THREE.FogExp2(0xd8e8f2, 0.0062);
      this.hemiLight.color.setHex(0xdff1ff);
      this.hemiLight.groundColor.setHex(0x8a9574);
      this.hemiLight.intensity = 0.92;
      this.sunLight.color.setHex(0xfff5e4);
      this.sunLight.intensity = 2.2;
      this.sunLight.position.set(24, 34, 18);
      this.fillLight.color.setHex(0x9bd2ea);
      this.fillLight.intensity = 0.45;
      this.renderer.toneMappingExposure = 1.06;
      this.mat.interiorWarm.emissiveIntensity = 0.08;
    }

    this.nightLights.forEach(({ light, maxIntensity }) => {
      light.intensity = enabled ? maxIntensity : 0;
    });
    this.emissiveBulbs.forEach((mat) => {
      mat.emissiveIntensity = enabled ? 2.6 : 0.22;
    });
    if (this.poolWater) {
      this.poolWater.material.emissiveIntensity = enabled ? 0.56 : 0.16;
    }
  }

  flyTo(posArr, targetArr, duration = 1.05) {
    this.camAnim = {
      startPos: this.camera.position.clone(),
      endPos: new THREE.Vector3(...posArr),
      startTarget: this.controls.target.clone(),
      endTarget: new THREE.Vector3(...targetArr),
      elapsed: 0,
      duration,
    };
  }

  resetView() {
    this.flyTo(
      [this.defaultCamPos.x, this.defaultCamPos.y, this.defaultCamPos.z],
      [this.defaultTarget.x, this.defaultTarget.y, this.defaultTarget.z],
      0.95
    );
  }

  highlightHotspot(activeId) {
    this.ringMarkers.forEach((ring, id) => {
      if (id === activeId) {
        ring.material.opacity = 0.92;
        ring.scale.setScalar(1.45);
      } else {
        ring.material.opacity = 0.35;
        ring.scale.setScalar(1.0);
      }
    });
  }

  projectToScreen(pos3d) {
    const v = new THREE.Vector3(pos3d.x, pos3d.y, pos3d.z);
    v.project(this.camera);
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    return {
      x: (v.x * 0.5 + 0.5) * width,
      y: (-v.y * 0.5 + 0.5) * height,
      visible: v.z >= -1 && v.z <= 1,
    };
  }

  _handleResize() {
    const w = this.canvas.parentElement.clientWidth || window.innerWidth;
    const h = this.canvas.parentElement.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  update(onAfterCamera) {
    if (!this.isActive) return;

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;

    if (this.camAnim) {
      this.camAnim.elapsed += dt;
      const p = Math.min(this.camAnim.elapsed / this.camAnim.duration, 1);
      const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      this.camera.position.lerpVectors(this.camAnim.startPos, this.camAnim.endPos, ease);
      this.controls.target.lerpVectors(this.camAnim.startTarget, this.camAnim.endTarget, ease);
      if (p >= 1) this.camAnim = null;
    }

    this.controls.update();

    // Gentle Mediterranean breeze on arched palm crowns
    for (let i = 0; i < this.swayingFronds.length; i++) {
      const c = this.swayingFronds[i];
      c.rotation.z = Math.sin(t * 1.15 + c.userData.phase) * 0.04;
      c.rotation.x = Math.cos(t * 0.9 + c.userData.phase) * 0.025;
    }

    // Subtle breeze on draped white curtains
    for (let i = 0; i < this.curtains.length; i++) {
      const cur = this.curtains[i];
      cur.rotation.z = Math.sin(t * 1.4 + cur.userData.phase) * 0.035;
    }

    // Gentle pool surface shimmer + drifting underwater caustics
    if (this.poolWater) {
      const posAttr = this.poolWater.geometry.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        const px = posAttr.getX(i);
        const pz = posAttr.getZ(i);
        const wave = Math.sin(px * 1.4 + t * 2.0) * 0.018 + Math.cos(pz * 1.8 + t * 1.6) * 0.015;
        posAttr.setY(i, wave);
      }
      posAttr.needsUpdate = true;
    }
    if (this.causticsTex) {
      this.causticsTex.offset.x = Math.sin(t * 0.25) * 0.08;
      this.causticsTex.offset.y = Math.cos(t * 0.2) * 0.08;
    }

    this.renderer.render(this.scene, this.camera);
    if (onAfterCamera) onAfterCamera();
  }
}

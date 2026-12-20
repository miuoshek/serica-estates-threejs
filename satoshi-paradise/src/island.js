// Hero scene: a tropical island at golden hour, drawn entirely in code (no downloads).
// It stands in for the real project until renders of Satoshi Paradise exist, and the page says so.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const SUN = new THREE.Vector3(-0.42, 0.075, -1).normalize();
const C = {
  zenith: new THREE.Color(0x2c4a63),
  horizon: new THREE.Color(0xf2b27a),
  glow: new THREE.Color(0xffc98a),
  sun: new THREE.Color(0xfff1d6),
  deep: new THREE.Color(0x0d3a44),
  shallow: new THREE.Color(0x2f9c96),
};

// Island height in metres. Kept on the CPU so palms can sit on the same surface.
const ISLAND = { x: 6, z: -70, r: 52 };
function islandHeight(x, z) {
  const dx = x - ISLAND.x, dz = z - ISLAND.z;
  const a = Math.atan2(dz, dx);
  const rr = ISLAND.r * (1 + 0.16 * Math.sin(a * 3 + 0.6) + 0.08 * Math.sin(a * 7 + 2.1));
  const d = Math.hypot(dx, dz) / rr;
  const hill = 17 * Math.exp(-d * d * 3.2) + 6 * Math.exp(-((dx + 14) ** 2 + (dz + 10) ** 2) / 260);
  const beach = 2.4 * (1 - THREE.MathUtils.smoothstep(d, 0.55, 1.05));
  const bumps = 0.7 * Math.sin(x * 0.21) * Math.cos(z * 0.17) * Math.exp(-d * d);
  return hill + beach + bumps - 1.3;
}

const shaderCommon = `
  uniform vec3 uSun, uZenith, uHorizon, uGlow, uSunCol;
  vec3 skyColor(vec3 dir) {
    float h = clamp(dir.y, -0.2, 1.0);
    vec3 col = mix(uHorizon, uZenith, smoothstep(0.0, 0.55, h));
    col = mix(col, uHorizon * 0.55, smoothstep(0.0, -0.2, h));
    float s = max(dot(dir, uSun), 0.0);
    col += uGlow * (pow(s, 6.0) * 0.55 + pow(s, 40.0) * 0.6);
    return col;
  }
`;

function makeSky(uniforms) {
  const m = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: `${shaderCommon}
      varying vec3 vDir;
      #include <common>
      void main(){
        vec3 dir = normalize(vDir);
        vec3 col = skyColor(dir);
        float s = dot(dir, uSun);
        col += uSunCol * smoothstep(0.9994, 0.9997, s) * 6.0;
        float band = sin(dir.x * 9.0 + sin(dir.z * 5.0) * 1.5) * 0.5 + 0.5;
        float clouds = smoothstep(0.55, 0.95, band) * smoothstep(0.02, 0.09, dir.y) * smoothstep(0.24, 0.1, dir.y);
        col = mix(col, uGlow * 1.05 + vec3(0.06), clouds * 0.35);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), m);
  sky.frustumCulled = false;
  return sky;
}

function makeOcean(uniforms, segments) {
  const g = new THREE.PlaneGeometry(1800, 1800, segments, segments);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorld; varying vec3 vNormal;
      vec3 wave(vec2 p, vec2 dir, float amp, float len, float speed, inout vec3 n) {
        float k = 6.28318 / len;
        float f = k * dot(dir, p) - speed * k * uTime;
        n.x -= dir.x * amp * k * cos(f);
        n.z -= dir.y * amp * k * cos(f);
        return vec3(0.0, amp * sin(f), 0.0);
      }
      void main(){
        vec3 p = (modelMatrix * vec4(position, 1.0)).xyz;
        float fade = 1.0 - smoothstep(150.0, 700.0, length(p.xz - cameraPosition.xz));
        vec3 n = vec3(0.0, 1.0, 0.0);
        vec3 d = vec3(0.0);
        d += wave(p.xz, normalize(vec2(0.3, 1.0)), 0.32, 24.0, 2.2, n);
        d += wave(p.xz, normalize(vec2(-0.7, 1.0)), 0.18, 13.0, 1.7, n);
        d += wave(p.xz, normalize(vec2(1.0, 0.4)), 0.09, 7.0, 1.3, n);
        d += wave(p.xz, normalize(vec2(-0.2, -1.0)), 0.05, 3.7, 1.0, n);
        p += d * fade;
        vNormal = normalize(mix(vec3(0.0, 1.0, 0.0), n, fade));
        vWorld = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `${shaderCommon}
      uniform vec3 uDeep, uShallow, uIsland; uniform float uTime;
      varying vec3 vWorld; varying vec3 vNormal;
      #include <common>
      void main(){
        vec3 V = normalize(cameraPosition - vWorld);
        float dist = length(cameraPosition - vWorld);
        vec2 q = vWorld.xz * 0.9;
        vec3 ripple = vec3(sin(q.x + uTime * 1.6) * 0.04 + sin(q.y * 1.7 - uTime * 2.1) * 0.03, 0.0, cos(q.y + uTime * 1.3) * 0.04 + sin(q.x * 1.3 + uTime) * 0.03);
        vec3 N = normalize(vNormal + ripple * (1.0 - smoothstep(20.0, 260.0, dist)));
        vec3 R = reflect(-V, N); R.y = abs(R.y);
        float fres = 0.03 + 0.97 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
        float isl = length(vWorld.xz - uIsland.xy) / uIsland.z;
        vec3 body = mix(uShallow, uDeep, smoothstep(0.95, 1.9, isl));
        body *= 0.55 + 0.45 * max(dot(N, uSun), 0.0) + 0.25;
        vec3 col = mix(body, skyColor(R), fres);
        col += uSunCol * pow(max(dot(R, uSun), 0.0), 380.0) * 7.0;
        col += uGlow * pow(max(dot(R, uSun), 0.0), 18.0) * 0.18;
        float foam = smoothstep(1.05, 0.98, isl) * (0.55 + 0.45 * sin(isl * 90.0 - uTime * 1.4));
        col = mix(col, vec3(0.95, 0.9, 0.82), foam * 0.55);
        float haze = smoothstep(120.0, 850.0, dist);
        col = mix(col, uHorizon * 0.92, haze);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  return mesh;
}

function makeIsland(segments) {
  const size = ISLAND.r * 3;
  const g = new THREE.PlaneGeometry(size, size, segments, segments);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position, colors = new Float32Array(pos.count * 3);
  const sand = new THREE.Color(0xe8d2a6), wet = new THREE.Color(0xb89c72), jungle = new THREE.Color(0x2f5a2c), jungle2 = new THREE.Color(0x46703a), rock = new THREE.Color(0x5d5a4a);
  const col = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + ISLAND.x, z = pos.getZ(i) + ISLAND.z, h = islandHeight(x, z);
    pos.setY(i, h);
    const slope = Math.abs(islandHeight(x + 1, z) - h) + Math.abs(islandHeight(x, z + 1) - h);
    if (h < 0.15) col.copy(wet);
    else if (h < 1.5) col.copy(sand);
    else { col.copy(jungle).lerp(jungle2, 0.5 + 0.5 * Math.sin(x * 0.3) * Math.cos(z * 0.25)); if (slope > 1.4) col.lerp(rock, 0.5); }
    colors.set([col.r, col.g, col.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  mesh.position.set(ISLAND.x, 0, ISLAND.z);
  return mesh;
}

function makeDistantIslands() {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0x8c7c78, fog: true });
  [[-260, -420, 120, 16], [-120, -520, 70, 10], [320, -460, 150, 20], [520, -380, 90, 12]].forEach(([x, z, w, h]) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat);
    m.scale.set(w, h, w * 0.35); m.position.set(x, -1, z); group.add(m);
  });
  return group;
}

function makePalms(count) {
  const leaf = (len) => {
    const g = new THREE.PlaneGeometry(len, 0.55, 8, 1);
    g.translate(len / 2, 0, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), t = x / len; p.setY(i, p.getY(i) * (1 - t * 0.85)); p.setZ(i, -0.9 * t * t * len * 0.45); }
    g.rotateX(-Math.PI / 2);
    return g;
  };
  const leaves = [];
  for (let i = 0; i < 9; i++) { const g = leaf(2.6 + (i % 3) * 0.3); g.rotateZ(0.25); g.rotateY((i / 9) * Math.PI * 2); leaves.push(g); }
  const crownGeo = mergeGeometries(leaves);
  const trunkGeo = new THREE.CylinderGeometry(0.11, 0.2, 1, 6, 4); trunkGeo.translate(0, 0.5, 0);
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x7a6248, roughness: 1 }), count);
  const crowns = new THREE.InstancedMesh(crownGeo, new THREE.MeshStandardMaterial({ color: 0x2f5426, roughness: 0.85, side: THREE.DoubleSide }), count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  let placed = 0, seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let tries = 0; placed < count && tries < count * 60; tries++) {
    const a = rnd() * Math.PI * 2, r = ISLAND.r * (0.45 + rnd() * 0.75);
    const x = ISLAND.x + Math.cos(a) * r, z = ISLAND.z + Math.sin(a) * r, h = islandHeight(x, z);
    if (h < 0.9 || h > 5.5) continue;
    const height = 6 + rnd() * 5, lean = (rnd() - 0.5) * 0.35;
    e.set(lean, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.35); q.setFromEuler(e);
    p.set(x, h - 0.2, z);
    m.compose(p, q, s.set(1, height, 1)); trunks.setMatrixAt(placed, m);
    const top = new THREE.Vector3(0, height, 0).applyQuaternion(q).add(p);
    e.set(0, rnd() * Math.PI * 2, 0); q.setFromEuler(e);
    m.compose(top, q, s.setScalar(1.1 + rnd() * 0.5)); crowns.setMatrixAt(placed, m);
    placed++;
  }
  trunks.count = crowns.count = placed;
  const g = new THREE.Group(); g.add(trunks, crowns); return g;
}

export function createIsland(canvas, { reduceMotion = false } = {}) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: new URLSearchParams(location.search).has('capture') }); }
  catch { return false; }
  const small = matchMedia('(max-width: 760px)').matches;
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(C.horizon.clone().multiplyScalar(0.9), 160, 900);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 2000);

  const uniforms = {
    uTime: { value: 0 }, uSun: { value: SUN }, uZenith: { value: C.zenith }, uHorizon: { value: C.horizon }, uGlow: { value: C.glow }, uSunCol: { value: C.sun },
    uDeep: { value: C.deep }, uShallow: { value: C.shallow }, uIsland: { value: new THREE.Vector3(ISLAND.x, ISLAND.z, ISLAND.r * 1.05) },
  };
  scene.add(makeSky(uniforms));
  scene.add(makeOcean(uniforms, small ? 160 : 256));
  scene.add(makeIsland(small ? 110 : 170));
  scene.add(makeDistantIslands());
  scene.add(makePalms(small ? 45 : 80));

  scene.add(new THREE.HemisphereLight(0xffd9b0, 0x1f3a3a, 1.25));
  const sun = new THREE.DirectionalLight(0xffc58a, 3.2); sun.position.copy(SUN).multiplyScalar(300); scene.add(sun);
  const fill = new THREE.DirectionalLight(0x9ec9e0, 0.6); fill.position.set(40, 60, 120); scene.add(fill);

  // Camera: low over the water; scrolling through the hero lifts it and moves it toward the island.
  const base = new THREE.Vector3(-4, 4.2, 70), look = new THREE.Vector3(2, 7, -70);
  let px = 0, py = 0, sx = 0, sy = 0, scroll = 0;
  addEventListener('pointermove', (e) => { px = e.clientX / innerWidth - 0.5; py = e.clientY / innerHeight - 0.5; }, { passive: true });
  const hero = canvas.closest('section') || canvas;
  const onScroll = () => { scroll = THREE.MathUtils.clamp(scrollY / Math.max(1, hero.offsetHeight), 0, 1); if (reduceMotion) draw(0); };
  addEventListener('scroll', onScroll, { passive: true });

  function draw(t) {
    uniforms.uTime.value = t;
    sx += (px - sx) * 0.04; sy += (py - sy) * 0.04;
    const e = scroll * scroll * (3 - 2 * scroll);
    camera.position.set(base.x + sx * 3 + Math.sin(t * 0.07) * 1.2, base.y + e * 9 - sy * 1.2 + Math.sin(t * 0.21) * 0.15, base.z - e * 34);
    camera.lookAt(look.x + sx * 2, look.y - e * 2, look.z);
    renderer.render(scene, camera);
  }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 0.8 ? 62 : 42; camera.updateProjectionMatrix();
    draw(uniforms.uTime.value);
  }
  new ResizeObserver(resize).observe(canvas);
  onScroll(); resize();

  let visible = true, raf = 0;
  const t0 = performance.now();
  const loop = () => {
    cancelAnimationFrame(raf);
    if (reduceMotion) return;
    raf = requestAnimationFrame(function frame(now) {
      if (!visible || document.hidden) return;
      draw((now - t0) / 1000);
      raf = requestAnimationFrame(frame);
    });
  };
  new IntersectionObserver((es) => { visible = es.some((x) => x.isIntersecting); if (visible) loop(); }).observe(canvas);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loop(); });
  loop();
  // Lets the screenshot script render chosen moments without waiting on animation frames.
  if (new URLSearchParams(location.search).has('capture')) window.__island = { draw, setScroll: (v) => { scroll = v; } };
  return true;
}

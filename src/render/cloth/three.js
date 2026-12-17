// Option C: draw the simulated cloth with three.js (loaded on demand, so it costs nothing until
// this view is picked). Physically based material, soft key light plus sky light, and the cloth
// casts a shadow on itself.
import { CAMERA_D, LIGHT } from "./sim.js";

export async function createThree(canvas, tex) {
  const THREE = await import("three");
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }); } catch { return null; }
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f98, 1.25));
  const key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.002;
  key.shadow.radius = 4;
  scene.add(key, key.target);
  const texture = new THREE.CanvasTexture(tex);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const material = new THREE.MeshStandardMaterial({ map: texture, side: THREE.DoubleSide, alphaTest: 0.04, roughness: 0.82, metalness: 0 });
  const depthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: texture, alphaTest: 0.04 });
  let mesh = null, geo = null, bound = null;
  return {
    kind: "three",
    draw(sim, view) {
      if (bound !== sim) {
        if (mesh) { scene.remove(mesh); geo.dispose(); }
        geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(sim.pos.length), 3).setUsage(THREE.DynamicDrawUsage));
        // three's v runs bottom-up; flip so the design is upright
        const uv = new Float32Array(sim.uv.length);
        for (let i = 0; i < uv.length; i += 2) { uv[i] = sim.uv[i]; uv[i + 1] = 1 - sim.uv[i + 1]; }
        geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
        geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(sim.pos.length), 3));
        // with y flipped into three's y-up space the sim's triangles wind counter-clockwise,
        // so their front faces the camera and matches the sim's normals
        geo.setIndex(new THREE.BufferAttribute(sim.index, 1));
        mesh = new THREE.Mesh(geo, material);
        mesh.customDepthMaterial = depthMaterial;
        mesh.castShadow = mesh.receiveShadow = true;
        scene.add(mesh);
        bound = sim;
      }
      const p = geo.attributes.position.array, nrm = geo.attributes.normal.array;
      for (let i = 0; i < p.length; i += 3) {
        p[i] = sim.pos[i]; p[i + 1] = -sim.pos[i + 1]; p[i + 2] = sim.pos[i + 2];
        nrm[i] = sim.normals[i]; nrm[i + 1] = -sim.normals[i + 1]; nrm[i + 2] = sim.normals[i + 2];
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.normal.needsUpdate = true;
      geo.computeBoundingSphere();
      const cx = view.x + view.w / 2, cy = -(view.y + view.h / 2);
      camera.position.set(cx, cy, CAMERA_D);
      camera.lookAt(cx, cy, 0);
      camera.aspect = view.w / view.h;
      camera.fov = (2 * Math.atan(view.h / 2 / CAMERA_D) * 180) / Math.PI;
      camera.updateProjectionMatrix();
      key.position.set(cx + LIGHT[0] * 3, cy - LIGHT[1] * 3, LIGHT[2] * 3);
      key.target.position.set(cx, cy, 0);
      const ext = Math.max(view.w, view.h) * 0.75;
      Object.assign(key.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 0.1, far: 8 });
      key.shadow.camera.updateProjectionMatrix();
      renderer.setSize(canvas.width, canvas.height, false);
      renderer.render(scene, camera);
    },
    dispose() { geo?.dispose(); material.dispose(); depthMaterial.dispose(); texture.dispose(); renderer.dispose(); renderer.forceContextLoss(); },
  };
}

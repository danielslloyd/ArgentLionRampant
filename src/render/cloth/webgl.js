// Option B: draw the simulated cloth with raw WebGL. The mesh is uploaded each frame and lit per
// pixel with the same light and perspective as the 2D renderer. Returns null without WebGL.
import { CAMERA_D, LIGHT } from "./sim.js";

const VS = `
attribute vec3 aPos; attribute vec3 aNrm; attribute vec2 aUv;
uniform vec4 uView; uniform float uD;
varying vec2 vUv; varying vec3 vNrm;
void main() {
  vec2 c = uView.xy + uView.zw * 0.5;
  float f = uD / (uD - aPos.z);
  vec2 s = c + (aPos.xy - c) * f;
  vec2 ndc = (s - uView.xy) / uView.zw * 2.0 - 1.0;
  gl_Position = vec4(ndc.x, -ndc.y, -aPos.z * 0.1, 1.0);
  vUv = aUv; vNrm = aNrm;
}`;
const FS = `
precision mediump float;
uniform sampler2D uTex; uniform vec3 uLight;
varying vec2 vUv; varying vec3 vNrm;
void main() {
  vec4 c = texture2D(uTex, vUv);
  if (c.a < 0.01) discard;
  vec3 n = normalize(vNrm);
  if (n.z < 0.0) n = -n;
  float diff = max(dot(n, uLight), 0.0);
  vec3 h = normalize(uLight + vec3(0.0, 0.0, 1.0));
  float spec = pow(max(dot(n, h), 0.0), 24.0) * 0.12;
  gl_FragColor = vec4(c.rgb * (0.5 + 0.62 * diff) + spec * c.a, c.a);
}`;

export function createWebGL(canvas, tex, { preserve = false } = {}) {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: true, preserveDrawingBuffer: preserve });
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const loc = (n) => gl.getAttribLocation(prog, n);
  const bufPos = gl.createBuffer(), bufNrm = gl.createBuffer(), bufUv = gl.createBuffer(), bufIdx = gl.createBuffer();
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const uint32 = !!gl.getExtension("OES_element_index_uint");
  let uploaded = null, count = 0;
  return {
    kind: "webgl",
    draw(sim, view) {
      if (uploaded !== sim) {
        gl.bindBuffer(gl.ARRAY_BUFFER, bufUv); gl.bufferData(gl.ARRAY_BUFFER, sim.uv, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufIdx);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, uint32 ? sim.index : Uint16Array.from(sim.index), gl.STATIC_DRAW);
        count = sim.index.length; uploaded = sim;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const attr = (buf, data, name, size) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
        const l = loc(name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0);
      };
      attr(bufPos, sim.pos, "aPos", 3);
      attr(bufNrm, sim.normals, "aNrm", 3);
      attr(bufUv, null, "aUv", 2);
      gl.uniform4f(gl.getUniformLocation(prog, "uView"), view.x, view.y, view.w, view.h);
      gl.uniform1f(gl.getUniformLocation(prog, "uD"), CAMERA_D);
      gl.uniform3f(gl.getUniformLocation(prog, "uLight"), ...LIGHT);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufIdx);
      gl.drawElements(gl.TRIANGLES, count, uint32 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0);
    },
    dispose() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}

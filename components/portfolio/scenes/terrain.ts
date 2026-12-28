/**
 * A low-poly island drawn with WebGL: flat-shaded faces, a turning model and a
 * sun that moves. One canvas and one context serve every visit to the scene.
 */
type Island = { canvas: HTMLCanvasElement; draw(turn: number): void };
let cached: Island | null | undefined;

const vertex = `
attribute vec3 at;
attribute vec3 normal;
attribute vec3 tint;
uniform float turn;
uniform float aspect;
varying vec3 n;
varying vec3 rock;
mat3 spin(float a) { return mat3(cos(a), 0., -sin(a), 0., 1., 0., sin(a), 0., cos(a)); }
void main() {
  vec3 p = spin(turn) * at;
  float c = cos(.56), s = sin(.56);
  p = vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
  float depth = 3.6 - p.z;
  float fit = min(1., aspect / 1.55);
  gl_Position = vec4(p.x * 3.9 * fit / aspect, (p.y - .11) * 3.9 * fit, -p.z * .2 * depth, depth);
  n = spin(turn) * normal;
  rock = tint;
}`;
const fragment = `
precision mediump float;
uniform vec3 sun;
varying vec3 n;
varying vec3 rock;
void main() {
  float lit = max(dot(normalize(n), sun), 0.0);
  vec3 colour = rock * (vec3(.30, .34, .46) + vec3(1.05, .84, .62) * lit);
  gl_FragColor = vec4(colour, 1.0);
}`;

/** Height of the ground, from -1..1 across the island. */
function height(x: number, z: number) {
  const peak = (px: number, pz: number, wide: number, high: number) =>
    high * Math.max(0, 1 - Math.hypot(x - px, z - pz) / wide) ** 1.5;
  const rough =
    Math.sin(x * 9 + z * 4) * 0.022 + Math.sin(z * 11 - x * 5) * 0.022;
  const land =
    peak(-0.12, -0.1, 0.82, 0.86) +
    peak(0.42, 0.22, 0.5, 0.42) +
    peak(-0.45, 0.38, 0.42, 0.24);
  return land > 0.015 ? land + rough : 0;
}

function mesh() {
  const data: number[] = [];
  const cells = 26;
  type Point = [number, number, number];
  const point = (i: number, j: number): Point => {
    const x = (i / cells) * 2 - 1;
    const z = (j / cells) * 2 - 1;
    // A round shore.
    const r = Math.hypot(x, z);
    const k = r > 1 ? 1 / r : 1;
    return [x * k, height(x * k, z * k), z * k];
  };
  const face = (a: Point, b: Point, c: Point) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
    ];
    const length = Math.hypot(...n);
    if (length < 1e-9) return;
    const high = (a[1] + b[1] + c[1]) / 3;
    const tint =
      high <= 0.004
        ? [0.11, 0.33, 0.5]
        : high < 0.07
          ? [0.78, 0.66, 0.47]
          : high < 0.22
            ? [0.22, 0.46, 0.33]
            : high < 0.46
              ? [0.4, 0.4, 0.45]
              : [0.97, 0.97, 0.99];
    for (const p of [a, b, c])
      data.push(...p, ...n.map((value) => value / length), ...tint);
  };
  for (let i = 0; i < cells; i++)
    for (let j = 0; j < cells; j++) {
      face(point(i, j), point(i, j + 1), point(i + 1, j));
      face(point(i + 1, j), point(i, j + 1), point(i + 1, j + 1));
    }
  return new Float32Array(data);
}

function build(): Island | null {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { antialias: true });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const data = mesh();
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  ["at", "normal", "tint"].forEach((name, i) => {
    const place = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, 3, gl.FLOAT, false, 36, i * 12);
  });
  const turnAt = gl.getUniformLocation(program, "turn");
  const sunAt = gl.getUniformLocation(program, "sun");
  const aspectAt = gl.getUniformLocation(program, "aspect");
  gl.enable(gl.DEPTH_TEST);
  return {
    canvas,
    draw(turn) {
      const ratio = Math.min(2, devicePixelRatio);
      const width = Math.round(canvas.clientWidth * ratio);
      const high = Math.round(canvas.clientHeight * ratio);
      if (!width || !high) return;
      if (canvas.width !== width || canvas.height !== high) {
        canvas.width = width;
        canvas.height = high;
      }
      gl.viewport(0, 0, width, high);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      // The sun goes round four times for the island's one turn.
      const s = turn * 4 + 0.8;
      const x = Math.sin(s) * 0.82;
      const z = Math.cos(s) * 0.5 + 0.35;
      const length = Math.hypot(x, 0.6, z);
      gl.uniform3f(sunAt, x / length, 0.6 / length, z / length);
      gl.uniform1f(turnAt, turn);
      gl.uniform1f(aspectAt, width / high);
      gl.drawArrays(gl.TRIANGLES, 0, data.length / 9);
    },
  };
}

export function terrain() {
  // A lost context cannot draw again: start over.
  if (cached?.canvas.getContext("webgl")?.isContextLost()) cached = undefined;
  if (cached === undefined) cached = build();
  return cached;
}

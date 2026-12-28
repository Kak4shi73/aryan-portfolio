import {
  STAFF,
  newBody,
  parseNeel,
  tick,
  type Body,
  type ClipName,
  type Model,
} from "./body.ts";
import {
  lineFragment,
  lineVertex,
  shadowFragment,
  shadowVertex,
  skinFragment,
  skinVertex,
} from "./shaders.ts";

export type Clip = ClipName;
export type Pose = {
  clip: Clip;
  /** Radians: 0 faces the visitor, + turns to screen right. */
  yaw: number;
  /** CSS px per second over the ground; drives the stride so feet do not slide. */
  speed: number;
  /** CSS px from his head to what he looks at, or [0,0] for the visitor. */
  look: [number, number];
  /** CSS px from his feet to where the staff tip should land. */
  point: [number, number] | null;
  /** 0..1 */
  mouth: number;
  /** Radians the ground is tilted away, 0 for a side view. */
  pitch: number;
};

/** The canvas in his heights: to each side of the feet, above them, and below. */
const SIDE = 1.06,
  ABOVE = 1.62,
  BELOW = 0.3;
/** Seen from higher than this he would be all hair. */
const HIGHEST = 0.6;

type Program = {
  id: WebGLProgram;
  at: (name: string) => WebGLUniformLocation | null;
};
type Shape = { vao: WebGLVertexArrayObject; count: number };

async function fetchNeel(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw Error(url + " " + response.status);
  let bytes = new Uint8Array(await response.arrayBuffer());
  // Some servers undo the zip on the way; the magic number tells.
  if (bytes[0] === 0x1f && bytes[1] === 0x8b)
    bytes = new Uint8Array(
      await new Response(
        new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")),
      ).arrayBuffer(),
    );
  return parseNeel(bytes);
}

/** A turned wooden pole: knots, an orange wrap where he holds it, an iron foot. */
function buildStaff(bone: number) {
  const wood = [0.66, 0.43, 0.25],
    dark = [0.5, 0.31, 0.19],
    wrap = [0.97, 0.46, 0.13],
    iron = [0.3, 0.3, 0.38];
  // Height, radius, colour; a height given twice is an edge.
  const rings: [number, number, number[]][] = [
    [0, 0.002, iron],
    [0.012, 0.0054, iron],
    [0.045, 0.0062, iron],
    [0.045, 0.0068, wood],
    [0.2, 0.0066, wood],
    [0.235, 0.0082, dark],
    [0.27, 0.0067, wood],
    [0.645, 0.007, wood],
    [0.645, 0.009, wrap],
    [0.715, 0.0092, wrap],
    [0.715, 0.0074, wood],
    [0.775, 0.0074, wood],
    [0.8, 0.0092, dark],
    [0.825, 0.008, wood],
    [0.85, 0.0086, wood],
    [STAFF, 0.0045, wood],
  ];
  const around = 10;
  const data: number[] = [],
    index: number[] = [];
  rings.forEach(([y, r, c], i) => {
    for (let k = 0; k <= around; k++) {
      const a = (k / around) * Math.PI * 2;
      // It grew: it is not quite straight.
      const off = Math.sin(y * 9) * 0.0022;
      const cap = i === rings.length - 1 ? 0.7 : i === 0 ? -0.7 : 0;
      const side = 1 - Math.abs(cap);
      const n = [Math.cos(a) * side, cap, Math.sin(a) * side];
      const sum = Math.abs(n[0]) + Math.abs(n[1]) + Math.abs(n[2]);
      const [nx, ny] = [n[0] / sum, n[1] / sum];
      const fold = n[2] < 0;
      data.push(
        Math.cos(a) * r + off,
        y,
        Math.sin(a) * r,
        fold ? (1 - Math.abs(ny)) * (nx >= 0 ? 1 : -1) : nx,
        fold ? (1 - Math.abs(nx)) * (ny >= 0 ? 1 : -1) : ny,
        ...c,
      );
      if (i && k < around) {
        const b = i * (around + 1) + k,
          d = b - around - 1;
        index.push(d, b, b + 1, d, b + 1, d + 1);
      }
    }
  });
  return { data: new Float32Array(data), index: new Uint16Array(index), bone };
}

/** Neel on his own small canvas. Everything outside is in CSS pixels. */
export class Actor {
  /** Where his feet are inside the canvas. */
  feet: [number, number] = [0, 0];
  onStep: ((foot: "left" | "right") => void) | null = null;
  private size = 130;
  private clock: number | null = null;
  private still = "";
  private sharp = 0;

  /** Null where WebGL2 is missing; anything else that fails throws nothing either. */
  static async load(canvas: HTMLCanvasElement): Promise<Actor | null> {
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      powerPreference: "low-power",
    });
    if (!gl) return null;
    try {
      const picture = new Image();
      picture.src = "/guide/neel.webp";
      const [model] = await Promise.all([
        fetchNeel("/guide/neel.dat"),
        picture.decode(),
      ]);
      return new Actor(canvas, gl, model, picture);
    } catch {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      return null;
    }
  }

  private body: Body;
  private skin: Program;
  private line: Program;
  private shadow: Program;
  private figure: Shape;
  private staff: Shape;

  private constructor(
    private canvas: HTMLCanvasElement,
    private gl: WebGL2RenderingContext,
    private model: Model,
    picture: HTMLImageElement,
  ) {
    this.body = newBody(model);
    const started = [
      [skinVertex, skinFragment],
      [lineVertex, lineFragment],
      [shadowVertex, shadowFragment],
    ].map((sources) => this.start(sources));
    [this.skin, this.line, this.shadow] = started.map((id) => this.finish(id));

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      picture,
    );
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    );
    this.figure = this.shape(model.index, () => {
      this.fill(model.position);
      this.attribute(0, 3, gl.UNSIGNED_SHORT);
      this.fill(model.normal);
      this.attribute(1, 2, gl.BYTE);
      this.fill(model.uv);
      this.attribute(2, 2, gl.UNSIGNED_SHORT);
      this.fill(model.joints);
      gl.enableVertexAttribArray(3);
      gl.vertexAttribIPointer(3, 4, gl.UNSIGNED_BYTE, 0, 0);
      this.fill(model.weights);
      this.attribute(4, 4, gl.UNSIGNED_BYTE);
      this.fill(model.extra);
      this.attribute(5, 2, gl.UNSIGNED_BYTE);
    });
    const pole = buildStaff(this.body.bones - 1);
    this.staff = this.shape(pole.index, () => {
      this.fill(pole.data);
      this.attribute(0, 3, gl.FLOAT, 32, 0);
      this.attribute(1, 2, gl.FLOAT, 32, 12);
      this.attribute(6, 3, gl.FLOAT, 32, 20);
    });
    this.resize();
  }

  get height() {
    return this.size;
  }
  set height(size: number) {
    if (Math.abs(size - this.size) < 0.01) return;
    this.size = size;
    this.resize();
  }
  /** CSS pixels for one unit of the model. */
  private get unit() {
    return this.size / this.model.hi[1];
  }

  private resize() {
    const { canvas, size } = this;
    // Outlines this thin need two dots a pixel, even on a plain screen.
    this.sharp = Math.min(3, Math.max(2, devicePixelRatio || 1));
    const wide = Math.ceil(SIDE * 2 * size),
      high = Math.ceil((ABOVE + BELOW) * size);
    this.feet = [wide / 2, Math.round(ABOVE * size)];
    canvas.style.width = wide + "px";
    canvas.style.height = high + "px";
    canvas.width = Math.round(wide * this.sharp);
    canvas.height = Math.round(high * this.sharp);
  }

  /**
   * One picture. `seconds` is a clock that runs on; the time since the last call is
   * what moves him. A clock held at 0 asks for a still: he is drawn at once as he
   * would stand when every movement has ended.
   */
  draw(pose: Pose, seconds: number) {
    if (this.gl.isContextLost()) return;
    const { unit, body } = this;
    const want = {
      clip: pose.clip,
      yaw: pose.yaw,
      speed: Math.abs(pose.speed) / unit,
      look:
        pose.look[0] || pose.look[1]
          ? ([pose.look[0] / this.size, -pose.look[1] / this.size] as [
              number,
              number,
            ])
          : null,
      point: pose.point
        ? ([pose.point[0] / unit, -pose.point[1] / unit] as [number, number])
        : null,
      mouth: pose.mouth,
      tilt: Math.min(HIGHEST, Math.max(0, pose.pitch)),
    };
    if (seconds === 0) {
      const now = [
        pose.clip,
        pose.yaw,
        pose.point,
        pose.look,
        pose.pitch,
      ].join();
      if (now !== this.still) {
        for (let i = 0; i < 45; i++) tick(body, { ...want, speed: 0 }, 1 / 30);
        body.lids = 0;
      }
      this.still = now;
      this.clock = null;
    } else {
      const dt =
        this.clock === null
          ? 1 / 60
          : Math.min(0.05, Math.max(0, seconds - this.clock));
      this.clock = seconds;
      this.still = "";
      tick(body, want, dt);
      for (const foot of body.landed) this.onStep?.(foot);
    }
    this.paint(want.tilt);
  }

  private paint(tilt: number) {
    const { gl, canvas, model, body, unit, size } = this;
    const wide = canvas.width / this.sharp,
      high = canvas.height / this.sharp;
    const frame = [
      (this.feet[0] / wide) * 2 - 1,
      1 - (this.feet[1] / high) * 2,
      (unit / wide) * 2,
      (unit / high) * 2,
    ] as const;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const s = Math.sin(body.yaw),
      c = Math.cos(body.yaw);

    gl.useProgram(this.shadow.id);
    gl.uniform4f(this.shadow.at("frame"), ...frame);
    gl.uniform2f(this.shadow.at("tilt"), Math.sin(tilt), Math.cos(tilt));
    gl.uniform4fv(this.shadow.at("spots"), this.spots(s, c, Math.sin(tilt)));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    // The lines are the same shape a little larger, seen from the inside.
    const line = Math.min(1.25, Math.max(0.7, size / 170));
    // Outside them runs a pale edge: unseen on the white page, it keeps his dark
    // clothes apart from the dark keys and the night in the hero.
    for (const pass of ["glow", "line", "skin"] as const) {
      const program = pass === "skin" ? this.skin : this.line;
      if (pass === "line") gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(program.id);
      gl.cullFace(program === this.line ? gl.FRONT : gl.BACK);
      gl.uniform4fv(program.at("bones"), body.matrix);
      gl.uniform2f(program.at("turn"), s, c);
      gl.uniform2f(program.at("tilt"), Math.sin(tilt), Math.cos(tilt));
      gl.uniform4f(program.at("frame"), ...frame);
      gl.uniform1f(program.at("deeper"), body.deeper);
      gl.uniform2f(program.at("jaw"), model.mouth[1], body.mouth * 0.0045);
      if (program === this.line) {
        const width = pass === "glow" ? line + 0.65 : line;
        gl.uniform1f(program.at("glow"), pass === "glow" ? 1 : 0);
        gl.uniform2f(
          program.at("pixel"),
          (width / wide) * 2,
          (width / high) * 2,
        );
        gl.uniform2f(program.at("brow"), model.eyes[0][1], model.mouth[1]);
      } else {
        gl.uniform3fv(program.at("eyes"), model.eyes.flat());
        gl.uniform1f(program.at("grain"), 1 / (unit * this.sharp));
        gl.uniform3f(
          program.at("mouth"),
          model.mouth[0],
          model.mouth[1],
          body.mouth,
        );
        // Small, he needs larger eyes to be the same person.
        const features =
          1.24 - 0.2 * Math.min(1, Math.max(0, (size - 110) / 150));
        gl.uniform4f(
          program.at("gaze"),
          body.eyes[0],
          body.eyes[1],
          body.lids,
          features,
        );
      }
      const { lo, hi } = model;
      gl.uniform3f(program.at("lo"), lo[0], lo[1], lo[2]);
      gl.uniform3f(
        program.at("span"),
        hi[0] - lo[0],
        hi[1] - lo[1],
        hi[2] - lo[2],
      );
      gl.vertexAttrib4f(6, 0, 0, 0, 0);
      this.show(this.figure);
      gl.uniform3f(program.at("lo"), 0, 0, 0);
      gl.uniform3f(program.at("span"), 1, 1, 1);
      gl.vertexAttribI4ui(3, body.bones - 1, 0, 0, 0);
      gl.vertexAttrib4f(4, 1, 0, 0, 0);
      gl.vertexAttrib2f(5, 0, 0);
      this.show(this.staff);
    }
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.DEPTH_TEST);
  }

  /** What touches the ground: two soles, his own bulk, and the staff. */
  private spots(s: number, c: number, tilt: number) {
    const { body } = this;
    const out: number[] = [];
    // Seen from the side the ground is a line; the patch keeps some depth even so.
    const flat = (tilt + body.deeper) / Math.max(tilt, 0.2);
    const put = (x: number, y: number, z: number, wide: number) =>
      out.push(x * c + z * s, (z * c - x * s) * flat, Math.max(0, y), wide);
    for (const name of ["LeftToeBase", "RightToeBase"]) {
      const [x, y, z] = body.at[body.joint(name)];
      put(x, y - 0.025, z - 0.022, 0.075);
    }
    const [x, y, z] = body.at[0];
    put(x, y - 0.5, z, 0.15);
    const [tx, ty, tz] = body.at[body.bones - 1];
    put(tx, ty * 4, tz, 0.028);
    return out;
  }

  private show({ vao, count }: Shape) {
    const { gl } = this;
    gl.bindVertexArray(vao);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
  }

  private start([vertex, fragment]: string[]) {
    const { gl } = this;
    const id = gl.createProgram();
    for (const [kind, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(id, shader);
    }
    gl.linkProgram(id);
    return id;
  }
  private finish(id: WebGLProgram): Program {
    const { gl } = this;
    if (!gl.getProgramParameter(id, gl.LINK_STATUS))
      throw Error(
        gl.getProgramInfoLog(id) +
          (gl.getAttachedShaders(id) ?? [])
            .map((s) => gl.getShaderInfoLog(s))
            .join("\n"),
      );
    const known = new Map<string, WebGLUniformLocation | null>();
    return {
      id,
      at(name) {
        if (!known.has(name)) known.set(name, gl.getUniformLocation(id, name));
        return known.get(name)!;
      },
    };
  }
  private fill(data: AllowSharedBufferSource, kind?: number) {
    const { gl } = this;
    const to = kind ?? gl.ARRAY_BUFFER;
    gl.bindBuffer(to, gl.createBuffer());
    gl.bufferData(to, data, gl.STATIC_DRAW);
  }
  private attribute(
    at: number,
    size: number,
    type: number,
    stride = 0,
    offset = 0,
  ) {
    const { gl } = this;
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, type, type !== gl.FLOAT, stride, offset);
  }
  private shape(index: Uint16Array, build: () => void): Shape {
    const { gl } = this;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    build();
    this.fill(index as Uint16Array<ArrayBuffer>, gl.ELEMENT_ARRAY_BUFFER);
    gl.bindVertexArray(null);
    return { vao, count: index.length };
  }

  destroy() {
    this.onStep = null;
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}

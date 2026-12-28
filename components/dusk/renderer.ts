import { buildFur, buildWhiskers, HAIR_BYTES } from "./fur";
import * as cat from "./mind";
import { fetchCat } from "./rig";
import {
  birdFragment,
  birdVertex,
  coatFragment,
  hairVertex,
  sceneFragment,
  screenVertex,
  skinFragment,
  skinVertex,
  whiskerVertex,
} from "./shaders";
import {
  HORIZON,
  clamp,
  mix,
  onScreen,
  random,
  smooth,
  type V3,
} from "./stage";
import { dash, fit, newPlay, spot, tap, tick } from "./play";
import type { Point } from "./chase";
const layers = ["land", "shore", "dock"];
type Program = {
  id: WebGLProgram;
  at: (name: string) => WebGLUniformLocation | null;
};

/** Resolves once everything is on the graphics card and the first frame can be drawn. */
export async function createDusk(
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
) {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: true,
    powerPreference: "low-power",
  })!;
  if (!gl) throw Error("WebGL 2 is unavailable");
  const picture = async (name: string) => {
    const image = new Image();
    image.src = `/dusk/${name}.webp`;
    await image.decode();
    return image;
  };
  const [images, skin, model] = await Promise.all([
    Promise.all(layers.map(picture)),
    picture("cat"),
    fetchCat("/dusk/cat.dat", signal),
  ]);
  const pause = () => new Promise((done) => setTimeout(done));
  async function spread<T>(work: Generator<void, T>) {
    for (let end = performance.now() + 7; ;) {
      const step = work.next();
      if (step.done) return step.value;
      if (performance.now() < end) continue;
      await pause();
      signal.throwIfAborted();
      end = performance.now() + 7;
    }
  }
  const small = canvas.clientWidth < 500;
  // The hairs take their colour from the skin under them.
  const swatch = document.createElement("canvas");
  swatch.width = swatch.height = 512;
  const paint = swatch.getContext("2d", { willReadFrequently: true })!;
  paint.drawImage(skin, 0, 0, 512, 512);
  const pixels = paint.getImageData(0, 0, 512, 512).data;
  const colourAt = (u: number, v: number): V3 => {
    const i =
      (Math.min(511, Math.floor(v * 512)) * 512 +
        Math.min(511, Math.floor(u * 512))) *
      4;
    return [pixels[i] / 255, pixels[i + 1] / 255, pixels[i + 2] / 255];
  };
  const fur = await spread(buildFur(model, small ? 42000 : 84000, colourAt));
  const whiskers = buildWhiskers(model);
  signal.throwIfAborted();

  const compiling = [
    [screenVertex, sceneFragment],
    [skinVertex, skinFragment],
    [hairVertex, coatFragment],
    [whiskerVertex, coatFragment],
    [birdVertex, birdFragment],
  ].map((sources) => {
    const id = gl.createProgram();
    sources.forEach((source, i) => {
      const shader = gl.createShader(
        i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER,
      )!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(id, shader);
    });
    gl.linkProgram(id);
    return id;
  });
  await pause();
  const [scene, solid, hair, strands, bird] = compiling.map((id): Program => {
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
  });

  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  images.forEach((image, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  });
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, skin);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    gl.LINEAR_MIPMAP_LINEAR,
  );

  function buffer(
    data: AllowSharedBufferSource,
    kind: number = gl.ARRAY_BUFFER,
  ) {
    const id = gl.createBuffer();
    gl.bindBuffer(kind, id);
    gl.bufferData(kind, data, gl.STATIC_DRAW);
  }
  /** One attribute; a whole number stays whole in the shader. */
  function attribute(
    at: number,
    size: number,
    type: number,
    { whole = false, scaled = false, stride = 0, offset = 0, each = 0 } = {},
  ) {
    gl.enableVertexAttribArray(at);
    if (whole) gl.vertexAttribIPointer(at, size, type, stride, offset);
    else gl.vertexAttribPointer(at, size, type, scaled, stride, offset);
    gl.vertexAttribDivisor(at, each);
  }
  function shape(build: () => void) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    build();
    return vao;
  }
  const screenShape = shape(() => {
    buffer(new Float32Array([-1, -1, 3, -1, -1, 3]));
    attribute(0, 2, gl.FLOAT);
  });
  const skinShape = shape(() => {
    buffer(model.position);
    attribute(0, 3, gl.UNSIGNED_SHORT, { scaled: true });
    buffer(model.normal);
    attribute(1, 2, gl.BYTE, { scaled: true });
    buffer(model.uv);
    attribute(2, 2, gl.UNSIGNED_SHORT, { scaled: true });
    buffer(model.joints);
    attribute(3, 4, gl.UNSIGNED_BYTE, { whole: true });
    buffer(model.weights);
    attribute(4, 4, gl.UNSIGNED_BYTE, { scaled: true });
    buffer(model.extra);
    attribute(5, 2, gl.UNSIGNED_BYTE, { whole: true });
    buffer(model.index, gl.ELEMENT_ARRAY_BUFFER);
  });
  const hairShape = shape(() => {
    buffer(fur.data);
    const stride = HAIR_BYTES,
      each = 1;
    for (let i = 0; i < 3; i++)
      attribute(i, 4, gl.FLOAT, { stride, offset: i * 16, each });
    const byte = gl.UNSIGNED_BYTE;
    attribute(3, 4, byte, { scaled: true, stride, offset: 48, each });
    attribute(4, 4, byte, { whole: true, stride, offset: 52, each });
    attribute(5, 4, byte, { scaled: true, stride, offset: 56, each });
  });
  const whiskerShape = shape(() => {
    buffer(whiskers);
    const stride = 32;
    attribute(0, 3, gl.FLOAT, { stride });
    attribute(1, 3, gl.FLOAT, { stride, offset: 12 });
    attribute(2, 2, gl.FLOAT, { stride, offset: 24 });
  });
  const birdShape = gl.createVertexArray();

  const play = newPlay(
    model,
    canvas.clientWidth / Math.max(1, canvas.clientHeight),
  );
  const { room, body, mind, chase } = play;
  const rand = random(17);
  const rings = new Float32Array(16);
  const flock = new Float32Array(28);
  const eyes = new Float32Array(model.eyes.flat());
  const headTurn = new Float32Array(9);
  const meteor = { x: 0, y: 0, from: 21, seen: false };
  let time = 0,
    birdsFrom = -9.5,
    watching = -99,
    gust = 0.4,
    nextFish = 8.5,
    ring = 0,
    quality = 1,
    share = 1,
    slow = 0;

  /** Rings on the water where the picture shows the point (x, y). */
  function ripple(at: Point, strength: number) {
    const z = 0.3 / Math.max(0.012, HORIZON - at.y);
    rings.set([at.x * z, z, 0.02, strength], ring * 4);
    ring = (ring + 1) % 4;
  }
  function advance(dt: number) {
    time += dt;
    for (let i = 0; i < 16; i += 4) {
      if (rings[i + 3] <= 0) continue;
      rings[i + 2] += dt;
      if (rings[i + 2] > 6) rings[i + 3] = 0;
    }
    gust = clamp(
      0.42 + 0.34 * Math.sin(time * 0.41) + 0.24 * Math.sin(time * 0.97 + 1.3),
      0,
      1,
    );
    if (time > nextFish) {
      const fish = { x: mix(0.12, 0.5, rand()), y: mix(0.28, 0.37, rand()) };
      ripple(fish, 0.8);
      cat.notice(mind, spot(play, fish), 2.2);
      nextFish = time + mix(13, 24, rand());
    }
    // Birds cross in a loose line; an idle cat follows the leader for a while.
    let age = time - birdsFrom;
    if (age > 46) {
      birdsFrom = time;
      age = 0;
    }
    const lead = {
      x: -1.75 + age * 0.155,
      y: 0.74 + 0.03 * Math.sin(age * 0.3),
    };
    for (let i = 0; i < 7; i++) {
      const row = Math.ceil(i / 2) * (i % 2 ? 1 : -1);
      const late = Math.abs(row) * 0.052 + 0.012 * Math.sin(age * 0.7 + i * 2);
      // Beat, beat, beat, glide.
      const cycle = age * 1.15 + i * 0.37;
      const glide = smooth(0.55, 0.7, cycle * 0.31 - Math.floor(cycle * 0.31));
      const beat = mix(Math.sin(cycle * 8.2) * 0.75 + 0.12, 0.3, glide);
      flock.set(
        [
          lead.x - late,
          lead.y +
            row * 0.022 +
            0.007 * Math.sin(age * 1.3 + i * 1.7) -
            0.004 * beat,
          Math.abs(lead.x) < 1.8 ? 0.017 - 0.0008 * i : 0,
          beat,
        ],
        i * 4,
      );
    }
    if (lead.x > -0.62 && lead.x < 0.5 && time > 1.2) {
      if (time > watching + 30 || time < watching + 0.2) {
        cat.notice(mind, spot(play, lead), 0.5);
        watching = time;
      }
    }
    if (time > meteor.from && !meteor.seen) {
      meteor.x = mix(0.25, 0.8, rand());
      meteor.y = mix(0.93, 0.99, rand());
      meteor.seen = true;
      cat.notice(mind, spot(play, { x: meteor.x - 0.25, y: 0.86 }), 2.6);
    }
    if (time > meteor.from + 1.1) {
      meteor.from = time + mix(24, 44, rand());
      meteor.seen = false;
    }

    const splash = tick(play, dt, gust);
    if (splash) ripple(splash, 1.45);
  }
  /** Canvas pixels per CSS pixel; read every frame, as zoom and screens change. */
  const sharpness = () =>
    Math.max(1, Math.min(devicePixelRatio || 1, 2) * quality);
  /** The head's turn in the world, for the light in the eyes. */
  function turnHead() {
    const { matrix } = body.skeleton,
      m = body.place,
      at = model.head * 12;
    for (let column = 0; column < 3; column++)
      for (let row = 0; row < 3; row++)
        headTurn[column * 3 + row] =
          m[row] * matrix[at + column] +
          m[3 + row] * matrix[at + 4 + column] +
          m[6 + row] * matrix[at + 8 + column];
  }
  function draw() {
    const detail = sharpness();
    const wide = Math.max(1, Math.round(canvas.clientWidth * detail)),
      high = Math.max(1, Math.round(canvas.clientHeight * detail));
    if (canvas.width !== wide || canvas.height !== high) {
      canvas.width = wide;
      canvas.height = high;
    }
    const aspect = wide / high;
    play.aspect = aspect;
    gl.viewport(0, 0, wide, high);
    gl.disable(gl.DEPTH_TEST);

    gl.useProgram(scene.id);
    layers.forEach((name, i) => gl.uniform1i(scene.at(name), i));
    gl.uniform1f(scene.at("aspect"), aspect);
    gl.uniform1f(scene.at("time"), time);
    gl.uniform1f(scene.at("gust"), gust);
    gl.uniform1f(scene.at("px"), 0.5 / high);
    gl.uniform4fv(scene.at("rings"), rings);
    gl.uniform3fv(scene.at("paws"), body.paws);
    gl.uniform4f(
      scene.at("under"),
      body.rump[0],
      body.rump[2],
      body.chest[0],
      body.chest[2],
    );
    // How far the belly is off the boards.
    const belly = (body.rump[1] + body.chest[1]) / 2 / room.scale - 0.22;
    gl.uniform2f(scene.at("bulk"), Math.max(0, belly), room.scale);
    gl.uniform4f(
      scene.at("meteor"),
      meteor.x,
      meteor.y,
      (time - meteor.from) / 0.9,
      meteor.seen ? 0.2 : 0,
    );
    gl.bindVertexArray(screenShape);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.useProgram(bird.id);
    gl.uniform1f(bird.at("aspect"), aspect);
    gl.uniform4fv(bird.at("birds"), flock);
    gl.bindVertexArray(birdShape);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 18, 7);

    turnHead();
    for (const program of [solid, hair, strands]) {
      gl.useProgram(program.id);
      gl.uniform1f(program.at("aspect"), aspect);
      gl.uniform1f(program.at("time"), time);
      gl.uniform1f(program.at("gust"), gust);
      gl.uniform1f(program.at("high"), high);
      gl.uniform1f(program.at("blink"), body.blink);
      gl.uniform4fv(program.at("bones"), body.skeleton.matrix);
      gl.uniformMatrix3fv(program.at("place"), false, body.place);
      gl.uniform3fv(program.at("origin"), body.origin);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(solid.id);
    gl.uniform1i(solid.at("skin"), 3);
    gl.uniform3f(solid.at("lo"), model.lo[0], model.lo[1], model.lo[2]);
    gl.uniform3f(
      solid.at("span"),
      model.hi[0] - model.lo[0],
      model.hi[1] - model.lo[1],
      model.hi[2] - model.lo[2],
    );
    gl.uniform3fv(solid.at("eyes"), eyes);
    gl.uniform3f(solid.at("face"), ...model.face);
    gl.uniformMatrix3fv(solid.at("headTurn"), false, headTurn);
    gl.bindVertexArray(skinShape);
    const skinned = () =>
      gl.drawElements(gl.TRIANGLES, model.index.length, gl.UNSIGNED_SHORT, 0);
    // The reflection in the wet boards: depth first, so no part shows through another.
    gl.uniform1f(solid.at("mirror"), 1);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.colorMask(false, false, false, false);
    skinned();
    gl.colorMask(true, true, true, true);
    gl.depthFunc(gl.EQUAL);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    skinned();
    gl.disable(gl.BLEND);
    gl.depthFunc(gl.LESS);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(solid.at("mirror"), 0);
    skinned();

    gl.useProgram(hair.id);
    gl.uniform1f(hair.at("thick"), (small ? 1.25 : 1) / Math.sqrt(share));
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    gl.bindVertexArray(hairShape);
    gl.drawArraysInstanced(
      gl.TRIANGLE_STRIP,
      0,
      6,
      Math.floor(fur.count * share),
    );
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);

    gl.useProgram(strands.id);
    gl.uniform1i(strands.at("headBone"), model.head);
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    gl.bindVertexArray(whiskerShape);
    gl.drawArrays(gl.TRIANGLES, 0, whiskers.length / 8);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
  fit(room, play.aspect);
  advance(1 / 60);
  draw();
  return {
    frame(dt: number) {
      // Low-power mode runs at 30 frames a second, which is not a struggle.
      // Give up sharpness first and hairs second if the machine cannot keep up.
      slow = mix(slow, dt > 0.022 && dt < 0.03 ? 0.6 : dt > 0.04 ? 1 : 0, 0.03);
      if (slow > 0.55) {
        if (sharpness() > 1) quality *= 0.8;
        else share = Math.max(0.4, share * 0.75);
        slow = 0;
      }
      advance(Math.min(dt, 0.05));
      draw();
      return chase.fly;
    },
    /** What the cat is up to, and where it is in the picture. */
    state() {
      return { act: mind.act, at: onScreen([body.x, 0.4, body.z]).x };
    },
    source(at: Point) {
      chase.source = at;
    },
    draw,
    look(at: Point) {
      cat.point(mind, spot(play, at));
    },
    leave() {
      cat.leave(mind);
    },
    glance(at: Point | null) {
      cat.glance(mind, at && spot(play, at));
    },
    touch(at: Point) {
      if (tap(play, at)) ripple(at, 1);
    },
    /** Arrow keys: a run to the left or the right. */
    send(direction: number) {
      dash(play, direction);
    },
    jump() {
      cat.hop(mind);
    },
    end: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}

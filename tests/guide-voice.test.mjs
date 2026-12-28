import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { keyLine, lines } from "../content/guide.ts";
import { members } from "../content/tools.ts";
import { mouthAt, mouthOf, wordAt } from "../components/guide/voice.ts";

const read = (path) => readFileSync(new URL(path, import.meta.url));

/** Seconds of sound in an mp3, counted frame by frame. */
function duration(bytes) {
  const rates = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256];
  let at = 0;
  let frames = 0;
  while (at + 4 <= bytes.length) {
    assert.equal(bytes[at], 0xff, `not an mp3 frame at ${at}`);
    assert.equal(bytes[at + 1] & 0xfe, 0xfa, "MPEG 1, layer 3");
    assert.equal((bytes[at + 2] >> 2) & 3, 0, "44.1 kHz");
    assert.equal(bytes[at + 3] >> 6, 3, "mono");
    const padding = (bytes[at + 2] >> 1) & 1;
    at += Math.floor((144000 * rates[bytes[at + 2] >> 4]) / 44100) + padding;
    frames++;
  }
  return (frames * 1152) / 44100;
}

test("he speaks as himself, and names things only where they belong", () => {
  const having = (word) =>
    Object.keys(lines).filter((id) => word.test(lines[id].text));
  assert.deepEqual(having(/Aryan/i), ["hello"]);
  assert.deepEqual(having(/bypass\s?writer/i), ["work"]);
  assert.doesNotMatch(read("../content/guide.ts").toString(), /neel/i);
});

test("every key and family has its own line", () => {
  const tools = Object.values(members).flat();
  assert.equal(new Set(tools.map(keyLine)).size, 32);
  for (const tool of tools) assert.ok(lines[keyLine(tool)], tool);
  for (const family of Object.keys(members))
    assert.ok(lines[`family-${family}`]);
  assert.match(
    lines[keyLine("github")].text,
    /^GitHub is where I keep my code/,
  );
});

test("every word has a time inside its recording", () => {
  for (const [id, { text, words, src }] of Object.entries(lines)) {
    assert.equal(words.length, text.split(/\s+/).length, id);
    const bytes = read(`../public${src}`);
    const length = duration(bytes);
    assert.ok(length > 1.3 && length < 9.2, `${id} lasts ${length}`);
    assert.ok(bytes.length < 120 * 1024, `${id} is too big`);
    let last = 0;
    for (const [start, end] of words) {
      assert.ok(start >= last && end > start, `${id} at ${start}`);
      last = end;
    }
    assert.ok(last <= length, `${id} ends after its recording`);
    assert.ok(length - last < 0.5, `${id} trails off`);
  }
});

test("a word stays lit until the next begins", () => {
  const words = [
    [0.1, 0.3],
    [0.5, 0.9],
  ];
  assert.deepEqual(
    [0, 0.1, 0.4, 0.5, 2].map((t) => wordAt(words, t)),
    [-1, 0, 0, 1, 1],
  );
});

test("the mouth opens on sound and closes in silence", () => {
  const rate = 8000;
  const samples = Float32Array.from({ length: rate }, (_, i) =>
    i > 2000 && i < 5000 ? Math.sin(i * 0.4) * 0.3 : 0,
  );
  const mouth = mouthOf(samples, rate);
  assert.equal(mouth[20], 0);
  assert.ok(mouth[50] > 0.8 && mouth[50] <= 1);
  assert.ok(mouth[95] < 0.05);
  for (let i = 1; i < mouth.length; i++)
    assert.ok(Math.abs(mouth[i] - mouth[i - 1]) < 0.35, "no snapping");
});

test("without a recording the mouth still follows the words", () => {
  const { words } = lines.hello;
  const [start, end] = words[2];
  let top = 0;
  for (let t = start; t < end; t += 0.01)
    top = Math.max(top, mouthAt(words, t));
  assert.ok(top > 0.5 && top <= 1);
  assert.equal(mouthAt(words, 0), 0);
  assert.equal(mouthAt(words, words.at(-1)[1] + 1), 0);
});

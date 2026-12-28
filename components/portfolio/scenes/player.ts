/**
 * Puts one scene on the screen and changes to the next. It has no loop of its
 * own: the keyboard's frame loop steps it, and only while the screen is in
 * view. At most two scenes exist, one arriving and one leaving.
 */
import { clamp, out, type Frame, type Origin, type Scene } from "./kit";

const ARRIVE = 0.3;
const LEAVE = 0.14;
/** The new scene holds back this long, so two are never read at once. */
const HOLD = 0.07;
/** The soft fade at the end of a loop and at the start of the next. */
const SEAM = 0.3;

type Layer = {
  id: string;
  element: HTMLElement;
  scene: Scene;
  draw: Frame;
  age: number;
  alpha: number;
};

export class Player {
  private live: Layer | null = null;
  private leaving: Layer | null = null;
  still = false;
  visible = false;

  constructor(
    private stage: HTMLElement,
    private origin: () => Origin,
    private wake: () => void,
  ) {}

  show(id: string, scene: () => Scene) {
    if (this.live?.id === id) return;
    if (this.leaving?.id === id) {
      // Swept back to the one still leaving: turn it round where it is.
      const back = this.leaving;
      back.alpha = 1 - Math.cbrt(1 - clamp(back.alpha) ** 3);
      this.leaving = this.live && this.turnAway(this.live);
      this.live = back;
    } else {
      // Keep whichever of the two can be seen better as the one to leave.
      if (
        this.live &&
        this.leaving &&
        out(clamp(this.live.alpha)) < clamp(this.leaving.alpha) ** 3
      )
        this.drop(this.live);
      else {
        this.drop(this.leaving);
        this.leaving = this.live && this.turnAway(this.live);
      }
      this.live = this.make(id, scene());
      if (this.leaving) this.live.alpha = -HOLD / ARRIVE;
    }
    if (this.still || !this.visible) this.settle();
    else {
      this.paint(this.live!, 8);
      if (this.leaving) this.paint(this.leaving, -6, 1, true);
      this.wake();
    }
  }

  /** A departure counts its alpha differently: keep what is seen the same. */
  private turnAway(layer: Layer) {
    layer.alpha = Math.cbrt(out(clamp(layer.alpha)));
    return layer;
  }

  /** Draws the present moment with no transition under way. */
  settle() {
    this.drop(this.leaving);
    this.leaving = null;
    const layer = this.live;
    if (!layer) return;
    layer.alpha = 1;
    this.paint(layer, 0);
    const { scene } = layer;
    layer.draw(
      this.still
        ? (scene.still ?? scene.length - 0.5)
        : layer.age % scene.length,
    );
  }

  /** Builds the present scene again, for a change of size or of motion. */
  rebuild() {
    const layer = this.live;
    if (!layer) return;
    this.drop(layer);
    this.live = this.make(layer.id, layer.scene);
    this.live.age = layer.age;
    this.settle();
  }

  /** Whether the scene has been seen right through. */
  done() {
    return (
      !!this.live && (this.still || this.live.age >= this.live.scene.length)
    );
  }

  step(elapsed: number) {
    const layer = this.live;
    if (!layer || !this.visible || this.still) return false;
    const old = this.leaving;
    if (old) {
      old.alpha -= elapsed / LEAVE;
      if (old.alpha <= 0) {
        this.drop(old);
        this.leaving = null;
      } else this.paint(old, -6, 1, true);
    }
    layer.alpha = Math.min(1, layer.alpha + elapsed / ARRIVE);
    layer.age += elapsed;
    const { length } = layer.scene;
    const t = layer.age % length;
    const seam = layer.scene.endless
      ? 1
      : Math.min((length - t) / SEAM, layer.age > length ? t / SEAM : 1);
    layer.draw(t);
    this.paint(layer, 8, clamp(seam));
    return true;
  }

  destroy() {
    this.drop(this.live);
    this.drop(this.leaving);
    this.live = this.leaving = null;
  }

  private make(id: string, scene: Scene): Layer {
    const element = document.createElement("div");
    element.className = `scene sc-${id}`;
    element.dataset.scene = id;
    this.stage.append(element);
    const draw = scene.mount(element, this.origin());
    draw(0);
    return { id, element, scene, draw, age: 0, alpha: 0 };
  }

  private drop(layer: Layer | null) {
    layer?.element.remove();
  }

  private paint(layer: Layer, rise: number, seam = 1, leaving = false) {
    // Both ease out: an arrival is quick to show, a departure quick to clear.
    const a = leaving ? clamp(layer.alpha) ** 3 : out(clamp(layer.alpha));
    const opacity = a * seam;
    layer.element.style.opacity = opacity >= 1 ? "" : opacity.toFixed(3);
    layer.element.style.translate =
      a >= 1 ? "" : `0 ${((1 - a) * rise).toFixed(1)}px`;
  }
}

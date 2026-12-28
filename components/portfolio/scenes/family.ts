import { $$, at, back, flag, show, type Scene } from "./kit";

/** A whole family: its marks arrive, then each takes a turn in the light. */
export function familyScene(
  members: { name: string; src: string; picture: boolean }[],
): Scene {
  const beat = 0.75;
  const length = 1.2 + members.length * beat;
  return {
    length,
    still: 1.1,
    mount(root) {
      root.innerHTML = `<ul class="fm" data-count="${members.length}">${members
        .map(
          ({ name, picture, src }) =>
            `<li><i class="${picture ? "s-pic" : "s-mark"}" style="--icon:url(${src})"></i><span>${name}</span></li>`,
        )
        .join("")}</ul>`;
      const items = $$(root, "li");
      return (t) => {
        const lit = t < 1.1 ? -1 : Math.floor((t - 1.1) / beat);
        items.forEach((item, i) => {
          show(item, at(t, 0.05 + i * 0.06, 0.45, back), 16);
          flag(item, "data-on", i === lit % members.length);
        });
      };
    },
  };
}

import { FACES } from "./cube-model.mjs";

export function createCubieElement(cubie, bindSticker) {
  const element = document.createElement("div");
  element.className = "cubie";
  for (const side of Object.keys(FACES)) {
    const face = document.createElement("div");
    face.className = "cubie-face";
    face.dataset.side = side;
    const sticker = cubie.stickers[side];
    if (sticker) {
      const tile = document.createElement("div");
      tile.className = "sticker";
      tile.style.setProperty("--sticker", sticker.color);
      bindSticker?.(tile, { cubie, sticker });
      face.append(tile);
    }
    element.append(face);
  }
  return element;
}

export function placeCubieElement(element, cubie, spacing = 1) {
  const offset = cubie.position.map(coordinate => `calc(var(--step) * ${coordinate * spacing})`);
  const matrix = cubie.orientation.flatMap(vector => [...vector, 0]).concat([0, 0, 0, 1]);
  element.style.transform = `translate3d(${offset.join(",")}) matrix3d(${matrix.join(",")})`;
}

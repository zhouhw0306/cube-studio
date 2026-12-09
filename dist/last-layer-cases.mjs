import { FACES, centerColor, cubeCoordinates, faceMove, fourLayerMove, turnLayer } from "./cube-model.mjs";
import { tutorialReference } from "./cfop.mjs";
import { OLL_FORMULAS, PLL_FORMULAS } from "./last-layer-data.mjs";
import { OLL_POPULAR, PLL_POPULAR } from "./last-layer-popular.mjs";

const middleFaces = { M: "L", E: "D", S: "F" };
const rotationFaces = { x: "R", y: "U", z: "F" };
const lastLayerGroups = {
  "Cross Solved": "黄十字已成",
  "Small Patterns": "小形状",
  "Block & Edge Setup": "方块与棱形",
  "Lightning & Hooks": "闪电与钩形",
  "Fish & Awkward": "鱼形与其他",
  "Line & L Shapes": "直线与 L 形",
  "Dot Patterns": "点形",
  "Edges Only": "仅换棱块",
  "Corners Only": "仅换角块",
  "Adjacent Swap": "相邻角换位",
  "Diagonal Swap": "对角换位",
  "G Perms": "G 系列"
};

export function lastLayerMoves(notation, size = 3) {
  return notation.trim().split(/\s+/).map(token => {
    const match = /^([URFDLB]w|2[URFDLB]|[URFDLBurfdlbMESxyz])(2?'?)$/.exec(token);
    if (!match) throw new Error(`Invalid last-layer move: ${token}`);
    const [, writtenFace, suffix] = match;
    const inner = writtenFace.startsWith("2");
    if (inner && size !== 4) throw new Error(`Inner move needs a 4×4 cube: ${token}`);
    const face = inner ? writtenFace[1] : writtenFace.endsWith("w") ? writtenFace[0].toLowerCase() : writtenFace;
    const outerFace = middleFaces[face] ?? rotationFaces[face] ?? face.toUpperCase();
    const inverse = suffix.endsWith("'");
    const move = size === 4 ? fourLayerMove(outerFace, inverse, inner ? "inner" : face === outerFace ? "outer" : "wide") : faceMove(outerFace, inverse);
    if (Object.hasOwn(middleFaces, face) && size !== 3) throw new Error(`Use an explicitly named inner layer: ${token}`);
    const layers = Object.hasOwn(middleFaces, face) ? [0]
      : Object.hasOwn(rotationFaces, face) ? cubeCoordinates(size)
      : size === 4 ? move.layers ?? [move.layer]
      : face === outerFace ? [move.layer] : size === 2 ? cubeCoordinates(size) : [move.layer, 0];
    return { axis: move.axis, layer: move.layer, direction: move.direction, layers, turns: suffix.startsWith("2") ? 2 : 1 };
  });
}

export function applyLastLayerMoves(cubies, moves, inverse = false) {
  const sequence = inverse ? [...moves].reverse() : moves;
  for (const { axis, direction, layers, turns } of sequence) {
    for (let count = 0; count < turns; count++) {
      for (const layer of layers) turnLayer(cubies, { axis, layer, direction: inverse ? -direction : direction });
    }
  }
}

export function lastLayerCaseCube(notation, size = 3) {
  const moves = lastLayerMoves(notation, size);
  const cubies = tutorialReference(size);
  // Remap the solved orientation first, so inverse setup always starts with green in front and white down.
  const coordinates = cubeCoordinates(size);
  const centerRotations = moves.filter(move => size === 3 ? move.layers.includes(0) : move.layers.length === size)
    .map(move => ({ ...move, layers: coordinates }));
  applyLastLayerMoves(cubies, centerRotations);
  applyLastLayerMoves(cubies, moves, true);
  return cubies;
}

export function lastLayerDiagram(cubies, type) {
  const byPosition = new Map(cubies.map(cubie => [cubie.position.join(","), cubie]));
  function colorAt(x, z, face) {
    const cubie = byPosition.get(`${x},-1,${z}`);
    const { axis, layer } = FACES[face];
    const { color } = Object.values(cubie.stickers).find(sticker => sticker.normal[axis] === layer);
    return type === "OLL" && color !== FACES.D.color ? "#d8d2e2" : color;
  }
  return Array.from({ length: 25 }, (_, index) => {
    const row = Math.floor(index / 5) - 2;
    const col = index % 5 - 2;
    if (Math.abs(row) === 2 && Math.abs(col) === 2) return null;
    if (row === -2 || row === 2) return colorAt(col, Math.sign(row), row === -2 ? "B" : "F");
    if (col === -2 || col === 2) return colorAt(Math.sign(col), row, col === -2 ? "L" : "R");
    return colorAt(col, row, "U");
  });
}

function pllPermutation(cubies) {
  // A piece belongs where its two or three sticker colors match the centers.
  const sides = Object.values(FACES).filter(face => face.axis !== FACES.U.axis);
  const faceByColor = new Map(sides.map(face => [centerColor(cubies, face), face]));
  const gridIndex = (x, z) => (z + 1) * 3 + x + 1;
  const permutation = [];
  for (const { position: [x, y, z], stickers } of cubies) {
    if (y !== FACES.U.layer || (!x && !z)) continue;
    const home = [0, FACES.U.layer, 0];
    for (const { color } of Object.values(stickers)) {
      const face = faceByColor.get(color);
      if (face) home[face.axis] = face.layer;
    }
    const from = gridIndex(x, z);
    const to = gridIndex(home[0], home[2]);
    if (from !== to) permutation.push({ from, to, kind: x && z ? "corner" : "edge" });
  }
  return permutation;
}

export function lastLayerSetupDiagram(reference, type, setup) {
  const cubies = lastLayerCaseCube(reference);
  if (setup) applyLastLayerMoves(cubies, lastLayerMoves(setup));
  return {
    cells: lastLayerDiagram(cubies, type),
    permutation: type === "PLL" ? pllPermutation(cubies) : []
  };
}

export function lastLayerCatalog(type) {
  const rows = type === "OLL" ? OLL_FORMULAS : PLL_FORMULAS;
  const popular = type === "OLL" ? OLL_POPULAR : PLL_POPULAR;
  return rows.map(([id, group, notation]) => {
    const alias = type === "OLL" && (id === "27" ? "小鱼" : id === "26" ? "反小鱼" : "");
    const title = type === "OLL" ? `OLL ${id}${alias ? ` · ${alias}` : ""}` : `${id} Perm`;
    const formulas = popular[id].map(([moves, votes, setup, finish]) => ({
      moves, votes, setup, finish, notation: [setup, moves, finish].filter(Boolean).join(" ")
    }));
    if (!formulas.some(formula => formula.notation === notation.replaceAll("2'", "2"))) {
      formulas.push({ moves: notation, votes: null, setup: "", finish: "", notation });
    }
    return {
      id, title, formulas, reference: notation, group: lastLayerGroups[group],
      diagram: lastLayerSetupDiagram(notation, type),
      directFormula: formulas.find(formula => !formula.setup)
    };
  });
}

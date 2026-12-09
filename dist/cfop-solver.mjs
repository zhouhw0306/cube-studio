import { FACES, rotateVector, turnLayer } from "./cube-model.mjs";
import { CFOP_LESSONS, atHome, formulaTokens, lessonProgress, lessonTargets, reference } from "./cfop.mjs";
import { twoProgress, twoReference, twoSlots, twoTop } from "./two-tutorial.mjs";

const sides = Object.keys(FACES);
const topFaces = ["U", "U'", "U2"];
const tPerm = "R U R' U' R' F R2 U' R' U' R U R' F'";
const yPerm = "F R U' R' U' R U R' F' R U R' U' R' F R F'";
const uaPerm = "R U' R U R U R U' R' U' R2";
const ubPerm = "R2 U R U R' U' R' U' R' U R'";
const hPerm = "R2 U2 R U2 R2 U2 R2 U2 R U2 R2";
const crossPieces = CFOP_LESSONS[0].tasks.flatMap((_, index) => lessonTargets(0, index));
const slots = CFOP_LESSONS[1].tasks.map((_, index) => lessonTargets(1, index));
const topEdges = [];
const topCorners = [];
for (const [index, cubie] of reference.entries()) {
  if (cubie.position[1] !== -1) continue;
  const stickerCount = Object.keys(cubie.stickers).length;
  if (stickerCount === 2) topEdges.push(index);
  if (stickerCount === 3) topCorners.push(index);
}

// Each piece has 24 states: its slot, and the outward axis of its first sticker.
function pieceStates(stickerCount) {
  const states = reference.filter(cubie => Object.keys(cubie.stickers).length === stickerCount)
    .flatMap(({ position }) => position.flatMap((coordinate, axis) => coordinate ? [{ position, axis }] : []));
  const index = new Map(states.map(({ position, axis }, state) => [`${position.join(",")}:${axis}`, state]));
  function encode(position, axis) {
    return index.get(`${position.join(",")}:${axis}`);
  }
  function encodePieces(cubies, pieces) {
    return pieces.map(piece => {
      const cubie = cubies[piece];
      const normal = Object.values(cubie.stickers)[0].normal;
      return encode(cubie.position, normal.findIndex(value => value !== 0));
    });
  }
  function transition(tokens) {
    return Uint8Array.from(states, ({ position: start, axis }) => {
      let position = start;
      let normal = start.map((value, i) => i === axis ? value : 0);
      for (const { move, turns } of tokens) {
        if (position[move.axis] !== move.layer) continue;
        for (let i = 0; i < turns; i++) {
          position = rotateVector(position, move.axis, 0, move.direction);
          normal = rotateVector(normal, move.axis, 0, move.direction);
        }
      }
      return encode(position, normal.findIndex(value => value !== 0));
    });
  }
  return { states, encodePieces, transition };
}

const edges = pieceStates(2);
const corners = pieceStates(3);

function macro(formula) {
  const tokens = formulaTokens(formula);
  return { tokens, edge: edges.transition(tokens), corner: corners.transition(tokens) };
}

const turns = sides.flatMap(face => [face, `${face}'`, `${face}2`].map(macro));
const topTurns = topFaces.map(macro);
// Each trigger opens one slot. Using only the triggers for unprotected slots keeps completed pairs in place.
const slotSides = [["R", "F'"], ["F", "L'"], ["L", "B'"], ["B", "R'"]];
const slotTurns = slotSides.map(pair => pair.flatMap(side => topFaces.map(top =>
  macro(`${side} ${top} ${side.endsWith("'") ? side[0] : `${side}'`}`))));
const edgeOrientation = [...topTurns, ...["F R U R' U' F'", "F U R U' R' F'"].map(macro)];
const cornerOrientation = [...topTurns, ...[
  "R U R' U R U2 R'", "R U2 R' U' R U' R'",
  "R U R' U R U' R' U R U2 R'", "R U2 R2 U' R2 U' R2 U2 R",
  "R2 D R' U2 R D' R' U2 R'"
].map(macro)];
const cornerPermutation = [...topTurns, macro(tPerm), macro(yPerm)];
const edgePermutation = [macro(hPerm), ...[uaPerm, ubPerm].flatMap(formula =>
  [formula, `U ${formula} U'`, `U' ${formula} U`, `U2 ${formula} U2`].map(macro))];

function shortestPath(start, actions, goal, advance) {
  const root = { state: start, previous: null };
  const pending = [root];
  const seen = new Set([start.join(",")]);
  for (let i = 0; i < pending.length; i++) {
    let node = pending[i];
    if (goal(node.state)) {
      const path = [];
      while (node.previous) {
        path.push(node.action);
        node = node.previous;
      }
      return path.reverse();
    }
    for (const action of actions) {
      const state = advance(node.state, action);
      const key = state.join(",");
      if (seen.has(key)) continue;
      seen.add(key);
      pending.push({ state, previous: node, action });
    }
  }
  throw new Error("No CFOP path for this cube state.");
}

function orientCube(cubies, start, goal, layers) {
  const cube = structuredClone(cubies);
  const path = shortestPath(start, [0, 1, 2], state => state.join(",") === goal,
    (state, axis) => [...rotateVector(state.slice(0, 3), axis, 0, 1), ...rotateVector(state.slice(3), axis, 0, 1)]);
  for (const axis of path) {
    for (const layer of layers) turnLayer(cube, { axis, layer, direction: 1 });
  }
  return cube;
}

export function orientForCFOP(cubies) {
  const whiteCenter = reference.findIndex(cubie => cubie.position.join(",") === "0,1,0");
  const greenCenter = reference.findIndex(cubie => cubie.position.join(",") === "0,0,1");
  // Adjacent centers specify the whole-cube orientation, including after middle-layer turns.
  const start = [...cubies[whiteCenter].position, ...cubies[greenCenter].position];
  return orientCube(cubies, start, "0,1,0,0,0,1", [-1, 0, 1]);
}

export function orientForTwo(cubies) {
  const { piece } = twoSlots[0];
  // The white-green-orange corner supplies the reference on a puzzle without fixed centers.
  const anchor = cubies[piece];
  const start = [...anchor.position, ...anchor.stickers.U.normal];
  return orientCube(cubies, start, "1,1,1,0,1,0", [-1, 1]);
}

function packCross(a, b, c, d) {
  return ((a * 24 + b) * 24 + c) * 24 + d;
}

const crossGoal = packCross(...edges.encodePieces(reference, crossPieces));
let crossNext;

function buildCrossTable() {
  // Search backward from the solved cross, ignoring all other pieces.
  const stateCount = 24 ** 4;
  const next = new Int8Array(stateCount).fill(-1);
  const pending = new Uint32Array(stateCount);
  next[crossGoal] = -2;
  pending[0] = crossGoal;
  let length = 1;
  for (let i = 0; i < length; i++) {
    const state = pending[i];
    const a = Math.floor(state / (24 ** 3));
    const b = Math.floor(state / (24 ** 2)) % 24;
    const c = Math.floor(state / 24) % 24;
    const d = state % 24;
    for (let move = 0; move < turns.length; move++) {
      const { edge } = turns[move];
      const neighbor = packCross(edge[a], edge[b], edge[c], edge[d]);
      if (next[neighbor] !== -1) continue;
      const kind = move % 3;
      next[neighbor] = kind === 2 ? move : move + (kind === 0 ? 1 : -1);
      pending[length++] = neighbor;
    }
  }
  return next;
}

function crossPath(cubies) {
  crossNext ??= buildCrossTable();
  const path = [];
  let state = edges.encodePieces(cubies, crossPieces);
  while (packCross(...state) !== crossGoal) {
    const action = turns[crossNext[packCross(...state)]];
    if (!action) throw new Error("White cross is unreachable.");
    path.push(action);
    state = state.map(piece => action.edge[piece]);
  }
  return path;
}

function applyMacros(cubies, macros) {
  for (const { tokens } of macros) {
    for (const { move, turns: count } of tokens) {
      for (let i = 0; i < count; i++) turnLayer(cubies, move);
    }
  }
}

function f2lPath(cubies, slot, protectedSlots) {
  const [corner, edge] = slots[slot];
  const [goalCorner] = corners.encodePieces(reference, [corner]);
  const [goalEdge] = edges.encodePieces(reference, [edge]);
  const actions = [...topTurns, ...slotTurns.flatMap((list, index) => protectedSlots.has(index) ? [] : list)];
  return shortestPath(
    [...corners.encodePieces(cubies, [corner]), ...edges.encodePieces(cubies, [edge])],
    actions,
    ([c, e]) => c === goalCorner && e === goalEdge,
    ([c, e], action) => [action.corner[c], action.edge[e]]
  );
}

function pairState(cubies, pair) {
  const [corner, edge] = pair.map(index => cubies[index]);
  const onTop = Number(corner.position[1] === -1) + Number(edge.position[1] === -1);
  const distance = corner.position.reduce((sum, value, axis) => sum + Math.abs(value - edge.position[axis]), 0);
  const paired = onTop === 2 && distance === 1 && Object.values(edge.stickers).every(sticker =>
    Object.values(corner.stickers).some(other => other.color === sticker.color &&
      other.normal.every((value, axis) => value === sticker.normal[axis])));
  return { onTop, paired };
}

function pairExercise(cubies, slot, protectedSlots) {
  const targets = slots[slot];
  const { title } = CFOP_LESSONS[1].tasks[slot];
  const tokens = [];
  const cues = [];
  for (const action of f2lPath(cubies, slot, protectedSlots)) {
    const before = pairState(cubies, targets);
    applyMacros(cubies, [action]);
    const after = pairState(cubies, targets);
    let tip = "观察描边的两块，这段动作会调整它们的位置或朝向。";
    if (targets.every(index => atHome(cubies, index))) tip = `把这一对送入${title}。结束时检查两侧的颜色是否对齐。`;
    else if (after.paired && !before.paired) tip = "让角块和棱块在顶层配成一对，留意它们相同的两种侧色。";
    else if (after.onTop > before.onTop) tip = "先把目标块带到顶层，留出空间来配对。";
    else if (action.tokens.length === 1) tip = "转动顶层，把描边的块移到下一段动作需要的位置。";
    cues.push({ tokenIndex: tokens.length, tip });
    tokens.push(...action.tokens);
  }
  return { title, tip: cues[0]?.tip ?? "", tokens, targets, cues };
}

function topPath(cubies, type, actions, orientationOnly, solvedCube = reference,
  pieces = type === "corner" ? topCorners : topEdges) {
  const corner = type === "corner";
  const model = corner ? corners : edges;
  const goal = model.encodePieces(solvedCube, pieces);
  const order = state => orientationOnly ? state.sort((a, b) => a - b) : state;
  return shortestPath(order(model.encodePieces(cubies, pieces)), actions,
    state => orientationOnly ? state.every(index => model.states[index].axis === 1)
      : state.every((value, index) => value === goal[index]),
    (state, action) => order(state.map(piece => action[type][piece])));
}

export function nextCFOPStage(cubies) {
  const firstIncomplete = CFOP_LESSONS.findIndex((_, index) => !lessonProgress(cubies, index).complete);
  return firstIncomplete === -1 ? CFOP_LESSONS.length - 1 : firstIncomplete;
}

export function planCFOPStage(cubies, stage) {
  if (lessonProgress(cubies, stage).complete) return [];
  const working = structuredClone(cubies);
  const tasks = [];
  function add(title, tip, macros, targets = []) {
    if (macros.length === 0) return;
    tasks.push({ title, tip, tokens: macros.flatMap(action => action.tokens), targets });
    applyMacros(working, macros);
  }

  if (stage === 0) {
    add("白底十字", "观察描边的四条白棱。逐步把它们转到底面，同时让侧色与中心对齐。", crossPath(working), crossPieces);
  } else if (stage === 1) {
    for (const [index, pair] of slots.entries()) {
      if (!pair.every(piece => atHome(working, piece))) {
        const protectedSlots = new Set(slots.flatMap((candidate, slot) => candidate.every(piece => atHome(working, piece)) ? [slot] : []));
        tasks.push(pairExercise(working, index, protectedSlots));
      }
    }
  } else if (stage === 2) {
    add("先让黄棱朝上", "先做出顶面黄十字，角块的朝向留到下一组公式处理。",
      topPath(working, "edge", edgeOrientation, true), topEdges);
    add("再让黄角朝上", "保持黄色十字，转正四个顶角，让顶面九格都朝黄。",
      topPath(working, "corner", cornerOrientation, true), topCorners);
  } else {
    add("先把顶角放回正确位置", "看顶层角块的侧色，用顶层对齐和角块换位，让四个角对准中心。",
      topPath(working, "corner", cornerPermutation, false), topCorners);
    add("再交换顶棱", "保持四个顶角的位置，通过顶棱换位，让顶层所有侧色对齐。",
      topPath(working, "edge", edgePermutation, false), topEdges);
  }
  if (!lessonProgress(working, stage).complete) throw new Error("The planned moves did not complete this CFOP stage.");
  return tasks;
}

export function planTwoStage(cubies, stage) {
  if (twoProgress(cubies, stage).complete) return [];
  const working = structuredClone(cubies);
  const tasks = [];
  function add(title, tip, macros, targets) {
    tasks.push({ title, tip, tokens: macros.flatMap(action => action.tokens), targets });
    applyMacros(working, macros);
  }
  if (stage === 0) {
    for (const { piece, location, name } of twoSlots) {
      if (atHome(working, piece, twoReference)) continue;
      const actions = [...topTurns, ...slotTurns.flatMap((list, index) =>
        atHome(working, twoSlots[index].piece, twoReference) ? [] : list)];
      const [goal] = corners.encodePieces(twoReference, [piece]);
      const macros = shortestPath(corners.encodePieces(working, [piece]), actions, ([state]) => state === goal,
        ([state], action) => [action.corner[state]]);
      add(`放入${location} · ${name}`, "找描边的角块，跟着公式把它带到正确位置。完成后检查白色朝下、两侧颜色与相邻角块对齐。", macros, [piece]);
    }
  } else if (stage === 1) {
    add("让四个黄角朝上", "观察描边角块的黄色贴片。定向公式完成后，四格黄色都应该出现在顶面。",
      topPath(working, "corner", cornerOrientation, true, twoReference, twoTop), twoTop);
  } else {
    add("按侧色交换顶角", "对照顶层和底层每侧的颜色，把顶角移回正确位置。完成后检查六个面。",
      topPath(working, "corner", cornerPermutation, false, twoReference, twoTop), twoTop);
  }
  if (!twoProgress(working, stage).complete) throw new Error("The planned moves did not complete this 2×2 stage.");
  return tasks;
}

import { FACES, createCube, cubeCoordinates, faceMove, isSolved, turnLayer } from "./cube-model.mjs";

export function formulaTokens(formula) {
  return formula.split(" ").map(text => ({
    text,
    move: faceMove(text[0], text.endsWith("'")),
    turns: text.endsWith("2") ? 2 : 1
  }));
}

export function task(title, tip, formula, positions = []) {
  const tokens = formulaTokens(formula);
  return { title, tip, tokens, positions };
}

export const CFOP_LESSONS = [
  {
    name: "白色十字",
    objective: "把四条白色棱块放到底面，并让侧色对齐各自的中心。",
    completion: "四条白棱已归位。转动视角可以检查侧面的颜色。",
    tasks: [
      task("白绿棱", "先转顶层，让绿色对准正面的绿中心，再把棱块翻到底面。", "U F2", [[0, 1, 1]]),
      task("白橙棱", "让橙色对准右面的橙中心，再转右面 180°。", "U' R2", [[1, 1, 0]]),
      task("白蓝棱", "把白蓝棱对准背面的蓝中心，再转背面 180°。", "U2 B2", [[0, 1, -1]]),
      task("白红棱", "这块已经对准红中心，转左面 180° 就能放到底面。", "L2", [[-1, 1, 0]])
    ]
  },
  {
    name: "同时复原前两层",
    objective: "找到侧色相同的角块和棱块，把它们成对插入四个槽位。",
    completion: "四组角棱已归位，底层和中层都已复原。",
    tasks: [
      task("前右槽", "找白绿橙角和绿橙棱。前三步先在顶层配对，后四步把这一对插入前右槽。", "R U R' U R U' R'", [[1, 1, 1], [1, 0, 1]]),
      task("前左槽", "找白红绿角和红绿棱。这次用前面打开槽位，插入后把前面转回。", "U F U' F'", [[-1, 1, 1], [-1, 0, 1]]),
      task("后左槽", "找白蓝红角和蓝红棱，用左面把这一对插入后左槽。", "U L U' L'", [[-1, 1, -1], [-1, 0, -1]]),
      task("后右槽", "找白橙蓝角和橙蓝棱，用背面把最后一对插入。", "U B U' B'", [[1, 1, -1], [1, 0, -1]])
    ]
  },
  {
    name: "统一顶面颜色",
    objective: "把所有黄色贴片转到顶面。顶层侧面颜色会在下一阶段对齐。",
    completion: "顶面九格都朝黄，前两层也保持复原。",
    tasks: [
      task("Sune · 小鱼", "保持黄面在上。此例四条黄棱已朝上，唯一朝上的黄角在左前方。", "R U R' U R U2 R'")
    ]
  },
  {
    name: "调整顶层位置",
    objective: "保持黄色朝上，把顶层的角块和棱块移到正确位置。",
    completion: "六个面都已复原，你走完了这套 CFOP 示例。",
    tasks: [
      task("T Perm · 邻角互换", "此例右侧的两颗顶角互换了位置，另有两条顶棱需要交换。按当前朝向跟练公式。", "R U R' U' R' F R2 U' R' U' R U R' F'")
    ]
  }
];

export function tutorialReference(size = 3) {
  const cube = createCube(size);
  // Turn the reference over while keeping the green face in front.
  for (const layer of cubeCoordinates(size)) {
    for (let i = 0; i < 2; i++) turnLayer(cube, { axis: 2, layer, direction: 1 });
  }
  return cube;
}

export const reference = tutorialReference();
const indexAt = position => reference.findIndex(cubie => cubie.position.every((value, i) => value === position[i]));
const pieceIndices = CFOP_LESSONS.map(lesson => lesson.tasks.map(exercise => exercise.positions.map(indexAt)));
const centers = reference.flatMap(({ stickers }, index) => Object.keys(stickers).length === 1 ? [index] : []);
const top = reference.flatMap(({ position }, index) => position[1] === -1 ? [index] : []);
const topPieces = top.filter(index => !centers.includes(index));

export function createLessonCube(stage, lessons = CFOP_LESSONS, size = 3) {
  const cube = tutorialReference(size);
  const tokens = lessons.slice(stage).flatMap(lesson => lesson.tasks.flatMap(exercise => exercise.tokens));
  for (const token of tokens.reverse()) {
    const move = { ...token.move, direction: -token.move.direction };
    for (let i = 0; i < token.turns; i++) turnLayer(cube, move);
  }
  return cube;
}

export function atHome(cubies, index, solvedCube = reference) {
  // Layer turns change coordinates and sticker normals, but cubie identities stay in array order.
  const cubie = cubies[index];
  const home = solvedCube[index];
  return cubie.position.every((value, i) => value === home.position[i]) &&
    Object.entries(home.stickers).every(([side, { normal }]) =>
      normal.every((value, i) => value === cubie.stickers[side].normal[i]));
}

export function lessonProgress(cubies, stage) {
  const cross = pieceIndices[0].filter(pair => pair.every(index => atHome(cubies, index))).length;
  const slots = pieceIndices[1].filter(pair => pair.every(index => atHome(cubies, index))).length;
  const upperColor = FACES.D.color;
  const oriented = cubies.filter(cubie => cubie.position[1] === -1 && Object.values(cubie.stickers)
    .some(sticker => sticker.normal[1] === -1 && sticker.color === upperColor)).length;
  const permuted = topPieces.filter(index => atHome(cubies, index)).length;
  const count = [cross, slots, oriented, permuted][stage];
  const total = [4, 4, 9, 8][stage];
  const priorGoalsMet = (stage < 1 || cross === 4) && (stage < 2 || slots === 4);
  const complete = count === total && priorGoalsMet && centers.every(index => atHome(cubies, index)) &&
    (stage < 3 || isSolved(cubies));
  return { count, total, complete };
}

export function lessonTargets(stage, taskIndex) {
  return pieceIndices[stage][taskIndex];
}

const pairColors = [
  ["白", FACES.U.color], ["绿", FACES.F.color], ["橙", FACES.L.color],
  ["蓝", FACES.B.color], ["红", FACES.R.color]
];

export function lessonPieces(targets, solvedCube = reference) {
  return targets.map(index => {
    const colors = Object.values(solvedCube[index].stickers).map(sticker => sticker.color);
    const labels = pairColors.filter(([, color]) => colors.includes(color));
    const kind = colors.length === 3 ? "角块" : "棱块";
    return { name: labels.map(([name]) => name).join("") + kind, colors: labels.map(([, color]) => color) };
  });
}

export function guidePosition(tasks, history, includeFinished = false) {
  let index = 0;
  for (const [taskIndex, exercise] of tasks.entries()) {
    for (const [tokenIndex, { move, turns }] of exercise.tokens.entries()) {
      let direction = move.direction;
      for (let turn = 0; turn < turns; turn++, index++) {
        const performed = history[index];
        if (!performed) return { taskIndex, tokenIndex, move: { ...move, direction }, remaining: turns - turn };
        if (performed.axis !== move.axis || performed.layer !== move.layer) return null;
        if (turns === 2 && turn === 0) direction = performed.direction;
        if (performed.direction !== direction) return null;
      }
    }
  }
  return includeFinished && index === history.length ? { finished: true } : null;
}

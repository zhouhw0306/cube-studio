import { atHome, createLessonCube, lessonPieces, task, tutorialReference } from "./cfop.mjs";

export const twoReference = tutorialReference(2);
export const twoSlots = ["前右", "前左", "后左", "后右"].map((location, index) => {
  const positions = [[1, 1, 1], [-1, 1, 1], [-1, 1, -1], [1, 1, -1]];
  const piece = twoReference.findIndex(cubie => cubie.position.join(",") === positions[index].join(","));
  const [{ name }] = lessonPieces([piece], twoReference);
  return { location, piece, name };
});
export const twoTop = twoReference.flatMap(({ position }, index) => position[1] === -1 ? [index] : []);

export const TWO_LESSONS = [
  {
    name: "复原白色底层",
    objective: "以白绿橙角块为基准，把其余白色角块放到底层，同时让每侧的两格颜色相同。",
    completion: "白色底层已复原，四个侧面的底部颜色也已对齐。",
    tasks: twoSlots.slice(1).map(({ location, piece, name }, index) => ({
      ...task(`放入${location} · ${name}`, "跟踪描边的角块。转动相应侧面，让它落入白色底层的正确位置。", ["F U F'", "L U L'", "B U B'"][index]),
      targets: [piece]
    }))
  },
  {
    name: "统一黄色顶面",
    objective: "让四个顶角的黄色都朝上，同时保留白色底层。",
    completion: "四个黄角都已朝上，白色底层保持复原。",
    tasks: [{
      ...task("小鱼 · 顶角定向", "在归正视角中，先观察顶部和侧边的黄色贴片。跟着公式把四个黄角转到顶面。", "R U R' U R U2 R'"),
      targets: twoTop
    }]
  },
  {
    name: "把顶角移回原位",
    objective: "顶面保持黄色，把顶层角块换到侧色相符的位置。",
    completion: "六个面都已复原，完成了二阶复原。",
    tasks: [{
      ...task("相邻顶角换位", "对比同一侧的两格颜色。跟着公式交换需要互换的顶角，最后检查四个侧面。", "R U R' U' R' F R2 U' R' U' R U R' F'"),
      targets: twoTop
    }]
  }
];

export function createTwoLessonCube(stage) {
  return createLessonCube(stage, TWO_LESSONS, 2);
}

export function twoProgress(cubies, stage) {
  const bottom = twoSlots.filter(({ piece }) => atHome(cubies, piece, twoReference)).length;
  const oriented = twoTop.filter(index => cubies[index].position[1] === -1 && cubies[index].stickers.D.normal[1] === -1).length;
  const placed = twoTop.filter(index => atHome(cubies, index, twoReference)).length;
  const count = [bottom, oriented, placed][stage];
  return { count, total: 4, complete: count === 4 && (stage === 0 || bottom === 4) };
}

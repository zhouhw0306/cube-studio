import { FACES, cubeCoordinates } from "./cube-model.mjs";
import { CFOP_LESSONS } from "./cfop.mjs";
import { lastLayerCaseCube } from "./last-layer-cases.mjs";
import { OLL_FORMULAS, PLL_FORMULAS } from "./last-layer-data.mjs";

export const puzzleLibraryTabs = {
  2: [["OLL", "OLL · 7"], ["PBL", "PBL · 5"]],
  3: [["OLL", "OLL · 57"], ["PLL", "PLL · 21"], ["F2L", "F2L 入门"]],
  4: [["REDUCTION", "降阶公式"]]
};

export const puzzleLibraryGuides = {
  2: [
    ["拼好一面", "先让四个白角朝向同一面，再把白面朝下。用 Ortega 时，这一步只要求白面同色。"],
    ["统一顶面 · OLL", "对照局面图转顶层，让黄色贴片的位置和图一致，再执行对应公式。"],
    ["上下层换位 · PBL", "观察每层四个侧面的同色对。用 PBL 同时调整两层角块，最后用 U 或 D 对齐侧面。"]
  ],
  3: [
    ["白色十字", "把四条白棱放到底面，白棱的侧色要对齐对应中心。"],
    ["前两层 · F2L", "把侧色相同的角和棱配成一对，再插入对应槽位。入门公式中有四个槽位的例子。"],
    ["顶层定向 · OLL", "保持白底、黄顶，将所有黄色贴片转到顶面。"],
    ["顶层换位 · PLL", "按需要归位的角和棱选公式，最后转 U、U′ 或 U2 把侧面排齐。"]
  ],
  4: [
    ["拼六个中心", "每种颜色先拼两条 1×2，再合成 2×2。以角块确认相邻色，标准配色的对面是白黄、红橙、蓝绿。"],
    ["配齐十二条棱", "找出同色的两片棱，用内层把它们并在一起。把配好的棱移到顶层，再还原内层，保持中心。最后两条用配棱公式。"],
    ["按三阶复原", "把每个 2×2 中心当成三阶中心，每一对棱当成一条棱。用外层转动完成三阶步骤。"],
    ["处理奇偶局面", "顶层孤立的一对棱翻转时用 OLL 奇偶公式。顶层只剩两对棱互换时用 PLL 奇偶公式，再按三阶收尾。"]
  ]
};

const twoOrientations = [
  ["21", "H 形"], ["22", "Pi 形"], ["23", "车灯"], ["24", "T 形"], ["25", "斜角"], ["26", "反小鱼"], ["27", "小鱼"]
];
const twoPermutations = [
  ["上下层均对角换位", "两层都看不到同色侧边对。", "R2 F2 R2"],
  ["一层相邻，另一层对角换位", "相邻换位的一层有一组同色侧边对，另一层没有。", "R U' R F2 R' U R'"],
  ["上下层均相邻换位", "两层各有一组同色侧边对。", "R2 U' B2 U2 R2 U' R2"],
  ["一层已归位，另一层相邻换位", "先把已排齐的一层放在下面，再按起手图对齐顶层。", PLL_FORMULAS.find(([id]) => id === "T")[2]],
  ["一层已归位，另一层对角换位", "先把已排齐的一层放在下面，再按起手图对齐顶层。", PLL_FORMULAS.find(([id]) => id === "Y")[2]]
];
const fourReduction = [
  ["中心配色", "交换相邻中心", "需交换正面与顶面的中心时使用。先用角块确认相对配色。", "Rw' F2 Rw2 U2 Rw'", ["U", "F"]],
  ["中心配色", "交换相对中心", "需交换顶面与底面的中心时使用。", "Rw2 U2 D2 Rw2", ["U", "D"]],
  ["配棱", "最后两条棱", "对照起手图，把最后两条尚未配对的棱放在前左、前右。", "Uw' R U R' F R' F' R Uw", ["F", "U"]],
  ["奇偶局面", "OLL 奇偶 · 单对棱翻转", "把翻转的棱对放在顶面靠正面的一侧。x 表示转整颗魔方。", "Rw U2 x Rw U2 Rw U2 Rw' U2 Lw U2 Rw' U2 Rw U2 Rw' U2 Rw'", ["U", "F"]],
  ["奇偶局面", "PLL 奇偶 · 两对棱互换", "此式交换顶层前后两对棱。2R2 表示只把右内层转 180°。", "2R2 U2 2R2 Uw2 2R2 Uw2 U2", ["U", "F"]]
];

function faceTiles(cubies, size, name) {
  const { axis, layer } = FACES[name];
  const coords = cubeCoordinates(size);
  const rows = cubies.filter(cubie => cubie.position[axis] === layer);
  const horizontal = axis === 0 ? 2 : 0;
  const vertical = axis === 1 ? 2 : 1;
  return coords.flatMap(row => coords.map(col => {
    const x = name === "R" || name === "B" ? -col : col;
    const y = name === "D" ? -row : row;
    const cubie = rows.find(({ position }) => position[horizontal] === x && position[vertical] === y);
    return Object.values(cubie.stickers).find(sticker => sticker.normal[axis] === layer).color;
  }));
}

export function additionalPuzzleCases(size, type) {
  let entries;
  if (size === 2 && type === "OLL") {
    entries = twoOrientations.map(([id, name]) => ["顶面定向", name, "黄面朝上、白面在下。用 U 对齐起手图后开始。",
      OLL_FORMULAS.find(row => row[0] === id)[2], ["U", "F", "R", "B", "L"]]);
  } else if (size === 2) {
    entries = twoPermutations.map(([name, tip, moves]) => ["上下层换位", name, tip, moves, ["F", "R", "B", "L"]]);
  } else if (size === 3) {
    entries = CFOP_LESSONS[1].tasks.map(({ title, tip, tokens }) => ["角棱配对", title, tip, tokens.map(token => token.text).join(" "), ["U", "F", "R"]]);
  } else {
    entries = fourReduction;
  }
  return entries.map(([group, title, tip, notation, faces]) => {
    const cube = lastLayerCaseCube(notation, size);
    return { title, group, tip, notation, size, faces: faces.map(face => [face, faceTiles(cube, size, face)]) };
  });
}

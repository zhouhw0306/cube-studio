import { createCubieElement, placeCubieElement } from "./cube-mesh.mjs";
import { tutorialReference } from "./cfop.mjs";
import { applyLastLayerMoves, lastLayerMoves } from "./last-layer-cases.mjs";
import { createNotationDiagram } from "./notation-diagram.mjs";

const notationViews = {
  U: [-59, -34], D: [59, -34], L: [-23, 55], R: [-23, -55], F: [-26, -30], B: [-26, 150]
};
const notationReferenceFaces = { M: "L", E: "D", S: "F", x: "R", y: "U", z: "F" };
const notationFaceLabels = { U: "上面", D: "下面", L: "左面", R: "右面", F: "正面", B: "背面" };
const notationSuffixes = ["", "'", "2", "2'"];
const notationDirections = ["顺时针转 90°", "逆时针转 90°", "顺时针转 180°", "逆时针转 180°"];
const notationRows = [
  ["F", "前层"], ["f", "前两层", "Fw"],
  ["B", "后层"], ["b", "后两层", "Bw"],
  ["R", "右层"], ["r", "右两层", "Rw"],
  ["L", "左层"], ["l", "左两层", "Lw"],
  ["U", "上层"], ["u", "上两层", "Uw"],
  ["D", "下层"], ["d", "下两层", "Dw"],
  ["M", "左右中层", "", "方向同 L"], ["E", "上下中层", "", "方向同 D"], ["S", "前后中层", "", "方向同 F"],
  ["x", "整颗转动", "", "方向同 R"], ["y", "整颗转动", "", "方向同 U"], ["z", "整颗转动", "", "方向同 F"]
];

function notationFace(symbol) {
  return notationReferenceFaces[symbol] ?? symbol[0].toUpperCase();
}

function notationButton(token, label) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "case-notation-symbol";
  button.dataset.turn = token;
  button.setAttribute("aria-pressed", "false");
  button.setAttribute("aria-label", label);
  const code = document.createElement("code");
  code.textContent = token;
  button.append(code);
  return button;
}

function buildNotationChart(body) {
  const rows = document.createDocumentFragment();
  for (const [base, name, alias, description] of notationRows) {
    const row = document.createElement("tr");
    const heading = document.createElement("th");
    heading.scope = "row";
    heading.textContent = name;
    if (description) {
      const detail = document.createElement("span");
      detail.className = "notation-row-detail";
      detail.textContent = description;
      heading.append(detail);
    }
    if (alias) heading.append(notationButton(alias, `播放 ${alias}，与 ${base} 同义`));
    row.append(heading);
    for (const [index, suffix] of notationSuffixes.entries()) {
      const token = base + suffix;
      const button = notationButton(token, `播放 ${token}，${name}${notationDirections[index]}`);
      button.prepend(createNotationDiagram(lastLayerMoves(token)[0], notationViews[notationFace(base)]));
      row.insertCell().append(button);
    }
    rows.append(row);
  }
  body.append(rows);
}

export function setupNotationPreview(guide) {
  const cube = guide.querySelector(".notation-cube");
  const variants = [...guide.querySelectorAll(".notation-variants button")];
  const chart = guide.querySelector(".notation-chart tbody");
  const status = guide.querySelector(".notation-status");
  const reset = guide.querySelector(".notation-reset");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const elements = new Map();
  let cubies;
  let animation;
  let pendingToken;
  let base = "R";

  function resetCube() {
    if (animation) {
      animation.onfinish = null;
      animation.cancel();
      animation = null;
    }
    pendingToken = null;
    cubies = tutorialReference();
    elements.clear();
    const mesh = document.createDocumentFragment();
    for (const cubie of cubies) {
      const element = createCubieElement(cubie);
      placeCubieElement(element, cubie);
      elements.set(cubie, element);
      mesh.append(element);
    }
    cube.replaceChildren(mesh);
  }

  function play(token) {
    if (animation) {
      pendingToken = token;
      return;
    }
    if (!cubies) resetCube();
    base = token.replace(/[2']+$/, "");
    const face = notationFace(base);
    const [move] = lastLayerMoves(token);
    const turning = cubies.filter(cubie => move.layers.includes(cubie.position[move.axis]));
    const pivot = document.createElement("div");
    pivot.className = "pivot";
    cube.append(pivot);
    for (const cubie of turning) pivot.append(elements.get(cubie));
    const axis = ["X", "Y", "Z"][move.axis];
    const degrees = move.direction * move.turns * 90;
    const transform = `rotate${axis}(${degrees}deg)`;

    for (const [index, button] of variants.entries()) {
      const turn = base + notationSuffixes[index];
      button.textContent = turn;
      button.setAttribute("aria-pressed", String(turn === token));
    }
    for (const button of chart.querySelectorAll("button")) button.setAttribute("aria-pressed", String(button.dataset.turn === token));
    const direction = notationDirections[notationSuffixes.indexOf(token.slice(base.length))];
    const layers = ["", "转一层", "转相邻两层", "转整颗魔方"];
    const scope = move.layers.length === 1 && move.layers[0] === 0 ? "转中层" : layers[move.layers.length];
    status.textContent = `${token} · ${scope}，从${notationFaceLabels[face]}看${direction}。`;

    function finish() {
      applyLastLayerMoves(cubies, [move]);
      for (const cubie of turning) {
        const element = elements.get(cubie);
        placeCubieElement(element, cubie);
        cube.append(element);
      }
      pivot.remove();
      animation = null;
      if (pendingToken) {
        const next = pendingToken;
        pendingToken = null;
        play(next);
      }
    }

    if (reducedMotion.matches) {
      finish();
      return;
    }
    animation = pivot.animate([{ transform: `rotate${axis}(0deg)` }, { transform }], {
      duration: move.turns === 2 ? 1100 : 780,
      easing: "ease-in-out",
      fill: "forwards"
    });
    animation.onfinish = finish;
  }

  guide.addEventListener("toggle", () => {
    if (!guide.open) return;
    if (!cubies) resetCube();
    if (!chart.rows.length) buildNotationChart(chart);
  });
  chart.addEventListener("click", event => {
    const button = event.target.closest("button[data-turn]");
    if (button) play(button.dataset.turn);
  });
  variants.forEach((button, index) => button.addEventListener("click", () => play(base + notationSuffixes[index])));
  reset.addEventListener("click", () => {
    resetCube();
    for (const button of [...variants, ...chart.querySelectorAll("button")]) button.setAttribute("aria-pressed", "false");
    status.textContent = "已复位。点任意符号播放。";
  });
}

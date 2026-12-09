import { lastLayerCatalog, lastLayerSetupDiagram } from "./last-layer-cases.mjs";
import { setupNotationPreview } from "./notation-preview.mjs";
import { additionalPuzzleCases, puzzleLibraryGuides, puzzleLibraryTabs } from "./puzzle-library-data.mjs";

const svgNamespace = "http://www.w3.org/2000/svg";
const gridPosition = ["左上", "上中", "右上", "左中", "中心", "右中", "左下", "下中", "右下"];

function permutationArrow(from, to, kind, twoWay) {
  const gridPoint = index => [10.5 + index % 3 * 23, 10.5 + Math.floor(index / 3) * 23];
  const [x, y] = gridPoint(from);
  const [targetX, targetY] = gridPoint(to);
  // Keep straight corner arrows clear of the edge slot between their endpoints.
  const offsetX = kind === "corner" && x === targetX ? Math.sign(x - 33.5) * 5 : 0;
  const offsetY = kind === "corner" && y === targetY ? Math.sign(y - 33.5) * 5 : 0;
  const length = Math.hypot(targetX - x, targetY - y);
  const dx = (targetX - x) / length;
  const dy = (targetY - y) / length;
  const startX = x + dx * 4 + offsetX;
  const startY = y + dy * 4 + offsetY;
  const endX = targetX - dx * 4 + offsetX;
  const endY = targetY - dy * 4 + offsetY;
  const head = (tipX, tipY, ux, uy) => {
    const baseX = tipX - ux * 5;
    const baseY = tipY - uy * 5;
    return `M ${baseX - uy * 3} ${baseY + ux * 3} L ${tipX} ${tipY} L ${baseX + uy * 3} ${baseY - ux * 3}`;
  };
  const path = `M ${startX} ${startY} L ${endX} ${endY} ${head(endX, endY, dx, dy)}`;
  return twoWay ? `${path} ${head(startX, startY, -dx, -dy)}` : path;
}

function permutationOverlay(permutation) {
  const overlay = document.createElementNS(svgNamespace, "svg");
  overlay.setAttribute("class", "case-permutation");
  overlay.setAttribute("viewBox", "0 0 67 67");
  overlay.setAttribute("aria-hidden", "true");
  const grid = document.createElementNS(svgNamespace, "path");
  grid.setAttribute("class", "case-grid-lines");
  grid.setAttribute("d", "M 0.75 0.75 H 66.25 V 66.25 H 0.75 Z M 22 0.75 V 66.25 M 45 0.75 V 66.25 M 0.75 22 H 66.25 M 0.75 45 H 66.25");
  overlay.append(grid);
  const destinations = new Map(permutation.map(({ from, to }) => [from, to]));
  const paths = [];
  for (const { from, to, kind } of permutation) {
    const twoWay = destinations.get(to) === from;
    if (twoWay && from > to) continue;
    const path = document.createElementNS(svgNamespace, "path");
    path.setAttribute("d", permutationArrow(from, to, kind, twoWay));
    path.setAttribute("class", `case-arrow-${kind}`);
    const outline = path.cloneNode();
    outline.setAttribute("class", "case-arrow-outline");
    overlay.append(outline);
    paths.push(path);
  }
  overlay.append(...paths);
  return overlay;
}

function pllPositionMark(index, moved) {
  const row = Math.floor(index / 5);
  const col = index % 5;
  const horizontal = row === 0 || row === 4;
  const vertical = col === 0 || col === 4;
  if (horizontal === vertical) return "";
  const piece = Math.max(0, Math.min(2, row - 1)) * 3 + Math.max(0, Math.min(2, col - 1));
  if (moved.has(piece)) return "";
  return horizontal ? "case-position-mark horizontal" : "case-position-mark vertical";
}

export function setupLastLayerLibrary(playCase, playSize) {
  setupNotationPreview(document.querySelector("#case-notation"));
  const find = id => document.getElementById(id);
  const tabs = find("case-library-tabs");
  const sizes = find("case-library-sizes");
  const guide = find("case-library-guide");
  const guideSteps = find("case-guide-steps");
  const startFree = find("case-play-size");
  const search = find("case-library-search");
  const group = find("case-library-group");
  const grid = find("case-grid");
  const copyStatus = find("case-copy-status");
  const dialog = find("case-dialog");
  const dialogTitle = find("case-dialog-title");
  const dialogList = find("case-dialog-list");
  const dialogStatus = find("case-dialog-status");
  const legend = find("pll-arrow-legend");
  const dialogLegend = find("case-dialog-arrow-legend");
  const cache = new Map();
  let size;
  let type;

  function matchesFormula(formula, query) {
    return formula.notation.toLowerCase().includes(query) || formula.moves.toLowerCase().includes(query);
  }

  function matchesQuery(entry, query) {
    if (entry.notation) return `${type} ${entry.title} ${entry.group} ${entry.tip} ${entry.notation}`.toLowerCase().includes(query);
    const ollId = /^(?:oll\s*)?(\d+)$/.exec(query);
    if (ollId) return type === "OLL" && entry.id === String(Number(ollId[1]));
    const pllId = /^pll\s*([a-z]{1,2})$/.exec(query);
    if (pllId) return type === "PLL" && entry.id.toLowerCase() === pllId[1];
    const searchable = `${type} ${entry.id} ${entry.title} ${entry.group}`.toLowerCase();
    return searchable.includes(query) || entry.formulas.some(formula => matchesFormula(formula, query));
  }

  function caseDiagram({ cells, permutation }) {
    const diagram = document.createElement("div");
    diagram.className = "case-diagram";
    const isPll = type === "PLL";
    const moved = new Set(permutation.map(({ from }) => from));
    if (isPll) {
      diagram.classList.add("has-permutation");
      diagram.setAttribute("role", "img");
      const movements = permutation.map(({ from, to }) => `${gridPosition[from]}移到${gridPosition[to]}`);
      const placed = gridPosition.filter((_, index) => index !== 4 && !moved.has(index));
      const status = placed.length ? `已归位的块有${placed.join("、")}。` : "外围各块均待换位。";
      const directions = movements.length ? `${movements.join("，")}。` : "";
      diagram.setAttribute("aria-label", `PLL 置换，F 在下方。${status}${directions}`);
    } else {
      diagram.setAttribute("aria-hidden", "true");
    }
    for (const [index, color] of cells.entries()) {
      const cell = document.createElement("span");
      if (isPll) cell.className = pllPositionMark(index, moved);
      else if (color) cell.style.backgroundColor = color;
      diagram.append(cell);
    }
    const front = document.createElement("span");
    front.className = "case-front";
    front.textContent = "F";
    diagram.append(front);
    if (isPll) diagram.append(permutationOverlay(permutation));
    return diagram;
  }

  function caseCard(entry) {
    const card = document.createElement("article");
    card.className = "case-card";
    const content = document.createElement("div");
    content.className = "case-content";
    const heading = document.createElement("h3");
    heading.textContent = entry.title;
    const shape = document.createElement("p");
    shape.className = "case-shape";
    shape.textContent = entry.group;
    const angle = document.createElement("p");
    angle.className = "case-angle";
    angle.textContent = "按图起手";
    const formula = formulaCode(entry.directFormula.notation);
    const actions = document.createElement("div");
    actions.className = "case-actions";
    const all = document.createElement("button");
    all.type = "button";
    all.className = "button case-all";
    all.textContent = "全部公式";
    all.setAttribute("aria-label", `查看 ${entry.title} 的全部公式`);
    all.setAttribute("aria-haspopup", "dialog");
    all.addEventListener("click", () => {
      all.focus();
      openCase(entry);
    });
    actions.append(all, copyButton(formula, `${entry.title} · 按图起手`, copyStatus));
    actions.append(practiceButton(entry.title, entry.directFormula.notation, entry.reference));
    content.append(heading, shape, angle, formula, actions);
    card.append(caseDiagram(entry.diagram), content);
    return card;
  }

  function practiceButton(title, notation, reference = notation) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "button secondary case-copy";
    button.textContent = "跟练";
    button.setAttribute("aria-label", `跟练 ${title}`);
    button.addEventListener("click", () => playCase(size, title, notation, reference));
    return button;
  }

  function supplementalCard(entry) {
    const card = document.createElement("article");
    card.className = "case-card supplemental-case";
    const heading = document.createElement("h3");
    heading.textContent = entry.title;
    const diagrams = document.createElement("div");
    diagrams.className = "supplemental-diagrams";
    for (const [name, cells] of entry.faces) {
      const figure = document.createElement("figure");
      const face = document.createElement("div");
      face.className = "supplemental-face";
      face.style.setProperty("--face-size", entry.size);
      face.setAttribute("aria-hidden", "true");
      for (const color of cells) {
        const tile = document.createElement("span");
        tile.style.backgroundColor = color;
        face.append(tile);
      }
      const caption = document.createElement("figcaption");
      caption.textContent = name;
      figure.append(face, caption);
      diagrams.append(figure);
    }
    const tip = document.createElement("p");
    tip.className = "case-angle";
    tip.textContent = entry.tip;
    const code = formulaCode(entry.notation);
    const actions = document.createElement("div");
    actions.className = "case-actions";
    actions.append(practiceButton(entry.title, entry.notation), copyButton(code, entry.title, copyStatus));
    card.append(heading, diagrams, tip, code, actions);
    return card;
  }

  function formulaCode(notation) {
    const formula = document.createElement("code");
    formula.className = "case-formula";
    formula.textContent = notation;
    return formula;
  }

  function copyButton(formula, label, status) {
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "button secondary case-copy";
    copy.textContent = "复制公式";
    copy.setAttribute("aria-label", `复制 ${label}的公式`);
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(formula.textContent);
        copy.textContent = "已复制";
        status.textContent = `已复制 ${label}的公式。`;
      } catch {
        const range = document.createRange();
        range.selectNodeContents(formula);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        copy.textContent = "已选中";
        status.textContent = "已选中公式，可以使用设备的复制操作。";
      }
    });
    return copy;
  }

  function formulaRow(entry, variant, index) {
    const row = document.createElement("li");
    row.className = "case-variant";
    const detail = document.createElement("div");
    const rank = document.createElement("p");
    rank.className = "case-rank";
    rank.textContent = variant.votes === null ? "原公式" : `第 ${index + 1} 名 · ${variant.votes} 票`;
    const angle = document.createElement("p");
    angle.className = "case-angle";
    angle.textContent = variant.setup ? `相对卡片 ${variant.setup}` : "与卡片同角度";
    const formula = formulaCode([variant.moves, variant.finish].filter(Boolean).join(" "));
    const diagram = variant.setup ? lastLayerSetupDiagram(entry.reference, type, variant.setup) : entry.diagram;
    detail.append(rank, angle, formula, copyButton(formula, `${entry.title} · ${rank.textContent}`, dialogStatus));
    row.append(caseDiagram(diagram), detail);
    return row;
  }

  function openCase(entry) {
    dialogTitle.textContent = `${entry.title} · 全部公式`;
    dialogStatus.textContent = "";
    dialogLegend.hidden = type !== "PLL";
    dialogList.replaceChildren(...entry.formulas.map((variant, index) => formulaRow(entry, variant, index)));
    dialog.showModal();
    dialogList.scrollTop = 0;
  }

  function render() {
    const query = search.value.trim().toLowerCase().replace(/[’′]/g, "'").replace(/\s+/g, " ");
    const cases = cache.get(`${size}:${type}`);
    const filtered = cases.filter(entry => (!group.value || entry.group === group.value) && matchesQuery(entry, query));
    grid.replaceChildren(...filtered.map(entry => entry.notation ? supplementalCard(entry) : caseCard(entry)));
    find("case-library-count").textContent = `${filtered.length} / ${cases.length} 种局面`;
    find("case-empty").hidden = filtered.length !== 0;
    copyStatus.textContent = "";
  }

  function selectType(next, nextSize = size ?? 3, showGuide = false) {
    if (showGuide) guide.open = true;
    if (nextSize !== size) {
      size = nextSize;
      type = undefined;
      for (const button of sizes.querySelectorAll("button")) button.setAttribute("aria-pressed", String(Number(button.dataset.size) === size));
      tabs.replaceChildren(...puzzleLibraryTabs[size].map(([key, label]) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "button";
        button.dataset.type = key;
        button.textContent = label;
        return button;
      }));
      guideSteps.replaceChildren(...puzzleLibraryGuides[size].map(([label, text]) => {
        const item = document.createElement("li");
        const heading = document.createElement("strong");
        heading.textContent = label;
        const detail = document.createElement("p");
        detail.textContent = text;
        item.append(heading, detail);
        return item;
      }));
      for (const links of document.querySelectorAll("[data-library-source]")) links.hidden = Number(links.dataset.librarySource) !== size;
    }
    if (!puzzleLibraryTabs[size].some(([key]) => key === next)) next = puzzleLibraryTabs[size][0][0];
    if (next === type) return;
    type = next;
    const standard = size === 3 && type !== "F2L";
    find("case-front-note").textContent = standard ? "图的下方对应正面 F。点「全部公式」查看各个起手角度。" : "起手图分别展示对应面。点「跟练」可查看完整 3D 局面。";
    legend.hidden = size !== 3 || type !== "PLL";
    const cacheKey = `${size}:${type}`;
    if (!cache.has(cacheKey)) {
      cache.set(cacheKey, standard ? lastLayerCatalog(type) : additionalPuzzleCases(size, type));
    }
    for (const button of tabs.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button.dataset.type === type));
    }
    const groups = [...new Set(cache.get(cacheKey).map(entry => entry.group))];
    group.replaceChildren(new Option("全部局面", ""), ...groups.map(name => new Option(name, name)));
    search.value = "";
    render();
  }

  tabs.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (button) selectType(button.dataset.type);
  });
  sizes.addEventListener("click", event => {
    const button = event.target.closest("button[data-size]");
    if (button) selectType(undefined, Number(button.dataset.size));
  });
  startFree.addEventListener("click", () => playSize(size));
  search.addEventListener("input", render);
  group.addEventListener("change", render);
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
  return selectType;
}

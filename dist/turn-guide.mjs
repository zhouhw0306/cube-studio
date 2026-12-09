import { rotateVector } from "./cube-model.mjs";

const sectorCount = 12;
const sampleCount = 12;

function cross([ax, ay], [bx, by], [cx, cy]) {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

function hullSide(points) {
  const side = [];
  for (const point of points) {
    while (side.length > 1 && cross(side.at(-2), side.at(-1), point) <= 0) side.pop();
    side.push(point);
  }
  return side.slice(0, -1);
}

function cubeOutline(half, project) {
  const coordinates = [-half, half];
  const points = coordinates.flatMap(x =>
    coordinates.flatMap(y => coordinates.map(z => project([x, y, z]))));
  points.sort(([ax, ay], [bx, by]) => ax - bx || ay - by);
  return [...hullSide(points), ...hullSide(points.reverse())];
}

function outlineDistance(point, outline) {
  return Math.max(...outline.map((from, index) => {
    const to = outline[(index + 1) % outline.length];
    return -cross(from, to, point) / Math.hypot(to[0] - from[0], to[1] - from[1]);
  }));
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function arrowPath(points) {
  return points.map(([x, y], index) => `${index === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
}

function arcPoints({ axis, direction }, plane, radius, span, sector, project) {
  const other = (axis + 1) % 3;
  const last = (axis + 2) % 3;
  const angle = sector * Math.PI * 2 / sectorCount - direction * span / 2;
  return Array.from({ length: sampleCount + 1 }, (_, index) => {
    const radians = angle + direction * span * index / sampleCount;
    const point = [];
    point[axis] = plane;
    point[other] = Math.cos(radians) * radius;
    point[last] = Math.sin(radians) * radius;
    return project(point);
  });
}

function visibleLayerFaces({ move, half, step, project }) {
  const faces = [];
  const slice = move.layer > 0 ? [half - step, half] : [-half, -half + step];
  for (let axis = 0; axis < 3; axis++) {
    const other = (axis + 1) % 3;
    const last = (axis + 2) % 3;
    const u = other === move.axis ? slice : [-half, half];
    const v = last === move.axis ? slice : [-half, half];
    for (const side of [-1, 1]) {
      if (axis === move.axis && side !== move.layer) continue;
      const points = [[u[0], v[0]], [u[1], v[0]], [u[1], v[1]], [u[0], v[1]]].map(([a, b]) => {
        const point = [];
        point[axis] = side * half;
        point[other] = a;
        point[last] = b;
        return project(point);
      });
      const area = side * (cross(points[0], points[1], points[2]) + cross(points[0], points[2], points[3])) / 2;
      if (area > 20) faces.push({ axis, side, area, points: side === 1 ? points : points.reverse() });
    }
  }
  return faces;
}

function outsideArrow({ move, quarters, half, width, height, project, previousSector }) {
  const { axis, layer, direction } = move;
  const outline = cubeOutline(half, project);
  const radius = half * Math.SQRT2 + 3;
  const plane = (half + 8) * layer;
  const span = quarters === 2 ? .66 : .48;
  const limits = { left: 15, right: width - 15, top: 49, bottom: height - 57 };
  let best;

  // Keep the arrow beside the projected face edge while avoiding the cube and stage controls.
  for (let sector = 0; sector < sectorCount; sector++) {
    const points = arcPoints({ axis, direction }, plane, radius, span, sector, project);
    let score = sector === previousSector ? 16 : 0;
    let length = 0;
    let cutOff = false;
    for (const [index, point] of points.entries()) {
      const [x, y] = point;
      const overflow = Math.max(0, limits.left - x, x - limits.right, limits.top - y, y - limits.bottom);
      cutOff ||= x < 10 || x > width - 10 || y < 10 || y > height - 10;
      const gap = outlineDistance(point, outline);
      score -= Math.abs(gap - 12) + 2 * Math.max(0, -gap) + 5 * overflow;
      if (index > 0) length += Math.hypot(x - points[index - 1][0], y - points[index - 1][1]);
    }
    if (cutOff) score -= 900;
    score -= 8 * Math.max(0, Math.min(48, half * .55) - length);
    if (!best || score > best.score) best = { points, sector, score };
  }

  return best;
}

function edgeArrow({ move, quarters, half, step, project }, face) {
  const normal = [0, 0, 0];
  normal[face.axis] = face.side;
  const push = rotateVector(normal, move.axis, 0, move.direction);
  const origin = [...normal];
  origin[face.axis] *= half + 1;
  origin[move.axis] = move.layer * (half - step * .78);
  const reach = Math.min(step * (quarters === 2 ? .52 : .42), half * .44);
  return [-reach, reach].map(offset => project(origin.map((value, axis) => value + offset * push[axis])));
}

export function turnGuideGeometry(options) {
  const { move, quarters, half, width, height, project, previousSector } = options;
  const faces = visibleLayerFaces(options);
  let best;
  function consider(points, sector, priority = 0) {
    const [first, last] = [points[0], points.at(-1)];
    const length = Math.hypot(first[0] - last[0], first[1] - last[1]);
    if (length < 26) return;
    const overflow = points.reduce((sum, [x, y]) =>
      sum + Math.max(0, 18 - x, x - width + 18, 44 - y, y - height + 49), 0);
    const score = length + priority + (sector === previousSector ? 12 : 0) - 5 * overflow;
    if (!best || score > best.score) best = { points, sector, score };
  }
  for (const face of faces) {
    if (face.axis === move.axis) continue;
    const sector = `edge-${face.axis}-${face.side}`;
    consider(edgeArrow(options, face), sector, 20 + Math.min(25, face.area / 200));
  }
  if (faces.some(face => face.axis === move.axis)) {
    for (let slot = 0; slot < sectorCount; slot += 3) {
      const span = quarters === 2 ? .92 : .72;
      consider(arcPoints(move, move.layer * (half + 1), half * .74, span, slot, project), `face-${slot}`);
    }
  }
  best ??= outsideArrow(options);
  const [start, next] = best.points;
  const length = Math.hypot(start[0] - next[0], start[1] - next[1]) || 1;
  const label = [
    clamp(start[0] + 22 * (start[0] - next[0]) / length, 23, width - 23),
    clamp(start[1] + 22 * (start[1] - next[1]) / length, 55, height - 62)
  ];
  const outline = faces.map(({ points }) => `${arrowPath(points)} Z`).join(" ");
  return { path: arrowPath(best.points), outline, label, sector: best.sector };
}

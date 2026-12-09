import { FACES, faceNormal, rotateVector } from "./cube-model.mjs";

const diagramNamespace = "http://www.w3.org/2000/svg";

export function createNotationDiagram(move, [pitch, yaw]) {
  const svg = document.createElementNS(diagramNamespace, "svg");
  svg.setAttribute("viewBox", "0 0 84 84");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("notation-diagram");
  const xAngle = pitch * Math.PI / 180;
  const yAngle = yaw * Math.PI / 180;
  const camera = point => rotateVector(
    rotateVector(point, 1, Math.cos(yAngle), Math.sin(yAngle)),
    0, Math.cos(xAngle), Math.sin(xAngle)
  );
  const project = point => camera(point).slice(0, 2).map(value => 42 + value * 16);
  const pointText = coordinates => coordinates.map(value => value.toFixed(2)).join(",");
  const visible = Object.values(FACES).filter(face => camera(faceNormal(face))[2] > 0);

  for (const face of visible) {
    const [u, v] = [0, 1, 2].filter(axis => axis !== face.axis);
    for (const col of [-1, 0, 1]) {
      for (const row of [-1, 0, 1]) {
        const tile = faceNormal(face);
        tile[u] = col;
        tile[v] = row;
        const polygon = document.createElementNS(diagramNamespace, "polygon");
        const points = [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]].map(([dx, dy]) => {
          const point = [...tile];
          point[face.axis] *= 1.5;
          point[u] += dx;
          point[v] += dy;
          return pointText(project(point));
        });
        polygon.setAttribute("points", points.join(" "));
        if (move.layers.includes(tile[move.axis])) polygon.classList.add("turning-tile");
        svg.append(polygon);
      }
    }
  }

  const arrowFaces = visible.filter(face => face.axis !== move.axis).map(face => {
    const normal = faceNormal(face);
    const tangent = rotateVector(normal, move.axis, 0, move.direction);
    return { normal, tangent, length: Math.hypot(...camera(tangent).slice(0, 2)) };
  }).sort((a, b) => b.length - a.length).slice(0, move.turns);

  for (const { normal, tangent } of arrowFaces) {
    for (const layer of move.layers) {
      const center = normal.map(value => value * 1.5);
      center[move.axis] = layer;
      const start = project(center.map((value, axis) => value - tangent[axis] * .74));
      const tip = project(center.map((value, axis) => value + tangent[axis] * .74));
      const length = Math.hypot(tip[0] - start[0], tip[1] - start[1]);
      const [dx, dy] = tip.map((value, axis) => (value - start[axis]) / length);
      const left = [tip[0] - 4 * dx - 2.8 * dy, tip[1] - 4 * dy + 2.8 * dx];
      const right = [tip[0] - 4 * dx + 2.8 * dy, tip[1] - 4 * dy - 2.8 * dx];
      const path = document.createElementNS(diagramNamespace, "path");
      path.setAttribute("d", `M ${pointText(start)} L ${pointText(tip)} M ${pointText(left)} L ${pointText(tip)} L ${pointText(right)}`);
      svg.append(path);
    }
  }
  return svg;
}

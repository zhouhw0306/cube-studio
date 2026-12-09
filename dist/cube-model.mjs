export const FACES = {
  U: { axis: 1, layer: -1, label: "上", color: "#fffdf4" },
  D: { axis: 1, layer: 1, label: "下", color: "#ffce3e" },
  L: { axis: 0, layer: -1, label: "左", color: "#ff8b32" },
  R: { axis: 0, layer: 1, label: "右", color: "#f64a58" },
  F: { axis: 2, layer: 1, label: "前", color: "#25cc90" },
  B: { axis: 2, layer: -1, label: "后", color: "#3d83f6" }
};

const coordinatesBySize = { 2: [-1, 1], 3: [-1, 0, 1], 4: [-1, -1 / 3, 1 / 3, 1] };
const basis = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

export function faceMove(face, inverse = false) {
  const { axis, layer } = FACES[face];
  return { axis, layer, direction: inverse ? -layer : layer };
}

export function cubeCoordinates(size) {
  return coordinatesBySize[size];
}

export function fourLayerMove(face, inverse, kind) {
  const move = faceMove(face, inverse);
  const inner = move.layer / 3;
  if (kind === "inner") return { ...move, layer: inner };
  if (kind === "wide") return { ...move, layers: [move.layer, inner] };
  return move;
}

export function faceNormal({ axis, layer }) {
  return basis[axis].map(value => value * layer);
}

export function createCube(size = 3) {
  const coordinates = cubeCoordinates(size);
  const cubies = [];
  for (const x of coordinates) {
    for (const y of coordinates) {
      for (const z of coordinates) {
        const position = [x, y, z];
        const stickers = Object.fromEntries(Object.entries(FACES)
          .filter(([, face]) => position[face.axis] === face.layer)
          .map(([name, face]) => [name, { color: face.color, normal: faceNormal(face) }]));
        cubies.push({ position, stickers, orientation: basis });
      }
    }
  }
  return cubies;
}

export function rotateVector(vector, axis, cosine, sine) {
  const next = (axis + 1) % 3;
  const last = (axis + 2) % 3;
  const result = [...vector];
  result[next] = cosine * vector[next] - sine * vector[last];
  result[last] = sine * vector[next] + cosine * vector[last];
  return result;
}

export function cubiesInLayer(cubies, { axis, layer }) {
  return cubies.filter(cubie => cubie.position[axis] === layer);
}

export function turnLayer(cubies, move) {
  const rotate = vector => rotateVector(vector, move.axis, 0, move.direction);
  for (const cubie of cubiesInLayer(cubies, move)) {
    cubie.position = rotate(cubie.position);
    cubie.orientation = cubie.orientation.map(rotate);
    for (const sticker of Object.values(cubie.stickers)) {
      sticker.normal = rotate(sticker.normal);
    }
  }
}

function visibleColor(cubie, axis, layer) {
  return Object.values(cubie.stickers).find(sticker => sticker.normal[axis] === layer)?.color;
}

export function centerColor(cubies, { axis, layer }) {
  const center = cubies.find(({ position }) =>
    position[axis] === layer && position.every((value, coordinate) => coordinate === axis || value === 0));
  return visibleColor(center, axis, layer);
}

export function isSolved(cubies) {
  return Object.values(FACES).every(face => {
    const { axis, layer } = face;
    const pieces = cubiesInLayer(cubies, face);
    const color = visibleColor(pieces[0], axis, layer);
    return pieces.every(cubie => visibleColor(cubie, axis, layer) === color);
  });
}

function* randomFaces(count, faces = Object.keys(FACES)) {
  let lastAxis = -1;
  for (let step = 0; step < count; step++) {
    const available = faces.filter(face => FACES[face].axis !== lastAxis);
    const face = available[Math.floor(Math.random() * available.length)];
    lastAxis = FACES[face].axis;
    yield face;
  }
}

export function practiceScramble(size = 3) {
  const modifiers = ["", "'", "2"];
  const faces = size === 2 ? randomFaces(11, ["U", "R", "F"]) : randomFaces(size === 4 ? 40 : 20);
  return Array.from(faces, face => {
    const wide = size === 4 && Math.random() < .35 ? "w" : "";
    return face + wide + modifiers[Math.floor(Math.random() * modifiers.length)];
  });
}

export function shuffleCube(cubies) {
  const count = cubies.length === 8 ? 11 : 24;
  do {
    for (const face of randomFaces(count)) turnLayer(cubies, faceMove(face, Math.random() < .5));
  } while (isSolved(cubies));
}

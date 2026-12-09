import {
  FACES, centerColor, createCube, faceMove, fourLayerMove, isSolved, practiceScramble, rotateVector,
  shuffleCube, turnLayer
} from "./cube-model.mjs";
import { createCubieElement, placeCubieElement } from "./cube-mesh.mjs";
import { CFOP_LESSONS, createLessonCube, formulaTokens, guidePosition, lessonPieces, lessonProgress, lessonTargets } from "./cfop.mjs";
import { orientForCFOP, orientForTwo, planCFOPStage, planTwoStage } from "./cfop-solver.mjs";
import { TWO_LESSONS, createTwoLessonCube, twoProgress, twoReference } from "./two-tutorial.mjs";
import { setupPracticeTimer } from "./practice-timer.mjs";
import { turnGuideGeometry } from "./turn-guide.mjs";
import { setupLastLayerLibrary } from "./case-library.mjs";
import { applyLastLayerMoves, lastLayerCaseCube, lastLayerMoves } from "./last-layer-cases.mjs";

const main = document.querySelector("#main");
const modeSwitch = document.querySelector("#mode-switch");
const modeButtons = modeSwitch.querySelectorAll("button[data-mode]");
const cubeWorkspace = document.querySelector("#cube-workspace");
const timerPractice = document.querySelector("#timer-practice");
const scrambleFollow = document.querySelector("#scramble-follow");
const trainingPanel = document.querySelector("#training-panel");
const sizeSwitch = document.querySelector("#puzzle-size");
const sizeButtons = sizeSwitch.querySelectorAll("button");
const teachCurrent = document.querySelector("#teach-current");
const lesson = Object.fromEntries(
  ["panel", "title", "orientation", "sources", "origin", "grip", "scramble", "return-timer", "stages", "view", "name", "count", "objective", "exercise", "task", "pieces", "tip",
    "formula", "feedback", "actions", "step", "group", "auto", "speed", "replan", "undo", "retry"]
    .map(key => [key, document.querySelector(`#lesson-${key}`)])
);
const stage = document.querySelector("#stage");
const dragHint = document.querySelector("#drag-hint");
const turnHint = document.querySelector("#turn-hint");
const cubeType = document.querySelector("#cube-type");
const scene = document.querySelector("#scene");
const cube = document.querySelector("#cube");
const lessonArrow = document.querySelector("#lesson-arrow");
const layerOutline = document.querySelector("#lesson-layer-outline");
const arrowHalo = document.querySelector("#lesson-arrow-halo");
const arrowLine = document.querySelector("#lesson-arrow-line");
const arrowLabel = document.querySelector("#lesson-arrow-label");
const arrowText = document.querySelector("#lesson-arrow-text");
const faceButtons = document.querySelector("#face-buttons");
const fourLayerControls = document.querySelector("#four-layer-controls");
const formulaPracticePanel = document.querySelector("#formula-practice-panel");
const formulaPracticeTitle = document.querySelector("#formula-practice-title");
const formulaPracticeCode = document.querySelector("#formula-practice-code");
const undo = document.querySelector("#undo");
const moves = document.querySelector("#moves");
const time = document.querySelector("#time");
const state = document.querySelector("#state");
const stateText = document.querySelector("#state-text");
const helpDialog = document.querySelector("#help-dialog");
const libraryLink = document.querySelector("#library-link");
const libraryPage = document.querySelector("#formulas");
const libraryTitle = document.querySelector("#case-library-title");
const selectLibraryType = setupLastLayerLibrary(openCaseInPractice, openFreePuzzle);
const puzzleLabels = { 2: "二阶", 3: "三阶", 4: "四阶" };
const layerLabels = { outer: "外层", inner: "内层", wide: "双层" };
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const initialView = { pitch: -26, yaw: -36 };
const tutorialView = { ...initialView, pitch: -36 };
const axisNames = ["X", "Y", "Z"];
const dragStartDistance = 7;
const turnCommitAngle = 7;
const stickerBindings = new WeakMap();
const sessions = {};
const courses = {
  2: {
    title: "二阶魔方教程", tabs: ["白色底层", "顶面定向", "顶角归位"], lessons: TWO_LESSONS,
    demo: createTwoLessonCube, progress: twoProgress, orient: orientForTwo, plan: planTwoStage
  },
  3: {
    title: "三阶 CFOP 教程", tabs: ["Cross", "F2L", "OLL", "PLL"], lessons: CFOP_LESSONS,
    demo: createLessonCube, progress: lessonProgress, orient: orientForCFOP, plan: planCFOPStage
  }
};

let mode = "free";
let cubeSize = 3;
let layerKind = "outer";
let formulaPractice;
let lessonStage = 0;
let lessonRun = null;
let guidedTurn = null;
let view = { ...initialView };
let viewMotion = null;
let cubies = [];
let elements = new Map();
let history = [];
let queue = [];
let activeTurn = null;
let playback = null;
let playbackTimer = null;
let playbackSpeed = 1;
let gesture = null;
let startedAt = null;
let elapsed = 0;
let practiced = false;
let shuffled = false;

const practiceTimer = setupPracticeTimer(() => helpDialog.open, updateSizeAvailability);

function updateSizeAvailability(busy) {
  for (const button of sizeButtons) button.disabled = mode === "timer" && busy;
}

function tutorialCourse() {
  return courses[cubeSize];
}

function updateView() {
  cube.style.transform = `rotateX(${view.pitch}deg) rotateY(${view.yaw}deg)`;
  const lookingUnder = (viewMotion?.target.pitch ?? view.pitch) > 0;
  const label = lookingUnder ? "看顶面" : "看底面";
  if (lesson.view.textContent !== label) {
    lesson.view.textContent = label;
    lesson.view.setAttribute("aria-pressed", String(lookingUnder));
  }
  renderLessonArrow();
}

function stopViewMotion() {
  if (!viewMotion) return;
  cancelAnimationFrame(viewMotion.frame);
  viewMotion = null;
  updateView();
}

function animateView(target, duration = 220) {
  stopViewMotion();
  const start = view;
  const pitchDelta = target.pitch - start.pitch;
  const yawDelta = (target.yaw - start.yaw + 540) % 360 - 180;
  if (reduceMotion.matches || Math.hypot(pitchDelta, yawDelta) < .05) {
    view = { ...target, yaw: target.yaw % 360 };
    updateView();
    return;
  }
  const started = performance.now();
  const motion = { target, frame: null };
  viewMotion = motion;
  updateView();
  function draw(now) {
    const progress = Math.max(0, Math.min(1, (now - started) / duration));
    const eased = 1 - (1 - progress) ** 3;
    if (progress === 1) {
      view = { ...target, yaw: target.yaw % 360 };
      viewMotion = null;
    } else {
      view = { pitch: start.pitch + pitchDelta * eased, yaw: (start.yaw + yawDelta * eased) % 360 };
    }
    updateView();
    if (viewMotion === motion) motion.frame = requestAnimationFrame(draw);
  }
  motion.frame = requestAnimationFrame(draw);
}

function positionCubie(cubie) {
  placeCubieElement(elements.get(cubie), cubie, (cubeSize - 1) / 2);
}

function drawCube() {
  const mesh = document.createDocumentFragment();
  elements = new Map();
  const bindSticker = (tile, binding) => stickerBindings.set(tile, binding);
  for (const cubie of cubies) {
    const element = createCubieElement(cubie, bindSticker);
    elements.set(cubie, element);
    positionCubie(cubie);
    mesh.append(element);
  }
  cube.replaceChildren(mesh);
}

function updateTimer() {
  const duration = elapsed + (startedAt === null ? 0 : performance.now() - startedAt);
  const seconds = Math.floor(duration / 1000);
  const display = [Math.floor(seconds / 60), seconds % 60]
    .map(value => String(value).padStart(2, "0")).join(":");
  if (time.textContent !== display) time.textContent = display;
}

function updateStats() {
  const solved = isSolved(cubies);
  if (solved && startedAt !== null) {
    elapsed += performance.now() - startedAt;
    startedAt = null;
  }
  const status = solved ? "solved" : shuffled && !practiced ? "ready" : "playing";
  const label = { solved: "已复原", ready: "等待第一步", playing: mode === "tutorial" ? "教程练习" : "练习中" }[status];
  if (stateText.textContent !== label) stateText.textContent = label;
  state.dataset.state = status;
  undo.disabled = history.length === 0;
  moves.textContent = String(history.length);
  if (cubeSize === 3) {
    for (const group of faceButtons.querySelectorAll("[data-face]")) {
      group.style.setProperty("--face-color", centerColor(cubies, FACES[group.dataset.face]));
    }
  }
  updateTimer();
  if (mode === "tutorial") updateTutorial();
}

function stopTurns() {
  stopPlayback();
  stopViewMotion();
  clearGesture();
  activeTurn?.animation.cancel();
  activeTurn = null;
  queue = [];
  for (const button of faceButtons.querySelectorAll(".active")) button.classList.remove("active");
}

function startSession(newCube, scramble = false) {
  stopTurns();
  history = [];
  startedAt = null;
  elapsed = 0;
  practiced = false;
  shuffled = scramble;
  cubies = newCube;
  drawCube();
  updateStats();
}

function restart(scramble = false) {
  const newCube = createCube(cubeSize);
  if (scramble) {
    if (cubeSize === 4) applyLastLayerMoves(newCube, lastLayerMoves(practiceScramble(4).join(" "), 4));
    else shuffleCube(newCube);
  }
  startSession(newCube, scramble);
}

function loadLesson(index) {
  lessonRun = null;
  lessonStage = index;
  view = { ...tutorialView };
  updateView();
  startSession(tutorialCourse().demo(index));
}

function planForBoard(board) {
  const course = tutorialCourse();
  const incomplete = course.lessons.findIndex((_, index) => !course.progress(board, index).complete);
  const stage = incomplete === -1 ? course.lessons.length - 1 : incomplete;
  let tasks;
  try {
    tasks = course.plan(board, stage);
  } catch (error) {
    console.error(error);
  }
  return { stage, tasks };
}

function startDynamicLesson(fromCube, { source, timerFormula }) {
  const newCube = tutorialCourse().orient(fromCube);
  const { stage, tasks } = planForBoard(newCube);
  lessonStage = stage;
  lessonRun = { source, timerFormula, start: structuredClone(newCube), tasks };
  view = { ...tutorialView };
  updateView();
  startSession(newCube);
}

function randomLesson() {
  const newCube = createCube(cubeSize);
  shuffleCube(newCube);
  startDynamicLesson(newCube, { source: "random" });
}

function followTimerScramble(timerFormula) {
  const fromCube = createCube(cubeSize);
  for (const { move, turns } of formulaTokens(timerFormula)) {
    for (let i = 0; i < turns; i++) turnLayer(fromCube, move);
  }
  startDynamicLesson(fromCube, { source: "timer", timerFormula });
  lesson.title.focus({ preventScroll: true });
}

function sessionKey() {
  return `${mode}-${cubeSize}`;
}

function rememberSession() {
  if (formulaPractice) return;
  stopTurns();
  const ticking = startedAt !== null;
  if (ticking) elapsed += performance.now() - startedAt;
  const layout = mode === "free" ? JSON.stringify(cubies) : null;
  sessions[sessionKey()] = { cubies, history, elapsed, ticking, practiced, shuffled, view, lessonStage, lessonRun, layout };
  startedAt = null;
}

function restoreSession(session) {
  ({ cubies, history, elapsed, practiced, shuffled, view, lessonStage, lessonRun } = session);
  startedAt = session.ticking ? performance.now() : null;
  drawCube();
  updateView();
  updateStats();
}

function setCubeSize(size) {
  cubeSize = size;
  main.dataset.cubeSize = size;
  stage.dataset.size = size;
  stage.setAttribute("aria-label", `${puzzleLabels[size]}魔方操作区`);
  cubeType.textContent = `${size} × ${size} × ${size}`;
  teachCurrent.textContent = { 2: "用当前局面学二阶", 3: "用当前局面学 CFOP", 4: "查看四阶降阶玩法" }[size];
  fourLayerControls.hidden = size !== 4;
  renderLayerButtons();
  for (const button of sizeButtons) {
    button.setAttribute("aria-pressed", String(Number(button.dataset.size) === size));
  }
  updateSizeAvailability(practiceTimer.busy);
}

function renderCourseNavigation() {
  const course = tutorialCourse();
  lesson.title.textContent = course.title;
  lesson.orientation.textContent = cubeSize === 2 ? "以白绿橙角块为参照，白底、黄顶。" : "以白底、黄顶跟练。";
  lesson.stages.replaceChildren(...course.tabs.map((label, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "button";
    button.dataset.lesson = index;
    button.textContent = label;
    button.setAttribute("aria-label", `${label} · ${course.lessons[index].name}`);
    return button;
  }));
}

function resumePuzzleMode(useFreeCube, timerFormula) {
  lesson.view.hidden = true;
  faceButtons.querySelector(".is-next")?.classList.remove("is-next");
  const session = sessions[sessionKey()];
  if (mode === "tutorial") renderCourseNavigation();
  if (timerFormula) {
    followTimerScramble(timerFormula);
    return;
  }
  const freeSession = sessions[`free-${cubeSize}`];
  if (mode === "tutorial" && freeSession && (useFreeCube || (!session && !isSolved(freeSession.cubies)))) {
    startDynamicLesson(freeSession.cubies, { source: "current" });
    return;
  }
  if (session) restoreSession(session);
  else if (mode === "tutorial") randomLesson();
  else {
    view = { ...initialView };
    updateView();
    restart();
  }
}

function changePuzzleSize(size) {
  if (size === cubeSize) return;
  if (mode === "timer") {
    if (practiceTimer.setSize(size)) setCubeSize(size);
    return;
  }
  if (mode === "tutorial" && size === 4) {
    selectMode("free");
    changePuzzleSize(size);
    openFourGuide();
    return;
  }
  rememberSession();
  closeFormulaPractice();
  setCubeSize(size);
  resumePuzzleMode();
}

function updateModeNavigation() {
  for (const button of modeButtons) {
    button.setAttribute("aria-pressed", String(libraryPage.hidden && button.dataset.mode === mode));
  }
}

function syncLibraryPage() {
  const showLibrary = location.hash === libraryLink.hash;
  if (libraryPage.hidden === !showLibrary) return;
  if (showLibrary && playback?.playing) togglePlayback(playback.kind, playback.taskIndex);
  main.hidden = showLibrary;
  libraryPage.hidden = !showLibrary;
  sizeSwitch.hidden = showLibrary;
  practiceTimer.setActive(!showLibrary && mode === "timer");
  updateModeNavigation();
  if (showLibrary) {
    libraryLink.setAttribute("aria-current", "page");
    selectLibraryType(mode === "tutorial" && cubeSize === 3 && lessonStage === 3 ? "PLL" : "OLL", cubeSize);
    libraryTitle.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  } else {
    libraryLink.removeAttribute("aria-current");
  }
  document.title = showLibrary ? "公式库 · 魔方实验室" : "魔方实验室";
}

function selectMode(nextMode, { useCurrent = false, timerFormula } = {}) {
  if (nextMode === "tutorial" && cubeSize === 4) {
    openFourGuide();
    return;
  }
  if (mode === nextMode) return;
  const freeKey = `free-${cubeSize}`;
  const previousFreeLayout = sessions[freeKey]?.layout;
  if (mode !== "timer") rememberSession();
  closeFormulaPractice();
  const freeSession = sessions[freeKey];
  const useFreeCube = mode === "free" && nextMode === "tutorial" &&
    (useCurrent || (freeSession.layout !== previousFreeLayout && !isSolved(freeSession.cubies)));
  mode = nextMode;
  main.dataset.mode = mode;
  timerPractice.hidden = mode !== "timer";
  cubeWorkspace.hidden = mode === "timer";
  practiceTimer.setActive(mode === "timer");
  trainingPanel.hidden = mode === "tutorial";
  lesson.panel.hidden = mode !== "tutorial";
  updateModeNavigation();
  if (mode === "timer") {
    practiceTimer.setSize(cubeSize);
    setCubeSize(practiceTimer.size);
    return;
  }
  updateSizeAvailability(false);
  resumePuzzleMode(useFreeCube, timerFormula);
}

function openFourGuide() {
  location.hash = libraryLink.hash;
  syncLibraryPage();
  selectLibraryType(undefined, 4, true);
}

function closeFormulaPractice() {
  formulaPractice = undefined;
  formulaPracticePanel.hidden = true;
}

function openFreePuzzle(size) {
  if (!libraryPage.hidden) {
    location.hash = "";
    syncLibraryPage();
    window.scrollTo(0, 0);
  }
  if (mode === "free" && formulaPractice) {
    closeFormulaPractice();
    resumePuzzleMode();
  }
  selectMode("free");
  changePuzzleSize(size);
}

function openCaseInPractice(size, title, notation, reference) {
  openFreePuzzle(size);
  rememberSession();
  formulaPractice = { notation, reference };
  formulaPracticeTitle.textContent = title;
  formulaPracticeCode.textContent = notation;
  formulaPracticePanel.hidden = false;
  view = { ...initialView };
  updateView();
  resetFormulaPractice();
  formulaPracticeTitle.focus({ preventScroll: true });
}

function resetFormulaPractice() {
  if (formulaPractice) startSession(lastLayerCaseCube(formulaPractice.reference, cubeSize));
}

function renderLayerButtons() {
  const selected = cubeSize === 4 ? layerKind : "outer";
  for (const button of fourLayerControls.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(button.dataset.layerKind === selected));
  }
  for (const group of faceButtons.querySelectorAll("[data-face]")) {
    const { face } = group.dataset;
    if (cubeSize !== 3) group.style.setProperty("--face-color", FACES[face].color);
    for (const button of group.querySelectorAll("button")) {
      const inverse = button.hasAttribute("data-inverse");
      const label = selected === "inner" ? `2${face}` : selected === "wide" ? `${face}w` : face;
      button.textContent = label + (inverse ? "'" : "");
      button.setAttribute("aria-label", `${FACES[face].label}${layerLabels[selected]}${inverse ? "逆时针" : "顺时针"}转动`);
    }
  }
}

function controlledFaceMove(face, inverse) {
  return cubeSize === 4 ? fourLayerMove(face, inverse, layerKind) : faceMove(face, inverse);
}

function faceButtonFor(face, inverse) {
  const selector = inverse ? "[data-inverse]" : ":not([data-inverse])";
  return faceButtons.querySelector(`[data-face="${face}"] button${selector}`);
}

function buttonForMove({ axis, layer, direction }) {
  const face = Object.keys(FACES).find(key => FACES[key].axis === axis && FACES[key].layer === layer);
  return faceButtonFor(face, direction !== layer);
}

function tutorialTasks() {
  return lessonRun ? lessonRun.tasks ?? [] : tutorialCourse().lessons[lessonStage].tasks;
}

function tutorialCursor(includeFinished = false) {
  const offset = lessonRun?.historyOffset ?? 0;
  if (history.length < offset) return null;
  return guidePosition(tutorialTasks(), history.slice(offset), includeFinished);
}

function restoreTutorialFrame() {
  if (cubeSize !== 3 || (centerColor(cubies, FACES.D) === FACES.U.color &&
      centerColor(cubies, FACES.F) === FACES.F.color)) return;

  const aligned = orientForCFOP(cubies);
  // A middle-layer move can rotate the centers. Rotate saved turns into the same frame as the cube.
  const rotation = [0, 1, 2].map(axis => {
    const index = cubies.findIndex(({ position }) =>
      position[axis] === 1 && position.every((value, i) => i === axis || value === 0));
    const position = aligned[index].position;
    const newAxis = position.findIndex(Boolean);
    return { axis: newAxis, sign: position[newAxis] };
  });
  const remap = ({ axis, layer, direction }) => {
    const target = rotation[axis];
    return { axis: target.axis, layer: layer * target.sign, direction: direction * target.sign };
  };
  history = history.map(remap);
  queue = queue.map(command => {
    if (!command.move) return command;
    const move = remap(command.move);
    return { ...command, move, button: command.button && buttonForMove(move) };
  });
  cubies = aligned;
  drawCube();
}

function replanTutorial(continuePlayback = false) {
  if (!continuePlayback) stopPlayback();
  queue = queue.filter(command => !command.guided);
  restoreTutorialFrame();
  const { stage, tasks } = planForBoard(cubies);
  const start = stage === lessonStage
    ? (lessonRun?.start ?? tutorialCourse().demo(lessonStage))
    : structuredClone(cubies);
  lessonStage = stage;
  lessonRun = {
    source: lessonRun?.source ?? "demo", timerFormula: lessonRun?.timerFormula,
    start, tasks, historyOffset: history.length, replanned: !continuePlayback
  };
}

function renderLessonPieces(targets) {
  lesson.pieces.hidden = targets.length === 0;
  const identity = `${cubeSize}:${targets.join(",")}`;
  if (lesson.pieces.dataset.pair === identity) return;
  lesson.pieces.dataset.pair = identity;
  lesson.pieces.replaceChildren(...lessonPieces(targets, cubeSize === 2 ? twoReference : undefined).map(({ name, colors }) => {
    const badge = document.createElement("span");
    badge.className = "lesson-piece";
    const swatches = document.createElement("span");
    swatches.className = "piece-swatches";
    swatches.setAttribute("aria-hidden", "true");
    for (const color of colors) {
      const swatch = document.createElement("span");
      swatch.className = "swatch";
      swatch.style.setProperty("--face-color", color);
      swatches.append(swatch);
    }
    badge.append(swatches, name);
    return badge;
  }));
}

function updateTutorial() {
  const course = tutorialCourse();
  const definition = course.lessons[lessonStage];
  const progress = course.progress(cubies, lessonStage);
  const tasks = tutorialTasks();
  const cursor = progress.complete ? null : tutorialCursor();
  if (lessonRun && cursor) lessonRun.taskIndex = cursor.taskIndex;
  const taskIndex = cursor?.taskIndex ?? lessonRun?.taskIndex ?? Math.min(progress.count, tasks.length - 1);
  const exercise = tasks[taskIndex];
  const nextToken = exercise?.tokens[cursor?.tokenIndex];
  const finalLesson = lessonStage === course.lessons.length - 1;
  const canReplan = !progress.complete && !cursor;
  const justReplanned = lessonRun?.replanned && lessonRun.historyOffset === history.length;
  const targets = exercise ? (exercise.targets ?? lessonTargets(lessonStage, taskIndex)) : [];
  const f2l = cubeSize === 3 && lessonStage === 1;
  const cornerLesson = cubeSize === 2 && lessonStage === 0;
  const showGroup = (f2l || cubeSize === 2) && Boolean(cursor);
  const solved = isSolved(cubies);
  if (solved || (playback?.kind === "group" && playback.taskIndex !== cursor?.taskIndex)) stopPlayback();

  for (const button of lesson.stages.querySelectorAll("button")) {
    const index = Number(button.dataset.lesson);
    button.setAttribute("aria-pressed", String(index === lessonStage));
    button.disabled = Boolean(lessonRun && lessonRun.source !== "demo");
    button.dataset.passed = String(Boolean(lessonRun && index < lessonStage));
  }
  for (const button of lesson.sources.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(button.dataset.source === (lessonRun?.source ?? "demo")));
  }
  const timerFormula = lessonRun?.timerFormula;
  lesson.origin.hidden = !timerFormula;
  lesson.orientation.hidden = Boolean(timerFormula);
  if (timerFormula) {
    lesson.grip.textContent = cubeSize === 2
      ? "按本局公式打乱后，整体转动实体魔方，让白绿橙角位于前右下方，白色朝下、绿色朝前。"
      : "按本局公式打乱后，整体翻转实体魔方，让白色中心朝下、绿色中心朝前。";
    if (lesson.scramble.textContent !== timerFormula) {
      lesson.scramble.textContent = timerFormula;
      lesson.origin.querySelector("details").open = false;
    }
  }
  lesson.view.hidden = lessonStage !== 0;
  lesson.name.textContent = definition.name;
  lesson.objective.textContent = definition.objective;
  lesson.count.textContent = `${progress.count} / ${progress.total}`;
  lesson.exercise.hidden = progress.complete || !exercise;
  lesson.task.textContent = exercise?.title ?? "";
  renderLessonPieces((f2l || cornerLesson) && !progress.complete ? targets : []);
  const cue = cursor && exercise.cues?.findLast(entry => entry.tokenIndex <= cursor.tokenIndex);
  lesson.tip.textContent = cue?.tip ?? exercise?.tip ?? "";
  lesson.formula.replaceChildren(...(exercise?.tokens ?? []).map(({ text }, index) => {
    const key = document.createElement("kbd");
    key.textContent = text;
    if (cursor?.tokenIndex === index) key.setAttribute("aria-current", "step");
    if (cursor && index < cursor.tokenIndex) key.dataset.step = "done";
    return key;
  }));
  lesson.feedback.hidden = Boolean(cursor) && !justReplanned;
  lesson.feedback.dataset.complete = String(progress.complete);
  const completion = lessonRun && finalLesson ? "六个面都已复原，你完成了这个局面。" : definition.completion;
  const feedback = progress.complete ? completion
    : cursor ? "已按当前局面更新指引。" : "暂时无法生成指引，可以重试或撤销一步。";
  if (lesson.feedback.textContent !== feedback) lesson.feedback.textContent = feedback;
  lesson.step.textContent = progress.complete
    ? (finalLesson ? (lessonRun ? "随机打乱再练" : cubeSize === 2 ? "从底层再练" : "从十字再练") : "进入下一阶段")
    : (nextToken ? `${cursor.remaining < nextToken.turns ? "补完" : "演示下一步 ·"} ${nextToken.text}` : "演示下一步");
  lesson.step.hidden = canReplan;
  lesson.replan.hidden = !canReplan;
  lesson.step.disabled = Boolean(playback?.playing) || (!progress.complete && !cursor);
  const playingGroup = playback?.kind === "group" && playback.playing;
  const playingSolve = playback?.kind === "solve" && playback.playing;
  lesson.group.hidden = !showGroup;
  lesson.group.disabled = Boolean(playingSolve);
  lesson.group.dataset.playing = String(Boolean(playingGroup));
  lesson.group.textContent = playingGroup ? "暂停演示" : playback?.kind === "group" ? "继续演示" : "演示这一组";
  lesson.auto.disabled = solved || canReplan;
  lesson.auto.dataset.playing = String(Boolean(playingSolve));
  lesson.auto.textContent = playingSolve ? "暂停复原" : playback?.kind === "solve" ? "继续复原" : "自动复原";
  lesson.actions.dataset.group = String(showGroup);
  main.dataset.pairActions = String(showGroup);
  lesson.undo.disabled = history.length === 0;
  lesson.retry.disabled = Boolean(lessonRun && progress.complete && isSolved(lessonRun.start));

  faceButtons.querySelector(".is-next")?.classList.remove("is-next");
  if (nextToken) buttonForMove(cursor.move).classList.add("is-next");
  setGuidedTurn(cursor, nextToken);
  const outlined = new Set(cursor || ((f2l || cornerLesson) && !progress.complete) ? targets : []);
  cubies.forEach((cubie, index) => elements.get(cubie).classList.toggle("lesson-target", outlined.has(index)));
}

function stopPlayback() {
  clearTimeout(playbackTimer);
  playbackTimer = null;
  playback = null;
}

function togglePlayback(kind, taskIndex) {
  if (playback?.kind === kind && playback.playing) {
    clearTimeout(playbackTimer);
    playbackTimer = null;
    playback.playing = false;
  } else {
    stopPlayback();
    playback = { kind, taskIndex, playing: true };
  }
  updateTutorial();
  playNext();
}

function setGuidedTurn(cursor, token) {
  if (cursor && token) {
    const { move, remaining } = cursor;
    const previous = guidedTurn?.move;
    const sector = previous?.axis === move.axis && previous.layer === move.layer ? guidedTurn.sector : undefined;
    const text = token.turns === 2 ? (remaining === 2 ? "180°" : "90°") : token.text;
    guidedTurn = { move, quarters: remaining, text: text.replace("'", "′"), sector };
  } else {
    guidedTurn = null;
  }
  renderLessonArrow();
}

function renderLessonArrow() {
  const visible = mode === "tutorial" && guidedTurn && cubies.length > 0;
  const tile = visible ? elements.get(cubies[0]) : null;
  const width = tile ? scene.clientWidth : 0;
  const height = tile ? scene.clientHeight : 0;
  lessonArrow.toggleAttribute("hidden", !width || !height);
  const drawing = Boolean(width && height && !activeTurn && !gesture?.turn);
  lessonArrow.dataset.active = String(drawing);
  if (!drawing) return;
  const step = parseFloat(getComputedStyle(tile).width) + 1;
  const half = (step * cubeSize - 1) / 2;
  const project = cubeProjection();
  const geometry = turnGuideGeometry({
    move: guidedTurn.move, quarters: guidedTurn.quarters, half, step, width, height,
    previousSector: guidedTurn.sector,
    project(point) {
      const [x, y] = project(point);
      return [x + width / 2, y + height * .48];
    }
  });
  guidedTurn.sector = geometry.sector;
  lessonArrow.setAttribute("viewBox", `0 0 ${width} ${height}`);
  layerOutline.setAttribute("d", geometry.outline);
  arrowHalo.setAttribute("d", geometry.path);
  arrowLine.setAttribute("d", geometry.path);
  arrowLabel.setAttribute("transform", `translate(${geometry.label[0]} ${geometry.label[1]})`);
  if (arrowText.textContent !== guidedTurn.text) arrowText.textContent = guidedTurn.text;
}

function enqueue(command) {
  if (playback) {
    stopPlayback();
    updateTutorial();
  }
  queue.push({ ...command, quick: Boolean(activeTurn || queue.length) });
  playNext();
}

function beginTurn({ axis, layer, layers = [layer] }) {
  const turning = cubies.filter(cubie => layers.includes(cubie.position[axis]));
  const pivot = document.createElement("div");
  pivot.className = "pivot";
  cube.append(pivot);
  for (const cubie of turning) pivot.append(elements.get(cubie));
  return { axis, layer, layers, turning, pivot };
}

function turnTransform(axis, angle) {
  return `rotate${axisNames[axis]}(${angle}deg)`;
}

function settleTurn(turn, { direction, from = 0, undoing = false, button, demonstration = false, quick = false, releaseSpeed = 0 }) {
  const { axis, layer, layers, turning, pivot } = turn;
  const target = direction * 90;
  if (direction && mode === "free") {
    practiced = true;
    startedAt ??= performance.now();
  }

  function finish() {
    const move = { axis, layer, direction, layers };
    if (direction) applyLastLayerMoves(cubies, [{ ...move, turns: 1 }]);
    for (const cubie of turning) {
      if (direction) positionCubie(cubie);
      cube.append(elements.get(cubie));
    }
    pivot.remove();
    button?.classList.remove("active");
    activeTurn = null;
    if (direction) {
      if (undoing) history.pop();
      else history.push(move);
      if (mode === "tutorial" && !tutorialCursor(true)) replanTutorial();
      updateStats();
    } else renderLessonArrow();
    if (playback?.playing && queue.length === 0) {
      playbackTimer = setTimeout(() => {
        playbackTimer = null;
        playNext();
      }, (reduceMotion.matches ? 480 : 130) / playbackSpeed);
    } else {
      playNext();
    }
  }

  if (reduceMotion.matches || from === target) {
    finish();
    return;
  }

  button?.classList.add("active");
  const distance = Math.abs(target - from);
  const speed = Math.max(0, releaseSpeed * Math.sign(target - from));
  const duration = demonstration ? 250 / playbackSpeed : Math.max(78, 74 + 136 * distance / 90 - Math.min(54, speed * 36) - (quick ? 42 : 0));
  const startSlope = speed > 0 ? Math.min(.85, .29 * speed * duration / distance) : .13;
  turn.animation = pivot.animate(
    [{ transform: turnTransform(axis, from) }, { transform: turnTransform(axis, target) }],
    { duration, easing: `cubic-bezier(.29,${startSlope},.24,1)`, fill: "forwards" }
  );
  activeTurn = turn;
  renderLessonArrow();
  turn.animation.finished.then(() => {
    if (activeTurn === turn) finish();
  }).catch(error => {
    if (error.name !== "AbortError") throw error;
  });
}

function playNext() {
  if (activeTurn || gesture?.sticker || playbackTimer !== null) return;
  let command = queue.shift();
  while (command?.undo && history.length === 0) command = queue.shift();
  if (!command && playback?.playing) {
    if (playback.kind === "solve" && tutorialCourse().progress(cubies, lessonStage).complete) {
      replanTutorial(true);
      updateTutorial();
    }
    const next = tutorialCursor();
    if (next && (playback?.kind === "solve" || next.taskIndex === playback?.taskIndex)) {
      command = { move: next.move, button: buttonForMove(next.move), demonstration: true };
    } else {
      stopPlayback();
      updateTutorial();
    }
  }
  if (!command) return;
  const previous = history.at(-1);
  const move = command.undo ? { ...previous, direction: -previous.direction } : command.move;
  settleTurn(beginTurn(move), {
    direction: move.direction, undoing: command.undo, button: command.button,
    demonstration: command.demonstration, quick: command.quick
  });
}

function cubeProjection() {
  const pitch = view.pitch * Math.PI / 180;
  const yaw = view.yaw * Math.PI / 180;
  const depth = parseFloat(getComputedStyle(scene).perspective);
  const [yawCos, yawSin, pitchCos, pitchSin] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  return point => {
    const yawed = rotateVector(point, 1, yawCos, yawSin);
    const [x, y, z] = rotateVector(yawed, 0, pitchCos, pitchSin);
    const scale = depth / (depth - z);
    return [x * scale, y * scale];
  };
}

function dragAxis({ cubie, sticker }, dx, dy) {
  const project = cubeProjection();
  const width = parseFloat(getComputedStyle(elements.get(cubie)).width);
  const step = (width + 1) * (cubeSize - 1) / 2;
  const start = cubie.position.map((coordinate, index) => coordinate * step + sticker.normal[index] * width / 2);
  const [x, y] = project(start);
  let best;
  for (let axis = 0; axis < 3; axis++) {
    if (sticker.normal[axis]) continue;
    const offset = rotateVector(sticker.normal, axis, 0, 1);
    const [nextX, nextY] = project(start.map((coordinate, index) => coordinate + offset[index] * 20));
    const tangentX = nextX - x;
    const tangentY = nextY - y;
    const magnitude = Math.hypot(tangentX, tangentY);
    if (magnitude < 1) continue;
    const vx = tangentX / magnitude;
    const vy = tangentY / magnitude;
    const score = Math.abs(dx * vx + dy * vy);
    if (!best || score > best.score) {
      const radius = step + width / 4;
      const pixelsPerDegree = Math.max(.55, magnitude / 20 * radius * Math.PI / 180);
      best = { score, axis, layer: cubie.position[axis], vx, vy, pixelsPerDegree };
    }
  }
  return best;
}

function updateDrag(current, dx, dy) {
  const { vx, vy, pixelsPerDegree } = current.drag;
  const angle = (dx * vx + dy * vy) / pixelsPerDegree;
  current.angle = Math.max(-88, Math.min(88, angle));
  current.turn.pivot.style.transform = turnTransform(current.turn.axis, current.angle);
}

function sampleSpeed(delta, previous = 0, interval) {
  return interval > 95 ? 0 : previous * .42 + delta * .58 / Math.max(8, interval);
}

function glideView({ yawSpeed = 0, pitchSpeed = 0 }) {
  if (reduceMotion.matches) return;
  const yawDelta = Math.max(-28, Math.min(28, yawSpeed * 68));
  const pitchDelta = Math.max(-17, Math.min(17, pitchSpeed * 68));
  const pitch = Math.max(-88, Math.min(88, view.pitch + pitchDelta));
  if (Math.hypot(yawDelta, pitch - view.pitch) < 1.5) return;
  animateView({ pitch, yaw: view.yaw + yawDelta }, 210);
}

stage.addEventListener("pointerdown", event => {
  if (gesture || event.button !== 0 || event.target.closest("button")) return;
  const sticker = !event.altKey && stickerBindings.get(event.target);
  stage.dataset.input = event.pointerType;
  if (event.pointerType === "touch" && !sticker && !dragHint.contains(event.target)) return;
  if (sticker && activeTurn) return;
  stopViewMotion();
  if (sticker && playback) {
    stopPlayback();
    updateTutorial();
  }
  gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, sticker, lastMotionAt: event.timeStamp };
  stage.setPointerCapture(event.pointerId);
  stage.classList.add("is-dragging");
});

stage.addEventListener("pointermove", event => {
  if (gesture?.id !== event.pointerId) return;
  const dx = event.clientX - gesture.x;
  const dy = event.clientY - gesture.y;
  const interval = event.timeStamp - gesture.lastMotionAt;
  if (gesture.sticker) {
    if (!gesture.turn) {
      if (Math.hypot(dx, dy) < dragStartDistance) return;
      gesture.drag = dragAxis(gesture.sticker, dx, dy);
      if (!gesture.drag) return;
      gesture.turn = beginTurn(gesture.drag);
      renderLessonArrow();
    }
    const previousAngle = gesture.angle ?? 0;
    updateDrag(gesture, dx, dy);
    gesture.turnSpeed = sampleSpeed(gesture.angle - previousAngle, gesture.turnSpeed, interval);
    gesture.lastMotionAt = event.timeStamp;
    const ready = Math.abs(gesture.angle) >= turnCommitAngle;
    const label = ready ? "松手转动" : "松手取消";
    if (turnHint.textContent !== label) turnHint.textContent = label;
    turnHint.dataset.ready = String(ready);
    turnHint.hidden = false;
    dragHint.hidden = true;
    return;
  }
  const pitch = Math.max(-88, Math.min(88, view.pitch - dy * .45));
  const yawDelta = dx * .45;
  gesture.yawSpeed = sampleSpeed(yawDelta, gesture.yawSpeed, interval);
  gesture.pitchSpeed = sampleSpeed(pitch - view.pitch, gesture.pitchSpeed, interval);
  gesture.lastMotionAt = event.timeStamp;
  view = { pitch, yaw: (view.yaw + yawDelta) % 360 };
  gesture.x = event.clientX;
  gesture.y = event.clientY;
  updateView();
});

function clearGesture() {
  if (!gesture) return;
  const { id } = gesture;
  gesture = null;
  turnHint.hidden = true;
  dragHint.hidden = false;
  stage.classList.remove("is-dragging");
  if (stage.hasPointerCapture(id)) stage.releasePointerCapture(id);
}

function finishGesture(pointerId, release) {
  if (gesture?.id !== pointerId) return;
  const current = gesture;
  const recentlyMoved = release && release.timeStamp - current.lastMotionAt <= 85;
  clearGesture();
  if (!current.turn) {
    if (recentlyMoved && !current.sticker) glideView(current);
    playNext();
    return;
  }
  if (release) updateDrag(current, release.clientX - current.x, release.clientY - current.y);
  const direction = release && Math.abs(current.angle) >= turnCommitAngle ? Math.sign(current.angle) : 0;
  const releaseSpeed = direction && recentlyMoved ? current.turnSpeed : 0;
  settleTurn(current.turn, { direction, from: current.angle, releaseSpeed });
}

for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) {
  stage.addEventListener(event, pointer => finishGesture(pointer.pointerId, event === "pointerup" ? pointer : undefined));
}

document.querySelector("#view").addEventListener("click", () => {
  if (gesture) return;
  animateView(mode === "tutorial" ? tutorialView : initialView);
});
modeSwitch.addEventListener("click", event => {
  const button = event.target.closest("button[data-mode]");
  if (!button) return;
  if (!libraryPage.hidden) {
    location.hash = "";
    syncLibraryPage();
    window.scrollTo(0, 0);
  }
  selectMode(button.dataset.mode);
});
sizeSwitch.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (button) changePuzzleSize(Number(button.dataset.size));
});
teachCurrent.addEventListener("click", () => selectMode("tutorial", { useCurrent: true }));
scrambleFollow.addEventListener("click", () => {
  if (cubeSize === 4) {
    const scramble = practiceTimer.scramble;
    selectMode("free");
    const model = createCube(4);
    applyLastLayerMoves(model, lastLayerMoves(scramble, 4));
    startSession(model, true);
    return;
  }
  selectMode("tutorial", { timerFormula: practiceTimer.scramble });
});
lesson["return-timer"].addEventListener("click", () => {
  selectMode("timer");
  const target = practiceTimer.busy ? document.querySelector("#practice-clock") : scrambleFollow;
  target.focus();
});
lesson.sources.addEventListener("click", event => {
  const source = event.target.closest("button")?.dataset.source;
  if (source === "random") randomLesson();
  if (source === "current") startDynamicLesson(sessions[`free-${cubeSize}`]?.cubies ?? createCube(cubeSize), { source });
  if (source === "demo") loadLesson(0);
});
lesson.stages.addEventListener("click", event => {
  const button = event.target.closest("button");
  if ((!lessonRun || lessonRun.source === "demo") && button && Number(button.dataset.lesson) !== lessonStage) {
    loadLesson(Number(button.dataset.lesson));
  }
});
lesson.view.addEventListener("click", () => {
  if (gesture) return;
  const lookingUnder = (viewMotion?.target.pitch ?? view.pitch) > 0;
  animateView({ ...tutorialView, pitch: lookingUnder ? tutorialView.pitch : 35 });
});
lesson.step.addEventListener("click", () => {
  if (activeTurn || gesture?.sticker || playback?.playing) return;
  const course = tutorialCourse();
  if (course.progress(cubies, lessonStage).complete) {
    const nextStage = (lessonStage + 1) % course.lessons.length;
    if (!lessonRun) loadLesson(nextStage);
    else if (nextStage === 0) randomLesson();
    else startDynamicLesson(cubies, lessonRun);
    return;
  }
  const next = tutorialCursor();
  if (!next) return;
  for (let i = 0; i < next.remaining; i++) queue.push({ move: next.move, guided: true });
  playNext();
});
lesson.group.addEventListener("click", () => {
  const next = tutorialCursor();
  if ((cubeSize === 3 && lessonStage !== 1) || !next || gesture?.sticker) return;
  togglePlayback("group", next.taskIndex);
});
lesson.auto.addEventListener("click", () => {
  if (!isSolved(cubies) && !gesture?.sticker) togglePlayback("solve");
});
lesson.speed.addEventListener("change", () => {
  playbackSpeed = Number(lesson.speed.value);
});
lesson.replan.addEventListener("click", () => {
  if (activeTurn || gesture?.sticker) return;
  replanTutorial();
  updateStats();
});
lesson.undo.addEventListener("click", () => enqueue({ undo: true }));
lesson.retry.addEventListener("click", () => {
  if (lessonRun) startDynamicLesson(lessonRun.start, lessonRun);
  else loadLesson(lessonStage);
});
document.querySelector("#shuffle").addEventListener("click", () => { closeFormulaPractice(); restart(true); });
document.querySelector("#reset").addEventListener("click", () => { closeFormulaPractice(); restart(); });
document.querySelector("#formula-practice-reset").addEventListener("click", resetFormulaPractice);
document.querySelector("#formula-practice-exit").addEventListener("click", () => { closeFormulaPractice(); resumePuzzleMode(); });
document.querySelector("#formula-practice-demo").addEventListener("click", () => {
  const moves = lastLayerMoves(formulaPractice.notation, cubeSize);
  resetFormulaPractice();
  queue.push(...moves.flatMap(move => Array.from({ length: move.turns }, () => ({ move }))));
  playNext();
});
fourLayerControls.addEventListener("click", event => {
  const button = event.target.closest("button[data-layer-kind]");
  if (!button) return;
  layerKind = button.dataset.layerKind;
  renderLayerButtons();
});
undo.addEventListener("click", () => enqueue({ undo: true }));
faceButtons.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;
  const { face } = button.closest("[data-face]").dataset;
  enqueue({ button, move: controlledFaceMove(face, button.hasAttribute("data-inverse")) });
});

document.querySelector("#help").addEventListener("click", () => helpDialog.showModal());
helpDialog.addEventListener("click", event => {
  if (event.target !== helpDialog) return;
  const bounds = helpDialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) helpDialog.close();
});

document.addEventListener("keydown", event => {
  if (mode === "timer" || !libraryPage.hidden || helpDialog.open || event.repeat || event.isComposing || event.altKey) return;
  if (event.key === "Escape" && gesture?.sticker) {
    event.preventDefault();
    finishGesture(gesture.id);
    return;
  }
  const key = event.key.toUpperCase();
  if ((event.ctrlKey || event.metaKey) && key === "Z" && !event.shiftKey) {
    event.preventDefault();
    enqueue({ undo: true });
  } else if (!event.ctrlKey && !event.metaKey && Object.hasOwn(FACES, key)) {
    event.preventDefault();
    const inverse = event.shiftKey;
    enqueue({ button: faceButtonFor(key, inverse), move: controlledFaceMove(key, inverse) });
  }
});

setCubeSize(3);
updateView();
restart();
window.addEventListener("hashchange", syncLibraryPage);
syncLibraryPage();
new ResizeObserver(renderLessonArrow).observe(scene);
setInterval(updateTimer, 200);

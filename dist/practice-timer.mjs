import { practiceScramble } from "./cube-model.mjs";

const holdMilliseconds = 550;
const recordsKey = "cube-studio.physical-practice.v1";
const recordKeys = { 2: `${recordsKey}.2x2`, 3: recordsKey, 4: `${recordsKey}.4x4` };
const timerSizeLabels = { 2: "二阶", 3: "三阶", 4: "四阶" };

export function formatSolveTime(milliseconds) {
  if (!Number.isFinite(milliseconds)) return "—";
  const hundredths = Math.max(0, Math.floor(milliseconds / 10));
  const seconds = Math.floor(hundredths / 100);
  const fraction = String(hundredths % 100).padStart(2, "0");
  if (seconds < 60) return `${seconds}.${fraction}`;
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}.${fraction}`;
}

export function trimmedAverage(records, count, end = records.length) {
  if (end < count) return null;
  const times = records.slice(end - count, end).map(record => record.elapsed);
  const sum = times.reduce((total, time) => total + time, 0);
  return (sum - Math.min(...times) - Math.max(...times)) / (count - 2);
}

function savedRecords(size) {
  try {
    const parsed = JSON.parse(localStorage.getItem(recordKeys[size]) ?? "[]");
    if (Array.isArray(parsed)) return parsed.filter(record => record && Number.isFinite(record.elapsed) && record.elapsed >= 0);
  } catch {
    // Some browsers disable storage for local files.
  }
  return [];
}

export function setupPracticeTimer(hasOpenDialog, onBusyChange = () => {}) {
  const find = id => document.getElementById(id);
  const clock = find("practice-clock");
  const phase = find("clock-phase");
  const time = find("clock-time");
  const hint = find("clock-hint");
  const formula = find("scramble-formula");
  const previous = find("scramble-prev");
  const next = find("scramble-next");
  const puzzleStates = Object.fromEntries([2, 3, 4].map(size => [
    size, { size, results: savedRecords(size), scrambles: [practiceScramble(size)], scrambleIndex: 0 }
  ]));
  let puzzle = puzzleStates[3];
  let active = false;
  let held = null;
  let readyTimer = null;
  let runAt = null;
  let frame = null;

  function renderScramble() {
    const { size, scrambles, scrambleIndex } = puzzle;
    find("timer-heading").textContent = `${timerSizeLabels[size]}练习打乱`;
    formula.replaceChildren(...scrambles[scrambleIndex].map(move => {
      const token = document.createElement("kbd");
      token.textContent = move;
      return token;
    }));
    previous.disabled = scrambleIndex === 0;
    next.disabled = false;
  }

  function changeScramble(offset) {
    if (held || runAt !== null || puzzle.scrambleIndex + offset < 0) return;
    puzzle.scrambleIndex += offset;
    if (!puzzle.scrambles[puzzle.scrambleIndex]) puzzle.scrambles.push(practiceScramble(puzzle.size));
    renderScramble();
  }

  function changePuzzle(size) {
    if (puzzle.size === size) return true;
    if (held || runAt !== null) return false;
    puzzle = puzzleStates[size];
    renderScramble();
    renderRecords();
    showIdle();
    return true;
  }

  function show(status, title, instruction) {
    clock.dataset.state = status;
    phase.textContent = title;
    hint.textContent = instruction;
    previous.disabled = status !== "idle" || puzzle.scrambleIndex === 0;
    next.disabled = status !== "idle";
    onBusyChange(status !== "idle");
  }

  function showIdle() {
    const last = puzzle.results.at(-1);
    time.textContent = formatSolveTime(last?.elapsed ?? 0);
    show("idle", last ? "待下一次" : "待开始", "长按空格或计时区，亮绿后松手开始");
  }

  function renderRecords() {
    const { results } = puzzle;
    const count = results.length;
    find("record-last").textContent = formatSolveTime(results.at(-1)?.elapsed);
    find("record-best").textContent = formatSolveTime(results.reduce((best, record) => Math.min(best, record.elapsed), Infinity));
    find("record-ao5").textContent = formatSolveTime(trimmedAverage(results, 5));
    find("record-ao12").textContent = formatSolveTime(trimmedAverage(results, 12));
    find("record-table-wrap").hidden = count === 0;
    find("record-empty").hidden = count > 0;
    find("record-rows").replaceChildren(...results.slice(-20).reverse().map((record, index) => {
      const number = count - index;
      const row = document.createElement("tr");
      const values = [number, formatSolveTime(record.elapsed),
        formatSolveTime(trimmedAverage(results, 5, number)), formatSolveTime(trimmedAverage(results, 12, number))];
      for (const value of values) {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.append(cell);
      }
      return row;
    }));
  }

  function drawClock(now) {
    frame = null;
    if (!active || runAt === null) return;
    const display = formatSolveTime(now - runAt);
    if (time.textContent !== display) time.textContent = display;
    frame = requestAnimationFrame(drawClock);
  }

  function finishSolve() {
    const elapsed = Math.floor((performance.now() - runAt) / 10) * 10;
    runAt = null;
    cancelAnimationFrame(frame);
    frame = null;
    const { size, results, scrambles, scrambleIndex } = puzzle;
    results.push({ elapsed, scramble: scrambles[scrambleIndex].join(" ") });
    try {
      localStorage.setItem(recordKeys[size], JSON.stringify(results));
    } catch {
      // Keep this session usable when persistence is unavailable.
    }
    renderRecords();
    changeScramble(1);
    showIdle();
  }

  function beginHold(input) {
    if (held) return;
    if (runAt !== null) {
      finishSolve();
      return;
    }
    held = { input, since: performance.now() };
    time.textContent = "0.00";
    show("holding", "准备中", "继续按住，等到就绪");
    readyTimer = setTimeout(() => {
      show("ready", "已就绪", "松手开始计时");
    }, holdMilliseconds);
  }

  function endHold(input, cancelled = false) {
    if (!held || held.input !== input) return;
    const now = performance.now();
    const ready = now - held.since >= holdMilliseconds;
    clearTimeout(readyTimer);
    readyTimer = null;
    held = null;
    if (cancelled || !ready) {
      showIdle();
      return;
    }
    runAt = now;
    show("running", "复原中", "完成后按空格或轻点计时区");
    drawClock(now);
  }

  document.addEventListener("keydown", event => {
    if (!active || hasOpenDialog() || event.code !== "Space" || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    if (!event.repeat) beginHold("keyboard");
  });
  document.addEventListener("keyup", event => {
    if (event.code !== "Space" || held?.input !== "keyboard") return;
    event.preventDefault();
    endHold("keyboard", hasOpenDialog());
  });
  clock.addEventListener("pointerdown", event => {
    if (!active || event.button !== 0 || held) return;
    event.preventDefault();
    if (runAt === null) clock.setPointerCapture(event.pointerId);
    beginHold(event.pointerId);
  });
  clock.addEventListener("pointerup", event => endHold(event.pointerId));
  clock.addEventListener("pointercancel", event => endHold(event.pointerId, true));
  clock.addEventListener("lostpointercapture", event => endHold(event.pointerId, true));
  clock.addEventListener("keydown", event => {
    if (!active || event.code !== "Enter") return;
    event.preventDefault();
    if (!event.repeat) beginHold("enter");
  });
  clock.addEventListener("keyup", event => {
    if (event.code !== "Enter") return;
    event.preventDefault();
    endHold("enter");
  });
  clock.addEventListener("contextmenu", event => event.preventDefault());
  window.addEventListener("blur", () => endHold(held?.input, true));
  previous.addEventListener("click", () => changeScramble(-1));
  next.addEventListener("click", () => changeScramble(1));
  renderScramble();
  renderRecords();
  showIdle();

  return {
    setSize: changePuzzle,
    get scramble() { return puzzle.scrambles[puzzle.scrambleIndex].join(" "); },
    get size() { return puzzle.size; },
    get busy() { return Boolean(held || runAt !== null); },
    setActive(visible) {
      active = visible;
      if (visible && runAt !== null && frame === null) drawClock(performance.now());
      if (!visible) {
        endHold(held?.input, true);
        cancelAnimationFrame(frame);
        frame = null;
      }
    }
  };
}

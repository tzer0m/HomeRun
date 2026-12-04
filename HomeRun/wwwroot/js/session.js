const stepsElement = document.getElementById("steps");

if (stepsElement) {
  const steps = JSON.parse(stepsElement.textContent);
  const get = (id) => document.getElementById(id);
  let index = -1;
  let endTime = 0;
  let remaining = 0;
  let total = 0;
  let items = null;
  let paused = false;
  let timer = null;
  let lastBeep = 0;
  let audio = null;
  let wakeLock = null;
  let running = false;
  let figure = null;
  let figureName = "";

  function show(id, visible) {
    get(id).classList.toggle("d-none", !visible);
  }

  function beep(frequency, milliseconds) {
    if (!audio) {
      return;
    }
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    gain.gain.value = 0.2;
    oscillator.frequency.value = frequency;
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + milliseconds / 1000);
  }

  // Shows the current move's animation beside the timer, or the next move faded during rests and get ready countdowns.
  function showFigure() {
    const step = steps[index];
    const target = step.kind === "work" ? step : steps.slice(index + 1).find((x) => x.kind === "work");
    const name = target ? target.move : "";
    get("move-stage").classList.toggle("is-next", step.kind !== "work");
    if (name === figureName) {
      return;
    }
    figureName = name;
    if (figure) {
      figure.stop();
    }
    figure = name && window.MoveAnimations ? MoveAnimations.play(get("move-figure"), name, target.lowerSeconds) : null;
    get("run").classList.toggle("no-figure", !figure);
  }

  async function requestWakeLock() {
    try {
      wakeLock = await navigator.wakeLock.request("screen");
    } catch {
      wakeLock = null;
    }
  }

  function format(seconds) {
    const minutes = Math.floor(seconds / 60);
    return minutes > 0 ? `${minutes}:${String(seconds % 60).padStart(2, "0")}` : String(seconds);
  }

  async function save() {
    const form = get("complete-form");
    try {
      const response = await fetch(form.action, { method: "POST", body: new FormData(form) });
      const result = response.ok ? await response.json() : null;
      get("saved").textContent = result === null ? "Could not tick off on Today" : result.ticked ? "Ticked off on Today" : "Not on today's checklist, so nothing was ticked off";
    } catch {
      get("saved").textContent = "Could not tick off on Today";
    }
  }

  function finish() {
    clearInterval(timer);
    running = false;
    show("run", false);
    show("complete", true);
    if (figure) {
      figure.stop();
    }
    save();
    if (wakeLock) {
      wakeLock.release();
    }
  }

  function buildUpcoming() {
    const list = get("upcoming");
    items = [];
    steps.forEach((x, i) => {
      if (x.kind === "ready") {
        return;
      }
      const item = document.createElement("li");
      if (x.side) {
        const tile = document.createElement("span");
        tile.className = `side-tile small ${x.side.toLowerCase()}`;
        tile.textContent = x.side[0];
        item.append(tile);
      }
      item.append(x.title);
      if (x.detail) {
        item.append(` - ${x.detail}`);
      }
      list.appendChild(item);
      items.push({ item, step: i });
    });
  }

  function showUpcoming() {
    if (!items) {
      buildUpcoming();
    }
    const current = items.findIndex((x) => x.step >= index);
    items.forEach((x, n) => {
      x.item.classList.toggle("done", n < current);
      x.item.classList.toggle("current", n === current);
    });
    if (current >= 0) {
      get("upcoming").scrollTop = items[Math.max(current - 2, 0)].item.offsetTop;
    }
  }

  function goTo(next) {
    clearInterval(timer);
    index = next;
    if (index >= steps.length) {
      finish();
      return;
    }
    const step = steps[index];
    paused = false;
    get("progress").style.width = `${(index / steps.length) * 100}%`;
    get("round").textContent = step.round;
    get("round").style.visibility = step.round ? "visible" : "hidden";
    get("title").textContent = step.title;
    // Left and right get a coloured tile, shown during the get ready countdown too.
    const sided = step.kind === "ready" ? steps[index + 1] : step;
    get("side").textContent = sided && sided.side ? sided.sideLabel : "";
    get("side").className = sided && sided.side ? `side-tile ${sided.side.toLowerCase()}` : "side-tile d-none";
    get("title").className = step.kind === "work" ? "fs-3 fw-semibold" : "fs-3 fw-semibold text-info";
    get("run").classList.toggle("ready", step.kind === "ready");
    get("ring").style.strokeDashoffset = 0;
    get("description").textContent = step.description;
    showUpcoming();
    showFigure();
    const timed = step.seconds > 0;
    get("action-button").textContent = timed ? "Pause" : "Done";
    get("step-countdown").textContent = timed ? format(step.seconds) : step.detail;
    get("step-countdown").classList.toggle("is-text", !timed);
    if (timed) {
      total = step.seconds * 1000;
      remaining = total;
      endTime = Date.now() + remaining;
      lastBeep = 0;
      timer = setInterval(tick, 100);
    }
  }

  function tick() {
    if (paused) {
      return;
    }
    const left = Math.max(0, endTime - Date.now());
    const seconds = Math.ceil(left / 1000);
    get("step-countdown").textContent = format(seconds);
    get("ring").style.strokeDashoffset = 339.3 * (1 - left / total);
    // A rest or get ready ending, so a move starting, plays the low beep then the high one; a move ending plays them the other way round.
    const ending = steps[index].kind === "work";
    if (seconds === 1 && seconds !== lastBeep) {
      lastBeep = seconds;
      beep(ending ? 1320 : 880, 150);
    }
    if (left === 0) {
      beep(ending ? 880 : 1320, 150);
      goTo(index + 1);
    }
  }

  get("start-button").addEventListener("click", () => {
    audio = new AudioContext();
    running = true;
    requestWakeLock();
    show("start", false);
    show("run", true);
    goTo(0);
  });

  get("skip-button").addEventListener("click", () => goTo(index + 1));

  get("action-button").addEventListener("click", () => {
    if (!steps[index].seconds) {
      goTo(index + 1);
      return;
    }
    if (paused) {
      endTime = Date.now() + remaining;
      paused = false;
    } else {
      remaining = endTime - Date.now();
      paused = true;
    }
    get("action-button").textContent = paused ? "Resume" : "Pause";
  });

  document.addEventListener("visibilitychange", () => {
    if (running && document.visibilityState === "visible") {
      requestWakeLock();
    }
  });
}

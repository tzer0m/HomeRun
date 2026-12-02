// Weight graph on Today: daily weigh-ins as dots, a 7-day average line, the fasting thresholds and a hover tooltip.
(() => {
  const chart = document.getElementById("weight-chart");
  const dataElement = document.getElementById("weight-data");
  if (!chart || !dataElement) {
    return;
  }
  const data = JSON.parse(dataElement.textContent);
  const DAY = 86400000;
  const COLOURS = { dot: "#8f969d", line: "#4d94ff", grid: "#3a4046", text: "#8f969d", reference: "#6c757d", surface: "#2b3035" };
  const NS = "http://www.w3.org/2000/svg";
  const pad = (n) => String(n).padStart(2, "0");
  const toTime = (date) => Date.parse(`${date}T12:00:00`);
  const shortDate = (time) => new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const longDate = (time) => new Date(time).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

  // Each weigh-in with the average of every weigh-in in the 7 days up to and including it.
  const points = data.weights.map((w) => ({ time: toTime(w.date), kg: Number(w.kilograms) }));
  points.forEach((p) => {
    const recent = points.filter((q) => q.time <= p.time && q.time > p.time - 7 * DAY);
    p.avg = recent.reduce((s, q) => s + q.kg, 0) / recent.length;
  });
  let range = 30;

  function el(name, attrs, parent) {
    const e = document.createElementNS(NS, name);
    for (const k in attrs) {
      e.setAttribute(k, attrs[k]);
    }
    parent.appendChild(e);
    return e;
  }

  function text(content, attrs, parent) {
    const t = el("text", { fill: COLOURS.text, "font-size": 11, ...attrs }, parent);
    t.textContent = content;
    return t;
  }

  // Picks a tick step that gives no more than five gridlines.
  function niceStep(span) {
    for (const step of [0.5, 1, 2, 5, 10]) {
      if (span / step <= 5) {
        return step;
      }
    }
    return 20;
  }

  function render() {
    chart.innerHTML = "";
    const now = new Date();
    const today = toTime(`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`);
    const end = points.length > 0 ? Math.max(today, points[points.length - 1].time) : today;
    const start = range > 0 ? end - (range - 1) * DAY : points.length > 0 ? points[0].time : end;
    const visible = points.filter((p) => p.time >= start);
    if (visible.length === 0) {
      chart.innerHTML = '<div class="chart-empty item-sub">No weigh-ins in this range yet.</div>';
      return;
    }

    // Fit the weights, plus any fasting threshold close enough to be useful.
    const width = chart.clientWidth;
    const height = chart.clientHeight;
    const m = { l: 34, r: 36, t: 12, b: 22 };
    let lo = Math.min(...visible.map((p) => Math.min(p.kg, p.avg)));
    let hi = Math.max(...visible.map((p) => Math.max(p.kg, p.avg)));
    const references = [{ kg: data.stopBelowKg, label: "Stop fasting" }, { kg: data.resumeAboveKg, label: "Fast again" }].filter((r) => r.kg != null && r.kg >= lo - 3 && r.kg <= hi + 3);
    references.forEach((r) => {
      lo = Math.min(lo, r.kg);
      hi = Math.max(hi, r.kg);
    });
    if (hi - lo < 1) {
      lo = (hi + lo) / 2 - 0.5;
      hi = lo + 1;
    }
    const step = niceStep(hi - lo);
    lo = Math.floor((lo - 0.2) / step) * step;
    hi = Math.ceil((hi + 0.2) / step) * step;
    const x = (time) => m.l + ((time - start) / Math.max(end - start, DAY)) * (width - m.l - m.r);
    const y = (kg) => m.t + (1 - (kg - lo) / (hi - lo)) * (height - m.t - m.b);
    const svg = el("svg", { viewBox: `0 0 ${width} ${height}`, role: "img", "aria-label": "Weight graph" }, chart);

    // Gridlines with kilogram labels, and dates along the bottom.
    for (let v = lo; v <= hi + 0.001; v += step) {
      el("line", { x1: m.l, x2: width - m.r, y1: y(v), y2: y(v), stroke: COLOURS.grid, "stroke-width": 1 }, svg);
      text(step < 1 ? v.toFixed(1) : v.toFixed(0), { x: m.l - 6, y: y(v) + 4, "text-anchor": "end" }, svg);
    }
    [start, (start + end) / 2, end].forEach((time, i) => text(shortDate(time), { x: x(time), y: height - 5, "text-anchor": ["start", "middle", "end"][i] }, svg));

    // Fasting thresholds as dashed reference lines.
    for (const r of references) {
      el("line", { x1: m.l, x2: width - m.r, y1: y(r.kg), y2: y(r.kg), stroke: COLOURS.reference, "stroke-width": 1, "stroke-dasharray": "4 4" }, svg);
      text(`${r.label} · ${r.kg} kg`, { x: m.l + 4, y: y(r.kg) - 4, "font-size": 10 }, svg);
    }

    // Weigh-ins as dots, then the 7-day average over the top with its latest value at the end.
    for (const p of visible) {
      el("circle", { cx: x(p.time), cy: y(p.kg), r: 4, fill: COLOURS.dot, stroke: COLOURS.surface, "stroke-width": 2 }, svg);
    }
    const path = visible.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.time).toFixed(1)},${y(p.avg).toFixed(1)}`).join(" ");
    el("path", { d: path, fill: "none", stroke: COLOURS.line, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
    const last = visible[visible.length - 1];
    text(last.avg.toFixed(1), { x: x(last.time) + 6, y: y(last.avg) + 4, fill: "#dee2e6", "font-weight": 600 }, svg);

    // Hover and touch: a crosshair on the nearest weigh-in with a tooltip.
    const cross = el("line", { y1: m.t, y2: height - m.b, stroke: COLOURS.text, "stroke-width": 1, visibility: "hidden" }, svg);
    const focus = el("circle", { r: 5, fill: COLOURS.line, stroke: COLOURS.surface, "stroke-width": 2, visibility: "hidden" }, svg);
    const hit = el("rect", { x: m.l, y: 0, width: width - m.l - m.r, height, fill: "transparent" }, svg);
    const tip = document.createElement("div");
    tip.className = "chart-tip d-none";
    chart.appendChild(tip);
    const show = (event) => {
      const px = event.clientX - svg.getBoundingClientRect().left;
      const p = visible.reduce((best, q) => (Math.abs(x(q.time) - px) < Math.abs(x(best.time) - px) ? q : best));
      cross.setAttribute("x1", x(p.time));
      cross.setAttribute("x2", x(p.time));
      focus.setAttribute("cx", x(p.time));
      focus.setAttribute("cy", y(p.avg));
      cross.setAttribute("visibility", "visible");
      focus.setAttribute("visibility", "visible");
      const bmi = data.heightCm > 0 ? `<div class="item-sub">BMI ${(p.kg / (data.heightCm / 100) ** 2).toFixed(1)}</div>` : "";
      tip.innerHTML = `<div class="item-sub">${longDate(p.time)}</div><div class="item-name">${p.kg.toFixed(1)} kg</div><div class="item-sub">7-day average ${p.avg.toFixed(1)} kg</div>${bmi}`;
      tip.classList.remove("d-none");
      const left = x(p.time) + 12 + tip.offsetWidth > width ? x(p.time) - 12 - tip.offsetWidth : x(p.time) + 12;
      tip.style.left = `${Math.max(0, left)}px`;
      tip.style.top = `${m.t}px`;
    };
    const hide = () => {
      cross.setAttribute("visibility", "hidden");
      focus.setAttribute("visibility", "hidden");
      tip.classList.add("d-none");
    };
    hit.addEventListener("pointermove", show);
    hit.addEventListener("pointerdown", show);
    hit.addEventListener("pointerleave", hide);
  }

  document.querySelectorAll("[data-range]").forEach((button) => button.addEventListener("click", () => {
    range = Number(button.dataset.range);
    document.querySelectorAll("[data-range]").forEach((b) => b.classList.toggle("active", b === button));
    render();
  }));
  let resizing = false;
  window.addEventListener("resize", () => {
    if (!resizing) {
      resizing = true;
      requestAnimationFrame(() => {
        resizing = false;
        render();
      });
    }
  });
  render();
})();

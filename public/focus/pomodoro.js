"use strict";
// Session plan UI is confined to the existing Pomodoro widget.
(() => {
  const $ = (id) => document.getElementById(id);
  const defaults = () => ({ study: 25, rest: 5 });
  const validNumber = (value, min, max) =>
    Number.isInteger(value) && value >= min && value <= max;
  const saved = readFocus("focus-pomodoro-plan", null);
  let draft =
    Array.isArray(saved) && saved.length >= 1 && saved.length <= 12
      ? saved.map((item) => ({
          study: validNumber(item?.study, 1, 180) ? item.study : 25,
          rest: validNumber(item?.rest, 0, 120) ? item.rest : 5,
        }))
      : Array.from({ length: 4 }, defaults);
  let state = "ready",
    phases = [],
    phaseIndex = 0;
  let remaining = draft[0].study * 60,
    deadline = 0,
    pausedMs = 0,
    interval = null;
  let alarmTimers = [];

  for (let i = 1; i <= 12; i++) {
    const option = document.createElement("option");
    option.value = String(i);
    option.textContent = String(i);
    $("timer-session-count").append(option);
  }
  function drawInputs() {
    $("timer-session-count").value = String(draft.length);
    $("timer-session-plan").replaceChildren();
    draft.forEach((item, index) => {
      const row = document.createElement("div");
      row.className = "pomodoro-row";
      const label = document.createElement("span");
      label.textContent = String(index + 1);
      const study = document.createElement("input");
      study.type = "number";
      study.min = "1";
      study.max = "180";
      study.step = "1";
      study.required = true;
      study.value = String(item.study);
      study.dataset.session = String(index);
      study.dataset.kind = "study";
      study.setAttribute(
        "aria-label",
        `Thời gian học phiên ${index + 1} (phút)`,
      );
      row.append(label, study);
      if (index < draft.length - 1) {
        const rest = document.createElement("input");
        rest.type = "number";
        rest.min = "0";
        rest.max = "120";
        rest.step = "1";
        rest.required = true;
        rest.value = String(item.rest);
        rest.dataset.session = String(index);
        rest.dataset.kind = "rest";
        rest.setAttribute(
          "aria-label",
          `Giải lao sau phiên ${index + 1} (phút)`,
        );
        row.append(rest);
      } else {
        const noRest = document.createElement("span");
        noRest.textContent = "—";
        noRest.title = "Không nghỉ sau phiên cuối";
        row.append(noRest);
      }
      $("timer-session-plan").append(row);
    });
  }
  function readInputs(report = false) {
    const inputs = [...$("timer-session-plan").querySelectorAll("input")];
    const invalid = inputs.find((input) => !input.checkValidity());
    if (invalid) {
      if (report) invalid.reportValidity();
      return false;
    }
    for (const input of inputs)
      draft[Number(input.dataset.session)][input.dataset.kind] =
        input.valueAsNumber;
    saveFocus("focus-pomodoro-plan", draft);
    return true;
  }
  function phaseLabel() {
    const phase = phases[phaseIndex];
    if (!phase) return "";
    return `${phase.kind === "study" ? "Học" : "Giải lao"} · Phiên ${phase.session}/${draft.length}`;
  }
  function render() {
    $("countdown-display").textContent =
      `${String(Math.floor(remaining / 60)).padStart(2, "0")}:${String(remaining % 60).padStart(2, "0")}`;
    $("timer-status").textContent =
      state === "done"
        ? `Đã hoàn thành ${draft.length} phiên học!`
        : state === "ready"
          ? `Sẵn sàng · ${draft.length} phiên học`
          : `${state === "paused" ? "Tạm dừng · " : ""}${phaseLabel()}`;
    $("btn-timer-start").classList.toggle("hidden", state === "running");
    $("btn-timer-pause").classList.toggle("hidden", state !== "running");
    $("timer-setup").disabled = state === "running" || state === "paused";
    $("timer-setup").hidden = state === "running" || state === "paused";
    const startLabel =
      state === "paused"
        ? "Tiếp tục"
        : state === "done"
          ? "Học lại"
          : "Bắt đầu";
    $("btn-timer-start").setAttribute("aria-label", startLabel);
    $("btn-timer-start").title = startLabel;
  }
  function stopInterval() {
    if (interval !== null) clearInterval(interval);
    interval = null;
  }
  function stopAlarm() {
    alarmTimers.forEach(clearTimeout);
    alarmTimers = [];
    $("countdown-display").classList.remove("animate-pulse", "text-red-400");
  }
  function unlockSound() {
    $("timer-warning").textContent = "";
    try {
      const context = focusAudio();
      context.resume().catch(() => {
        $("timer-warning").textContent =
          "Chưa bật được âm báo. Bấm nút loa để thử lại.";
      });
    } catch {
      $("timer-warning").textContent =
        "Trình duyệt chưa bật được âm báo. Bấm nút loa để thử lại.";
    }
  }
  function ring() {
    stopAlarm();
    const play = () => {
      try {
        Promise.resolve(audioSystem.alarm.play()).catch(() => {
          $("timer-warning").textContent =
            "Không phát được âm báo. Bấm nút loa để thử lại.";
        });
      } catch {
        $("timer-warning").textContent = "Không phát được âm báo.";
      }
    };
    play();
    alarmTimers.push(setTimeout(play, 900), setTimeout(play, 1800));
    $("countdown-display").classList.add("animate-pulse", "text-red-400");
    alarmTimers.push(
      setTimeout(
        () =>
          $("countdown-display").classList.remove(
            "animate-pulse",
            "text-red-400",
          ),
        2800,
      ),
    );
  }
  function tick() {
    if (state !== "running") return;
    const now = Date.now();
    let changed = false;
    // Use absolute deadlines, not decrementing ticks: catch up after background throttling.
    while (state === "running" && now >= deadline) {
      changed = true;
      phaseIndex++;
      if (phaseIndex >= phases.length) {
        state = "done";
        remaining = 0;
        stopInterval();
      } else deadline += phases[phaseIndex].seconds * 1000;
    }
    if (state === "running")
      remaining = Math.max(0, Math.ceil((deadline - now) / 1000));
    render();
    // If several boundaries passed while asleep, sound once, not overlapping alarms.
    if (changed) ring();
  }
  function reset() {
    stopInterval();
    stopAlarm();
    state = "ready";
    phaseIndex = 0;
    phases = [];
    remaining = draft[0].study * 60;
    $("timer-warning").textContent = "";
    render();
  }
  $("timer-session-count").onchange = () => {
    if (state !== "ready" && state !== "done") return;
    readInputs();
    const count = Number($("timer-session-count").value);
    draft = Array.from(
      { length: count },
      (_, index) => draft[index] ?? defaults(),
    );
    saveFocus("focus-pomodoro-plan", draft);
    drawInputs();
    reset();
  };
  $("timer-session-plan").oninput = () => {
    if (state !== "ready" && state !== "done") return;
    if (readInputs()) reset();
  };
  $("btn-timer-start").onclick = () => {
    if (state === "running") return;
    if (state !== "paused") {
      if (!readInputs(true)) return;
      phases = draft.flatMap((item, index) => {
        const study = {
          kind: "study",
          session: index + 1,
          seconds: item.study * 60,
        };
        return index < draft.length - 1 && item.rest > 0
          ? [
              study,
              { kind: "rest", session: index + 1, seconds: item.rest * 60 },
            ]
          : [study];
      });
      phaseIndex = 0;
      remaining = phases[0].seconds;
    }
    const durationMs = state === "paused" ? pausedMs : remaining * 1000;
    unlockSound();
    stopAlarm();
    state = "running";
    deadline = Date.now() + durationMs;
    stopInterval();
    interval = setInterval(tick, 250);
    render();
  };
  $("btn-timer-pause").onclick = () => {
    if (state !== "running") return;
    tick();
    if (state !== "running") return;
    pausedMs = Math.max(0, deadline - Date.now());
    state = "paused";
    stopInterval();
    render();
  };
  $("btn-timer-reset").onclick = reset;
  $("btn-timer-test").onclick = () => {
    unlockSound();
    ring();
  };
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) tick();
  });
  window.addEventListener("focus", tick);
  drawInputs();
  render();
})();

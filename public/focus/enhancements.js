"use strict";
// Actual recordings are bundled with the site; credits live beside the audio files.
const audioSystem = {};
for (const [key, file] of Object.entries({
  rain: "rain",
  cafe: "coffee-shop",
  wave: "waves",
  wind: "wind",
  fire: "fireplace",
  birds: "birds",
})) {
  const sound = new Audio(`assets/audio/${file}.ogg`);
  sound.loop = true;
  sound.preload = "none";
  sound.addEventListener("error", () => {
    document.getElementById("audio-status").textContent =
      "Không tải được âm thanh. Kiểm tra thư mục assets/audio.";
    document.getElementById(`vol-${key}`).value = 0;
  });
  audioSystem[key] = sound;
  document
    .getElementById(`vol-${key}`)
    .addEventListener("input", async (event) => {
      sound.volume = Number(event.target.value);
      if (sound.volume === 0) {
        sound.pause();
        return;
      }
      try {
        await sound.play();
        document.getElementById("audio-status").textContent = "";
      } catch {
        document.getElementById("audio-status").textContent =
          "Chưa phát được âm thanh. Hãy thử lại.";
      }
    });
}
let focusAudioContext;
function focusAudio() {
  focusAudioContext ??= new AudioContext();
  if (focusAudioContext.state === "suspended") focusAudioContext.resume();
  return focusAudioContext;
}
function focusChime() {
  try {
    const context = focusAudio();
    for (let i = 0; i < 3; i++) {
      const oscillator = context.createOscillator(),
        gain = context.createGain(),
        when = context.currentTime + i * 0.18;
      oscillator.frequency.value = 660 + i * 165;
      gain.gain.setValueAtTime(0.001, when);
      gain.gain.linearRampToValueAtTime(0.12, when + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.45);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(when);
      oscillator.stop(when + 0.5);
    }
    return Promise.resolve();
  } catch (error) {
    return Promise.reject(error);
  }
}
// Preserve the original timer/task audio interface without broken remote URLs.
audioSystem.ding = { currentTime: 0, play: focusChime };
audioSystem.alarm = { play: focusChime };
const focusNoise = {};
function makeFocusNoise(kind) {
  const context = focusAudio(),
    buffer = context.createBuffer(
      1,
      context.sampleRate * 10,
      context.sampleRate,
    ),
    values = buffer.getChannelData(0);
  let brown = 0,
    b0 = 0,
    b1 = 0,
    b2 = 0;
  for (let i = 0; i < values.length; i++) {
    let value = Math.random() * 2 - 1;
    if (kind === "brown") {
      brown = (brown + 0.02 * value) / 1.02;
      value = brown * 3.5;
    }
    if (kind === "pink") {
      b0 = 0.99765 * b0 + value * 0.099046;
      b1 = 0.963 * b1 + value * 0.2965164;
      b2 = 0.57 * b2 + value * 1.0526913;
      value = (b0 + b1 + b2 + value * 0.1848) * 0.18;
    }
    values[i] = value * 0.5;
  }
  const source = context.createBufferSource(),
    gain = context.createGain();
  source.buffer = buffer;
  source.loop = true;
  gain.gain.value = 0;
  source.connect(gain).connect(context.destination);
  source.start();
  return { gain, source };
}
for (const kind of ["pink", "brown"]) {
  document.getElementById(`vol-${kind}`).addEventListener("input", (event) => {
    try {
      const context = focusAudio(),
        noise = (focusNoise[kind] ??= makeFocusNoise(kind));
      noise.gain.gain.setTargetAtTime(
        Number(event.target.value) * 0.45,
        context.currentTime,
        0.08,
      );
    } catch {
      document.getElementById("audio-status").textContent =
        "Trình duyệt không hỗ trợ âm thanh tổng hợp.";
    }
  });
}
function readFocus(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function saveFocus(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

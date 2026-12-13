"use strict";
// Alarm layar penuh dengan sirene (Web Audio). Menutup semua UI sampai pengguna menekan "Saya mengerti".
window.Alarm = (function () {
  let ctx = null, osc = null, gain = null, sweep = null, lastFocus = null;

  function unlockAudio() {
    // Peramban hanya mengizinkan suara setelah ada sentuhan/klik pengguna.
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === "suspended") ctx.resume();
  }
  document.addEventListener("pointerdown", unlockAudio, { once: false, passive: true });
  document.addEventListener("keydown", unlockAudio, { passive: true });

  function startSiren() {
    unlockAudio();
    if (!ctx || osc) return;
    osc = ctx.createOscillator();
    gain = ctx.createGain();
    osc.type = "sawtooth";
    gain.gain.value = 0.9;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    let up = true;
    const tick = () => {
      const t = ctx.currentTime;
      osc.frequency.cancelScheduledValues(t);
      osc.frequency.setValueAtTime(up ? 600 : 1300, t);
      osc.frequency.linearRampToValueAtTime(up ? 1300 : 600, t + 0.9);
      up = !up;
    };
    tick();
    sweep = setInterval(tick, 900);
  }

  function stopSiren() {
    if (sweep) clearInterval(sweep);
    sweep = null;
    if (osc) { try { osc.stop(); } catch (e) { /* sudah berhenti */ } osc.disconnect(); }
    osc = null;
    if (navigator.vibrate) navigator.vibrate(0);
  }

  function trapFocus(e) {
    if (e.key !== "Tab") return;
    const box = document.getElementById("alarm");
    const f = box.querySelectorAll("a, button, summary");
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function show(opts) {
    const box = document.getElementById("alarm");
    document.getElementById("alarm-sim").hidden = !opts.simulation;
    document.getElementById("alarm-title").textContent = opts.title;
    document.getElementById("alarm-status").textContent = opts.status;
    const ol = document.getElementById("alarm-steps");
    ol.replaceChildren(...opts.steps.map((s) => { const li = document.createElement("li"); li.textContent = s; return li; }));
    document.getElementById("alarm-rec").textContent = opts.recommendation || "Memuat rekomendasi resmi...";
    document.getElementById("alarm-src").textContent = opts.source || "";
    lastFocus = document.activeElement;
    box.hidden = false;
    document.body.classList.add("locked");
    document.addEventListener("keydown", trapFocus);
    document.getElementById("alarm-ok").focus();
    startSiren();
    if (navigator.vibrate) navigator.vibrate([600, 300, 600, 300, 600, 300, 600]);
  }

  function setRecommendation(text, source) {
    document.getElementById("alarm-rec").textContent = text || "Rekomendasi resmi belum tersedia.";
    if (source) document.getElementById("alarm-src").textContent = source;
  }

  function hide() {
    stopSiren();
    document.getElementById("alarm").hidden = true;
    document.body.classList.remove("locked");
    document.removeEventListener("keydown", trapFocus);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  document.getElementById("alarm-ok").addEventListener("click", hide);
  return { show, hide, setRecommendation };
})();

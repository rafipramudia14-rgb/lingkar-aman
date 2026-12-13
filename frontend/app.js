"use strict";

const COLORS = { 1: "#2e7d4f", 2: "#c9a000", 3: "#d9661f", 4: "#c62828" };
const SRC = "MAGMA Indonesia, PVMBG";
const WMS_URL = "https://vsi.esdm.go.id/data/api/public/geohazard/map-layer/wms";
const state = { volcanoes: [], markers: {}, user: null, userMarker: null, nearest: [], last: null };

// ---------- peta ----------
const map = L.map("map", { zoomControl: true }).setView([-2.5, 118], 5);
const osm = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 18,
  attribution: "© kontributor OpenStreetMap · Data gunung api: MAGMA Indonesia, PVMBG"
}).addTo(map);
// Layer KRB resmi (WMS publik PVMBG). Hanya dimuat dari zoom 9 agar tidak menarik tile massal.
const krbLayer = L.tileLayer.wms(WMS_URL, {
  layers: "pmbgi:KRB_GA_2023_KSP", format: "image/png", transparent: true,
  version: "1.1.1", opacity: 0.55, minZoom: 9, maxZoom: 18,
  attribution: "KRB Gunung Api: MAGMA Indonesia, PVMBG"
});
krbLayer.addTo(map);
L.control.layers({ "OpenStreetMap": osm }, { "Kawasan Rawan Bencana (KRB) gunung api": krbLayer },
  { collapsed: false }).addTo(map);

const krbLegend = L.control({ position: "bottomright" });
krbLegend.onAdd = () => {
  const d = L.DomUtil.create("div", "krb-legend");
  const t = document.createElement("div");
  t.textContent = "KRB (perbesar peta untuk melihat)";
  const img = document.createElement("img");
  img.alt = "Legenda KRB gunung api";
  img.src = WMS_URL + "?service=WMS&version=1.1.1&request=GetLegendGraphic&layer=pmbgi:KRB_GA_2023_KSP&format=image/png";
  d.append(t, img);
  return d;
};
krbLegend.addTo(map);

// ---------- util ----------
function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined && text !== null) n.textContent = text;
  return n;
}

function fmtTime(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  return isNaN(d) ? iso : d.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

function fmtDate(s) {
  if (!s) return "-";
  const d = new Date(s + "T00:00:00");
  return isNaN(d) ? s : d.toLocaleDateString("id-ID", { dateStyle: "long" });
}

function applyMeta(meta) {
  document.getElementById("fetched-at").textContent = fmtTime(meta.fetched_at);
  document.getElementById("demo-banner").hidden = meta.mode !== "mock";
  document.getElementById("stale-banner").hidden = !meta.stale;
}

async function getJSON(url) {
  const r = await fetch(url, { headers: { Accept: "application/json" } });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body.error || "Gagal memuat data");
  return body;
}

const reportCache = {};
async function loadReport(code) {
  if (!reportCache[code]) reportCache[code] = getJSON(`/api/report/${encodeURIComponent(code)}`)
    .catch((e) => { delete reportCache[code]; throw e; });
  return (await reportCache[code]).report;
}

function reportBlock(code) {
  const box = el("div", "report");
  box.append(el("p", "muted small", "Memuat rekomendasi resmi..."));
  loadReport(code).then((rep) => {
    box.replaceChildren();
    box.append(el("strong", null, "Rekomendasi resmi PVMBG"));
    box.append(el("p", "pre", rep.recommendation || "Belum ada rekomendasi pada laporan terakhir."));
    const src = el("small", "muted", `Laporan ${fmtDate(rep.date)} · ${SRC}`);
    box.append(src);
    if (rep.share_url) {
      const a = el("a", "src-link", "Baca laporan lengkap di MAGMA");
      a.href = rep.share_url; a.target = "_blank"; a.rel = "noopener noreferrer";
      box.append(a);
    }
  }).catch((e) => box.replaceChildren(el("p", "error", e.message)));
  return box;
}

function popupFor(v) {
  const box = el("div", "pop");
  box.append(el("strong", null, v.name));
  box.append(el("div", "badge l" + v.level, v.level_label));
  box.append(el("small", null, `Berlaku sejak ${fmtDate(v.level_since)} · ${SRC}`));
  box.append(reportBlock(v.code));
  return box;
}

// ---------- muat semua gunung ----------
async function loadAll() {
  try {
    const data = await getJSON("/api/volcanoes");
    applyMeta(data.meta);
    state.volcanoes = data.volcanoes;
    for (const lv of [1, 2, 3, 4]) {
      document.getElementById("n" + lv).textContent = data.volcanoes.filter((v) => v.level === lv).length;
    }
    for (const v of data.volcanoes) {
      const m = L.circleMarker([v.lat, v.lon], {
        radius: 6 + (v.level || 1), color: "#fff", weight: 2,
        fillColor: COLORS[v.level] || "#777", fillOpacity: 0.95
      }).addTo(map).bindPopup(() => popupFor(v), { maxWidth: 320 });
      m.bindTooltip(`${v.name} · ${v.level_label}`);
      state.markers[v.code] = m;
    }
  } catch (e) {
    document.getElementById("nearby").replaceChildren(el("li", "error", e.message));
  }
}

// ---------- tempatmu ----------
function renderPlace(data) {
  const box = document.getElementById("place");
  box.replaceChildren();
  if (data.area && (data.area.kab_kota || data.area.provinsi)) {
    box.append(el("p", "muted", [data.area.kab_kota, data.area.provinsi].filter(Boolean).join(", ")));
  }
  if (data.geo_error) box.append(el("p", "error", data.geo_error));

  if (data.krb) {
    const k = data.krb;
    const card = el("div", "krb in");
    card.append(el("strong", null, `Titik ini berada di Kawasan Rawan Bencana (KRB) ${k.krb_level} Gunung ${k.volcano_name}`));
    if (k.remark) card.append(el("p", null, `Keterangan KRB: ${k.remark}`));
    if (k.volcano) {
      const st = el("p");
      st.append("Status gunung saat ini: ");
      st.append(el("span", "badge l" + k.volcano.level, k.volcano.level_label));
      card.append(st);
    }
    card.append(el("small", "muted", `Sumber: ${SRC}. KRB 3 paling berbahaya, KRB 1 paling rendah.`));
    box.append(card);
  } else if (!data.geo_error) {
    const card = el("div", "krb out");
    card.append(el("strong", null, "Titik ini tidak berada di dalam peta KRB gunung api."));
    card.append(el("small", "muted", `Sumber: ${SRC}. Tetap ikuti informasi resmi bila ada peningkatan aktivitas.`));
    box.append(card);
  }

  if (data.advisory) {
    const a = el("div", "krb adv");
    a.append(el("strong", null, `Pemodelan sementara (bukan KRB): ${data.advisory.name || ""}`));
    if (data.advisory.remark) a.append(el("p", null, data.advisory.remark));
    a.append(el("small", "muted", `Sumber: ${SRC}`));
    box.append(a);
  }

  const oh = data.other_hazards || {};
  const extra = [];
  if (oh.ground_movement) extra.push(`Gerakan tanah: kerentanan ${oh.ground_movement.unsur}`);
  if (oh.earthquake) extra.push(oh.earthquake.kelas);
  if (oh.tsunami) extra.push(`Tsunami: ${oh.tsunami.unsur || "kawasan rawan"}`);
  if (extra.length) {
    const d = el("details", "other");
    d.append(el("summary", null, "Bahaya geologi lain di titik ini"));
    const ul = el("ul");
    extra.forEach((t) => ul.append(el("li", null, t)));
    d.append(ul, el("small", "muted", `Sumber: ${SRC}`));
    box.append(d);
  }
}

function renderNearby(list) {
  const ol = document.getElementById("nearby");
  ol.replaceChildren();
  for (const v of list) {
    const li = el("li", "item");
    const head = el("div", "item-head");
    head.append(el("span", "name", v.name));
    head.append(el("span", "dist", v.distance_km.toLocaleString("id-ID") + " km"));
    li.append(head);
    li.append(el("span", "badge l" + v.level, v.level_label));
    li.append(el("small", "muted block-s", `Berlaku sejak ${fmtDate(v.level_since)} · ${SRC}`));
    const slot = el("div");
    li.append(slot);
    li.tabIndex = 0;
    const open = () => {
      if (!slot.firstChild) slot.append(reportBlock(v.code));
      if (state.user) map.fitBounds(L.latLngBounds([[v.lat, v.lon], [state.user.lat, state.user.lon]]).pad(0.3), fitOpts());
    };
    li.addEventListener("click", open);
    li.addEventListener("keydown", (e) => { if (e.key === "Enter") open(); });
    ol.append(li);
  }
}

// ---------- alarm ----------
function alarmSteps() {
  return [
    "Jangan panik. Kumpulkan keluarga dan ambil tas siaga.",
    "Pakai masker, tutup pintu dan jendela.",
    "Jauhi sungai dan lembah yang berhulu di gunung.",
    "Ikuti perintah evakuasi BPBD dan aparat desa menuju titik kumpul."
  ];
}

function maybeAlarm(data) {
  if (!data.alarm || !data.krb || !data.krb.volcano) return;
  const v = data.krb.volcano;
  const key = `alarm-${v.code}-${v.level}`;
  if (sessionStorage.getItem(key)) return; // sekali per sesi untuk status yang sama
  sessionStorage.setItem(key, "1");
  window.Alarm.show({
    title: `Kamu berada di KRB ${data.krb.krb_level} Gunung ${data.krb.volcano_name}`,
    status: `Status resmi saat ini: ${v.level_label} (sejak ${fmtDate(v.level_since)}). Sumber: ${SRC}.`,
    steps: alarmSteps(),
    source: `Sumber: ${SRC}`
  });
  loadReport(v.code).then((rep) => window.Alarm.setRecommendation(rep.recommendation,
    `Laporan ${fmtDate(rep.date)} · ${SRC}. Aplikasi ini bukan kanal peringatan resmi PVMBG.`))
    .catch(() => window.Alarm.setRecommendation("Rekomendasi resmi belum bisa dimuat. Cek magma.esdm.go.id."));
}

document.getElementById("btn-test-alarm").addEventListener("click", () => {
  const v = state.volcanoes.find((x) => x.level >= 3) || state.volcanoes[0];
  window.Alarm.show({
    simulation: true,
    title: v ? `Contoh: kamu berada di KRB Gunung ${v.name}` : "Contoh peringatan",
    status: v ? `Status resmi gunung ini: ${v.level_label}. Ini hanya simulasi untuk latihan.` : "Simulasi.",
    steps: alarmSteps(),
    source: `Sumber status: ${SRC}`
  });
  if (v) loadReport(v.code).then((rep) => window.Alarm.setRecommendation(rep.recommendation,
    `Laporan ${fmtDate(rep.date)} · ${SRC}`)).catch(() => {});
});

// ---------- lokasi ----------
async function setLocation(lat, lon) {
  state.user = { lat, lon };
  if (state.userMarker) map.removeLayer(state.userMarker);
  state.userMarker = L.marker([lat, lon], { title: "Lokasi kamu" }).addTo(map);
  document.getElementById("loc-text").textContent = `Lokasi: ${lat.toFixed(4)}, ${lon.toFixed(4)}`;
  document.getElementById("place").replaceChildren(el("p", "muted", "Memeriksa..."));
  try {
    const data = await getJSON(`/api/location?lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}`);
    state.last = data;
    applyMeta(data.meta);
    state.nearest = data.volcanoes;
    renderPlace(data);
    renderNearby(data.volcanoes);
    const v = data.volcanoes[0];
    if (v) map.fitBounds(L.latLngBounds([[v.lat, v.lon], [lat, lon]]).pad(0.3), fitOpts());
    maybeAlarm(data);
  } catch (e) {
    document.getElementById("place").replaceChildren(el("p", "error", e.message));
  }
}

map.on("click", (e) => setLocation(e.latlng.lat, e.latlng.lng));

// Panel melayang menutupi sisi kiri peta di layar lebar; geser area fokus ke kanan.
function fitOpts() {
  return window.innerWidth > 860 ? { paddingTopLeft: [400, 20], paddingBottomRight: [20, 20] } : {};
}

function locateMe() {
  if (!navigator.geolocation) return alert("Perangkat tidak mendukung lokasi.");
  navigator.geolocation.getCurrentPosition(
    (p) => setLocation(p.coords.latitude, p.coords.longitude),
    () => alert("Izin lokasi ditolak. Ketuk peta untuk memilih lokasi."),
    { enableHighAccuracy: true, timeout: 10000 }
  );
}
document.getElementById("btn-locate").addEventListener("click", locateMe);
document.getElementById("btn-hero-locate").addEventListener("click", () => {
  document.getElementById("peta").scrollIntoView();
  locateMe();
});

// Periksa ulang tiap 5 menit selama halaman terbuka (server memakai cache, tidak membebani API).
setInterval(() => { if (state.user) setLocation(state.user.lat, state.user.lon); }, 5 * 60 * 1000);

// ---------- darurat ----------
function needLocation() {
  if (state.user) return true;
  document.getElementById("sos-note").textContent = "Tentukan lokasimu dulu di peta (langkah 1).";
  document.getElementById("peta").scrollIntoView();
  return false;
}

function shareText() {
  const { lat, lon } = state.user;
  const krb = state.last && state.last.krb ? ` Saya di KRB ${state.last.krb.krb_level} Gunung ${state.last.krb.volcano_name}.` : "";
  return `DARURAT. Saya butuh bantuan.${krb} Lokasi saya: https://www.openstreetmap.org/?mlat=${lat.toFixed(5)}&mlon=${lon.toFixed(5)}#map=17/${lat.toFixed(5)}/${lon.toFixed(5)} (${lat.toFixed(5)}, ${lon.toFixed(5)})`;
}

document.getElementById("btn-share-wa").addEventListener("click", () => {
  if (!needLocation()) return;
  window.open("https://wa.me/?text=" + encodeURIComponent(shareText()), "_blank", "noopener");
});
document.getElementById("btn-share-sms").addEventListener("click", () => {
  if (!needLocation()) return;
  window.location.href = "sms:?body=" + encodeURIComponent(shareText());
});

// Titik tujuan 15 km lebih jauh di garis lurus gunung -> kamu. Ini arah umum, bukan jalur evakuasi resmi.
function awayPoint(user, v, extraKm) {
  const R = 6371, toR = Math.PI / 180, toD = 180 / Math.PI;
  const φ1 = v.lat * toR, φ2 = user.lat * toR, Δλ = (user.lon - v.lon) * toR;
  const brg = Math.atan2(Math.sin(Δλ) * Math.cos(φ2),
    Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ));
  const d = extraKm / R;
  const lat2 = Math.asin(Math.sin(φ2) * Math.cos(d) + Math.cos(φ2) * Math.sin(d) * Math.cos(brg));
  const lon2 = user.lon * toR + Math.atan2(Math.sin(brg) * Math.sin(d) * Math.cos(φ2),
    Math.cos(d) - Math.sin(φ2) * Math.sin(lat2));
  return { lat: lat2 * toD, lon: lon2 * toD };
}

document.getElementById("btn-away").addEventListener("click", () => {
  if (!needLocation()) return;
  const v = (state.last && state.last.krb && state.last.krb.volcano) || state.nearest[0];
  if (!v) return;
  const to = awayPoint(state.user, v, 15);
  const u = state.user;
  document.getElementById("sos-note").textContent =
    `Arah menjauh dari Gunung ${v.name} (perhitungan aplikasi, bukan jalur evakuasi resmi). Utamakan rambu jalur evakuasi dan arahan BPBD; hindari jalan yang menyeberangi sungai berhulu di gunung.`;
  window.open(`https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${u.lat.toFixed(5)}%2C${u.lon.toFixed(5)}%3B${to.lat.toFixed(5)}%2C${to.lon.toFixed(5)}`,
    "_blank", "noopener");
});

// ---------- panduan tempat aman ----------
(function renderSafe() {
  const tabs = document.getElementById("safe-tabs");
  const steps = document.getElementById("safe-steps");
  document.getElementById("safe-source").textContent = window.SAFE_PLACES_SOURCE;
  const select = (p, btn) => {
    tabs.querySelectorAll("button").forEach((b) => b.setAttribute("aria-selected", "false"));
    btn.setAttribute("aria-selected", "true");
    steps.replaceChildren(...p.steps.map((s) => el("li", null, s)));
  };
  window.SAFE_PLACES.forEach((p, i) => {
    const b = el("button", "tab", p.label);
    b.type = "button";
    b.setAttribute("role", "tab");
    b.addEventListener("click", () => select(p, b));
    tabs.append(b);
    if (i === 0) select(p, b);
  });
})();

// ---------- arti level ----------
(function renderLevels() {
  const wrap = document.getElementById("level-cards");
  for (const lv of window.LEVELS) {
    const c = el("article", "card l" + lv.level);
    c.append(el("h3", null, `Level ${["I", "II", "III", "IV"][lv.level - 1]} · ${lv.name}`));
    c.append(el("p", null, lv.meaning));
    const ul = el("ul");
    lv.actions.forEach((a) => ul.append(el("li", null, a)));
    c.append(ul);
    wrap.append(c);
  }
})();

// ---------- tas siaga ----------
(function renderBag() {
  const KEY = "lingkar-aman-bag";
  let done = [];
  try { done = JSON.parse(localStorage.getItem(KEY)) || []; } catch { done = []; }
  const ul = document.getElementById("bag");
  const update = () => {
    const pct = Math.round((done.length / window.BAG_ITEMS.length) * 100);
    document.getElementById("bag-bar").style.width = pct + "%";
    document.getElementById("bag-count").textContent =
      `${done.length} dari ${window.BAG_ITEMS.length} siap (${pct}%)`;
  };
  window.BAG_ITEMS.forEach((item, i) => {
    const li = el("li");
    const label = el("label");
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = done.includes(i);
    cb.addEventListener("change", () => {
      done = cb.checked ? [...done, i] : done.filter((x) => x !== i);
      localStorage.setItem(KEY, JSON.stringify(done));
      update();
    });
    label.append(cb, document.createTextNode(" " + item));
    li.append(label);
    ul.append(li);
  });
  update();
})();

loadAll();

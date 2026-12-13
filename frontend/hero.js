// Banner berganti foto. Semua foto berlisensi terbuka dari Wikimedia Commons (bukan foto resmi instansi).
(function () {
  const W = "https://upload.wikimedia.org/wikipedia/commons/thumb/";
  const SLIDES = [
    { src: "merapi.jpg", pos: "62% 40%",
      credit: "Gunung Merapi dari Merbabu. Foto: Dave Wiggers, Wikimedia Commons (CC0)" },
    { src: "https://upload.wikimedia.org/wikipedia/commons/0/08/Search_and_rescue_teams_team_in_Yalimo_Papua.jpg", pos: "60% 35%",
      credit: "Tim SAR gabungan di Yalimo, Papua. Foto: Basarnas, Wikimedia Commons (domain publik)" },
    { src: W + "3/3c/AW139_TNI_AU-Basarnas_HEXIA_2025_210825_%283%29.jpg/1920px-AW139_TNI_AU-Basarnas_HEXIA_2025_210825_%283%29.jpg", pos: "60% 50%",
      credit: "Helikopter AW139 Basarnas. Foto: Jauhsekali, Wikimedia Commons (CC BY-SA 4.0)" },
  ];
  const box = document.getElementById("slides");
  const credit = document.getElementById("hero-credit");
  if (!box) return;
  const layers = SLIDES.map((s, i) => {
    const d = document.createElement("div");
    d.className = "slide" + (i === 0 ? " on" : "");
    d.style.backgroundImage = `url("${s.src}")`;
    d.style.backgroundPosition = s.pos;
    if (s.size && window.innerWidth > 860) d.style.backgroundSize = s.size;
    box.appendChild(d);
    return d;
  });
  let cur = 0;
  credit.textContent = SLIDES[0].credit;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  setInterval(() => {
    if (document.hidden) return;
    layers[cur].classList.remove("on");
    cur = (cur + 1) % SLIDES.length;
    layers[cur].classList.add("on");
    credit.textContent = SLIDES[cur].credit;
  }, 6000);
})();

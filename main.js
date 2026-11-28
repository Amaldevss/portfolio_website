/* =========================================================
   Helpers
   ========================================================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isTouch = window.matchMedia("(hover: none)").matches;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const root = document.documentElement;

$("#year").textContent = new Date().getFullYear();

/* =========================================================
   Theme (dark / light) with circular reveal
   ========================================================= */
const themeBtn = $("#theme-toggle");
const themeMeta = $('meta[name="theme-color"]');
const getTheme = () => (root.dataset.theme === "light" ? "light" : "dark");

function syncThemeUI() {
  const t = getTheme();
  themeBtn.setAttribute("aria-label", t === "dark" ? "Switch to light theme" : "Switch to dark theme");
  if (themeMeta) themeMeta.setAttribute("content", t === "light" ? "#f3ede2" : "#14110e");
}
function applyTheme(next) {
  root.dataset.theme = next;
  try { localStorage.setItem("theme", next); } catch (e) { /* storage blocked */ }
  syncThemeUI();
  window.dispatchEvent(new Event("themechange"));
}
themeBtn.addEventListener("click", (e) => {
  const next = getTheme() === "dark" ? "light" : "dark";
  const r = themeBtn.getBoundingClientRect();
  const x = e.clientX || r.left + r.width / 2;
  const y = e.clientY || r.top + r.height / 2;
  if (!document.startViewTransition || reduceMotion) { applyTheme(next); return; }
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const vt = document.startViewTransition(() => applyTheme(next));
  vt.ready.then(() => {
    root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: 700, easing: "cubic-bezier(.2,.7,.2,1)", pseudoElement: "::view-transition-new(root)" }
    );
  }).catch(() => {});
});
syncThemeUI();

/* =========================================================
   Nav: mobile menu, scrolled state, active link, progress
   ========================================================= */
const burger = $("#burger");
const nav = $(".nav");
const setMenu = (open) => {
  document.body.classList.toggle("menu-open", open);
  burger.setAttribute("aria-expanded", String(open));
  burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
};
burger.addEventListener("click", () => setMenu(!document.body.classList.contains("menu-open")));
$$("#menu a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
window.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });
window.matchMedia("(min-width: 861px)").addEventListener("change", (m) => { if (m.matches) setMenu(false); });

const progressBar = $(".progress span");
const navLinks = $$("#menu a[href^='#']:not(.pill)");
const linkSections = navLinks.map((a) => $(a.getAttribute("href"))).filter(Boolean);
function onScroll() {
  const max = document.documentElement.scrollHeight - innerHeight;
  progressBar.style.transform = `scaleX(${max > 0 ? clamp01(scrollY / max) : 0})`;
  nav.classList.toggle("scrolled", scrollY > 40);
  const mid = scrollY + innerHeight * 0.4;
  let current = null;
  linkSections.forEach((s) => { if (s.offsetTop <= mid) current = s.id; });
  navLinks.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${current}`));
}
window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", onScroll);
onScroll();

/* =========================================================
   Hero headline: split into letters
   ========================================================= */
(function splitHeadline() {
  const h1 = $(".hero h1");
  let idx = 0;
  const walk = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        [...n.textContent].forEach((ch) => {
          if (ch === " " || ch === "\n" || ch === "\t") { if (ch === " ") frag.appendChild(document.createTextNode(" ")); return; }
          const s = document.createElement("span");
          s.className = "char"; s.textContent = ch; s.style.setProperty("--i", idx++); s.setAttribute("aria-hidden", "true");
          frag.appendChild(s);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) walk(n);
    });
  };
  walk(h1);
})();

/* =========================================================
   Reveal on scroll (starts once the loader is gone)
   ========================================================= */
const io = new IntersectionObserver(
  (entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    const el = e.target;
    el.classList.add("in");
    io.unobserve(el);
    // clear the stagger delay afterwards so hover/tilt transitions stay snappy
    setTimeout(() => { el.style.transitionDelay = ""; }, 1300);
  }),
  { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
);
function startReveals() {
  $$(".reveal").forEach((el, i) => {
    el.style.transitionDelay = `${(i % 4) * 70}ms`;
    io.observe(el);
  });
}

/* Count-up stats */
const countIO = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    const el = e.target;
    const end = parseFloat(el.dataset.count);
    const dec = parseInt(el.dataset.dec || "0", 10);
    if (reduceMotion) { el.textContent = end.toFixed(dec); countIO.unobserve(el); return; }
    const t0 = performance.now(), dur = 1600;
    const tick = (t) => {
      const p = clamp01((t - t0) / dur);
      el.textContent = (end * (1 - Math.pow(1 - p, 3))).toFixed(dec);
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    countIO.unobserve(el);
  });
}, { threshold: 0.6 });
$$("[data-count]").forEach((el) => countIO.observe(el));

/* =========================================================
   Pointer effects: card tilt + spotlight, cursor, magnetic, ripple
   ========================================================= */
if (!isTouch && !reduceMotion) {
  $$(".tilt").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty("--sx", `${(x + 0.5) * 100}%`);
      card.style.setProperty("--sy", `${(y + 0.5) * 100}%`);
      card.style.transform = `rotateY(${x * 7}deg) rotateX(${-y * 7}deg) translateZ(0)`;
    });
    card.addEventListener("pointerleave", () => (card.style.transform = ""));
  });

  $$(".btn, .pill, .icon-btn").forEach((el) => {
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const x = e.clientX - (r.left + r.width / 2);
      const y = e.clientY - (r.top + r.height / 2);
      el.style.transform = `translate(${x * 0.18}px, ${y * 0.28}px)`;
    });
    el.addEventListener("pointerleave", () => (el.style.transform = ""));
  });
}
$$(".btn").forEach((b) => b.addEventListener("pointerdown", (e) => {
  if (reduceMotion) return;
  const r = b.getBoundingClientRect();
  const size = Math.max(r.width, r.height) * 2;
  const s = document.createElement("span");
  s.className = "ripple";
  s.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
  b.appendChild(s);
  setTimeout(() => s.remove(), 700);
}));

const cursor = $(".cursor");
if (!isTouch) {
  window.addEventListener("pointermove", (e) => {
    cursor.classList.add("on");
    cursor.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
  });
  $$("a, button, .card, .id-card, .tabs button").forEach((el) => {
    el.addEventListener("pointerenter", () => cursor.classList.add("hover"));
    el.addEventListener("pointerleave", () => cursor.classList.remove("hover"));
  });
}

/* =========================================================
   Hero: rotating role line
   ========================================================= */
async function roleLoop() {
  const el = $("#role-text");
  const roles = ["Agentic AI builder", "Full-stack developer", "Machine-learning engineer", "Interface tinkerer"];
  if (reduceMotion) { el.textContent = roles[0]; return; }
  let i = 0;
  while (true) {
    const w = roles[i++ % roles.length];
    for (let c = 1; c <= w.length; c++) { el.textContent = w.slice(0, c); await sleep(55); }
    await sleep(1600);
    for (let c = w.length - 1; c >= 0; c--) { el.textContent = w.slice(0, c); await sleep(26); }
    await sleep(280);
  }
}

/* =========================================================
   Hero: animated code editor
   ========================================================= */
const FILES = [
  {
    lang: "Python",
    html: `<span class="c"># amaldev.py</span>
<span class="k">class</span> <span class="t">Engineer</span>:
    <span class="p">name</span>  = <span class="s">"Amaldev S S"</span>
    <span class="p">focus</span> = [<span class="s">"AI agents"</span>, <span class="s">"Full-stack"</span>]
    <span class="p">gate</span>  = <span class="n">2026</span>  <span class="c"># qualified ✓</span>

    <span class="k">def</span> <span class="f">build</span>(self, idea):
        plan  = self.<span class="f">think</span>(idea)
        model = self.<span class="f">train</span>(plan)
        <span class="k">return</span> self.<span class="f">ship</span>(model)

me = <span class="t">Engineer</span>()
me.<span class="f">build</span>(<span class="s">"something good"</span>)`,
  },
  {
    lang: "TypeScript",
    html: `<span class="c">// stack.ts</span>
<span class="k">export const</span> <span class="p">stack</span> = {
  <span class="p">lang</span>: [<span class="s">"Python"</span>, <span class="s">"Java"</span>, <span class="s">"C++"</span>, <span class="s">"JS"</span>],
  <span class="p">web</span>:  [<span class="s">"React"</span>, <span class="s">"Node"</span>, <span class="s">"FastAPI"</span>],
  <span class="p">ai</span>:   [<span class="s">"TensorFlow"</span>, <span class="s">"RAG"</span>, <span class="s">"NLP"</span>],
  <span class="p">data</span>: [<span class="s">"PostgreSQL"</span>, <span class="s">"MongoDB"</span>],
};

<span class="k">export const</span> <span class="p">shipping</span> = <span class="n">true</span>;`,
  },
  {
    lang: "Shell",
    html: `<span class="ok">$</span> git log --oneline -3
<span class="n">a91f3c2</span> feat: IndusShare agents
<span class="n">5be07d1</span> feat: Hireza ranking
<span class="n">c40e9aa</span> feat: WasteX AI · 93%
<span class="ok">$</span> npm run portfolio
<span class="ok">✔</span> compiled in 0.9s
<span class="ok">✔</span> ready — <span class="dim">say hello ↓</span>`,
  },
];

const codeEl = $("#code");
const gutterEl = $("#gutter");
const lnEl = $("#ed-ln");
const langEl = $("#ed-lang");
const tabBtns = $$(".tabs button");
let editorVisible = true;
let runId = 0;

function paintCode(html, typed) {
  codeEl.innerHTML = html + (typed ? '<span class="caret"></span>' : "");
  const lines = (codeEl.textContent.match(/\n/g) || []).length + 1;
  gutterEl.textContent = Array.from({ length: lines }, (_, i) => i + 1).join("\n");
  lnEl.textContent = lines;
}

async function typeFile(i, instant) {
  const my = ++runId;
  tabBtns.forEach((b, k) => { b.classList.toggle("on", k === i); b.setAttribute("aria-selected", k === i); });
  langEl.textContent = FILES[i].lang;
  const html = FILES[i].html;
  if (instant) { paintCode(html, false); return; }

  let pos = 0, out = "";
  while (pos < html.length) {
    if (my !== runId) return;               // superseded by another tab click
    if (!editorVisible || document.hidden) { await sleep(300); continue; }
    // copy whole tags / entities, then 1–2 visible chars (a run of spaces counts as one)
    while (html[pos] === "<") { const end = html.indexOf(">", pos); out += html.slice(pos, end + 1); pos = end + 1; }
    if (pos >= html.length) break;
    let take = 1;
    if (html[pos] === " ") { while (html[pos + take] === " ") take++; }
    else if (html[pos + 1] && html[pos + 1] !== "<" && html[pos + 1] !== "\n" && html[pos] !== "\n") take = 2;
    out += html.slice(pos, pos + take);
    pos += take;
    paintCode(out, true);
    await sleep(html[pos - 1] === "\n" ? 140 : 17 + Math.random() * 20);
  }
  if (my !== runId) return;
  paintCode(html, true);
  await sleep(3800);
  if (my === runId) typeFile((i + 1) % FILES.length);
}

tabBtns.forEach((b, i) => b.addEventListener("click", () => typeFile(i, reduceMotion)));
new IntersectionObserver((e) => { editorVisible = e[0].isIntersecting; }).observe($("#editor"));
// Placeholder so the window is never empty before the animation starts
paintCode(FILES[0].html, false);

/* =========================================================
   ID card: holographic tilt + flip
   ========================================================= */
// Barcodes (decorative, seeded so they look stable)
$$(".barcode").forEach((el) => {
  let h = 2166136261;
  for (const c of el.dataset.seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const rnd = () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)), ((h >>> 0) % 1000) / 1000);
  let x = 0, bars = "";
  while (x < 118) {
    const w = 0.8 + Math.floor(rnd() * 3) * 0.7;
    bars += `<rect x="${x.toFixed(2)}" y="0" width="${w.toFixed(2)}" height="20" fill="currentColor"/>`;
    x += w + 0.7 + Math.floor(rnd() * 3) * 0.7;
  }
  el.innerHTML = `<svg viewBox="0 0 120 20" preserveAspectRatio="none" aria-hidden="true">${bars}</svg>`;
});

const card = $("#idCard");
const stage = $(".id-stage");
let hovering = false, cardVisible = false;
const tilt = { rx: 0, ry: 0, mx: 50, my: 50, trx: 0, try: 0, tmx: 50, tmy: 50 };

function setFlip(on) {
  card.classList.toggle("flipped", on);
  card.setAttribute("aria-pressed", String(on));
}
card.addEventListener("click", () => setFlip(!card.classList.contains("flipped")));
card.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setFlip(!card.classList.contains("flipped")); }
});
$("#flip-btn").addEventListener("click", () => setFlip(!card.classList.contains("flipped")));

function aimAt(e) {
  const r = card.getBoundingClientRect();
  const nx = clamp01((e.clientX - r.left) / r.width);
  const ny = clamp01((e.clientY - r.top) / r.height);
  tilt.try = (nx - 0.5) * 28;       // rotateY
  tilt.trx = -(ny - 0.5) * 24;      // rotateX
  tilt.tmx = nx * 100;
  tilt.tmy = ny * 100;
}
card.addEventListener("pointerenter", () => (hovering = true));
card.addEventListener("pointermove", (e) => { hovering = true; aimAt(e); });
["pointerleave", "pointercancel"].forEach((ev) => card.addEventListener(ev, () => (hovering = false)));

new IntersectionObserver((e) => {
  cardVisible = e[0].isIntersecting;
  if (cardVisible && !reduceMotion) requestAnimationFrame(cardLoop);
}, { threshold: 0.1 }).observe(stage);

// Optional: tilt with the phone (only where permission is not required, or after a tap grants it)
let gyroOn = false;
function onOrient(e) {
  if (hovering || e.gamma == null) return;
  gyroOn = true;
  tilt.try = Math.max(-1, Math.min(1, e.gamma / 30)) * 18;
  tilt.trx = Math.max(-1, Math.min(1, ((e.beta || 0) - 45) / 30)) * -14;
  tilt.tmx = 50 + (tilt.try / 18) * 45;
  tilt.tmy = 50 + (tilt.trx / -14) * 45;
}
if (isTouch && "DeviceOrientationEvent" in window && !reduceMotion) {
  if (typeof DeviceOrientationEvent.requestPermission === "function") {
    card.addEventListener("click", () => {
      if (gyroOn) return;
      DeviceOrientationEvent.requestPermission().then((s) => { if (s === "granted") window.addEventListener("deviceorientation", onOrient); }).catch(() => {});
    }, { once: true });
  } else window.addEventListener("deviceorientation", onOrient);
}

function cardLoop(now) {
  if (!cardVisible) return;
  const t = now / 1000;
  if (!hovering && !gyroOn) {          // idle: gentle autonomous sway so the hologram always shimmers
    tilt.try = Math.sin(t * 0.8) * 12;
    tilt.trx = Math.cos(t * 0.6) * 7;
    tilt.tmx = 50 + Math.sin(t * 0.8) * 42;
    tilt.tmy = 50 + Math.cos(t * 0.6) * 38;
  }
  const k = hovering ? 0.14 : 0.06;
  tilt.rx = lerp(tilt.rx, tilt.trx, k);
  tilt.ry = lerp(tilt.ry, tilt.try, k);
  tilt.mx = lerp(tilt.mx, tilt.tmx, k);
  tilt.my = lerp(tilt.my, tilt.tmy, k);
  card.style.setProperty("--rx", `${tilt.rx.toFixed(2)}deg`);
  card.style.setProperty("--ry", `${tilt.ry.toFixed(2)}deg`);
  card.style.setProperty("--mx", tilt.mx.toFixed(1));
  card.style.setProperty("--my", tilt.my.toFixed(1));
  requestAnimationFrame(cardLoop);
}

/* =========================================================
   Contact: copy email + mail form
   ========================================================= */
const EMAIL = "amaldevss05@gmail.com";
const copyBtn = $("#copy-mail");
copyBtn.addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(EMAIL); }
  catch (e) {
    const ta = document.createElement("textarea");
    ta.value = EMAIL; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (_) { /* ignore */ }
    ta.remove();
  }
  copyBtn.textContent = "Copied ✓";
  copyBtn.classList.add("done");
  setTimeout(() => { copyBtn.textContent = "Copy"; copyBtn.classList.remove("done"); }, 1800);
});

const form = $("#contact-form");
const statusEl = $("#form-status");
const sendBtn = $(".send", form);
const sendLbl = $(".lbl", sendBtn);
const FORM_ENDPOINT = `https://formsubmit.co/ajax/${EMAIL}`;

const say = (msg, cls = "") => { statusEl.className = `form-status ${cls}`; statusEl.innerHTML = msg; };
const val = (n) => form.elements[n].value.trim();
function mailtoHref() {
  const body = `${val("message")}\n\n— ${val("name")}${val("email") ? ` (${val("email")})` : ""}`;
  return `mailto:${EMAIL}?subject=${encodeURIComponent(`Portfolio message from ${val("name") || "a visitor"}`)}&body=${encodeURIComponent(body)}`;
}
function validate() {
  const checks = { name: val("name").length >= 2, email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val("email")), message: val("message").length >= 10 };
  let ok = true;
  Object.entries(checks).forEach(([n, pass]) => {
    form.elements[n].closest(".field").classList.toggle("invalid", !pass);
    if (!pass) ok = false;
  });
  return ok;
}
$$(".field input, .field textarea", form).forEach((f) => f.addEventListener("input", () => f.closest(".field").classList.remove("invalid")));

$("#mailto-btn").addEventListener("click", () => {
  if (!val("message")) { say("Write a short message first, then open it in your mail app.", "err"); form.elements.message.focus(); return; }
  window.location.href = mailtoHref();
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (form.elements._honey.value) return;               // bot
  if (!validate()) { say("Please fill in your name, a valid email and a message (10+ characters).", "err"); return; }
  sendBtn.classList.add("loading");
  sendLbl.textContent = "Sending…";
  say("");
  try {
    const res = await fetch(FORM_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        name: val("name"), email: val("email"), message: val("message"),
        _subject: `Portfolio message from ${val("name")}`, _replyto: val("email"), _template: "table", _captcha: "false",
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !(data.success === true || data.success === "true")) throw new Error(data.message || "send failed");
    sendBtn.classList.remove("loading");
    sendBtn.classList.add("sent");
    sendLbl.textContent = "Sent!";
    say("Thanks — your message is on its way. I'll reply soon.", "ok");
    form.reset();
    setTimeout(() => { sendBtn.classList.remove("sent"); sendLbl.textContent = "Send message"; }, 4000);
  } catch (err) {
    sendBtn.classList.remove("loading");
    sendLbl.textContent = "Send message";
    say(`Couldn't send from the browser. <a href="${mailtoHref()}">Open it in your mail app instead →</a>`, "err");
  }
});

/* =========================================================
   Loader + page start
   ========================================================= */
let started = false;
function startPage() {
  if (started) return;
  started = true;
  setTimeout(() => {
    $("#loader").classList.add("done");
    document.body.classList.add("ready");
    startReveals();
    roleLoop();
    typeFile(0, reduceMotion);
  }, 450);
}
setTimeout(startPage, 3500); // never wait on a slow CDN

/* =========================================================
   Three.js background (optional — site works without it)
   ========================================================= */
async function initScene() {
  const THREE = await import("three");
  const canvas = $("#bg");
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch (err) {
    canvas.style.display = "none";
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const THEME = {
    dark:  { fog: 0x14110e, ambient: 0.55, dust: 0xb8985f, dustOp: 0.55, ring: 0xefe8dc, ringOp: 0.22 },
    light: { fog: 0xf3ede2, ambient: 0.95, dust: 0x7a5f28, dustOp: 0.5,  ring: 0x1d1914, ringOp: 0.28 },
  };

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(THEME.dark.fog, 0.045);
  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0, 9);

  const ambient = new THREE.AmbientLight(0xf1e3d0, 0.55);
  scene.add(ambient);
  const key = new THREE.DirectionalLight(0xffd7a8, 2.2);
  key.position.set(4, 5, 6);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x8ea3ad, 0.9);
  fill.position.set(-6, -2, 3);
  scene.add(fill);

  const geo = new THREE.IcosahedronGeometry(1.7, 4);
  const base = geo.attributes.position.array.slice();
  const mat = new THREE.MeshStandardMaterial({ color: 0xc4623f, roughness: 0.62, metalness: 0.08, flatShading: true });
  const blob = new THREE.Mesh(geo, mat);
  scene.add(blob);

  const ringGroup = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xefe8dc, transparent: true, opacity: 0.22 });
  [2.6, 3.2, 3.9].forEach((r, i) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.006, 8, 160), ringMat);
    ring.rotation.set(Math.PI / 2 + i * 0.5, i * 0.7, 0);
    ringGroup.add(ring);
  });
  blob.add(ringGroup);

  const N = 700;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 26;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 18;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 18 - 2;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const dustMat = new THREE.PointsMaterial({ color: 0xb8985f, size: 0.035, transparent: true, opacity: 0.55, depthWrite: false });
  const dust = new THREE.Points(dustGeo, dustMat);
  scene.add(dust);

  const applyTheme3D = () => {
    const t = THEME[getTheme()];
    scene.fog.color.set(t.fog);
    ambient.intensity = t.ambient;
    dustMat.color.set(t.dust); dustMat.opacity = t.dustOp;
    ringMat.color.set(t.ring); ringMat.opacity = t.ringOp;
  };
  window.addEventListener("themechange", () => { applyTheme3D(); if (reduceMotion) animate(); });
  applyTheme3D();

  // one keyframe per [data-scene] section: hero, about, id card, experience, work, skills, contact
  const palette = [0xc4623f, 0xb8985f, 0x6f86b8, 0x8a9a7b, 0xa8553a, 0x7f8f9a, 0xc4623f].map((c) => new THREE.Color(c));
  const keyframes = [
    { x: 2.6, y: 0.1, z: 0, s: 1.0 },
    { x: -3.0, y: 0.0, z: -1, s: 0.8 },
    { x: -2.9, y: 0.2, z: -3, s: 0.9 },
    { x: 3.2, y: -0.2, z: -2, s: 0.7 },
    { x: -3.4, y: 0.2, z: -3, s: 0.65 },
    { x: 3.2, y: 0.0, z: -2, s: 0.75 },
    { x: 0.0, y: 0.6, z: -3.5, s: 1.15 },
  ];
  const sections = $$("[data-scene]");

  const state = { p: 0, mx: 0, my: 0, smx: 0, smy: 0, targetP: 0 };
  window.addEventListener("pointermove", (e) => {
    state.mx = (e.clientX / window.innerWidth - 0.5) * 2;
    state.my = (e.clientY / window.innerHeight - 0.5) * 2;
  });

  const updateTarget = () => {
    const mid = window.scrollY + window.innerHeight * 0.5;
    let i = 0;
    for (let k = 0; k < sections.length; k++) if (sections[k].offsetTop <= mid) i = k;
    const top = sections[i].offsetTop;
    const next = sections[i + 1] ? sections[i + 1].offsetTop : top + sections[i].offsetHeight;
    state.targetP = i + clamp01((mid - top) / (next - top));
  };
  window.addEventListener("scroll", updateTarget, { passive: true });
  updateTarget();

  const isNarrow = () => window.innerWidth < 860;
  const tmpColor = new THREE.Color();
  const clock = new THREE.Clock();

  function animate() {
    const t = clock.getElapsedTime();
    state.p = lerp(state.p, state.targetP, 0.06);
    state.smx = lerp(state.smx, state.mx, 0.05);
    state.smy = lerp(state.smy, state.my, 0.05);

    const i = Math.min(Math.floor(state.p), keyframes.length - 1);
    const j = Math.min(i + 1, keyframes.length - 1);
    const f = state.p - i;
    const e = f * f * (3 - 2 * f);
    const a = keyframes[i], b = keyframes[j];

    const narrow = isNarrow();
    blob.position.set(lerp(a.x, b.x, e) * (narrow ? 0 : 1), lerp(a.y, b.y, e) + (narrow ? 1.6 : 0), lerp(a.z, b.z, e));
    blob.scale.setScalar(lerp(a.s, b.s, e) * (narrow ? 0.7 : 1));
    blob.rotation.y = t * 0.12 + state.p * 0.9;
    blob.rotation.x = Math.sin(t * 0.2) * 0.2 + state.p * 0.25;
    ringGroup.rotation.z = t * 0.08;

    tmpColor.copy(palette[i]).lerp(palette[j], e);
    mat.color.lerp(tmpColor, 0.08);

    if (!reduceMotion) {
      const arr = geo.attributes.position.array;
      for (let v = 0; v < arr.length; v += 3) {
        const x = base[v], y = base[v + 1], z = base[v + 2];
        const n = Math.sin(x * 1.3 + t * 0.55) * 0.5 + Math.sin(y * 1.7 - t * 0.45) * 0.35 + Math.sin(z * 1.1 + t * 0.35) * 0.35;
        const k = 1 + n * 0.11;
        arr[v] = x * k; arr[v + 1] = y * k; arr[v + 2] = z * k;
      }
      geo.attributes.position.needsUpdate = true;
    }

    dust.rotation.y = t * 0.012 + state.p * 0.15;
    dust.position.y = state.p * 0.35;
    camera.position.x = lerp(camera.position.x, state.smx * 0.5, 0.05);
    camera.position.y = lerp(camera.position.y, -state.smy * 0.35, 0.05);
    camera.lookAt(0, 0, 0);

    renderer.render(scene, camera);
    if (!reduceMotion && !document.hidden) requestAnimationFrame(animate);
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !reduceMotion) requestAnimationFrame(animate); });

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    updateTarget();
    if (reduceMotion) animate();
  });

  animate();
}

initScene().catch((err) => {
  console.warn("3D background unavailable:", err);
  const c = $("#bg"); if (c) c.style.display = "none";
}).finally(startPage);

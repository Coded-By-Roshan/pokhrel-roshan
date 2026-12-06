/* =========================================================
   Portfolio script — vanilla JS, no libraries.
   1. 3D particle scene (canvas, manual perspective projection)
      that morphs shape as you scroll through sections
   2. 3D tilt cards
   3. Scroll reveal, counters, typing effect, nav, form
   ========================================================= */

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- 1. 3D particle scene ---------- */
(() => {
  const canvas = document.getElementById("scene");
  const ctx = canvas.getContext("2d");
  const COUNT = window.innerWidth < 700 ? 900 : 1600;
  let w, h, dpr;

  // Shape generators: each returns COUNT points {x,y,z} in roughly [-1,1]
  const shapes = {
    sphere() {
      const pts = [];
      const golden = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < COUNT; i++) {
        const y = 1 - (i / (COUNT - 1)) * 2;
        const r = Math.sqrt(1 - y * y);
        const t = golden * i;
        pts.push({ x: Math.cos(t) * r, y, z: Math.sin(t) * r });
      }
      return pts;
    },
    torus() {
      const pts = [];
      for (let i = 0; i < COUNT; i++) {
        const u = (i / COUNT) * Math.PI * 2 * 40;
        const v = (i / COUNT) * Math.PI * 2;
        const R = 0.75, r = 0.3;
        pts.push({
          x: (R + r * Math.cos(u)) * Math.cos(v),
          y: r * Math.sin(u),
          z: (R + r * Math.cos(u)) * Math.sin(v),
        });
      }
      return pts;
    },
    helix() {
      const pts = [];
      for (let i = 0; i < COUNT; i++) {
        const t = i / COUNT;
        const strand = i % 2 ? Math.PI : 0;
        const a = t * Math.PI * 10 + strand;
        pts.push({ x: Math.cos(a) * 0.45, y: (t - 0.5) * 2.2, z: Math.sin(a) * 0.45 });
      }
      return pts;
    },
    cube() {
      const pts = [];
      for (let i = 0; i < COUNT; i++) {
        const p = [Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1];
        const axis = i % 3;
        p[axis] = Math.sign(p[axis]) || 1; // push to a face
        pts.push({ x: p[0] * 0.7, y: p[1] * 0.7, z: p[2] * 0.7 });
      }
      return pts;
    },
    wave() {
      const pts = [];
      const side = Math.ceil(Math.sqrt(COUNT));
      for (let i = 0; i < COUNT; i++) {
        const gx = (i % side) / side - 0.5;
        const gz = Math.floor(i / side) / side - 0.5;
        pts.push({ x: gx * 2.6, y: 0, z: gz * 2.6, wave: true });
      }
      return pts;
    },
  };

  // Map each section to a shape
  const sectionShapes = { home: "sphere", about: "torus", skills: "cube", projects: "helix", experience: "torus", contact: "wave" };
  const targets = Object.fromEntries(Object.keys(shapes).map((k) => [k, shapes[k]()]));
  const particles = targets.sphere.map((p) => ({ ...p }));
  let current = "sphere";

  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  let rotY = 0;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.width = innerWidth * dpr;
    h = canvas.height = innerHeight * dpr;
  }
  resize();
  addEventListener("resize", resize);
  const avatar = document.querySelector(".avatar");
  const anchor = { x: w * 0.68, y: h * 0.5, s: Math.min(w, h) * 0.34 };
  addEventListener("mousemove", (e) => {
    mouse.tx = (e.clientX / innerWidth - 0.5) * 2;
    mouse.ty = (e.clientY / innerHeight - 0.5) * 2;
  });

  // Switch shape when a section enters the viewport
  const io = new IntersectionObserver(
    (entries) => entries.forEach((en) => {
      if (en.isIntersecting) current = sectionShapes[en.target.id] || "sphere";
    }),
    { threshold: 0.45 }
  );
  document.querySelectorAll("section[id]").forEach((s) => io.observe(s));

  function frame(time) {
    const t = time * 0.001;
    ctx.clearRect(0, 0, w, h);

    mouse.x += (mouse.tx - mouse.x) * 0.05;
    mouse.y += (mouse.ty - mouse.y) * 0.05;
    rotY += reduceMotion ? 0 : 0.0025;

    const ay = rotY + mouse.x * 0.6;
    const ax = 0.35 + mouse.y * 0.35;
    const cosY = Math.cos(ay), sinY = Math.sin(ay);
    const cosX = Math.cos(ax), sinX = Math.sin(ax);

    // In the hero, the sphere wraps around the photo; elsewhere it sits right of centre
    let ax0 = w * (innerWidth > 860 ? 0.68 : 0.5), ay0 = h * 0.5;
    let sc0 = Math.min(w, h) * 0.34;
    if (current === "sphere" && avatar) {
      const r = avatar.getBoundingClientRect();
      if (r.bottom > 0) {
        ax0 = (r.left + r.width / 2) * dpr;
        ay0 = (r.top + r.height / 2) * dpr;
        sc0 = r.width * 0.85 * dpr;
      }
    }
    anchor.x += (ax0 - anchor.x) * 0.06;
    anchor.y += (ay0 - anchor.y) * 0.06;
    anchor.s += (sc0 - anchor.s) * 0.06;
    const scale = anchor.s, cx = anchor.x, cy = anchor.y;
    const fov = 2.6;
    const target = targets[current];

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const tp = target[i];
      const ty = tp.wave ? Math.sin(tp.x * 3 + t * 1.5) * Math.cos(tp.z * 3 + t) * 0.18 : tp.y;
      // ease toward target shape
      p.x += (tp.x - p.x) * 0.04;
      p.y += (ty - p.y) * 0.04;
      p.z += (tp.z - p.z) * 0.04;

      // rotate around Y then X
      let x = p.x * cosY - p.z * sinY;
      let z = p.x * sinY + p.z * cosY;
      let y = p.y * cosX - z * sinX;
      z = p.y * sinX + z * cosX;

      // perspective projection
      const persp = fov / (fov + z);
      const sx = cx + x * scale * persp;
      const sy = cy + y * scale * persp;
      const depth = (1 - z) / 2; // 0 (far) .. 1 (near)

      const size = Math.max(0.4, 1.6 * persp * dpr);
      const hue = 255 - depth * 70; // violet (far) → cyan (near)
      ctx.fillStyle = `hsla(${hue}, 90%, ${55 + depth * 15}%, ${0.25 + depth * 0.75})`;
      ctx.fillRect(sx, sy, size, size);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

/* ---------- 2. 3D tilt effect ---------- */
document.querySelectorAll(".tilt").forEach((el) => {
  if (reduceMotion || matchMedia("(hover: none)").matches) return;
  const max = 12;
  el.addEventListener("mousemove", (e) => {
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    el.style.transform = `perspective(900px) rotateY(${(px - 0.5) * max}deg) rotateX(${(0.5 - py) * max}deg) translateZ(10px)`;
    el.style.setProperty("--gx", `${px * 100}%`);
    el.style.setProperty("--gy", `${py * 100}%`);
  });
  el.addEventListener("mouseleave", () => (el.style.transform = ""));
});

/* ---------- 3. Scroll reveal + counters ---------- */
const revealObserver = new IntersectionObserver(
  (entries) => entries.forEach((en) => {
    if (!en.isIntersecting) return;
    en.target.classList.add("visible");
    en.target.querySelectorAll("[data-count]").forEach(countUp);
    revealObserver.unobserve(en.target);
  }),
  { threshold: 0.15 }
);
document.querySelectorAll(".reveal").forEach((el, i) => {
  el.style.transitionDelay = `${(i % 4) * 0.08}s`;
  revealObserver.observe(el);
});

function countUp(el) {
  const end = +el.dataset.count;
  const start = performance.now();
  const dur = 1500;
  (function tick(now) {
    const p = Math.min((now - start) / dur, 1);
    el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(tick);
  })(start);
}

/* ---------- Typing effect ---------- */
(() => {
  const el = document.querySelector(".typed");
  const words = el.dataset.words.split(",");
  let wi = 0, ci = 0, deleting = false;
  (function type() {
    const word = words[wi];
    el.textContent = word.slice(0, ci);
    if (!deleting && ci < word.length) ci++;
    else if (deleting && ci > 0) ci--;
    else if (!deleting) { deleting = true; return setTimeout(type, 1600); }
    else { deleting = false; wi = (wi + 1) % words.length; }
    setTimeout(type, deleting ? 45 : 90);
  })();
})();

/* ---------- Nav: scroll state, mobile menu ---------- */
const nav = document.querySelector(".nav");
const menuBtn = document.querySelector(".menu-btn");
const links = document.querySelector(".nav-links");
addEventListener("scroll", () => nav.classList.toggle("scrolled", scrollY > 30), { passive: true });
menuBtn.addEventListener("click", () => {
  const open = links.classList.toggle("open");
  menuBtn.setAttribute("aria-expanded", open);
});
links.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => {
  links.classList.remove("open");
  menuBtn.setAttribute("aria-expanded", false);
}));

/* ---------- Cursor glow ---------- */
const glow = document.querySelector(".cursor-glow");
addEventListener("mousemove", (e) => {
  glow.style.left = e.clientX + "px";
  glow.style.top = e.clientY + "px";
});

/* ---------- Contact form ----------
   Static sites can't send email by themselves. Hook this up to a
   free service like Formspree: set FORM_ENDPOINT to your form URL. */
const FORM_ENDPOINT = ""; // e.g. "https://formspree.io/f/xxxxxxx"
document.getElementById("contact-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const status = e.target.querySelector(".form-status");
  const data = {
    name: e.target.name.value,
    email: e.target.email.value,
    message: e.target.message.value,
  };
  if (!FORM_ENDPOINT) {
    status.textContent = "Thanks! (Connect FORM_ENDPOINT in script.js to receive messages.)";
    e.target.reset();
    return;
  }
  status.textContent = "Sending…";
  try {
    const res = await fetch(FORM_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(data),
    });
    status.textContent = res.ok ? "Message sent. I'll get back to you soon!" : "Something went wrong. Please email me directly.";
    if (res.ok) e.target.reset();
  } catch {
    status.textContent = "Network error. Please email me directly.";
  }
});

document.getElementById("year").textContent = new Date().getFullYear();

/* =========================================================
   Simple Circuits Inc. — Interactions
   ========================================================= */

(() => {
  'use strict';

  /* ---------- Sticky nav state ---------- */
  const nav = document.getElementById('nav');
  const onScroll = () => {
    if (window.scrollY > 8) nav.classList.add('is-stuck');
    else nav.classList.remove('is-stuck');
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Mobile menu toggle ---------- */
  const toggle = document.querySelector('.nav__toggle');
  const menu   = document.getElementById('mobile-menu');

  const closeMenu = () => {
    toggle.setAttribute('aria-expanded', 'false');
    menu.classList.remove('is-open');
    menu.hidden = true;
  };
  const openMenu = () => {
    toggle.setAttribute('aria-expanded', 'true');
    menu.hidden = false;
    requestAnimationFrame(() => menu.classList.add('is-open'));
  };

  toggle.addEventListener('click', () => {
    const expanded = toggle.getAttribute('aria-expanded') === 'true';
    expanded ? closeMenu() : openMenu();
  });

  menu.querySelectorAll('a').forEach(a => a.addEventListener('click', closeMenu));

  /* ---------- Reveal on scroll ---------- */
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    revealEls.forEach(el => io.observe(el));
  } else {
    revealEls.forEach(el => el.classList.add('is-visible'));
  }

  /* ---------- Service-card cursor glow ---------- */
  const cards = document.querySelectorAll('.service-card');
  cards.forEach(card => {
    card.addEventListener('pointermove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width)  * 100;
      const y = ((e.clientY - rect.top)  / rect.height) * 100;
      card.style.setProperty('--mx', `${x}%`);
      card.style.setProperty('--my', `${y}%`);
    });
    card.addEventListener('pointerleave', () => {
      card.style.removeProperty('--mx');
      card.style.removeProperty('--my');
    });
  });

  /* ---------- Smooth-scroll offset for sticky nav ---------- */
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', (e) => {
      const id = link.getAttribute('href');
      if (id.length < 2) return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      const navHeight = nav.offsetHeight;
      const top = target.getBoundingClientRect().top + window.scrollY - navHeight - 12;
      window.scrollTo({ top, behavior: 'smooth' });
    });
  });

  /* ---------- Form handling (no backend — graceful fake submit) ---------- */
  const form = document.getElementById('quote-form');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const btn = form.querySelector('button[type="submit"]');
      const original = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<span>Sending…</span>';

      setTimeout(() => {
        btn.innerHTML = '<span>Sent — we\'ll be in touch ✓</span>';
        form.reset();
        setTimeout(() => {
          btn.disabled = false;
          btn.innerHTML = original;
        }, 2400);
      }, 700);
    });
  }

  /* ---------- Year stamp ---------- */
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  /* =========================================================
     Page-wide circuit-graph animation
     - Two layered canvases fixed to viewport, behind all content
     - Orthogonal-ish edges over a jittered grid of nodes
     - Pulses travel along edges via random walk (chained pathing)
     - Nodes blink subtly, respects reduced-motion + tab visibility
     ========================================================= */
  const initHeroCircuit = () => {
    const deep = document.getElementById('bg-canvas-deep');
    const near = document.getElementById('bg-canvas-near');
    if (!deep || !near) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const dCtx = deep.getContext('2d');
    const nCtx = near.getContext('2d');
    const host = deep.parentElement; // .hero__bg

    let W = 0, H = 0;
    let nodes = [];
    let edges = [];
    let adjacency = new Map();
    let pulses = [];
    const GRID = 72;

    const resize = () => {
      const rect = host.getBoundingClientRect();
      W = Math.max(320, rect.width);
      H = Math.max(320, rect.height);
      [deep, near].forEach((c, i) => {
        c.width  = Math.floor(W * dpr);
        c.height = Math.floor(H * dpr);
        c.style.width  = W + 'px';
        c.style.height = H + 'px';
        const ctx = i === 0 ? dCtx : nCtx;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      });
      buildGraph();
      drawDeep();
    };

    const buildGraph = () => {
      nodes = [];
      edges = [];
      adjacency = new Map();
      const cols = Math.ceil(W / GRID) + 2;
      const rows = Math.ceil(H / GRID) + 2;
      const offX = -GRID;
      const offY = -GRID;
      const grid = [];

      for (let r = 0; r < rows; r++) {
        grid[r] = [];
        for (let c = 0; c < cols; c++) {
          const alive = Math.random() < 0.78;
          const node = alive ? {
            x: offX + c * GRID + (Math.random() - 0.5) * 16,
            y: offY + r * GRID + (Math.random() - 0.5) * 16,
            blinkPhase: Math.random() * Math.PI * 2,
            blinkSpeed: 0.4 + Math.random() * 0.9,
          } : null;
          grid[r][c] = node;
          if (node) {
            nodes.push(node);
            adjacency.set(node, []);
          }
        }
      }
      // orthogonal edges only — circuit-trace look
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const a = grid[r][c]; if (!a) continue;
          const right = grid[r][c + 1];
          const down  = grid[r + 1] && grid[r + 1][c];
          if (right && Math.random() < 0.6) {
            const e = { a, b: right };
            edges.push(e);
            adjacency.get(a).push({ edge: e, other: right });
            adjacency.get(right).push({ edge: e, other: a });
          }
          if (down && Math.random() < 0.6) {
            const e = { a, b: down };
            edges.push(e);
            adjacency.get(a).push({ edge: e, other: down });
            adjacency.get(down).push({ edge: e, other: a });
          }
        }
      }

      // seed pulses
      const target = Math.min(26, Math.max(10, Math.floor(edges.length * 0.05)));
      pulses = [];
      for (let i = 0; i < target; i++) pulses.push(spawnPulse());
    };

    const spawnPulse = () => {
      if (edges.length === 0) return null;
      const e = edges[Math.floor(Math.random() * edges.length)];
      const reverse = Math.random() < 0.5;
      return {
        from: reverse ? e.b : e.a,
        to:   reverse ? e.a : e.b,
        t: Math.random() * 0.4,
        speed: 0.0028 + Math.random() * 0.0042,
        hue: Math.random() < 0.85 ? 'neon' : 'green',
      };
    };

    const advancePulse = (p) => {
      const start = p.to;
      const list = adjacency.get(start) || [];
      // avoid immediate backtrack
      const filtered = list.filter(x => x.other !== p.from);
      const pool = filtered.length ? filtered : list;
      if (pool.length === 0 || Math.random() < 0.12) {
        const fresh = spawnPulse();
        if (fresh) Object.assign(p, fresh);
        return;
      }
      const next = pool[Math.floor(Math.random() * pool.length)];
      p.from = start;
      p.to   = next.other;
      p.t = 0;
    };

    /* Static / deep layer — drawn once per resize */
    const drawDeep = () => {
      dCtx.clearRect(0, 0, W, H);
      dCtx.globalCompositeOperation = 'lighter';
      dCtx.lineWidth = 1;
      dCtx.strokeStyle = 'rgba(0, 170, 220, 0.55)';
      dCtx.beginPath();
      for (const e of edges) {
        dCtx.moveTo(e.a.x, e.a.y);
        dCtx.lineTo(e.b.x, e.b.y);
      }
      dCtx.stroke();

      dCtx.fillStyle = 'rgba(0, 200, 255, 0.7)';
      for (const n of nodes) {
        dCtx.beginPath();
        dCtx.arc(n.x, n.y, 1.6, 0, Math.PI * 2);
        dCtx.fill();
      }
      dCtx.globalCompositeOperation = 'source-over';
    };

    /* Active / near layer — animated */
    const drawNear = (now) => {
      nCtx.clearRect(0, 0, W, H);
      nCtx.globalCompositeOperation = 'lighter';

      // base traces (slightly brighter than deep)
      nCtx.lineWidth = 1;
      nCtx.strokeStyle = 'rgba(0, 200, 255, 0.5)';
      nCtx.beginPath();
      for (const e of edges) {
        nCtx.moveTo(e.a.x, e.a.y);
        nCtx.lineTo(e.b.x, e.b.y);
      }
      nCtx.stroke();

      // blinking nodes
      const t = now * 0.001;
      for (const n of nodes) {
        const v = (Math.sin(t * n.blinkSpeed + n.blinkPhase) + 1) * 0.5;
        const a = 0.10 + v * 0.45;
        nCtx.fillStyle = `rgba(103, 232, 249, ${a})`;
        nCtx.shadowColor = 'rgba(0, 212, 255, 0.85)';
        nCtx.shadowBlur = 3 + v * 7;
        nCtx.beginPath();
        nCtx.arc(n.x, n.y, 1.4 + v * 0.7, 0, Math.PI * 2);
        nCtx.fill();
      }
      nCtx.shadowBlur = 0;

      // pulses
      for (const p of pulses) {
        if (!p) continue;
        p.t += p.speed;
        if (p.t >= 1) advancePulse(p);

        const fx = p.from.x, fy = p.from.y;
        const tx = p.to.x,   ty = p.to.y;
        const x = fx + (tx - fx) * p.t;
        const y = fy + (ty - fy) * p.t;

        const tail = Math.max(0, p.t - 0.22);
        const tailX = fx + (tx - fx) * tail;
        const tailY = fy + (ty - fy) * tail;

        const rgb = p.hue === 'green' ? '74, 222, 128' : '103, 232, 249';
        const grad = nCtx.createLinearGradient(tailX, tailY, x, y);
        grad.addColorStop(0, `rgba(${rgb}, 0)`);
        grad.addColorStop(1, `rgba(${rgb}, 0.95)`);
        nCtx.strokeStyle = grad;
        nCtx.lineWidth = 2;
        nCtx.lineCap = 'round';
        nCtx.beginPath();
        nCtx.moveTo(tailX, tailY);
        nCtx.lineTo(x, y);
        nCtx.stroke();

        nCtx.shadowColor = `rgba(${rgb}, 0.95)`;
        nCtx.shadowBlur = 14;
        nCtx.fillStyle = `rgba(${rgb}, 1)`;
        nCtx.beginPath();
        nCtx.arc(x, y, 2.1, 0, Math.PI * 2);
        nCtx.fill();
        nCtx.shadowBlur = 0;
      }
    };

    let raf = 0;
    let running = true;
    const loop = (now) => {
      if (!running) return;
      drawNear(now);
      raf = requestAnimationFrame(loop);
    };

    resize();
    raf = requestAnimationFrame(loop);

    let resizeT = 0;
    window.addEventListener('resize', () => {
      clearTimeout(resizeT);
      resizeT = setTimeout(resize, 150);
    });

    document.addEventListener('visibilitychange', () => {
      const wasRunning = running;
      running = !document.hidden;
      if (running && !wasRunning) raf = requestAnimationFrame(loop);
      else if (!running) cancelAnimationFrame(raf);
    });
  };

  initHeroCircuit();

  /* =========================================================
     Background dim on scroll
     - Fades the page-wide canvas + glows from full to ~25%
       as the user scrolls past the hero, so the ambient
       animation doesn't compete with content sections.
     - Drives a single CSS variable (--bg-dim, 0..1) on <html>;
       the actual opacity math lives in CSS.
     ========================================================= */
  const initBgDim = () => {
    const root = document.documentElement;
    const start = 120;   // px scrolled before fade begins
    const end   = 720;   // px scrolled when fully dimmed
    let ticking = false;
    let last = -1;

    const update = () => {
      const y = window.scrollY;
      const t = Math.max(0, Math.min(1, (y - start) / (end - start)));
      // Only write when it actually changes to avoid layout churn.
      const rounded = Math.round(t * 100) / 100;
      if (rounded !== last) {
        root.style.setProperty('--bg-dim', rounded.toString());
        last = rounded;
      }
      ticking = false;
    };

    window.addEventListener('scroll', () => {
      if (!ticking) {
        requestAnimationFrame(update);
        ticking = true;
      }
    }, { passive: true });

    update();
  };
  initBgDim();
})();

/* Imágenes de Cloudinary: se piden ya redimensionadas y en el formato más liviano que soporte el navegador */
function logoLigero(url, ancho) {
  if (!url || !/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(url) || /\/upload\/[^/]*(w_|f_auto)/.test(url)) return url;
  return url.replace('/image/upload/', `/image/upload/f_auto,q_auto,c_limit,w_${ancho}/`);
}

'use strict';

/* ============================================================
   ANALYTICS — historial de visitas e interacciones del sitio.
   Se ve en el panel QUBIRA_DST (sección Visitas). Pega directo a
   la API central del ecosistema (la misma que usan todos los
   paneles), no al backend propio de este sitio — así el mismo
   dato queda disponible para cualquier panel que lo necesite.
   Nunca debe romper la página: toda falla de red se traga en
   silencio, es solo telemetría.
   ============================================================ */
const ANALYTICS_API = (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
  ? 'http://localhost:4000'
  : 'https://api-qubira.onrender.com';

/* Exclusión por dispositivo: abrir cualquier página con ?no_track=1 deja de
   contar las visitas de este navegador (aunque cambie la IP); ?no_track=0 lo
   vuelve a activar. Pensado para el equipo de QUBIRA. */
function qubiraSinRastreo() {
  try {
    const p = new URLSearchParams(location.search).get('no_track');
    if (p === '1') localStorage.setItem('qubira_no_track', '1');
    if (p === '0') localStorage.removeItem('qubira_no_track');
    return localStorage.getItem('qubira_no_track') === '1';
  } catch (_) { return false; }
}
const QUBIRA_SIN_RASTREO = qubiraSinRastreo();

function qubiraVisitorId() {
  try {
    let id = localStorage.getItem('qubira_visitor_id');
    if (!id) {
      id = (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
      localStorage.setItem('qubira_visitor_id', id);
    }
    return id;
  } catch (_) { return null; } /* localStorage puede fallar en modo privado */
}

/* Primer contacto (first-touch): si esta URL trae ?utm_source=... se
   guarda en sessionStorage para toda la visita — así una campaña
   sigue apareciendo como el canal de origen aunque el visitante
   navegue a otras páginas del sitio sin esos parámetros en la URL,
   igual que atribuye una sesión GA4. */
function qubiraUtm() {
  try {
    const params = new URLSearchParams(location.search);
    const fresh = {
      utm_source: params.get('utm_source') || undefined,
      utm_medium: params.get('utm_medium') || undefined,
      utm_campaign: params.get('utm_campaign') || undefined,
    };
    if (fresh.utm_source || fresh.utm_medium || fresh.utm_campaign) {
      if (!qubiraAnonimo()) sessionStorage.setItem('qubira_utm', JSON.stringify(fresh));
      return fresh;
    }
    const stored = sessionStorage.getItem('qubira_utm');
    return stored ? JSON.parse(stored) : {};
  } catch (_) { return {}; }
}

/* Sin aceptación del aviso de cookies no se registra nada (ver cookies.js) */
function qubiraConConsentimiento() {
  try { return typeof window.qubiraEleccion === 'function' ? !!window.qubiraEleccion() : false; } catch (_) { return false; }
}
// «Solo necesarias»: se cuenta la visita sin identificador, sin UTM guardado y sin IP
function qubiraAnonimo() {
  try { return window.qubiraEleccion() === 'necesarias'; } catch (_) { return true; }
}

function track(event_type, extra = {}) {
  if (QUBIRA_SIN_RASTREO || !qubiraConConsentimiento()) return;
  try {
    const payload = {
      event_type,
      page: location.pathname,
      referrer: document.referrer || null,
      session_id: qubiraAnonimo() ? null : qubiraVisitorId(), ...(qubiraAnonimo() ? { anonimo: true } : {}),
      ...qubiraUtm(),
      ...extra,
    };
    fetch(ANALYTICS_API + '/api/analytics/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {});
  } catch (_) { /* nunca romper la página por esto */ }
}

/* Igual que track(), pero usando sendBeacon — la única forma
   confiable de mandar algo justo cuando la pestaña se está cerrando
   o cambiando de página (un fetch normal ahí se puede cortar a la
   mitad). Se usa solo para el evento final de tiempo en página. */
function trackBeacon(event_type, extra = {}) {
  if (QUBIRA_SIN_RASTREO || !qubiraConConsentimiento()) return;
  try {
    if (!navigator.sendBeacon) { track(event_type, extra); return; }
    const payload = {
      event_type,
      page: location.pathname,
      referrer: document.referrer || null,
      session_id: qubiraAnonimo() ? null : qubiraVisitorId(), ...(qubiraAnonimo() ? { anonimo: true } : {}),
      ...qubiraUtm(),
      ...extra,
    };
    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    navigator.sendBeacon(ANALYTICS_API + '/api/analytics/event', blob);
  } catch (_) { /* nunca romper la página por esto */ }
}

(function initAnalytics() {
  track('page_view');
  // Si la persona acepta el aviso en esta visita, se registra la vista en ese momento
  window.addEventListener('qubira-consent', () => track('page_view'), { once: true });

  /* Clics en cualquier botón o enlace: con su texto se ve qué elementos
     llaman la atención. Se ignoran clics repetidos en el mismo elemento
     dentro de 1,5 s para no inflar el conteo. */
  let ultimoClic = { el: null, t: 0 };
  document.addEventListener('click', e => {
    const el = e.target.closest && e.target.closest('a, button, [role="button"], summary, label');
    if (!el) return;
    if (el === ultimoClic.el && Date.now() - ultimoClic.t < 1500) return;
    ultimoClic = { el, t: Date.now() };
    const texto = (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || el.getAttribute('alt') || '')
      .replace(/\s+/g, ' ').trim().slice(0, 60);
    const destino = el.tagName === 'A' && el.getAttribute('href') ? el.getAttribute('href').slice(0, 80) : '';
    if (!texto && !destino) return;
    track('click', { label: texto ? (destino && !destino.startsWith('#') ? `${texto} → ${destino}` : texto) : destino });
  }, { capture: true, passive: true });

  document.querySelectorAll('.case-visit-btn[data-case]').forEach(btn => {
    btn.addEventListener('click', () => track('case_click', { case_name: btn.dataset.case }));
  });

  document.querySelectorAll('a[data-wa]').forEach(a => {
    a.addEventListener('click', () => track('whatsapp_click', { label: a.dataset.wa }));
  });

  /* Clicks en el menú de navegación (encabezado + menú móvil) — qué
     sección le interesa a la gente, sin contar los que ya se miden
     aparte (casos, WhatsApp). */
  document.querySelectorAll('.nav--desktop a, .fullscreen-menu a').forEach(a => {
    if (a.hasAttribute('data-wa') || a.closest('.case-visit-btn')) return;
    a.addEventListener('click', () => {
      const href = a.getAttribute('href') || '';
      const label = href.startsWith('#') ? href.slice(1) : (href.split('#')[1] || href);
      track('nav_click', { label });
    });
  });

  /* Clicks a links externos (otro dominio) que no tengan ya su propio
     seguimiento específico (casos, WhatsApp). */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || a.hasAttribute('data-wa') || a.classList.contains('case-visit-btn')) return;
    let url;
    try { url = new URL(a.href, location.href); } catch (_) { return; }
    if (url.hostname && url.hostname !== location.hostname) {
      track('outbound_click', { label: url.hostname });
    }
  });

  /* Scroll — un evento por hito (25/50/75/100%) y por carga de
     página, la primera vez que se cruza. */
  (function initScrollDepth() {
    const milestones = [25, 50, 75, 100];
    const fired = new Set();
    let ticking = false;
    function checkScroll() {
      ticking = false;
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const pct = scrollable > 0 ? Math.min(100, Math.round((window.scrollY / scrollable) * 100)) : 100;
      milestones.forEach(m => {
        if (pct >= m && !fired.has(m)) {
          fired.add(m);
          track('scroll_depth', { label: String(m) });
        }
      });
      if (fired.size === milestones.length) {
        window.removeEventListener('scroll', onScroll);
      }
    }
    function onScroll() {
      if (!ticking) { ticking = true; requestAnimationFrame(checkScroll); }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    checkScroll(); // por si la página ya carga corta y "100%" visible desde el inicio
  })();

  /* Tiempo en página — solo cuenta mientras la pestaña está visible
     (si la dejan abierta en otra pestaña de fondo no suma), y se
     manda al salir con sendBeacon para que sí llegue. */
  (function initTimeOnPage() {
    let visibleSince = document.visibilityState === 'visible' ? Date.now() : null;
    let accumulatedMs = 0;
    let sent = false;

    function pause() {
      if (visibleSince) { accumulatedMs += Date.now() - visibleSince; visibleSince = null; }
    }
    function resume() {
      if (document.visibilityState === 'visible') visibleSince = Date.now();
    }
    function sendFinal() {
      if (sent) return;
      pause();
      const seconds = Math.round(accumulatedMs / 1000);
      if (seconds > 0) {
        sent = true;
        trackBeacon('time_on_page', { label: String(seconds) });
      }
    }

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') pause(); else resume();
    });
    window.addEventListener('pagehide', sendFinal);
    window.addEventListener('beforeunload', sendFinal);
  })();
})();

/* ============================================================
   CURSOR MAGNÉTICO PERSONALIZADO
   ============================================================ */
const QB_REDUCE_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const QB_FINE_POINTER  = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

(function initCursor() {
  if (!QB_FINE_POINTER || QB_REDUCE_MOTION) return;

  const ring = document.createElement('div');
  ring.className = 'cursor-ring';
  const dot = document.createElement('div');
  dot.className = 'cursor-dot';
  document.body.append(ring, dot);
  ring.style.transform = dot.style.transform = 'translate3d(-100px, -100px, 0)';

  let mx = -100, my = -100;
  let rx = -100, ry = -100;
  let running = false;

  /* Posición con transform (compositor), no con left/top (layout). */
  function loop() {
    rx += (mx - rx) * 0.2;
    ry += (my - ry) * 0.2;
    ring.style.transform = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(1)}px, 0)`;
    /* El bucle se detiene cuando el anillo alcanza al puntero */
    if (Math.abs(mx - rx) > 0.1 || Math.abs(my - ry) > 0.1) requestAnimationFrame(loop);
    else running = false;
  }

  document.addEventListener('mousemove', (e) => {
    mx = e.clientX;
    my = e.clientY;
    dot.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
    if (!running) { running = true; requestAnimationFrame(loop); }
  }, { passive: true });

  document.addEventListener('mousedown', () => ring.classList.add('is-clicking'));
  document.addEventListener('mouseup',   () => ring.classList.remove('is-clicking'));

  /* Delegado: también funciona con elementos que se agregan después */
  const hoverTargets = 'a, button, .tilt-card, .case-panel, .logo-item, .lang-chip, .marquee__track span';
  document.addEventListener('mouseover', (e) => {
    ring.classList.toggle('is-hovering', !!e.target.closest(hoverTargets));
  }, { passive: true });
})();

/* ============================================================
   BARRA DE PROGRESO DE SCROLL
   ============================================================ */
(function initScrollProgress() {
  const bar = document.createElement('div');
  bar.className = 'scroll-progress';
  document.body.prepend(bar);

  let ticking = false;
  function update() {
    ticking = false;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const k = max > 0 ? Math.min(1, window.scrollY / max) : 0;
    bar.style.transform = `scaleX(${k.toFixed(4)})`;
  }
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  update();
})();

/* ============================================================
   RIPPLE AL HACER CLICK
   ============================================================ */
document.addEventListener('click', (e) => {
  if (QB_REDUCE_MOTION || !QB_FINE_POINTER) return;
  if (e.detail === 0) return; /* clic por teclado (Enter/Espacio): sin ripple */
  if (e.target.closest('.chatbot-window, .fullscreen-menu, .floating-actions, input, textarea, select, .mx-modal')) return;
  const r = document.createElement('div');
  r.className = 'click-ripple';
  r.style.left = e.clientX + 'px';
  r.style.top  = e.clientY + 'px';
  document.body.appendChild(r);
  r.addEventListener('animationend', () => r.remove());
});

/* ============================================================
   GLOW DEL FONDO SIGUE AL MOUSE
   ============================================================ */
(function initGlowTracker() {
  const glow = document.querySelector('.grid-glow');
  if (!glow || !QB_FINE_POINTER || QB_REDUCE_MOTION) return;

  let gx = 78, gy = 16;
  let tx = 78, ty = 16;
  let running = false;

  /* Repinta un fondo a pantalla completa: solo mientras el brillo se
     está moviendo, y se detiene al alcanzar el puntero. */
  function loop() {
    gx += (tx - gx) * 0.06;
    gy += (ty - gy) * 0.06;
    glow.style.background = `
      radial-gradient(circle at ${gx.toFixed(1)}% ${gy.toFixed(1)}%, rgba(123,97,255,.28), transparent 28%),
      radial-gradient(circle at ${(100 - gx).toFixed(1)}% ${(100 - gy).toFixed(1)}%, rgba(119,242,200,.14), transparent 26%)
    `;
    if (Math.abs(tx - gx) > 0.15 || Math.abs(ty - gy) > 0.15) requestAnimationFrame(loop);
    else running = false;
  }

  document.addEventListener('mousemove', (e) => {
    tx = (e.clientX / window.innerWidth)  * 100;
    ty = (e.clientY / window.innerHeight) * 100;
    if (!running) { running = true; requestAnimationFrame(loop); }
  }, { passive: true });
})();

/* ============================================================
   SISTEMA DE PARTÍCULAS – CONSTELACIÓN
   ============================================================ */
(function initParticles() {
  const canvas = document.createElement('canvas');
  canvas.id = 'particles-canvas';
  document.body.prepend(canvas);
  const ctx = canvas.getContext('2d');

  const COUNT  = 70;
  const MAX_DIST = 130;
  let W, H;
  const particles = [];
  let mouseX = -999, mouseY = -999;

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }

  function createParticle() {
    return {
      x:  Math.random() * W,
      y:  Math.random() * H,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      r:  Math.random() * 1.5 + 0.5,
      a:  Math.random() * 0.45 + 0.1,
    };
  }

  function init() {
    particles.length = 0;
    for (let i = 0; i < COUNT; i++) particles.push(createParticle());
  }

  document.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
  }, { passive: true });

  function draw() {
    ctx.clearRect(0, 0, W, H);

    /* mover y rebotar */
    particles.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0 || p.x > W) p.vx *= -1;
      if (p.y < 0 || p.y > H) p.vy *= -1;

      /* repulsión suave del mouse */
      const dx = p.x - mouseX;
      const dy = p.y - mouseY;
      const d = Math.hypot(dx, dy);
      if (d < 80) {
        const force = (80 - d) / 80 * 0.5;
        p.vx += (dx / d) * force;
        p.vy += (dy / d) * force;
      }
      /* limitar velocidad */
      const speed = Math.hypot(p.vx, p.vy);
      if (speed > 1.2) { p.vx /= speed; p.vy /= speed; }

      /* dibujar punto */
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(119,242,200,${p.a})`;
      ctx.fill();
    });

    /* dibujar conexiones */
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const pi = particles[i], pj = particles[j];
        const dx = pi.x - pj.x, dy = pi.y - pj.y;
        const d = Math.hypot(dx, dy);
        if (d < MAX_DIST) {
          const a = (1 - d / MAX_DIST) * 0.12;
          ctx.beginPath();
          ctx.moveTo(pi.x, pi.y);
          ctx.lineTo(pj.x, pj.y);
          ctx.strokeStyle = `rgba(119,242,200,${a})`;
          ctx.lineWidth = 0.6;
          ctx.stroke();
        }
      }
    }

    /* Movimiento reducido: constelación estática (un solo cuadro) */
    if (!QB_REDUCE_MOTION) requestAnimationFrame(draw);
  }

  resize();
  init();
  draw();
  window.addEventListener('resize', () => { resize(); init(); if (QB_REDUCE_MOTION) draw(); });
})();

/* ============================================================
   PARALLAX DEL HERO + FLOAT ANIMADO (JS-driven)
   ============================================================ */
(function initHeroParallax() {
  const hero    = document.querySelector('.hero');
  const orb     = document.querySelector('.hero-orb');
  const cards   = [...document.querySelectorAll('.hero-card')];
  if (!hero || QB_REDUCE_MOTION) return;

  /* El bucle solo corre mientras el hero está en pantalla */
  let heroVisible = true, looping = false;
  new IntersectionObserver(([entry]) => {
    heroVisible = entry.isIntersecting;
    if (heroVisible && !looping) { looping = true; requestAnimationFrame(tick); }
  }).observe(hero);

  /* factores de parallax: positivo = misma dir. mouse, negativo = opuesta */
  const pFactors  = [0.016, -0.026, 0.022];
  /* amplitud (px) y velocidad del float de cada tarjeta */
  const fAmp      = [9,  12,  8];
  const fSpeed    = [0.7, 0.85, 0.65];
  const fPhase    = [0,  1.8,  3.4];

  let targetX = 0, targetY = 0;
  let smoothX = 0, smoothY = 0;

  hero.addEventListener('mousemove', (e) => {
    const r = hero.getBoundingClientRect();
    targetX = e.clientX - r.left  - r.width  / 2;
    targetY = e.clientY - r.top   - r.height / 2;
  }, { passive: true });

  hero.addEventListener('mouseleave', () => {
    targetX = 0;
    targetY = 0;
  });

  function tick() {
    if (!heroVisible) { looping = false; return; }
    const t = performance.now() / 1000;

    smoothX += (targetX - smoothX) * 0.055;
    smoothY += (targetY - smoothY) * 0.055;

    cards.forEach((card, i) => {
      const f  = pFactors[i] ?? 0.016;
      const fy = Math.sin(t * fSpeed[i] + fPhase[i]) * fAmp[i];
      const px = smoothX * f;
      const py = smoothY * f + fy;
      card.style.transform = `translate(${px.toFixed(2)}px, ${py.toFixed(2)}px)`;
    });

    if (orb) {
      const orbFloat = Math.sin(t * 0.5) * 16;
      const orbScale = 1 + Math.sin(t * 0.38) * 0.03;
      orb.style.transform = `translate(${(smoothX * 0.04).toFixed(2)}px, ${(smoothY * 0.04 + orbFloat).toFixed(2)}px) scale(${orbScale.toFixed(4)})`;
    }

    requestAnimationFrame(tick);
  }
})();

/* ============================================================
   GLOW DE TARJETAS DE SERVICIOS (sigue al mouse)
   ============================================================ */
document.querySelectorAll('.service').forEach(card => {
  card.addEventListener('mousemove', (e) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', ((e.clientX - r.left) / r.width  * 100).toFixed(1) + '%');
    card.style.setProperty('--my', ((e.clientY - r.top)  / r.height * 100).toFixed(1) + '%');
  });
});

/* ============================================================
   HEADER – ESCONDER AL SCROLL ABAJO
   ============================================================ */
const header = document.getElementById('header');
let lastScroll = 0;
window.addEventListener('scroll', () => {
  const cur = window.scrollY;
  header.classList.toggle('is-hidden', cur > 120 && cur > lastScroll);
  lastScroll = cur <= 0 ? 0 : cur;
}, { passive: true });

/* ============================================================
   MENÚ FULLSCREEN
   ============================================================ */
const openMenu        = document.getElementById('openMenu');
const closeMenuBtn    = document.getElementById('closeMenu');
const fullscreenMenu  = document.getElementById('fullscreenMenu');

function showMenu() {
  if (!fullscreenMenu) return;
  fullscreenMenu.classList.add('is-open');
  fullscreenMenu.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}
function hideMenu() {
  if (!fullscreenMenu) return;
  fullscreenMenu.classList.remove('is-open');
  fullscreenMenu.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

openMenu?.addEventListener('click', showMenu);
closeMenuBtn?.addEventListener('click', hideMenu);
fullscreenMenu?.addEventListener('click', (e) => { if (e.target === fullscreenMenu) hideMenu(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideMenu(); });
document.querySelectorAll('.fullscreen-menu a').forEach(l => l.addEventListener('click', hideMenu));

/* ============================================================
   REVEAL ON SCROLL
   ============================================================ */
(function initReveal() {
  const STEP = 60;      /* ms entre elementos que entran juntos */
  const MAX_DELAY = 360; /* el escalonado nunca retrasa más que esto */

  /* Al terminar la entrada se quita .reveal: la tarjeta recupera sus
     propias transiciones de hover sin el retraso del escalonado. */
  function settle(el) {
    el.style.removeProperty('--reveal-delay');
    el.classList.remove('reveal', 'is-visible');
  }

  const obs = new IntersectionObserver((entries) => {
    const entering = entries
      .filter(e => e.isIntersecting)
      .map(e => e.target)
      .sort((a, b) => {
        const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
        return (ra.top - rb.top) || (ra.left - rb.left);
      });

    entering.forEach((el, i) => {
      obs.unobserve(el);
      const delay = Math.min(i * STEP, MAX_DELAY);
      el.style.setProperty('--reveal-delay', delay + 'ms');
      el.classList.add('is-visible');
      const done = (ev) => {
        if (ev.target !== el || ev.propertyName !== 'transform') return;
        el.removeEventListener('transitionend', done);
        settle(el);
      };
      el.addEventListener('transitionend', done);
      /* Respaldo por si transitionend no llega (pestaña oculta, reduced motion) */
      setTimeout(() => settle(el), delay + 900);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });

  const watch = root => {
    if (root.matches?.('.reveal:not(.is-visible)')) obs.observe(root);
    root.querySelectorAll?.('.reveal:not(.is-visible)').forEach(el => obs.observe(el));
  };
  watch(document);

  /* Elementos .reveal que se agregan después (testimonios, proyectos…) */
  new MutationObserver(muts => muts.forEach(m => m.addedNodes.forEach(n => {
    if (n.nodeType === 1) watch(n);
  }))).observe(document.body, { childList: true, subtree: true });
})();

/* ============================================================
   LABORATORIO DE LENGUAJES — panel lateral con comandos
   ============================================================ */
(function initLangLab() {
  const lab         = document.getElementById('langLab');
  const chipsWrap    = document.getElementById('langChips');
  const panel        = document.getElementById('langPanel');
  const panelTitle   = document.getElementById('langPanelTitle');
  const panelCode    = document.getElementById('langPanelCode');
  const panelClose   = document.getElementById('langPanelClose');
  if (!lab || !chipsWrap || !panel || !panelCode) return;

  const COMMANDS = {
    'sql-server': { title: 'SQL Server', code:
`SELECT TOP 10 * FROM Clientes;
INSERT INTO Clientes (Nombre) VALUES ('Qubira');
UPDATE Clientes SET Activo = 1 WHERE Id = 3;
EXEC sp_helpdb;
BACKUP DATABASE Ventas TO DISK = 'ventas.bak';` },

    'nosql': { title: 'NoSQL (MongoDB)', code:
`db.usuarios.find({ activo: true });
db.usuarios.insertOne({ nombre: "Qubira" });
db.usuarios.updateOne(
  { _id: 1 }, { $set: { activo: false } }
);
db.usuarios.createIndex({ email: 1 });` },

    'oracle': { title: 'Oracle', code:
`SELECT * FROM empleados WHERE ROWNUM <= 10;
CREATE TABLESPACE datos
  DATAFILE 'datos.dbf' SIZE 100M;
EXEC DBMS_STATS.GATHER_TABLE_STATS('HR','EMPLEADOS');
COMMIT;` },

    'postgresql': { title: 'PostgreSQL', code:
`SELECT * FROM productos
  ORDER BY precio DESC LIMIT 10;
\\d productos
CREATE INDEX idx_precio ON productos(precio);
pg_dump midb > backup.sql` },

    'python': { title: 'Python', code:
`def suma(a, b):
    return a + b

print(suma(2, 3))
pip install requests` },

    'java': { title: 'JAVA', code:
`public class Main {
  public static void main(String[] args) {
    System.out.println("Hola Qubira");
  }
}` },

    'csharp': { title: 'C#', code:
`using System;

class Program {
  static void Main() {
    Console.WriteLine("Hola Qubira");
  }
}` },

    'c': { title: 'C', code:
`#include <stdio.h>

int main() {
  printf("Hola Qubira\\n");
  return 0;
}` },

    'cpp': { title: 'C++', code:
`#include <iostream>

int main() {
  std::cout << "Hola Qubira" << std::endl;
  return 0;
}` },

    'javascript': { title: 'JavaScript', code:
`function saludar(nombre) {
  return \`Hola \${nombre}\`;
}
console.log(saludar("Qubira"));
npm install express` },

    'kotlin': { title: 'Kotlin', code:
`fun main() {
    println("Hola Qubira")
}` },

    'typescript': { title: 'TypeScript', code:
`function suma(a: number, b: number): number {
  return a + b;
}
npx tsc --init` },

    'php': { title: 'PHP', code:
`<?php
  echo "Hola Qubira";
?>
composer install` },

    'swift': { title: 'Swift', code:
`import Foundation

print("Hola Qubira")` },

    'go': { title: 'Go', code:
`package main
import "fmt"

func main() {
  fmt.Println("Hola Qubira")
}
go run main.go` },

    'r': { title: 'R', code:
`saludo <- function(nombre) {
  paste("Hola", nombre)
}
print(saludo("Qubira"))` },

    'ruby': { title: 'Ruby', code:
`def saludar(nombre)
  "Hola #{nombre}"
end
puts saludar("Qubira")
gem install rails` },

    'linux': { title: 'Linux', code:
`ls -la
cd /var/www
chmod +x script.sh
sudo systemctl restart nginx` },

    'assembler': { title: 'Assembler', code:
`section .data
  msg db "Hola Qubira", 0
section .text
  global _start
_start:
  mov eax, 4` },

    'arduino': { title: 'Arduino', code:
`void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
}
void loop() {
  digitalWrite(LED_BUILTIN, HIGH);
  delay(1000);
}` },

    'dotnet': { title: '.NET', code:
`dotnet new webapi -n QubiraApi
dotnet build
dotnet run
dotnet add package Newtonsoft.Json` },

    'rust': { title: 'Rust', code:
`fn main() {
    println!("Hola Qubira");
}
cargo build --release` },
  };

  let typeTimer  = null;
  let activeChip = null;

  function typeCode(text) {
    clearTimeout(typeTimer);
    panelCode.textContent = '';
    let i = 0;
    (function tick() {
      panelCode.textContent = text.slice(0, i);
      if (i >= text.length) return;
      const next  = text[i];
      const speed = next === '\n' ? 55 : 14;
      i++;
      typeTimer = setTimeout(tick, speed);
    })();
  }

  function openLang(chip) {
    const key  = chip.dataset.lang;
    const data = COMMANDS[key];
    if (!data) return;
    activeChip = chip;

    chipsWrap.querySelectorAll('.lang-chip').forEach(c => {
      c.classList.toggle('is-active', c === chip);
    });

    panelTitle.textContent = data.title;
    lab.classList.add('is-active');
    panel.setAttribute('aria-hidden', 'false'); panel.inert = false;
    typeCode(data.code);
  }

  function closeLang() {
    if (!activeChip) return;
    activeChip = null;
    clearTimeout(typeTimer);
    chipsWrap.querySelectorAll('.lang-chip').forEach(c => c.classList.remove('is-active'));
    lab.classList.remove('is-active');
    panel.setAttribute('aria-hidden', 'true'); panel.inert = true; // oculto: sus botones no reciben foco
  }

  const canHover = window.matchMedia('(hover: hover)').matches;

  chipsWrap.querySelectorAll('.lang-chip').forEach(chip => {
    if (canHover) {
      chip.addEventListener('mouseenter', () => openLang(chip));
    }
    chip.addEventListener('focus', () => openLang(chip));
    chip.addEventListener('click', (e) => {
      e.preventDefault();
      if (activeChip === chip) closeLang();
      else openLang(chip);
    });
  });

  if (canHover) {
    lab.addEventListener('mouseleave', closeLang);
  }
  panelClose?.addEventListener('click', closeLang);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeLang(); });
})();

// Proyectos publicados desde Qubira Web (carrusel y página de proyectos)
async function obtenerCasosPublicados() {
  let res = await fetch('/api/cases').catch(() => null);
  if (!res || !res.ok) {
    res = await fetch('https://api-qubira.onrender.com/api/public/cases').catch(() => null);
  }
  if (!res || !res.ok) return null;
  const data = await res.json();
  return data.ok && Array.isArray(data.cases) ? data.cases : null;
}

/* ============================================================
   CARRUSEL 3D & CASOS DE IMPACTO REAL (DINÁMICOS)
   ============================================================ */
(function initCarousel() {
  const trackEl  = document.querySelector('.carousel-track');
  const dotsWrap = document.querySelector('.carousel-dots');
  if (!trackEl) return;

  const POS = ['cp-left2','cp-left1','cp-center','cp-right1','cp-right2'];
  let panels = Array.from(trackEl.querySelectorAll('.case-panel'));
  let dots   = dotsWrap ? Array.from(dotsWrap.querySelectorAll('.carousel-dot')) : [];
  let active = 0;

  function update() {
    if (!panels.length) return;
    panels.forEach((p, i) => {
      p.classList.remove('cp-left2','cp-left1','cp-center','cp-right1','cp-right2','cp-hidden');
      const rel = i - active;
      if (rel >= -2 && rel <= 2) p.classList.add(POS[rel + 2]);
      else p.classList.add('cp-hidden');

      if (rel === 0) {
        const strong = p.querySelector('.case-panel__bottom strong');
        if (strong && !strong.dataset.animated) {
          setTimeout(() => { animateCounter(strong); strong.dataset.animated = 'true'; }, 150);
        }
      }
    });
    dots.forEach((d, i) => d.classList.toggle('is-active', i === active));
  }

  function bindEvents() {
    // Se clona el botón vigente: así cada clic tiene un solo listener y avanza un paso
    ['.carousel-btn--prev', '.carousel-btn--next'].forEach(sel => {
      const actual = document.querySelector(sel);
      actual?.replaceWith(actual.cloneNode(true));
    });
    const newPrev = document.querySelector('.carousel-btn--prev');
    const newNext = document.querySelector('.carousel-btn--next');

    newPrev?.addEventListener('click', () => {
      active = (active - 1 + panels.length) % panels.length;
      update();
    });
    newNext?.addEventListener('click', () => {
      active = (active + 1) % panels.length;
      update();
    });

    panels.forEach((p, i) => {
      p.onclick = () => { if (i !== active) { active = i; update(); } };
    });

    dots.forEach((d, i) => {
      d.onclick = () => { active = i; update(); };
    });

    // Tracking
    trackEl.querySelectorAll('.case-visit-btn[data-case]').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        if (typeof track === 'function') track('case_click', { case_name: btn.dataset.case });
      };
    });
  }

  bindEvents();
  update();

  const casosEstaticos = { track: trackEl.innerHTML, dots: dotsWrap?.innerHTML ?? '' };
  let firmaCasos = '';
  let idsCasos = [];

  function aplicarCarrusel(idActivo) {
    panels = Array.from(trackEl.querySelectorAll('.case-panel'));
    dots   = dotsWrap ? Array.from(dotsWrap.querySelectorAll('.carousel-dot')) : [];
    const idx = idsCasos.indexOf(idActivo);
    active = idx >= 0 ? idx : 0;
    bindEvents();
    update();
  }

  // Carga asíncrona de proyectos publicados desde la API de Qubira
  async function loadPublishedCases() {
    try {
      const cases = await obtenerCasosPublicados();
      if (!cases) return;
      const data = { cases };

      // Solo se repinta si algo cambió, para no interrumpir a quien está viendo el carrusel
      const firma = JSON.stringify(data.cases);
      if (firma === firmaCasos) return;
      const idActivo = idsCasos[active];
      const habiaCasos = idsCasos.length > 0;
      firmaCasos = firma;
      idsCasos = data.cases.map(c => c.id);

      // Sin casos publicados vuelven los casos estáticos de la página
      if (!data.cases.length) {
        if (!habiaCasos) return;
        trackEl.innerHTML = casosEstaticos.track;
        if (dotsWrap) dotsWrap.innerHTML = casosEstaticos.dots;
        aplicarCarrusel(undefined);
        return;
      }

      function escapeHtml(s) {
        return String(s || '').replace(/[&<>"']/g, c => ({
          '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
        }[c]));
      }

      trackEl.innerHTML = data.cases.map(c => {
        const name = escapeHtml(c.name);
        const tagline = escapeHtml(c.web_tagline || (c.project_type === 'web' ? '💻 Desarrollo Web' : c.project_type === 'mobile' ? '📱 Aplicativo Móvil' : '⚡ Solución Digital'));
        const metric = escapeHtml(c.web_metric || '100%');
        const logo = c.company_logo
          ? `<img src="${escapeHtml(logoLigero(c.company_logo, 360))}" alt="${name}" loading="lazy" decoding="async"/>`
          : `<div class="case-logo-fallback" role="img" aria-label="${name}">🚀</div>`;
        const actionBtn = c.website_url ? `
          <a class="case-visit-btn" data-case="${name}" href="${escapeHtml(c.website_url)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">↗ Ver sitio</a>
        ` : `
          <div class="case-locked-wrap">
            <span class="case-visit-btn case-visit-btn--locked">🔒 ${c.link_bloqueado ? 'Acceso privado' : 'En Desarrollo'}</span>
          </div>
        `;

        return `
          <article class="case-panel">
            <div class="case-panel__overlay"></div>
            <div class="case-panel__top">
              ${name}
              <span class="case-industry">${tagline}</span>
            </div>
            <div class="case-panel__logo-wrap" style="background:#f0f4f8">
              ${logo}
            </div>
            <div class="case-panel__bottom">
              <strong>${metric}</strong>
              ${actionBtn}
            </div>
          </article>
        `;
      }).join('');

      if (dotsWrap) {
        dotsWrap.innerHTML = data.cases.map((_, i) => `<span class="carousel-dot ${i === 0 ? 'is-active' : ''}" data-idx="${i}"></span>`).join('');
      }

      aplicarCarrusel(idActivo);
    } catch (_) {
      // Fallback a los casos estáticos
    }
  }

  loadPublishedCases();

  // Los proyectos publicados o retirados aparecen sin recargar la página
  setInterval(() => { if (!document.hidden) loadPublishedCases(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loadPublishedCases(); });
})();

/* ============================================================
   PÁGINA "NUESTROS PROYECTOS" (DINÁMICA)
   ============================================================ */
(function initProyectosPublicados() {
  const grid = document.getElementById('proyectos-grid');
  if (!grid) return;

  const estaticos = grid.innerHTML;
  let firma = '';
  const esc = s => String(s || '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

  function tarjeta(c) {
    const name = esc(c.name);
    const tag = esc(c.web_tagline || (c.project_type === 'mobile' ? '📱 Aplicativo Móvil' : c.project_type === 'web' ? '💻 Desarrollo Web' : '⚡ Solución Digital'));
    const logo = c.company_logo
      ? `<span class="project-card__logo project-card__logo--img"><img src="${esc(logoLigero(c.company_logo, 240))}" alt="${name}" loading="lazy" decoding="async"/></span>`
      : '<span class="project-card__logo">🚀</span>';
    const accion = c.website_url
      ? `<a class="case-visit-btn" data-case="${name}" href="${esc(c.website_url)}" target="_blank" rel="noopener noreferrer">↗ Ver sitio</a>`
      : `<span class="case-visit-btn case-visit-btn--locked">🔒 ${c.link_bloqueado ? 'Acceso privado' : 'En Desarrollo'}</span>`;
    return `
      <article class="project-card">
        <div class="project-card__top">
          ${logo}
          <div>
            <h3>${name}</h3>
            <span class="project-card__tag">${tag}</span>
          </div>
        </div>
        <div class="project-card__foot">
          <strong>${esc(c.web_metric || '100%')}</strong>
          ${accion}
        </div>
      </article>`;
  }

  async function cargar() {
    try {
      const casos = await obtenerCasosPublicados();
      if (!casos) return;
      const nueva = JSON.stringify(casos);
      if (nueva === firma) return;
      const habiaCasos = firma !== '' && firma !== '[]';
      firma = nueva;
      if (casos.length) grid.innerHTML = casos.map(tarjeta).join('');
      else if (habiaCasos) grid.innerHTML = estaticos;
    } catch (_) {
      // Se mantienen los proyectos que ya se ven
    }
  }

  cargar();
  setInterval(() => { if (!document.hidden) cargar(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) cargar(); });
})();

function animateCounter(el) {
  const raw    = el.textContent.trim();
  const num    = parseFloat(raw);
  const suffix = raw.replace(/[\d.]/g, '');
  if (isNaN(num)) return;

  const start = Date.now();
  const dur   = 1200;
  const from  = num * 0.2;

  (function tick() {
    const p   = Math.min((Date.now() - start) / dur, 1);
    const ease = 1 - Math.pow(1 - p, 3);
    const val  = from + (num - from) * ease;
    el.textContent = (Number.isInteger(num) ? Math.round(val) : val.toFixed(1)) + suffix;
    if (p < 1) requestAnimationFrame(tick);
  })();
}

/* ============================================================
   GALERÍA PÚBLICA DE VIDEOS DE REDES
   ============================================================ */
(function initVideosWall() {
  const wall     = document.getElementById('videosWall');
  const emptyMsg = document.getElementById('videosEmpty');
  const viewBtns = document.querySelectorAll('.videos-view-btn');
  if (!wall) return;

  /* Toggle Lista / Cuadros — la primera vista mostrada (Lista) queda
     predeterminada porque el HTML ya trae la clase view-list de fábrica */
  viewBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.classList.contains('is-active')) return;
      viewBtns.forEach(b => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      wall.classList.remove('view-list', 'view-grid');
      wall.classList.add('view-' + btn.dataset.view);
    });
  });

  const RED_META = {
    instagram: { icon: '📸', label: 'Instagram' },
    tiktok:    { icon: '🎵', label: 'TikTok' },
    facebook:  { icon: '📘', label: 'Facebook' },
    youtube:   { icon: '▶️', label: 'YouTube' },
    otro:      { icon: '🔗', label: 'Red social' },
  };

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  /* Videos de TikTok sincronizados por OCM: van primero (del más reciente) y se
     abren en TikTok al tocarlos. Se refrescan solos cada minuto. */
  const corto = n => { n = Number(n) || 0; return n >= 1e6 ? (n / 1e6).toFixed(1).replace('.0', '') + ' M' : n >= 1e3 ? (n / 1e3).toFixed(1).replace('.0', '') + ' K' : String(n); };
  let firmaTiktok = '';
  // La descripción de TikTok trae negritas de markdown y enlaces repetidos: se deja texto limpio
  const limpiarTitulo = t => String(t || 'Video de QUBIRA').replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\s+/g, ' ').trim();
  function tarjetaTiktok(v, i) {
    const card = document.createElement('article');
    card.className = 'video-card video-card--tiktok';
    const enlace = v.enlace || 'https://www.tiktok.com/@' + (v.username || 'qubirasac');
    card.innerHTML = `
      <div class="video-card__media video-card__media--tiktok">
        <span class="video-card__tt" aria-hidden="true"><svg viewBox="0 0 24 26" width="34" height="36" fill="#fff"><path d="M17.5 0c.4 3.2 2.2 5.2 5.4 5.4v3.7c-1.9.2-3.5-.4-5.4-1.5v6.7c0 8.5-9.3 11.2-13 5.1-2.4-3.9-.9-10.8 6.8-11.1v3.9c-.6.1-1.2.2-1.8.4-1.7.6-2.7 1.6-2.4 3.5.5 3.6 7.1 4.7 6.6-2.4V0h3.8z"/></svg><small>@${escapeHtml(v.username || 'qubirasac')}</small></span>
        ${v.portada ? `<img src="${escapeHtml(v.portada)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}
        <span class="video-card__badge">${RED_META.tiktok.icon} TikTok</span>
        <button type="button" class="video-card__play" aria-label="Ver en TikTok">▶</button>
      </div>
      <div class="video-card__info">
        <strong title="${escapeHtml(limpiarTitulo(v.titulo))}">${escapeHtml(limpiarTitulo(v.titulo))}</strong>
        <span class="video-card__stats">▶ ${corto(v.vistas)} vistas · ♥ ${corto(v.likes)}${v.publicado_en ? ' · ' + new Date(v.publicado_en).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' }) : ''}</span>
        <a class="video-card__btn" href="${escapeHtml(enlace)}" target="_blank" rel="noopener noreferrer">↗ Ver en TikTok</a>
      </div>`;
    const media = card.querySelector('.video-card__media');
    // Si la portada de TikTok venció, se deja el fondo oscuro con el botón de reproducir
    card.querySelector('img')?.addEventListener('error', e => e.target.remove());
    // Para verlo se abre en TikTok (así cuenta la vista en la cuenta de QUBIRA)
    media.addEventListener('click', () => window.open(enlace, '_blank', 'noopener'));
    setTimeout(() => card.classList.add('is-visible'), 40 + Math.min(i * 55, 330));
    return card;
  }
  async function cargarTiktok() {
    try {
      const r = await fetch('/api/tiktok/videos');
      const data = await r.json();
      const lista = data.ok && Array.isArray(data.videos) ? data.videos : [];
      const firma = JSON.stringify(lista.map(v => [v.video_id, v.vistas, v.likes, v.titulo]));
      if (firma === firmaTiktok) return;
      firmaTiktok = firma;
      wall.querySelectorAll('.video-card--tiktok').forEach(el => el.remove());
      if (!lista.length) return;
      emptyMsg?.remove();
      const primero = wall.firstChild;
      lista.forEach((v, i) => wall.insertBefore(tarjetaTiktok(v, i), primero));
    } catch (_) { /* sin conexión: quedan los videos que ya se ven */ }
  }
  cargarTiktok();
  setInterval(() => { if (!document.hidden) cargarTiktok(); }, 60000);

  /* Carrusel horizontal: flechas para avanzar y enlace al perfil, en lugar de
     una lista que alarga la página hacia abajo. */
  const pie = document.createElement('div');
  pie.className = 'videos-carrusel__pie';
  pie.innerHTML = `
    <button type="button" class="videos-carrusel__flecha" data-dir="-1" aria-label="Videos anteriores">‹</button>
    <a class="videos-carrusel__perfil" href="https://www.tiktok.com/@qubirasac" target="_blank" rel="noopener noreferrer">Ver todo en TikTok ↗</a>
    <button type="button" class="videos-carrusel__flecha" data-dir="1" aria-label="Más videos">›</button>`;
  wall.after(pie);
  const actualizarFlechas = () => {
    const [ant, sig] = pie.querySelectorAll('.videos-carrusel__flecha');
    ant.disabled = wall.scrollLeft <= 4;
    sig.disabled = wall.scrollLeft + wall.clientWidth >= wall.scrollWidth - 4;
  };
  pie.querySelectorAll('.videos-carrusel__flecha').forEach(b => b.addEventListener('click', () => {
    wall.scrollBy({ left: Number(b.dataset.dir) * wall.clientWidth * 0.85, behavior: 'smooth' });
  }));
  wall.addEventListener('scroll', actualizarFlechas, { passive: true });
  new MutationObserver(actualizarFlechas).observe(wall, { childList: true });
  window.addEventListener('resize', actualizarFlechas);
  actualizarFlechas();

  fetch('/api/videos')
    .then(r => r.json())
    .then(data => {
      if (!data.ok || !data.videos.length) return;
      emptyMsg?.remove();

      data.videos.forEach((v, i) => {
        const meta = RED_META[v.red] || RED_META.otro;
        const card = document.createElement('article');
        card.className = 'video-card';
        card.innerHTML = `
          <div class="video-card__media">
            <video src="${v.video_url}" ${v.thumbnail_url ? `poster="${v.thumbnail_url}"` : ''} muted loop playsinline preload="metadata"></video>
            <span class="video-card__badge">${meta.icon} ${meta.label}</span>
            <button type="button" class="video-card__play" aria-label="Reproducir">▶</button>
          </div>
          <div class="video-card__info">
            <strong>${escapeHtml(v.titulo)}</strong>
            <a class="video-card__btn" href="${v.enlace_red}" target="_blank" rel="noopener noreferrer">↗ Visitar red</a>
          </div>
        `;

        const mediaEl = card.querySelector('.video-card__media');
        const videoEl = card.querySelector('video');
        mediaEl.addEventListener('mouseenter', () => videoEl.play().catch(() => {}));
        mediaEl.addEventListener('mouseleave', () => { videoEl.pause(); videoEl.currentTime = 0; });
        mediaEl.addEventListener('click', () => {
          if (videoEl.paused) videoEl.play().catch(() => {});
          else videoEl.pause();
        });

        wall.appendChild(card);
        setTimeout(() => card.classList.add('is-visible'), 40 + Math.min(i * 55, 330));
      });
    })
    .catch(() => { /* sin conexión — la sección queda con el mensaje vacío */ });
})();

/* ============================================================
   TYPEWRITER TERMINAL
   ============================================================ */
const typedCode = document.getElementById('typedCode');
const codeText  = `Iniciando QUBIRA.system...
Cargando product_system...
Sincronizando estrategia / diseño / ingeniería...

> Diseñamos con intención
> Construimos con precisión
> Escalamos con claridad

status:
- Envíos más rápidos
- Sistemas más robustos
- Experiencias más fluidas

> ready_to_launch = true`;

let charIndex = 0, typingTimeout;

function writeCode() {
  if (!typedCode) return;
  if (charIndex <= codeText.length) {
    typedCode.innerHTML =
      codeText.slice(0, charIndex).replace(/\n/g, '<br>') + '<span class="cursor"></span>';
    charIndex++;
    const next  = codeText[charIndex];
    const speed = next === '\n' ? 70 : next === ' ' ? 16 : 26;
    typingTimeout = setTimeout(writeCode, speed);
  } else {
    typingTimeout = setTimeout(() => { charIndex = 0; writeCode(); }, 1800);
  }
}
if (typedCode) writeCode();

/* ============================================================
   BOTONES MAGNÉTICOS
   ============================================================ */
/* Usa la propiedad `translate` (no `transform`) para no pisar el
   hover/press de .btn, que viven en `transform`. */
if (QB_FINE_POINTER && !QB_REDUCE_MOTION) document.querySelectorAll('.magnetic').forEach(btn => {
  btn.addEventListener('mousemove', (e) => {
    if (window.innerWidth < 768) return;
    const r = btn.getBoundingClientRect();
    const x = e.clientX - r.left - r.width  / 2;
    const y = e.clientY - r.top  - r.height / 2;
    btn.style.translate = `${(x * 0.1).toFixed(1)}px ${(y * 0.1).toFixed(1)}px`;
  });
  btn.addEventListener('mouseleave', () => {
    /* Regreso con resorte suave en lugar de un salto */
    btn.style.transition = 'transform var(--dur-base) var(--ease-out), box-shadow var(--dur-base) var(--ease-out), translate 450ms var(--ease-out)';
    btn.style.translate = '';
    setTimeout(() => { btn.style.transition = ''; }, 460);
  });
});

/* ============================================================
   TILT 3D EN TARJETAS
   ============================================================ */
/* Mientras el puntero está encima la tarjeta sigue al mouse casi 1:1
   (transición corta); al salir vuelve a reposo con una curva más larga. */
if (QB_FINE_POINTER && !QB_REDUCE_MOTION) document.querySelectorAll('.tilt-card').forEach(card => {
  card.addEventListener('mouseenter', () => {
    card.style.transition = 'transform 120ms linear, box-shadow 200ms ease, border-color .35s ease';
  });
  card.addEventListener('mousemove', (e) => {
    if (window.innerWidth < 900) return;
    const r  = card.getBoundingClientRect();
    const rx = ((e.clientY - r.top)  / r.height - 0.5) * -8;
    const ry = ((e.clientX - r.left) / r.width  - 0.5) *  8;
    card.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-8px)`;
    card.style.boxShadow = `0 24px 60px rgba(0,0,0,.24), ${(-ry * 0.8).toFixed(1)}px ${(rx * 0.8).toFixed(1)}px 30px rgba(119,242,200,.06)`;
  });
  card.addEventListener('mouseleave', () => {
    card.style.transition = 'transform 500ms var(--ease-out), box-shadow 500ms var(--ease-out), border-color .35s ease';
    card.style.transform  = '';
    card.style.boxShadow  = '';
  });
});

/* ============================================================
   LIMPIEZA
   ============================================================ */
window.addEventListener('beforeunload', () => clearTimeout(typingTimeout));

/* ============================================================
   CHATBOT QUBIRA
   ============================================================ */
function initChatbot() {
  const chatbotButton   = document.getElementById('chatbot-button');
  const chatbotWindow   = document.getElementById('chatbot-window');
  const closeChatbot    = document.getElementById('close-chatbot');
  const expandChatbot   = document.getElementById('expand-chatbot');
  const sendChatbot     = document.getElementById('send-chatbot');
  const chatbotInput    = document.getElementById('chatbot-input');
  const chatbotContent  = document.getElementById('chatbot-content');

  if (!chatbotButton || !chatbotWindow) {
    console.warn('Faltan elementos del chatbot.');
    return;
  }

  const whatsappUrl = 'https://wa.me/51924687363';

  function normalize(t) {
    return t.toLowerCase()
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[¿?¡!,.;:()]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function openChat()  {
    chatbotWindow.classList.add('is-open');
    chatbotWindow.setAttribute('aria-hidden', 'false');
    setTimeout(() => chatbotInput?.focus(), 120);
    track('chatbot_open');
  }
  function closeChat() {
    chatbotWindow.classList.remove('is-open', 'is-expanded');
    chatbotWindow.setAttribute('aria-hidden', 'true');
    if (expandChatbot) { expandChatbot.textContent = '⛶'; }
  }
  function toggleExpand() {
    const expanded = chatbotWindow.classList.toggle('is-expanded');
    if (expandChatbot) {
      expandChatbot.textContent = expanded ? '↙' : '⛶';
    }
    setTimeout(() => {
      chatbotContent.scrollTop = chatbotContent.scrollHeight;
      chatbotInput?.focus();
    }, 200);
  }

  /* ── Helpers de formato HTML ── */
  function sec(icon, title, body) {
    return `<div class="br-sec"><span class="br-tag">${icon} ${title}</span>${body}</div>`;
  }
  function ol(items)  { return '<ol class="br-ol">'  + items.map(i=>`<li>${i}</li>`).join('') + '</ol>'; }
  function ul(items)  { return '<ul class="br-ul">'  + items.map(i=>`<li>${i}</li>`).join('') + '</ul>'; }
  function code(lang, snippet) {
    return `<div class="br-code"><span class="br-code-lang">${lang}</span><pre>${snippet}</pre></div>`;
  }
  function warn(txt)  { return `<div class="br-warn">⚠️ ${txt}</div>`; }
  function note(txt)  { return `<div class="br-note">💡 ${txt}</div>`; }

  /* ── addMessage mejorado (soporta HTML enriquecido) ── */
  function addMessage(text, type = 'bot', showWA = false, opts = [], isHtml = false) {
    const msg = document.createElement('div');
    msg.className = `chatbot-message ${type === 'user' ? 'user-message' : 'bot-message'}`;
    if (type !== 'user' && isHtml) {
      const wrap = document.createElement('div');
      wrap.className = 'br-body';
      wrap.innerHTML = text;
      msg.appendChild(wrap);
    } else {
      const p = document.createElement('div');
      p.textContent = text;
      msg.appendChild(p);
    }
    if (showWA) {
      const a = document.createElement('a');
      a.href = whatsappUrl; a.target = '_blank';
      a.className = 'chatbot-whatsapp-link';
      a.innerHTML = '💬 Hablar por WhatsApp';
      msg.appendChild(a);
    }
    opts.forEach(opt => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chatbot-option';
      b.textContent = opt.label;
      b.addEventListener('click', () => handleMsg(opt.question));
      msg.appendChild(b);
    });
    chatbotContent.appendChild(msg);
    chatbotContent.scrollTop = chatbotContent.scrollHeight;
  }

  /* ── Opciones rápidas principales ── */
  function mainOpts() {
    return [
      { label:'🛠 Servicios',          question:'Qué servicios ofrecen' },
      { label:'🔒 Seguridad',          question:'Seguridad informática qué hacen' },
      { label:'📋 Matriz de riesgos',  question:'Cómo hacer una matriz de riesgos' },
      { label:'💻 Ejemplo de código',  question:'Ejemplo de código Node.js API REST' },
      { label:'💰 Precios',            question:'Cuáles son sus precios' },
      { label:'📞 Contacto',           question:'Cómo puedo contactarlos' },
    ];
  }
  function techOpts() {
    return [
      { label:'Seguridad informática',    question:'Cómo proteger mi sistema' },
      { label:'Backup automatizado',      question:'Cómo hacer backup automatizado' },
      { label:'Matriz de riesgos',        question:'Cómo hacer una matriz de riesgos' },
      { label:'Plan de continuidad',      question:'Qué es un plan de continuidad' },
      { label:'Control de accesos',       question:'Cómo implementar control de accesos' },
      { label:'Integración periféricos',  question:'Cómo integrar periféricos con software' },
    ];
  }

  /* ════════════════════════════════════════════════════════════
     MOTOR DE RESPUESTAS — Ingeniero Virtual QUBIRA
     ════════════════════════════════════════════════════════════ */
  function getResponse(question) {
    const q = normalize(question);

    /* ── SALUDOS ── */
    if (/^(hola|buenos dias|buenos|buenas|buenas tardes|buenas noches|saludos|hey|hi|holi)/.test(q))
      return { html:true, text:
        sec('👋','¡Bienvenido a QUBIRA!',
          '<p>Soy tu ingeniero virtual. Puedo ayudarte con:</p>' +
          ul(['Desarrollo de software (web, móvil, escritorio)','Seguridad informática y control de accesos',
              'Consultoría técnica y matrices de riesgos','Scripts de automatización y auditoría',
              'Integración de periféricos y APIs','Documentación y plan de continuidad'])
        ), options: mainOpts() };

    /* ── QUIÉNES SON / ABOUT ── */
    if (/qubira|quienes son|que es qubira|acerca de/.test(q))
      return { html:true, text:
        sec('🏢','Sobre QUBIRA',
          '<p><strong>QUBIRA</strong> es una empresa de desarrollo de software, consultoría tecnológica y seguridad informática. Construimos productos digitales modernos, escalables y seguros.</p>' +
          sec('⚡','Capacidades principales',
            ul(['Desarrollo web, móvil y escritorio','Seguridad informática defensiva',
                'Consultoría, diagnóstico y matrices de riesgos','Automatización de procesos e IA aplicada',
                'Integración de periféricos y dispositivos','Documentación técnica y planes de continuidad']))
        ), options: mainOpts() };

    /* ── SERVICIOS GENERALES ── */
    if (/servicio|ofrec|hacen|haces|ayudar|ayuda|que puedes|capacidades/.test(q))
      return { html:true, text:
        sec('🛠','Servicios QUBIRA',
          ul(['<strong>Desarrollo de software</strong> — web, móvil, desktop, APIs, dashboards',
              '<strong>Mantenimiento</strong> — corrección de errores, refactorización, optimización',
              '<strong>Consultoría</strong> — diagnóstico, arquitectura, análisis de riesgos',
              '<strong>Seguridad informática</strong> — control de accesos, auditorías, respuesta a incidentes',
              '<strong>Automatización e IA</strong> — flujos, bots, integraciones, machine learning',
              '<strong>Soporte técnico</strong> — integración de periféricos, drivers, SDKs'])
        ), options:[
          { label:'💻 Desarrollo web',    question:'Qué incluye el desarrollo web' },
          { label:'📱 App móvil',         question:'Desarrollo de aplicación móvil' },
          { label:'🔒 Seguridad',         question:'Seguridad informática qué hacen' },
          { label:'🤖 Automatización',    question:'Cómo automatizar mis procesos' },
        ]};

    /* ── DESARROLLO WEB ── */
    if (/pagina web|landing|sitio web|desarrollo web|frontend|backend|full.?stack/.test(q))
      return { html:true, text:
        sec('🌐','Desarrollo Web',
          '<p>Construimos soluciones web desde landing pages hasta sistemas empresariales complejos.</p>' +
          sec('📦','Stack tecnológico recomendado',
            ul(['<strong>Frontend:</strong> React, Vue, HTML5/CSS3, Tailwind',
                '<strong>Backend:</strong> Node.js + Express, Python + FastAPI, Laravel',
                '<strong>Base de datos:</strong> PostgreSQL, MySQL, MongoDB',
                '<strong>Deploy:</strong> Render, Vercel, AWS, VPS'])) +
          sec('🔢','Proceso de desarrollo',
            ol(['Levantamiento de requerimientos y alcance','Diseño UX/UI y prototipo','Desarrollo iterativo por sprints',
                'Pruebas de calidad (QA) y seguridad','Deploy y entrega con documentación'])) +
          code('javascript',
            `// Ejemplo: API REST en Node.js + Express\nconst express = require('express');\nconst app = express();\n\napp.get('/api/usuarios', async (req, res) => {\n  const usuarios = await db.query('SELECT * FROM usuarios');\n  res.json({ ok: true, data: usuarios.rows });\n});\n\napp.listen(3000);`)
        ), showWhatsapp:true };

    /* ── DESARROLLO MÓVIL ── */
    if (/app|movil|mobile|aplicacion movil|react native|flutter/.test(q))
      return { html:true, text:
        sec('📱','Desarrollo Móvil',
          sec('🔧','Tecnologías disponibles',
            ul(['<strong>React Native</strong> — una base de código para iOS y Android',
                '<strong>Flutter</strong> — alto rendimiento, UI nativa',
                '<strong>Kotlin / Swift</strong> — apps nativas puras'])) +
          sec('📋','Tipos de apps que desarrollamos',
            ul(['Apps de gestión interna (inventario, pedidos, reportes)','E-commerce y catálogos',
                'Apps de servicios y reservas','Dashboards ejecutivos móviles','Apps con escáner, GPS, cámara'])) +
          note('Para cotizar una app necesitamos: plataforma objetivo (iOS/Android/ambas), funcionalidades principales, si requiere backend propio y fecha estimada de lanzamiento.')
        ), showWhatsapp:true };

    /* ── SISTEMAS / DASHBOARD ── */
    if (/sistema|dashboard|panel|administrativo|plataforma|erp|crm/.test(q))
      return { html:true, text:
        sec('🖥','Sistemas a medida',
          '<p>Diseñamos e implementamos sistemas administrativos, ERP, CRM y plataformas internas adaptadas a tus procesos.</p>' +
          sec('✅','Módulos comunes que implementamos',
            ul(['Gestión de usuarios y roles (CEO, Admin, Viewer)','Reportes y dashboards con gráficos',
                'Control de inventario y stock','Facturación y pagos','Seguimiento de proyectos y tareas',
                'Integración con APIs externas (WhatsApp, correo, pasarelas de pago)'])) +
          sec('🔢','Pasos para iniciar',
            ol(['Reunión de levantamiento de requerimientos','Prototipo rápido (wireframes)','Desarrollo módulo por módulo',
                'Pruebas con usuarios reales','Capacitación y entrega']))
        ), showWhatsapp:true };

    /* ── SEGURIDAD INFORMÁTICA ── */
    if (/seguridad|ciberseguridad|hackeo|vulnerabilidad|proteger|pentest|amenaza/.test(q))
      return { html:true, text:
        sec('🔒','Seguridad Informática',
          '<p>QUBIRA ofrece asesoría defensiva y preventiva en seguridad. Nunca instruimos técnicas de ataque no autorizadas.</p>' +
          sec('🛡','Servicios de seguridad',
            ul(['Auditoría de código y vulnerabilidades','Control de accesos y gestión de roles',
                'Implementación de autenticación multifactor (MFA)','Plan de respuesta a incidentes',
                'Hardening de servidores y bases de datos','Revisión de políticas de contraseñas'])) +
          sec('🔢','Checklist básico de seguridad',
            ol(['Usar HTTPS en todos los endpoints','Hashear contraseñas con bcrypt (factor ≥ 12)',
                'Validar y sanitizar toda entrada del usuario','Implementar JWT con expiración corta',
                'Aplicar rate limiting en endpoints críticos','Mantener logs de acceso y auditoría'])) +
          code('javascript',
            `// Hashear contraseña con bcrypt (Node.js)\nconst bcrypt = require('bcryptjs');\n\n// Guardar:\nconst hash = await bcrypt.hash(password, 12);\n\n// Verificar:\nconst match = await bcrypt.compare(inputPassword, hash);\nif (!match) throw new Error('Credenciales incorrectas');`)
        ), options: techOpts() };

    /* ── CONTROL DE ACCESOS ── */
    if (/control de acceso|accesos|roles|permisos|autenticacion|jwt|login|password/.test(q))
      return { html:true, text:
        sec('🔑','Control de Accesos',
          sec('📋','Resumen del sistema recomendado',
            '<p>Un sistema de control de accesos seguro debe combinar autenticación robusta, roles definidos y auditoría de acciones.</p>') +
          sec('🔢','Pasos para implementar',
            ol(['Definir roles: CEO, Admin, Developer, Viewer, etc.','Asignar nivel de acceso numérico por rol (ej. CEO=100, Admin=80)',
                'Autenticar con JWT firmado y con expiración','Almacenar sesiones en base de datos para revocación',
                'Auditar cada acción sensible en tabla de auditoría','Revisar accesos mensualmente'])) +
          code('javascript',
            `// Middleware de autenticación JWT (Express)\nconst jwt = require('jsonwebtoken');\n\nfunction requireAuth(req, res, next) {\n  const token = req.headers.authorization?.split(' ')[1];\n  if (!token) return res.status(401).json({ error: 'Token requerido' });\n  try {\n    req.user = jwt.verify(token, process.env.JWT_SECRET);\n    next();\n  } catch {\n    res.status(401).json({ error: 'Token inválido' });\n  }\n}`) +
          warn('Nunca almacenar contraseñas en texto plano. Usar siempre bcrypt o argon2.')
        ), options: techOpts() };

    /* ── BACKUP / RESPALDO ── */
    if (/backup|respaldo|copia de seguridad|recuperacion|disaster recovery/.test(q))
      return { html:true, text:
        sec('💾','Estrategia de Backups',
          sec('📋','Regla 3-2-1 recomendada',
            ul(['<strong>3</strong> copias de los datos','<strong>2</strong> soportes diferentes (local + nube)','<strong>1</strong> copia offsite o en cloud'])) +
          sec('🔢','Pasos para implementar backup automatizado',
            ol(['Identificar datos críticos: base de datos, archivos, configuraciones','Definir frecuencia: diario, semanal, mensual',
                'Configurar script de respaldo automático','Verificar integridad periódicamente restaurando una copia de prueba',
                'Almacenar en S3, Google Drive o servidor secundario','Documentar procedimiento de restauración'])) +
          code('bash',
            `#!/bin/bash\n# Script de backup PostgreSQL automático\nDATE=$(date +%Y%m%d_%H%M)\nDB_NAME="mi_base"\nBACKUP_DIR="/backups"\n\npg_dump $DB_NAME | gzip > $BACKUP_DIR/backup_$DATE.sql.gz\necho "Backup completado: backup_$DATE.sql.gz"\n\n# Eliminar backups de más de 30 días\nfind $BACKUP_DIR -name "*.sql.gz" -mtime +30 -delete`)
        ), showWhatsapp:true };

    /* ── RESPUESTA A INCIDENTES ── */
    if (/incidente|incidentes|brecha|fuga de datos|ataque|ransomware|virus|malware/.test(q))
      return { html:true, text:
        sec('🚨','Respuesta a Incidentes de Seguridad',
          warn('Si estás experimentando un incidente activo, contacta a nuestro equipo de inmediato.') +
          sec('🔢','Protocolo de respuesta (PICERL)',
            ol(['<strong>Preparación:</strong> tener el plan documentado antes del incidente',
                '<strong>Identificación:</strong> detectar y confirmar el incidente',
                '<strong>Contención:</strong> aislar sistemas afectados (desconectar red si es necesario)',
                '<strong>Erradicación:</strong> eliminar malware, cerrar accesos no autorizados',
                '<strong>Recuperación:</strong> restaurar desde backup verificado',
                '<strong>Lecciones aprendidas:</strong> documentar, mejorar controles'])) +
          note('Se recomienda elaborar un Plan de Respuesta a Incidentes antes de que ocurran. QUBIRA puede ayudarte a construirlo.')
        ), showWhatsapp:true };

    /* ── MATRIZ DE RIESGOS ── */
    if (/matriz de riesgo|riesgo|riesgos|analisis de riesgo|gestion de riesgo/.test(q))
      return { html:true, text:
        sec('📊','Matriz de Riesgos',
          '<p>Una matriz de riesgos identifica, evalúa y prioriza amenazas para tomar decisiones preventivas.</p>' +
          sec('🔢','Cómo construirla',
            ol(['Identificar activos críticos (datos, sistemas, personas)','Listar amenazas por activo',
                'Evaluar probabilidad (1=Baja, 2=Media, 3=Alta)','Evaluar impacto (1=Bajo, 2=Medio, 3=Alto)',
                'Calcular nivel de riesgo: Probabilidad × Impacto','Definir controles para riesgos altos (≥6)'])) +
          `<div class="br-table-wrap"><table class="br-table">
            <thead><tr><th>Riesgo</th><th>Prob.</th><th>Impacto</th><th>Nivel</th><th>Control</th></tr></thead>
            <tbody>
              <tr><td>Acceso no autorizado</td><td>2</td><td>3</td><td class="risk-high">6</td><td>MFA + roles</td></tr>
              <tr><td>Pérdida de datos</td><td>1</td><td>3</td><td class="risk-med">3</td><td>Backups diarios</td></tr>
              <tr><td>Fallo del servidor</td><td>2</td><td>2</td><td class="risk-med">4</td><td>Alta disponibilidad</td></tr>
              <tr><td>Error de software</td><td>3</td><td>1</td><td class="risk-med">3</td><td>QA + pruebas</td></tr>
            </tbody></table></div>` +
          note('Podemos elaborar la matriz de riesgos completa para tu organización con activos reales.')
        ), showWhatsapp:true };

    /* ── PLAN DE CONTINUIDAD ── */
    if (/continuidad|plan de continuidad|bcp|contingencia|recuperacion del negocio/.test(q))
      return { html:true, text:
        sec('📑','Plan de Continuidad del Negocio (BCP)',
          '<p>El BCP garantiza que la organización siga operando durante y después de una interrupción grave.</p>' +
          sec('📋','Componentes del plan',
            ul(['<strong>Análisis de Impacto (BIA):</strong> qué procesos son críticos y cuánto tiempo pueden estar caídos',
                '<strong>Estrategias de recuperación:</strong> sistemas alternativos, personal de respaldo',
                '<strong>Procedimientos de activación:</strong> quién decide, cuándo y cómo',
                '<strong>Comunicación:</strong> clientes, proveedores, equipo interno',
                '<strong>Pruebas periódicas:</strong> simulacros cada 6-12 meses'])) +
          sec('🔢','Pasos para elaborarlo',
            ol(['Identificar procesos críticos del negocio','Determinar RTO (tiempo máximo de recuperación) y RPO (pérdida máxima de datos aceptable)',
                'Asignar responsables por área','Documentar procedimientos de recuperación','Realizar simulacro y ajustar el plan']))
        ), showWhatsapp:true };

    /* ── AUDITORÍA ── */
    if (/auditoria|audit|registro|log|monitoreo|compliance|control interno/.test(q))
      return { html:true, text:
        sec('🔍','Auditoría y Monitoreo',
          sec('🔢','Checklist de auditoría básica',
            ol(['Revisar logs de acceso de los últimos 30 días','Verificar usuarios activos vs. empleados actuales',
                'Comprobar contraseñas de más de 90 días','Revisar permisos de administrador',
                'Auditar backups (¿se realizaron? ¿son restaurables?)','Revisar parches y actualizaciones pendientes',
                'Verificar certificados SSL vigentes'])) +
          code('bash',
            `# Script básico de auditoría Linux\necho "=== Usuarios con acceso SSH ==="\ncat /etc/passwd | grep -v nologin | grep -v false\n\necho "=== Últimos 20 accesos al sistema ==="\nlast -n 20\n\necho "=== Puertos abiertos ==="\nss -tlnp\n\necho "=== Procesos con privilegios de root ==="\nps aux | grep root`) +
          note('QUBIRA puede realizar auditorías internas periódicas y elaborar el informe de hallazgos con recomendaciones.')
        ), showWhatsapp:true };

    /* ── OOP / PROGRAMACIÓN ── */
    if (/programacion orientada a objetos|poo|oop|clases|objetos|herencia|polimorfismo|encapsulamiento/.test(q))
      return { html:true, text:
        sec('💻','Programación Orientada a Objetos (POO)',
          sec('📋','Los 4 pilares de la POO',
            ul(['<strong>Encapsulamiento:</strong> ocultar datos internos, exponer solo lo necesario',
                '<strong>Herencia:</strong> reutilizar comportamiento de clases padre',
                '<strong>Polimorfismo:</strong> un método, múltiples comportamientos',
                '<strong>Abstracción:</strong> modelar solo lo relevante del mundo real'])) +
          code('javascript',
            `// Ejemplo POO en JavaScript\nclass Animal {\n  constructor(nombre) {\n    this.nombre = nombre; // encapsulado\n  }\n  hablar() { return \`\${this.nombre} hace un sonido\`; }\n}\n\nclass Perro extends Animal { // herencia\n  hablar() { return \`\${this.nombre} ladra\`; } // polimorfismo\n}\n\nconst p = new Perro('Rex');\nconsole.log(p.hablar()); // Rex ladra`) +
          code('python',
            `# Ejemplo POO en Python\nclass Vehiculo:\n    def __init__(self, marca):\n        self._marca = marca  # _ = convención protegido\n    def describir(self):\n        return f"Vehículo {self._marca}"\n\nclass Auto(Vehiculo):\n    def describir(self):\n        return f"Auto {self._marca}"  # polimorfismo\n\nauto = Auto("Toyota")\nprint(auto.describir())  # Auto Toyota`)
        ), options:[
          { label:'Más ejemplos de código',      question:'Ejemplo de código Node.js API REST' },
          { label:'Integración de periféricos',  question:'Cómo integrar periféricos con software' },
        ]};

    /* ── INTEGRACIÓN DE PERIFÉRICOS ── */
    if (/periferico|perifericos|usb|serial|bluetooth|sensor|impresora|escaner|lector|dispositivo|driver|sdk/.test(q))
      return { html:true, text:
        sec('🔌','Integración de Periféricos',
          '<p>Conectamos software con hardware mediante drivers, SDKs y protocolos de comunicación estándar.</p>' +
          sec('🔧','Protocolos soportados',
            ul(['<strong>USB HID:</strong> teclados, lectores de código, gamepads','<strong>Serial (RS232/RS485):</strong> básculas, impresoras, sensores industriales',
                '<strong>Bluetooth:</strong> dispositivos móviles, wearables','<strong>TCP/IP:</strong> impresoras de red, cámaras IP',
                '<strong>API REST:</strong> integraciones con servicios en la nube'])) +
          code('javascript',
            `// Leer puerto serial en Node.js (SerialPort)\nconst { SerialPort } = require('serialport');\nconst { ReadlineParser } = require('@serialport/parser-readline');\n\nconst port = new SerialPort({ path: 'COM3', baudRate: 9600 });\nconst parser = port.pipe(new ReadlineParser({ delimiter: '\\r\\n' }));\n\nparser.on('data', (data) => {\n  console.log('Recibido:', data); // ej: peso de balanza\n});`) +
          note('Indica el dispositivo específico (marca, modelo, protocolo) para darte un ejemplo más preciso.')
        ), showWhatsapp:true };

    /* ── EJEMPLO API REST ── */
    if (/ejemplo.*api|api rest|crear api|endpoint|express|node.*api/.test(q))
      return { html:true, text:
        sec('🔧','Ejemplo: API REST con Node.js + Express',
          code('javascript',
            `// server.js — API REST básica\nconst express = require('express');\nconst app = express();\napp.use(express.json());\n\n// GET — listar registros\napp.get('/api/productos', async (req, res) => {\n  const { rows } = await db.query('SELECT * FROM productos');\n  res.json({ ok: true, data: rows });\n});\n\n// POST — crear registro\napp.post('/api/productos', async (req, res) => {\n  const { nombre, precio } = req.body;\n  if (!nombre || !precio)\n    return res.status(400).json({ ok: false, error: 'Faltan campos' });\n  const { rows } = await db.query(\n    'INSERT INTO productos(nombre,precio) VALUES($1,$2) RETURNING *',\n    [nombre, precio]\n  );\n  res.status(201).json({ ok: true, data: rows[0] });\n});\n\napp.listen(3000, () => console.log('API corriendo en :3000'));`) +
          sec('🔢','Buenas prácticas en APIs',
            ol(['Validar y sanitizar todos los inputs','Usar códigos HTTP correctos (200, 201, 400, 401, 404, 500)',
                'Proteger endpoints sensibles con JWT','Implementar rate limiting','Documentar con Swagger o Postman',
                'Versionar la API: /api/v1/...']))
        ), options:[
          { label:'Control de accesos JWT', question:'Cómo implementar control de accesos' },
          { label:'Seguridad en APIs',       question:'Cómo proteger mi sistema' },
        ]};

    /* ── AUTOMATIZACIÓN / IA ── */
    if (/automatizacion|automatizar|ia|inteligencia artificial|bot|rpa|workflow|flujo/.test(q))
      return { html:true, text:
        sec('🤖','Automatización e IA Aplicada',
          sec('⚡','Qué podemos automatizar',
            ul(['Envío de correos y notificaciones automáticas','Generación de reportes en PDF/Excel',
                'Sincronización entre sistemas (ERP, CRM, e-commerce)','Chatbots con respuestas inteligentes',
                'Procesamiento y clasificación de documentos con IA','Monitoreo de servidores y alertas'])) +
          code('python',
            `# Ejemplo: envío automático de reporte por correo\nimport smtplib, schedule, time\nfrom email.mime.text import MIMEText\n\ndef enviar_reporte():\n    msg = MIMEText("Reporte diario generado a las " + time.strftime("%H:%M"))\n    msg['Subject'] = 'Reporte Automático'\n    msg['From'] = 'sistema@empresa.com'\n    msg['To'] = 'gerencia@empresa.com'\n    with smtplib.SMTP('smtp.gmail.com', 587) as s:\n        s.starttls()\n        s.login('user', 'pass')\n        s.send_message(msg)\n\nschedule.every().day.at("08:00").do(enviar_reporte)\nwhile True:\n    schedule.run_pending()\n    time.sleep(60)`) +
          note('Podemos implementar una prueba de concepto de automatización en 1-2 semanas.')
        ), showWhatsapp:true };

    /* ── DOCUMENTACIÓN INTERNA ── */
    if (/documentacion|politica|politicas|inventario|activos|procedimiento|manual/.test(q))
      return { html:true, text:
        sec('📄','Documentación Técnica Interna',
          '<p>QUBIRA puede elaborar o revisar la documentación técnica de tu organización.</p>' +
          sec('📋','Documentos que podemos generar',
            ul(['<strong>Política de seguridad de la información</strong>','<strong>Inventario de activos</strong> (laptops, correos, sistemas, accesos)',
                '<strong>Matriz de riesgos</strong> con controles','<strong>Procedimiento de respuesta a incidentes</strong>',
                '<strong>Plan básico de continuidad del negocio (BCP)</strong>','<strong>Registro de proveedores y acuerdos de confidencialidad</strong>',
                '<strong>Evidencias de capacitación interna</strong>'])) +
          note('Para obtener estos documentos personalizados, necesitamos información de tu organización: tamaño, sector, sistemas actuales y procesos críticos.')
        ), showWhatsapp:true };

    /* ── MANTENIMIENTO DE SOFTWARE ── */
    if (/mantenimiento|bugs|errores|optimizar|rendimiento|lento|refactori|actualizar/.test(q))
      return { html:true, text:
        sec('🔧','Mantenimiento de Software',
          sec('🔢','Tipos de mantenimiento',
            ol(['<strong>Correctivo:</strong> corregir bugs y errores reportados','<strong>Preventivo:</strong> actualizar librerías y parchar vulnerabilidades',
                '<strong>Perfectivo:</strong> optimizar rendimiento, refactorizar código','<strong>Adaptativo:</strong> ajustar a nuevos entornos o requerimientos'])) +
          sec('⚡','Script de análisis de rendimiento (Node.js)',
            code('javascript',
              `// Medir tiempo de ejecución de funciones\nconst { performance } = require('perf_hooks');\n\nfunction medirTiempo(nombre, fn) {\n  const inicio = performance.now();\n  const resultado = fn();\n  const fin = performance.now();\n  console.log(\`[\${nombre}] \${(fin - inicio).toFixed(2)}ms\`);\n  return resultado;\n}\n\n// Uso:\nmedirTiempo('consulta-db', () => db.query('SELECT ...'));`)) +
          note('Se recomienda evaluar el estado actual del software antes de planificar el mantenimiento. QUBIRA ofrece diagnósticos sin costo.')
        ), showWhatsapp:true };

    /* ── COTIZACIÓN / PRECIOS ── */
    if (/precio|costo|cuanto|cotiz|presupuesto|tarifa/.test(q))
      return { html:true, text:
        sec('💰','Cotizaciones QUBIRA',
          '<p>Los precios dependen del alcance, complejidad, tecnologías y tiempo estimado.</p>' +
          sec('📋','Información necesaria para cotizar',
            ul(['Tipo de proyecto (web, móvil, sistema, consultoría)','Funcionalidades principales requeridas',
                '¿Tienes diseño o logo? ¿Referencias visuales?','Fecha estimada de entrega','Número de usuarios y volumen de datos esperado',
                'Integraciones externas necesarias (pagos, correo, WhatsApp)'])) +
          note('Para proyectos complejos recomendamos una reunión de levantamiento de requerimientos antes de cotizar.')
        ), showWhatsapp:true };

    /* ── PROCESO / MÉTODO ── */
    if (/metodo|trabajan|proceso|desarrollan|estrategia|como funciona|metodologia/.test(q))
      return { html:true, text:
        sec('⚙️','Metodología QUBIRA',
          sec('🔢','Nuestro proceso',
            ol(['<strong>Descubrimiento:</strong> entendemos el negocio, objetivo y usuarios','<strong>Planificación:</strong> alcance, sprints, tecnologías y equipo',
                '<strong>Diseño UX/UI:</strong> wireframes, prototipo y validación','<strong>Desarrollo iterativo:</strong> entregas por sprints de 2 semanas',
                '<strong>QA y testing:</strong> pruebas funcionales, de seguridad y rendimiento','<strong>Entrega:</strong> deploy, documentación y capacitación',
                '<strong>Mantenimiento:</strong> soporte post-lanzamiento'])) +
          note('Trabajamos como extensión de tu equipo. Comunicación diaria por Slack o WhatsApp.')
        ), options:[
          { label:'¿Cuánto demora?',   question:'Cuánto demora un proyecto' },
          { label:'¿Cómo iniciamos?',  question:'Cómo iniciamos un proyecto' },
        ]};

    /* ── TIEMPOS ── */
    if (/demora|tiempo|plazo|duracion|cuanto tarda|semanas|meses/.test(q))
      return { html:true, text:
        sec('⏱','Tiempos de desarrollo estimados',
          `<div class="br-table-wrap"><table class="br-table">
            <thead><tr><th>Tipo de proyecto</th><th>Tiempo estimado</th></tr></thead>
            <tbody>
              <tr><td>Landing page</td><td>1–2 semanas</td></tr>
              <tr><td>Sitio web corporativo</td><td>2–4 semanas</td></tr>
              <tr><td>Sistema administrativo básico</td><td>4–8 semanas</td></tr>
              <tr><td>App móvil (MVP)</td><td>6–12 semanas</td></tr>
              <tr><td>Plataforma compleja / ERP</td><td>3–6 meses</td></tr>
              <tr><td>Consultoría / Auditoría</td><td>1–3 semanas</td></tr>
            </tbody></table></div>` +
          note('Estos son estimados. El tiempo final depende del alcance detallado y recursos disponibles.')
        ), showWhatsapp:true };

    /* ── CÓMO INICIAR ── */
    if (/iniciar|empezar|comenzar|contratar|primer paso/.test(q))
      return { html:true, text:
        sec('🚀','¿Cómo iniciamos?',
          sec('🔢','Pasos para arrancar un proyecto con QUBIRA',
            ol(['Escríbenos por WhatsApp o correo con una descripción breve de tu idea','Agendamos una reunión de discovery (30-60 min, sin costo)',
                'Presentamos propuesta técnica y económica','Definimos alcance, fechas y equipo asignado',
                'Firmamos acuerdo y arrancamos el primer sprint'])) +
          note('Dependerá del alcance técnico y requisitos específicos, pero podemos tener una propuesta en 48 horas.')
        ), showWhatsapp:true };

    /* ── CONTACTO ── */
    if (/contacto|contactar|whatsapp|llamada|hablar|correo|email/.test(q))
      return { html:true, text:
        sec('📞','Contacta con QUBIRA',
          ul(['<strong>WhatsApp:</strong> +51 924 687 363','<strong>Correo:</strong> qubirasac@gmail.com',
              '<strong>Horario:</strong> Lunes a Viernes, 9am – 7pm (PET)'])) +
        note('Para incidentes de seguridad activos, pérdida de datos o auditorías urgentes, escríbenos de inmediato por WhatsApp.')
      , showWhatsapp:true };

    /* ── PROYECTOS / CASOS ── */
    if (/proyecto|casos|portafolio|trabajo|cliente|referencia/.test(q))
      return { html:true, text:
        sec('🏆','Casos de éxito QUBIRA',
          ul(['<strong>The Twenties:</strong> plataforma de ventas con 3× de crecimiento en ingresos',
              '<strong>A&M Exportaciones:</strong> ecosistema digital implementado al 100%',
              '<strong>SVIM-OSIPTEL:</strong> plataforma móvil con 40% más velocidad de desarrollo',
              '<strong>How We Feel:</strong> cobertura QA 3× con menos pruebas manuales'])) +
        note('Podemos mostrarte casos similares a tu industria en la reunión de discovery.')
      , options:[
        { label:'Ver metodología',  question:'Cómo trabajan' },
        { label:'Iniciar proyecto', question:'Cómo iniciamos un proyecto' },
      ]};

    /* ── FALLBACK GENERAL ── */
    return { html:true, text:
      sec('🤔','No encontré respuesta exacta',
        '<p>Puedo ayudarte con consultas técnicas detalladas. Elige un tema o escríbeme una pregunta más específica:</p>' +
        ul(['Desarrollo web / móvil / sistemas','Seguridad, control de accesos, auditoría',
            'Matrices de riesgo, documentación interna','Scripts de automatización o backup',
            'Ejemplos de código en cualquier lenguaje','Plan de continuidad o respuesta a incidentes'])
      ), showWhatsapp:true, options: mainOpts() };
  }

  /* ── handleMsg con typing delay proporcional ── */
  function handleMsg(text) {
    if (!text?.trim()) return;
    track('chatbot_message', { label: text.trim().slice(0, 200) });
    addMessage(text, 'user');
    if (chatbotInput) chatbotInput.value = '';
    const typing = document.createElement('div');
    typing.className = 'chatbot-typing';
    typing.id = 'qbt-typing';
    typing.innerHTML = '<span></span><span></span><span></span>';
    chatbotContent.appendChild(typing);
    chatbotContent.scrollTop = chatbotContent.scrollHeight;
    const delay = Math.min(400 + text.length * 12, 1800);
    setTimeout(() => {
      document.getElementById('qbt-typing')?.remove();
      const res = getResponse(text);
      addMessage(res.text, 'bot', res.showWhatsapp, res.options, res.html || false);
    }, delay);
  }
  function sendMessage() { handleMsg(chatbotInput?.value?.trim()); }

  chatbotButton.addEventListener('click',  openChat);
  closeChatbot?.addEventListener('click',  closeChat);
  expandChatbot?.addEventListener('click', toggleExpand);
  sendChatbot?.addEventListener('click',   sendMessage);
  chatbotInput?.addEventListener('keydown', (e) => { if (e.key === 'Enter') sendMessage(); });
}

initChatbot();

/* ============================================================
   BOLSA DE TRABAJO — solo hace algo en bolsa-trabajo.html (se
   detecta por la presencia de #jobs-list, ya que este script.js es
   compartido por todo el sitio). Lista las ofertas abiertas que
   RRHH publicó (rrhh.vacantes vía API/src/routes/jobs-public.js) y
   maneja el panel de postulación (preguntas de filtro + CV),
   reutilizando el mismo idioma visual/JS que el chatbot-window
   (panel fijo, clase .is-open).
   ============================================================ */
function initJobsBoard() {
  const jobsListEl = document.getElementById('jobs-list');
  if (!jobsListEl) return;

  const applyWindow      = document.getElementById('apply-window');
  const applyInfo        = document.getElementById('apply-info');
  const applyContent     = document.getElementById('apply-content');
  const applyTitle       = document.getElementById('apply-job-title');
  const applySub         = document.getElementById('apply-job-sub');
  const applyHeaderAlert = document.getElementById('apply-header-alert');
  const closeApplyBtn    = document.getElementById('close-apply');

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function showHeaderAlert(type, message) {
    applyHeaderAlert.textContent = message;
    applyHeaderAlert.className = `apply-header-alert apply-header-alert--${type}`;
    applyHeaderAlert.hidden = false;
  }
  function hideHeaderAlert() {
    applyHeaderAlert.hidden = true;
  }

  function closeApply() {
    applyWindow.classList.remove('is-open');
    applyWindow.setAttribute('aria-hidden', 'true');
  }
  closeApplyBtn?.addEventListener('click', closeApply);
  applyWindow.addEventListener('click', (e) => { if (e.target === applyWindow) closeApply(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && applyWindow.classList.contains('is-open')) closeApply(); });

  function formatSalary(job) {
    const min = job.salarioMin != null ? Math.round(job.salarioMin) : null;
    const max = job.salarioMax != null ? Math.round(job.salarioMax) : null;
    if (min && max) return `S/ ${min} - ${max}`;
    if (min) return `Desde S/ ${min}`;
    if (max) return `Hasta S/ ${max}`;
    return null;
  }

  function listLines(text) {
    return String(text || '').split('\n').map(s => s.trim()).filter(Boolean);
  }

  function jobCardHtml(job) {
    const tags = [job.departamento, job.modalidad, job.tipoContrato, job.nivelExperiencia].filter(Boolean);
    const vac = job.vacantes || 1;
    const salary = formatSalary(job);
    return `
      <article class="project-card">
        <div class="project-card__top">
          <span class="project-card__logo">💼</span>
          <div>
            <h3>${esc(job.titulo)}</h3>
            <span class="project-card__tag">${esc(tags.join(' · '))}</span>
          </div>
        </div>
        <p class="project-card__desc">${esc(job.descripcion || '')}</p>
        ${salary ? `<p class="project-card__desc" style="color:var(--accent);font-weight:700;margin-top:-8px">${esc(salary)}</p>` : ''}
        <div class="project-card__foot">
          <strong>${vac} vacante${vac > 1 ? 's' : ''}</strong>
          <button type="button" class="case-visit-btn" data-apply-job="${esc(job.id)}">↗ Postular</button>
        </div>
      </article>
    `;
  }

  async function loadJobs() {
    try {
      const res = await fetch(ANALYTICS_API + '/api/public/jobs');
      const data = await res.json();
      const jobs = (data.ok && data.data) || [];
      if (!jobs.length) {
        jobsListEl.innerHTML = '<p style="color:#9aa3af">No hay puestos abiertos por ahora — vuelve pronto.</p>';
        return;
      }
      jobsListEl.innerHTML = jobs.map(jobCardHtml).join('');
      jobsListEl.querySelectorAll('[data-apply-job]').forEach(btn =>
        btn.addEventListener('click', () => openApply(btn.dataset.applyJob)));
    } catch (_) {
      jobsListEl.innerHTML = '<p style="color:#9aa3af">No se pudieron cargar los puestos. Intenta más tarde.</p>';
    }
  }

  async function openApply(jobId) {
    applyInfo.innerHTML = '';
    applyContent.innerHTML = '<p style="font-size:.85rem;color:#6b7280">Cargando...</p>';
    applyTitle.textContent = 'Postular';
    applySub.textContent = '';
    hideHeaderAlert();
    applyWindow.classList.add('is-open');
    applyWindow.setAttribute('aria-hidden', 'false');

    try {
      const res = await fetch(`${ANALYTICS_API}/api/public/jobs/${encodeURIComponent(jobId)}`);
      const data = await res.json();
      if (!data.ok) {
        showHeaderAlert('error', data.error || 'No se pudo cargar la oferta.');
        return;
      }
      const job = data.data;
      applyTitle.textContent = job.titulo;
      applySub.textContent = [job.departamento, job.modalidad].filter(Boolean).join(' · ');
      track('job_apply_click', { label: job.titulo });
      renderApplyInfo(job);
      renderApplyForm(job);
    } catch (_) {
      showHeaderAlert('error', 'No se pudo cargar la oferta. Intenta más tarde.');
    }
  }

  function renderApplyInfo(job) {
    const vac = job.vacantes || 1;
    const tags = [
      job.departamento,
      job.modalidad,
      job.tipoContrato,
      job.nivelExperiencia,
      `${vac} vacante${vac > 1 ? 's' : ''}`,
    ].filter(Boolean);
    const salary = formatSalary(job);
    const beneficios = listLines(job.beneficios);
    const habilidades = listLines(job.habilidades);
    applyInfo.innerHTML = `
      <div class="apply-info__tags">${tags.map(t => `<span class="apply-tag">${esc(t)}</span>`).join('')}</div>
      ${salary ? `<div class="apply-info__section"><h4>Salario</h4><p>${esc(salary)}</p></div>` : ''}
      ${job.descripcion ? `<div class="apply-info__section"><h4>Descripción</h4><p>${esc(job.descripcion)}</p></div>` : ''}
      ${job.requisitos ? `<div class="apply-info__section"><h4>Requisitos</h4><p>${esc(job.requisitos)}</p></div>` : ''}
      ${habilidades.length ? `<div class="apply-info__section"><h4>Habilidades clave</h4><ul class="apply-info__list">${habilidades.map(h => `<li>${esc(h)}</li>`).join('')}</ul></div>` : ''}
      ${beneficios.length ? `<div class="apply-info__section"><h4>Beneficios</h4><ul class="apply-info__list">${beneficios.map(b => `<li>${esc(b)}</li>`).join('')}</ul></div>` : ''}
    `;
  }

  function renderApplyForm(job) {
    const preguntas = job.preguntas || [];
    applyContent.innerHTML = `
      <form id="apply-form">
        <div class="field"><label>Nombre *</label><input type="text" name="nombre" required></div>
        <div class="field"><label>Apellido *</label><input type="text" name="apellido" required></div>
        <div class="field"><label>Email *</label><input type="email" name="email" required></div>
        <div class="field"><label>Teléfono</label><input type="tel" name="telefono"></div>
        ${preguntas.map((p, i) => `
          <div class="field">
            <label>${esc(p.pregunta)} *</label>
            <textarea name="q_${i}" required rows="2"></textarea>
          </div>
        `).join('')}
        <div class="field">
          <label>Tu CV (PDF o Word) *</label>
          <label class="apply-file" id="apply-file-label">
            <span class="apply-file__icon">📎</span>
            <span class="apply-file__text" id="apply-file-text"><strong>Elegir archivo</strong><span>PDF o Word, máx. 10MB</span></span>
            <input type="file" name="cv" accept=".pdf,.doc,.docx" required>
          </label>
        </div>
        <label class="apply-consent" style="display:flex;gap:10px;align-items:flex-start;font-size:13px;line-height:1.45;margin:4px 0 14px;cursor:pointer">
          <input type="checkbox" name="acepta_privacidad" required style="margin-top:3px;width:16px;height:16px;flex:none">
          <span>Acepto que QUBIRA S.A.C. trate mis datos personales para este proceso de selección, según la <a href="politica-privacidad.html" target="_blank" rel="noopener">Política de Privacidad</a> (Ley N.° 29733). *</span>
        </label>
        <button type="submit" class="apply-submit">Enviar postulación</button>
      </form>
    `;
    const form = applyContent.querySelector('#apply-form');
    const fileInput = form.querySelector('input[type="file"]');
    const fileText = applyContent.querySelector('#apply-file-text');
    fileInput.addEventListener('change', () => {
      const file = fileInput.files[0];
      fileText.innerHTML = file
        ? `<strong>${esc(file.name)}</strong><span>${(file.size / 1024 / 1024).toFixed(1)} MB — click para cambiar</span>`
        : '<strong>Elegir archivo</strong><span>PDF o Word, máx. 10MB</span>';
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideHeaderAlert();
      const submitBtn = form.querySelector('.apply-submit');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Enviando...';

      const fd = new FormData();
      fd.append('nombre', form.nombre.value.trim());
      fd.append('apellido', form.apellido.value.trim());
      fd.append('email', form.email.value.trim());
      fd.append('telefono', form.telefono.value.trim());
      const respuestas = preguntas.map((p, i) => ({
        preguntaId: p.id,
        respuesta: form.querySelector(`[name="q_${i}"]`).value.trim(),
      }));
      fd.append('respuestas', JSON.stringify(respuestas));
      const cvFile = form.cv.files[0];
      if (cvFile) fd.append('cv', cvFile);

      try {
        const res = await fetch(`${ANALYTICS_API}/api/public/jobs/${encodeURIComponent(job.id)}/postular`, {
          method: 'POST', body: fd,
        });
        const data = await res.json();
        if (data.ok) {
          track('job_apply_submit', { label: job.titulo });
          showHeaderAlert('success', '¡Listo! Recibimos tu postulación, te contactaremos pronto.');
          setTimeout(closeApply, 1400);
        } else {
          showHeaderAlert('error', data.error || 'No se pudo enviar tu postulación.');
          submitBtn.disabled = false;
          submitBtn.textContent = 'Enviar postulación';
        }
      } catch (_) {
        showHeaderAlert('error', 'No se pudo enviar tu postulación. Revisa tu conexión.');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Enviar postulación';
      }
    });
  }

  loadJobs();
}
initJobsBoard();

/* ============================================================
   AUTO-RELOAD SILENCIOSO — detecta cambios cada 15s y actualiza
   automáticamente sin aviso, con fade suave.
   ============================================================ */
(function liveReload() {
  const POLL_MS = 15_000;
  let knownTag  = null;
  let timer     = null;

  /* Fade-out suave → recarga transparente para el usuario */
  function silentReload() {
    document.documentElement.style.transition = 'opacity .45s ease';
    document.documentElement.style.opacity    = '0';
    setTimeout(() => location.reload(true), 460);
  }

  async function check() {
    try {
      const res = await fetch(location.pathname, {
        method: 'HEAD',
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' }
      });
      const tag = res.headers.get('etag') || res.headers.get('last-modified');
      if (!tag) return;

      if (knownTag !== null && tag !== knownTag) {
        clearInterval(timer);
        silentReload();
      }
      knownTag = tag;
    } catch { /* error de red — ignorar */ }
  }

  setTimeout(() => {
    check();
    timer = setInterval(check, POLL_MS);
  }, 4000);
})();

/* ============================================================
   ENLACE DE LOGIN CENTRALIZADO CON REGISTRO DE UBICACIÓN GPS
   ============================================================ */
(function setupLoginLinks() {
  const isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  const centralLoginBase = isLocal
    ? 'http://localhost:5500/login.html'
    : 'https://qubira-login.vercel.app/login.html';

  const returnUrl = encodeURIComponent(window.location.origin + '/qubiralogin.html');
  const targetHref = `${centralLoginBase}?redirect=${returnUrl}`;

  document.querySelectorAll('a[href*="qubiralogin.html"], a.qubira-login-link').forEach((link) => {
    link.href = targetHref;
  });
})();


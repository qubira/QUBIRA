/* ============================================================
   QUBIRA — Página «Presencia regional» (presencia.html).
   Genera el mapa de puntos de Sudamérica, los pines y arcos desde Lima,
   las cifras, la ruta, las tarjetas por país y las animaciones.
   Los países salen de window.QB_PRESENCIA (presencia.js).
   ============================================================ */
(function () {
  const { PAISES, BANDERAS, ESTADOS, representanteHTML = () => '' } = window.QB_PRESENCIA || { PAISES: [], BANDERAS: {}, ESTADOS: {} };
  const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = id => document.getElementById(id);

  // ─── Mapa de puntos de Sudamérica (contorno aproximado lon/lat) ──────────
  const CONTORNO = [[-77.5,8.5],[-75,11],[-71.5,12.4],[-68,10.6],[-63,10.7],[-60,8.5],[-57,6],[-52,5],[-50,1.5],[-48,-1],[-44,-2.5],[-39,-3.5],[-35,-5.5],[-35,-9],
    [-38.5,-13],[-39,-17.5],[-41,-22],[-44.5,-23.5],[-48.5,-26.5],[-48.6,-28.5],[-52,-32],[-53.5,-34],[-57,-35],[-57.5,-38],[-62,-39],[-65,-41],[-64,-42.5],
    [-65.5,-45],[-67.5,-46.5],[-66,-48],[-68.5,-50.5],[-68.5,-52.5],[-66,-55],[-70,-55.5],[-74.5,-52.5],[-75.5,-48],[-74,-44],[-73.5,-40],[-73.5,-37],
    [-71.6,-33],[-71.4,-28],[-70.5,-23],[-70.3,-18.5],[-76,-14],[-79.5,-7.5],[-81.3,-4.5],[-80.5,-1],[-80,1.5],[-78.8,2.5],[-77.3,4],[-77.5,8.5]];
  const LON0 = -83, LAT0 = 14, ESC = 10; // proyección equirectangular simple
  const px = lon => (lon - LON0) * ESC, py = lat => (LAT0 - lat) * ESC;
  function dentro(x, y) { // punto en polígono (ray casting)
    let c = false;
    for (let i = 0, j = CONTORNO.length - 1; i < CONTORNO.length; j = i++) {
      const [xi, yi] = CONTORNO[i], [xj, yj] = CONTORNO[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  function mapa() {
    const cont = $('pr-mapa'); if (!cont) return;
    const W = px(-33), H = py(-57), PASO = 1.5;
    const sede = PAISES.find(p => p.estado === 'activo') || PAISES[0];
    let puntos = '';
    for (let lat = 13; lat >= -56; lat -= PASO) for (let lon = -82; lon <= -34; lon += PASO) {
      if (!dentro(lon, lat)) continue;
      const cerca = PAISES.some(p => Math.hypot(p.lon - lon, p.lat - lat) < 3.2);
      puntos += `<circle class="dot${cerca ? ' on' : ''}" cx="${px(lon).toFixed(1)}" cy="${py(lat).toFixed(1)}" r="${cerca ? 3.6 : 3}"/>`;
    }
    const color = { activo: 'var(--accent, #77f2c8)', pronto: 'var(--accent-2, #7b61ff)', plan: 'var(--accent-3, #ffb86b)' };
    const arcos = PAISES.filter(p => p !== sede).map((p, i) => {
      const x1 = px(sede.lon), y1 = py(sede.lat), x2 = px(p.lon), y2 = py(p.lat);
      const cx = (x1 + x2) / 2 + (y2 - y1) * 0.25, cy = (y1 + y2) / 2 - Math.abs(x2 - x1) * 0.35 - 40;
      const d = `M${x1},${y1} Q${cx},${cy} ${x2},${y2}`;
      return `<path class="pr-arco" d="${d}" stroke="url(#prGrad${i})" style="--d:${0.5 + i * 0.6}s"/>
        <linearGradient id="prGrad${i}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="#77f2c8"/><stop offset="1" stop-color="${p.estado === 'pronto' ? '#7b61ff' : '#ffb86b'}"/></linearGradient>
        ${reducir ? '' : `<circle r="4" fill="#fff"><animateMotion dur="${3 + i}s" begin="${2 + i * 0.6}s" repeatCount="indefinite" path="${d}"/></circle>`}`;
    }).join('');
    const pines = PAISES.map(p => {
      const x = px(p.lon), y = py(p.lat), izq = p.lon > -65; // etiqueta a la izquierda si está al este
      return `<g class="pr-pin ${p.estado}" data-pais="${p.codigo}" tabindex="0" role="button" aria-label="${p.nombre}: ${ESTADOS[p.estado]}">
        <circle class="halo" cx="${x}" cy="${y}" r="9" fill="${color[p.estado]}" opacity=".6"/>
        <circle class="nucleo" cx="${x}" cy="${y}" r="7" fill="${color[p.estado]}" stroke="#fff" stroke-width="2.5"/>
        <text x="${izq ? x + 14 : x - 14}" y="${y - 3}" text-anchor="${izq ? 'start' : 'end'}">${p.nombre}</text>
        <text class="sub" x="${izq ? x + 14 : x - 14}" y="${y + 12}" text-anchor="${izq ? 'start' : 'end'}">${p.ciudad} · ${ESTADOS[p.estado]}</text>
      </g>`;
    }).join('');
    cont.innerHTML = `<svg viewBox="-10 -10 ${W + 20} ${H + 20}" role="group" aria-label="Mapa de nuestra presencia en Sudamérica">${puntos}${arcos}${pines}</svg>`;
    // Representante de la sede principal, anclada a su pin en el mapa
    const rep = sede.representante;
    if (rep) {
      const x = ((px(sede.lon) + 10) / (W + 20) * 100).toFixed(2), y = ((py(sede.lat) + 10) / (H + 20) * 100).toFixed(2);
      const esc = t => String(t || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      cont.insertAdjacentHTML('beforeend', `<figure class="pr-mapa-rep" style="--x:${x}%;--y:${y}%">
          <img src="${esc(rep.foto)}" alt="${esc(rep.nombre)}, ${esc(rep.cargo)}" width="480" height="576" decoding="async">
          <figcaption><small>Representante en ${esc(sede.nombre)}</small><b>${esc(rep.nombre)}</b><span>${esc(rep.cargo)}</span></figcaption>
        </figure>`);
    }
    // Al tocar un pin, baja a la tarjeta de ese país
    cont.querySelectorAll('.pr-pin').forEach(g => {
      const ir = () => document.getElementById('pais-' + g.dataset.pais)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      g.addEventListener('click', ir); g.addEventListener('keydown', e => { if (e.key === 'Enter') ir(); });
    });
    requestAnimationFrame(() => cont.classList.add('animar'));
    // Paralaje suave con el mouse
    if (!reducir) {
      const hero = document.querySelector('.pr-hero');
      hero?.addEventListener('mousemove', e => {
        const r = hero.getBoundingClientRect(), dx = (e.clientX - r.left) / r.width - .5, dy = (e.clientY - r.top) / r.height - .5;
        cont.style.transform = `translate(${dx * -16}px, ${dy * -12}px) rotate(${dx * -1.2}deg)`;
      });
      hero?.addEventListener('mouseleave', () => { cont.style.transform = ''; });
    }
  }

  // ─── Contenido generado desde la lista de países ──────────────────────────
  function contenido() {
    const activos = PAISES.filter(p => p.estado === 'activo').length;
    const enCamino = PAISES.filter(p => p.estado !== 'activo').length;
    const chips = $('pr-chips');
    if (chips) chips.innerHTML = PAISES.map(p => `<span class="pr-chip ${p.estado}">${BANDERAS[p.codigo] || ''}${p.nombre}<i>${ESTADOS[p.estado]}</i></span>`).join('');
    const cifras = $('pr-cifras');
    if (cifras) cifras.innerHTML = [
      [activos, activos === 1 ? 'país con sede activa' : 'países con sede activa'],
      [enCamino, 'países en nuestra ruta de expansión'],
      [PAISES.length, 'mercados en Latinoamérica'],
      [3, 'husos horarios cercanos para trabajar en tiempo real'],
    ].map(([n, t], i) => `<div class="pr-cifra pr-ap" style="--d:${i * 0.08}s"><b data-n="${n}">0</b><span>${t}</span></div>`).join('');
    const ruta = $('pr-ruta');
    if (ruta) {
      ruta.style.setProperty('--n', PAISES.length + 1);
      ruta.innerHTML = '<div class="pr-ruta__base"></div><div class="pr-ruta__fill" id="pr-ruta-fill"></div>' +
        PAISES.map((p, i) => `<div class="pr-paso ${p.estado} pr-ap" style="--d:${i * 0.12}s"><small>${p.fase} · ${ESTADOS[p.estado]}</small><h3>${p.nombre}</h3><p><b>${p.etiqueta}.</b> ${p.detalle}</p></div>`).join('') +
        `<div class="pr-paso pr-ap" style="--d:${PAISES.length * 0.12}s"><small>Fase ${PAISES.length + 1} · Lo que viene</small><h3>Más países</h3><p>Seguimos abriendo camino en Latinoamérica. Tu país puede ser el siguiente.</p></div>`;
    }
    const servicios = ['Desarrollo web', 'Apps móviles', 'Sistemas a medida', 'Automatización e IA', 'UX / UI', 'Soporte y mantenimiento'];
    const lista = $('pr-paises');
    if (lista) lista.innerHTML = PAISES.map(p => `<article class="pr-pais ${p.estado} pr-ap" id="pais-${p.codigo}">
        <div class="pr-pais__visual"><div class="pr-pais__glow"></div><div class="pr-bandera">${BANDERAS[p.codigo] || ''}</div></div>
        <div class="pr-pais__info">
          <small>${p.fase}</small>
          <h3>${p.nombre}</h3>
          <span class="pr-estado"><i></i>${ESTADOS[p.estado]}</span>
          <p><b>${p.etiqueta}.</b> ${p.detalle}</p>
          <div class="pr-datos">
            <div><small>CIUDAD</small><b>${p.ciudad}</b></div>
            <div><small>HUSO HORARIO</small><b>${p.huso}</b></div>
            <div><small>ESTADO</small><b>${p.fecha}</b></div>
          </div>
          ${representanteHTML(p, 'pr-rep')}
          <div class="pr-servicios">${servicios.map(s => `<span>${s}</span>`).join('')}</div>
        </div>
      </article>`).join('');
  }

  // ─── Animaciones al hacer scroll ──────────────────────────────────────────
  function contar(el) {
    const fin = +el.dataset.n, t0 = performance.now(), dur = 1400;
    const paso = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(fin * e); if (k < 1) requestAnimationFrame(paso); };
    reducir ? (el.textContent = fin) : requestAnimationFrame(paso);
  }
  function animaciones() {
    const io = new IntersectionObserver(entradas => entradas.forEach(en => {
      if (!en.isIntersecting) return;
      en.target.classList.add('visto');
      en.target.querySelectorAll('[data-n]').forEach(contar);
      io.unobserve(en.target);
    }), { threshold: 0.18 });
    document.querySelectorAll('.pr-ap').forEach(el => io.observe(el));
    // La línea de la ruta se llena según el avance del scroll
    const ruta = $('pr-ruta'), fill = $('pr-ruta-fill');
    if (ruta && fill) {
      const actualizar = () => {
        const r = ruta.getBoundingClientRect(), vh = innerHeight;
        const k = Math.max(0, Math.min(1, (vh * 0.85 - r.top) / (r.height + vh * 0.35)));
        const vertical = matchMedia('(max-width: 720px)').matches;
        fill.style.width = vertical ? '3px' : (k * 100) + '%';
        fill.style.height = vertical ? (k * 100) + '%' : '3px';
      };
      addEventListener('scroll', actualizar, { passive: true }); addEventListener('resize', actualizar); actualizar();
    }
  }

  function iniciar() { contenido(); mapa(); animaciones(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();

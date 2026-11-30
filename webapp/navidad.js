/* ============================================================
   QUBIRA — Temporada de Navidad (20 de noviembre al 6 de enero).
   Agrega la guirnalda de luces, el gorro sobre el logo, el saludo
   del hero y una nieve suave que se puede apagar. Fuera de fecha
   no hace nada. Con "reducir movimiento" no hay nieve.
   ============================================================ */
(function () {
  const hoy = new Date(), mes = hoy.getMonth(), dia = hoy.getDate();
  const enTemporada = (mes === 10 && dia >= 20) || mes === 11 || (mes === 0 && dia <= 6);
  if (!enTemporada) return;
  document.documentElement.classList.add('navidad');

  const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COLORES = ['#ff5a5f', '#f5c451', '#3dd68c', '#77f2c8', '#ff9f43'];

  function iniciar() {
    // ─── Guirnalda: focos colgando de un cable ondulado ───
    const barra = document.querySelector('.header__inner');
    if (barra && !barra.querySelector('.nv-guirnalda')) {
      const g = document.createElement('div');
      g.className = 'nv-guirnalda';
      g.setAttribute('aria-hidden', 'true');
      barra.appendChild(g);
      const pintar = () => {
        const ancho = g.clientWidth;
        if (!ancho) return;
        const paso = ancho < 500 ? 34 : 46;
        const n = Math.max(6, Math.floor(ancho / paso));
        const tramo = ancho / n;
        let d = 'M0 2';
        for (let i = 0; i < n; i++) d += ` Q${(i + 0.5) * tramo} 14 ${(i + 1) * tramo} 2`;
        let focos = '';
        for (let i = 0; i < n; i++) {
          const x = (i + 0.5) * tramo;
          focos += `<span class="nv-foco" style="left:${x.toFixed(1)}px;--y:7px;--c:${COLORES[i % COLORES.length]};--d:${((i * 0.37) % 2.6).toFixed(2)}s"></span>`;
        }
        g.innerHTML = `<svg viewBox="0 0 ${ancho} 22" preserveAspectRatio="none"><path d="${d}"/></svg>${focos}`;
      };
      pintar();
      let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(pintar, 150); });
    }

    // ─── Gorro navideño sobre el logo de la barra ───
    const marca = document.querySelector('.header .brand');
    if (marca && !marca.querySelector('.nv-gorro')) {
      marca.insertAdjacentHTML('afterbegin',
        '<svg class="nv-gorro" viewBox="0 0 30 26" aria-hidden="true">' +
        '<path d="M4 20 C6 9 14 2 24 5 C20 8 19 13 20 20 Z" fill="#e5383b"/>' +
        '<path d="M24 5 C27 7 28 10 27 13" fill="none" stroke="#e5383b" stroke-width="3" stroke-linecap="round"/>' +
        '<circle cx="27" cy="14" r="3" fill="#fff"/>' +
        '<rect x="2" y="18" width="20" height="6" rx="3" fill="#fff"/></svg>');
    }

    // ─── Saludo en el hero del inicio ───
    const insignia = document.querySelector('.hero__badge');
    if (insignia && !insignia.querySelector('.nv-saludo')) {
      const s = document.createElement('span');
      s.className = 'nv-saludo';
      s.textContent = 'Felices fiestas 🎄';
      insignia.appendChild(s);
    }

    if (!reducir) nieve();
  }

  // ─── Nieve suave en un canvas; se pausa con la pestaña oculta ───
  function nieve() {
    let activa = true;
    try { activa = localStorage.getItem('qb_nieve') !== 'off'; } catch (_) {}

    const canvas = document.createElement('canvas');
    canvas.className = 'nv-nieve';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'nv-interruptor';
    boton.textContent = '❄';
    document.body.appendChild(boton);

    let W, H, dpr, copos = [], corriendo = false, ultimo = 0;
    function medir() {
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = innerWidth; H = innerHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(70, W / 22));
      copos = Array.from({ length: n }, () => nuevo(true));
    }
    function nuevo(alInicio) {
      const r = 0.8 + Math.random() * 2.2;
      return { x: Math.random() * W, y: alInicio ? Math.random() * H : -6, r,
        v: 18 + r * 14, f: Math.random() * Math.PI * 2, a: 0.35 + Math.random() * 0.5 };
    }
    function cuadro(t) {
      if (!corriendo) return;
      const dt = Math.min(0.05, (t - (ultimo || t)) / 1000); ultimo = t;
      ctx.clearRect(0, 0, W, H);
      for (const c of copos) {
        c.y += c.v * dt;
        c.f += dt * 0.8;
        c.x += Math.sin(c.f) * 0.3;
        if (c.y > H + 6) Object.assign(c, nuevo(false));
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${c.a})`;
        ctx.fill();
      }
      requestAnimationFrame(cuadro);
    }
    function arrancar() { if (corriendo || !activa || document.hidden) return; corriendo = true; ultimo = 0; requestAnimationFrame(cuadro); }
    function parar() { corriendo = false; ctx.clearRect(0, 0, W, H); }
    function estado() {
      boton.setAttribute('aria-pressed', String(activa));
      boton.setAttribute('aria-label', activa ? 'Desactivar la nieve' : 'Activar la nieve');
      boton.title = boton.getAttribute('aria-label');
    }

    boton.addEventListener('click', () => {
      activa = !activa;
      try { localStorage.setItem('qb_nieve', activa ? 'on' : 'off'); } catch (_) {}
      estado();
      activa ? arrancar() : parar();
    });
    document.addEventListener('visibilitychange', () => { document.hidden ? (corriendo = false) : arrancar(); });
    let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(medir, 150); });

    medir(); estado(); arrancar();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();

/* ============================================================
   QUBIRA — Mejoras UX/UI de la página de inicio.
   - Cifras reales (de /api/estadisticas) que cuentan al aparecer.
   - Testimonios: SOLO se muestran si hay testimonios reales en TESTIMONIOS.
   - Cotizador de 5 pasos que arma el mensaje y lo abre en WhatsApp
     (no guarda datos en ningún servidor).
   - Barra fija «Cotizar / WhatsApp» en celular.
   ============================================================ */
(function () {
  const WHATSAPP = '51924687363';
  const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Testimonios reales de clientes. Mientras esté vacía, la sección no aparece.
     Ejemplo:
     { texto: 'Nos entregaron el sistema a tiempo y…', nombre: 'Nombre Apellido', cargo: 'Gerente General', empresa: 'Empresa S.A.C.', foto: '' } */
  const TESTIMONIOS = [];

  // ─── Cifras ──────────────────────────────────────────────────────────
  function contar(el, fin) {
    if (reducir) { el.textContent = fin; return; }
    const t0 = performance.now(), dur = 1600;
    const paso = t => { const k = Math.min(1, (t - t0) / dur); el.textContent = Math.round(fin * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(paso); };
    requestAnimationFrame(paso);
  }
  async function cifras() {
    const cont = document.getElementById('mx-cifras');
    if (!cont) return;
    const paises = (window.QB_PRESENCIA?.PAISES || []).length || 3;
    let d = null;
    try { const r = await fetch('/api/estadisticas'); if (r.ok) d = await r.json(); } catch (_) {}
    const items = [];
    if (d?.proyectos) items.push([d.proyectos, 'proyectos desarrollados y en curso']);
    if (d?.clientes) items.push([d.clientes, 'empresas confían en nosotros']);
    if (d?.casos) items.push([d.casos, 'casos de éxito publicados']);
    items.push([paises, 'países en nuestra ruta regional']);
    cont.innerHTML = items.map(([n]) => `<div class="mx-cifra"><b data-n="${n}">0</b><span></span></div>`).join('');
    cont.querySelectorAll('.mx-cifra span').forEach((s, i) => { s.textContent = items[i][1]; });
    cont.style.gridTemplateColumns = `repeat(${items.length}, 1fr)`;
    if (items.length < 4) cont.classList.add('pocas');
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.querySelectorAll('[data-n]').forEach(b => contar(b, +b.dataset.n));
      io.disconnect();
    }), { threshold: .3 });
    io.observe(cont);
  }

  // ─── Testimonios ─────────────────────────────────────────────────────
  function testimonios() {
    const sec = document.getElementById('testimonios');
    if (!sec) return;
    if (!TESTIMONIOS.length) { sec.remove(); return; }
    const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    sec.querySelector('.mx-testimonios').innerHTML = TESTIMONIOS.map(t => `<article class="mx-testimonio reveal">
      <blockquote>${esc(t.texto)}</blockquote>
      <footer>${t.foto ? `<img src="${esc(t.foto)}" alt="" loading="lazy">` : `<span class="ini">${esc((t.nombre || '?').split(' ').map(x => x[0]).slice(0, 2).join(''))}</span>`}
        <div><b>${esc(t.nombre)}</b><span>${esc(t.cargo)}${t.empresa ? ' · ' + esc(t.empresa) : ''}</span></div></footer>
    </article>`).join('');
  }

  // ─── Cotizador ───────────────────────────────────────────────────────
  const PASOS = [
    { clave: 'tipo', titulo: '¿Qué necesitas construir?', ayuda: 'Elige la opción que más se parece a tu proyecto.', multiple: false, opciones: [
      ['🌐', 'Página web corporativa'], ['🛒', 'Tienda en línea'], ['🧩', 'Sistema a medida / ERP'], ['📱', 'Aplicación móvil'], ['🤖', 'Automatización o IA'], ['✨', 'Otro / aún no lo sé'] ] },
    { clave: 'funciones', titulo: '¿Qué funciones debería tener?', ayuda: 'Puedes elegir varias. Si no estás seguro, déjalo en blanco.', multiple: true, opciones: [
      ['🔐', 'Usuarios e inicio de sesión'], ['💳', 'Pagos en línea'], ['🗂️', 'Panel administrativo'], ['📊', 'Reportes y estadísticas'], ['🔗', 'Integración con otros sistemas'], ['💬', 'Chatbot o WhatsApp'], ['🌎', 'Varios idiomas'], ['🧾', 'Facturación electrónica'] ] },
    { clave: 'plazo', titulo: '¿Para cuándo lo necesitas?', ayuda: 'Nos ayuda a planificar el equipo.', multiple: false, opciones: [
      ['⚡', 'Lo antes posible'], ['📅', 'En 1 a 3 meses'], ['🗓️', 'En más de 3 meses'], ['🤔', 'Aún no lo sé'] ] },
    { clave: 'presupuesto', titulo: '¿Tienes un presupuesto en mente?', ayuda: 'Es solo una referencia: te propondremos la mejor solución para tu caso.', multiple: false, opciones: [
      ['💬', 'Prefiero conversarlo'], ['💵', 'Hasta S/ 3,000'], ['💰', 'S/ 3,000 – 10,000'], ['🏦', 'S/ 10,000 – 30,000'], ['🚀', 'Más de S/ 30,000'] ] },
  ];
  const resp = { tipo: [], funciones: [], plazo: [], presupuesto: [] };
  /* Medición del embudo: cada paso queda como un clic «Cotizador · …» en los dos contadores
     (estadística anónima: sin identificador ni datos de la persona). */
  const NOMBRES_PASO = ['1 Tipo de proyecto', '2 Funciones', '3 Plazo', '4 Presupuesto', '5 Contacto'];
  const vistos = new Set();
  function marcar(etiqueta) {
    try { window.qbEvento && window.qbEvento(etiqueta); } catch (_) {}
    try { typeof track === 'function' && track('click', { label: etiqueta }); } catch (_) {}
  }
  let paso = 0, modal = null;

  function crearModal() {
    modal = document.createElement('div');
    modal.className = 'mx-modal';
    modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-label', 'Cotiza tu proyecto');
    modal.innerHTML = '<div class="mx-caja"><div class="mx-caja__top"><b>Cotiza tu proyecto</b><button type="button" class="mx-cerrar" aria-label="Cerrar">×</button></div><div class="mx-progreso"><i></i></div><div class="mx-cuerpo"></div></div>';
    document.body.appendChild(modal);
    modal.addEventListener('click', e => { if (e.target === modal || e.target.closest('.mx-cerrar')) cerrar(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && modal.classList.contains('abierto')) cerrar(); });
  }
  function abrir() {
    if (!modal) crearModal();
    paso = 0; vistos.clear(); marcar('Cotizador · 0 Abierto'); pintarPaso();
    modal.classList.add('abierto'); document.documentElement.style.overflow = 'hidden';
  }
  function cerrar() { modal.classList.remove('abierto'); document.documentElement.style.overflow = ''; }

  function pintarPaso() {
    const total = PASOS.length + 1;
    modal.querySelector('.mx-progreso i').style.width = ((paso + 1) / total * 100) + '%';
    if (!vistos.has(paso)) { vistos.add(paso); if (paso > 0) marcar('Cotizador · ' + NOMBRES_PASO[paso]); }
    const cuerpo = modal.querySelector('.mx-cuerpo');
    if (paso < PASOS.length) {
      const p = PASOS[paso];
      cuerpo.innerHTML = `<div class="mx-paso-c"><h3></h3><p></p><div class="mx-opciones">${p.opciones.map((o, i) => `<button type="button" class="mx-op${resp[p.clave].includes(o[1]) ? ' sel' : ''}" data-i="${i}"><span class="e">${o[0]}</span><span class="t"></span></button>`).join('')}</div></div>
        <div class="mx-nav">${paso ? '<button type="button" class="mx-atras">← Atrás</button>' : ''}<button type="button" class="mx-sig">Continuar →</button></div>`;
      cuerpo.querySelector('h3').textContent = `${paso + 1}. ${p.titulo}`;
      cuerpo.querySelector('.mx-paso-c > p').textContent = p.ayuda;
      cuerpo.querySelectorAll('.mx-op .t').forEach((t, i) => { t.textContent = p.opciones[i][1]; });
      const sig = cuerpo.querySelector('.mx-sig');
      const validar = () => { sig.disabled = !p.multiple && !resp[p.clave].length; };
      cuerpo.querySelectorAll('.mx-op').forEach(b => b.addEventListener('click', () => {
        const valor = p.opciones[+b.dataset.i][1];
        if (p.multiple) {
          resp[p.clave] = resp[p.clave].includes(valor) ? resp[p.clave].filter(v => v !== valor) : [...resp[p.clave], valor];
          b.classList.toggle('sel');
        } else {
          resp[p.clave] = [valor];
          cuerpo.querySelectorAll('.mx-op').forEach(x => x.classList.toggle('sel', x === b));
          setTimeout(() => { paso++; pintarPaso(); }, 220); // una sola opción: avanza solo
        }
        validar();
      }));
      validar();
      sig.addEventListener('click', () => { paso++; pintarPaso(); });
    } else {
      cuerpo.innerHTML = `<div class="mx-paso-c"><h3>5. ¿Cómo te contactamos?</h3><p>Revisa tu resumen. Al enviar se abrirá WhatsApp con el mensaje listo.</p>
          <div class="mx-resumen"></div>
          <div class="mx-campos">
            <label>Tu nombre *<input type="text" id="mx-nombre" autocomplete="name" required></label>
            <label>Empresa (opcional)<input type="text" id="mx-empresa" autocomplete="organization"></label>
            <label>Cuéntanos algo más (opcional)<textarea id="mx-detalle" rows="3" placeholder="Ej.: necesitamos controlar el inventario de 3 tiendas…"></textarea></label>
          </div>
          <label class="mx-consent"><input type="checkbox" id="mx-acepta"> <span>Acepto que QUBIRA S.A.C. use estos datos para responder mi cotización, según la <a href="politica-privacidad.html#datos" target="_blank" rel="noopener">Política de Privacidad</a> (Ley N.° 29733). *</span></label>
          <p class="mx-nota">Este sitio no guarda estos datos: solo arman tu mensaje, que tú envías por WhatsApp.</p></div>
        <div class="mx-nav"><button type="button" class="mx-atras">← Atrás</button><button type="button" class="mx-sig mx-enviar" disabled>Enviar por WhatsApp</button></div>`;
      const lineas = [['Proyecto', resp.tipo], ['Funciones', resp.funciones], ['Plazo', resp.plazo], ['Presupuesto', resp.presupuesto]];
      const res = cuerpo.querySelector('.mx-resumen');
      lineas.forEach(([k, v]) => { const d = document.createElement('div'); d.innerHTML = '<b></b> '; d.querySelector('b').textContent = k + ':'; d.append(v.length ? v.join(', ') : '—'); res.appendChild(d); });
      const nombre = cuerpo.querySelector('#mx-nombre'), enviar = cuerpo.querySelector('.mx-enviar');
      const acepta = cuerpo.querySelector('#mx-acepta');
      const habilitar = () => { enviar.disabled = !nombre.value.trim() || !acepta.checked; };
      nombre.addEventListener('input', habilitar); acepta.addEventListener('change', habilitar);
      nombre.focus();
      enviar.addEventListener('click', () => {
        if (!acepta.checked || !nombre.value.trim()) return;
        const emp = cuerpo.querySelector('#mx-empresa').value.trim(), det = cuerpo.querySelector('#mx-detalle').value.trim();
        const msg = `Hola QUBIRA 👋, quiero cotizar un proyecto.\n\n` +
          `👤 Nombre: ${nombre.value.trim()}${emp ? `\n🏢 Empresa: ${emp}` : ''}\n` +
          lineas.map(([k, v]) => `• ${k}: ${v.length ? v.join(', ') : 'por definir'}`).join('\n') +
          (det ? `\n\n📝 Detalle: ${det}` : '');
        window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
        marcar('Cotizador · 6 Enviado');
        if (resp.tipo[0]) marcar('Cotizador · Pide: ' + resp.tipo[0]);
        cerrar();
      });
    }
    cuerpo.querySelector('.mx-atras')?.addEventListener('click', () => { paso--; pintarPaso(); });
  }

  // ─── Barra fija en celular (aparece al pasar la portada) ─────────────
  function barra() {
    const b = document.createElement('div');
    b.className = 'mx-barra';
    b.innerHTML = `<button type="button" class="c" data-cotizar>📝 Cotizar proyecto</button><a class="w" href="https://wa.me/${WHATSAPP}" target="_blank" rel="noopener" data-wa="barra_movil">WhatsApp</a>`;
    document.body.appendChild(b);
    const hero = document.getElementById('hero');
    const actualizar = () => {
      const ver = !hero || hero.getBoundingClientRect().bottom < 0;
      b.classList.toggle('ver', ver); document.body.classList.toggle('mx-con-barra', ver && innerWidth <= 720);
    };
    addEventListener('scroll', actualizar, { passive: true }); addEventListener('resize', actualizar); actualizar();
  }

  function iniciar() {
    cifras(); testimonios(); barra();
    document.addEventListener('click', e => { if (e.target.closest('[data-cotizar]')) { e.preventDefault(); abrir(); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();

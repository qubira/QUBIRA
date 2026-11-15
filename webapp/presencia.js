/* ============================================================
   QUBIRA — Presencia regional.
   Para agregar un país: suma un objeto a PAISES.
   estado: 'activo' (sede operando) | 'pronto' (próxima apertura) | 'plan' (en el radar)
   bandera: clave de BANDERAS (agrega su SVG si es un país nuevo).
   ============================================================ */
(function () {
  const PAISES = [
    { codigo: 'pe', nombre: 'Perú', estado: 'activo', etiqueta: 'Sede principal', detalle: 'Nuestra casa matriz. Desde aquí diseñamos, desarrollamos y acompañamos cada proyecto.', fecha: 'Operando' },
    { codigo: 'ar', nombre: 'Argentina', estado: 'pronto', etiqueta: 'Próxima sede', detalle: 'Abrimos operaciones para acompañar de cerca a empresas argentinas.', fecha: 'Muy pronto' },
    { codigo: 'cl', nombre: 'Chile', estado: 'plan', etiqueta: 'En expansión', detalle: 'El siguiente paso de nuestra ruta por Latinoamérica.', fecha: 'Próximamente' },
  ];

  // Banderas simplificadas en SVG (sin escudos) — se ven igual en cualquier sistema
  const BANDERAS = {
    pe: '<svg viewBox="0 0 900 600" role="img" aria-label="Bandera de Perú"><rect width="900" height="600" fill="#fff"/><rect width="300" height="600" fill="#D91023"/><rect x="600" width="300" height="600" fill="#D91023"/></svg>',
    ar: '<svg viewBox="0 0 900 600" role="img" aria-label="Bandera de Argentina"><rect width="900" height="600" fill="#74ACDF"/><rect y="200" width="900" height="200" fill="#fff"/><g transform="translate(450 300)" fill="#F6B40E" stroke="#85340A" stroke-width="2"><circle r="42"/>' +
      Array.from({ length: 16 }, (_, i) => `<path transform="rotate(${i * 22.5})" d="M0 -48 L7 -78 L0 -72 L-7 -78Z"/>`).join('') + '</g></svg>',
    cl: '<svg viewBox="0 0 900 600" role="img" aria-label="Bandera de Chile"><rect width="900" height="600" fill="#fff"/><rect y="300" width="900" height="300" fill="#D52B1E"/><rect width="300" height="300" fill="#0039A6"/>' +
      '<path fill="#fff" d="M150 75 L176 155 L260 155 L192 204 L218 284 L150 235 L82 284 L108 204 L40 155 L124 155Z"/></svg>',
  };
  const ESTADOS = { activo: 'Sede activa', pronto: 'Próximamente', plan: 'En expansión' };

  function render() {
    const raiz = document.getElementById('presencia-ruta');
    if (!raiz) return;
    const activos = PAISES.filter(p => p.estado === 'activo').length;
    const pronto = PAISES.filter(p => p.estado === 'pronto').length;
    const plan = PAISES.filter(p => p.estado === 'plan').length;
    const cifras = document.getElementById('presencia-cifras');
    if (cifras) cifras.innerHTML = [
      [activos, activos === 1 ? 'país con sede activa' : 'países con sede activa'],
      [pronto, pronto === 1 ? 'nueva sede en camino' : 'nuevas sedes en camino'],
      [plan + '+', 'países en nuestro radar'],
    ].map(([n, t]) => `<div class="presencia__cifra"><b>${n}</b><span>${t}</span></div>`).join('');

    raiz.style.setProperty('--n', PAISES.length + 1);
    raiz.innerHTML = '<div class="presencia__linea" aria-hidden="true"></div>' +
      PAISES.map(p => `<article class="pais pais--${p.estado}">
          <span class="pais__punto" aria-hidden="true"></span>
          <div class="pais__bandera">${BANDERAS[p.codigo] || ''}</div>
          <span class="pais__estado"><i></i>${ESTADOS[p.estado]}</span>
          <h3 class="pais__nombre">${p.nombre}</h3>
          <p class="pais__detalle"><strong>${p.etiqueta}.</strong> ${p.detalle}</p>
          <span class="pais__fecha">${p.fecha}</span>
        </article>`).join('') +
      `<article class="pais pais--siguiente">
          <div class="pais__mas" aria-hidden="true">+</div>
          <h3 class="pais__nombre">Tu país</h3>
          <p class="pais__detalle">Seguimos creciendo. ¿Quieres que lleguemos a tu país?</p>
          <a href="#contact">Hablemos</a>
        </article>`;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render); else render();
})();

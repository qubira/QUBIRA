/* ============================================================
   QUBIRA — Aviso de cookies y privacidad.
   - Barra inferior: hasta elegir una opción la página se ve pero no se puede
     desplazar ni usar; cualquier intento resalta «Aceptar todas».
   - «Aceptar todas»: estadísticas completas. «Solo necesarias»: visita anónima,
     sin identificador en el navegador ni IP. Antes de elegir no se registra nada.
   - La elección (dato estrictamente necesario) se guarda en «qubira_cookies».
   - window.qubiraConfigurarCookies() vuelve a mostrar el aviso para cambiar la
     elección (enlace «Configuración de cookies» del pie de página).
   - En la página de la política el aviso no bloquea la lectura.
   ============================================================ */
(function () {
  var CLAVE = 'qubira_cookies', VERSION = 2;
  function leer() {
    try { var d = JSON.parse(localStorage.getItem(CLAVE) || 'null'); return d && d.v >= VERSION ? d : null; } catch (e) { return null; }
  }
  window.qubiraEleccion = function () { var d = leer(); return d ? (d.tipo === 'necesarias' ? 'necesarias' : 'todas') : null; };
  window.qubiraConsentimiento = function () { return window.qubiraEleccion() === 'todas'; };

  var css =
    '#qb-cookies-capa{position:fixed;inset:0;z-index:2147483645;background:rgba(10,12,20,.18)}' +
    '#qb-cookies{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483646;width:min(1000px,calc(100% - 24px));' +
    'background:#fff;color:#111827;border-radius:18px;box-shadow:0 20px 60px rgba(0,0,0,.4);padding:18px 20px;display:flex;gap:18px;align-items:center;' +
    'font:14px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;animation:qbcIn .35s ease}' +
    '@keyframes qbcIn{from{transform:translate(-50%,20px);opacity:0}to{transform:translate(-50%,0);opacity:1}}' +
    '#qb-cookies,#qb-cookies *,#qb-cookies-capa{cursor:auto!important}#qb-cookies button,#qb-cookies a{cursor:pointer!important}' +
    '#qb-cookies .ico{font-size:28px;flex:none}' +
    '#qb-cookies .txt{flex:1;min-width:0}#qb-cookies .txt b{display:block;font-size:15px;margin-bottom:3px}' +
    '#qb-cookies .txt span{color:#4b5563;font-size:13px}#qb-cookies a{color:#4f46e5;font-weight:700;text-decoration:underline}' +
    '#qb-cookies .aviso-mini{display:none;color:#4f46e5;font-size:12px;font-weight:700;margin-top:5px}#qb-cookies.intentando .aviso-mini{display:block}' +
    '#qb-cookies .btns{display:flex;gap:10px;flex:none;align-items:center}' +
    '#qb-cookies button{border-radius:12px;font:700 14px/1 inherit;white-space:nowrap;transition:transform .15s,box-shadow .2s,background .2s}' +
    '#qb-cookies .necesarias{border:1.5px solid #d1d5db;background:#fff;color:#374151;padding:13px 16px;font-size:13px}#qb-cookies .necesarias:hover{border-color:#111827;color:#111827}' +
    '#qb-cookies .todas{border:0;color:#fff;padding:15px 26px;font-size:15px;background:linear-gradient(135deg,#4f46e5,#7c3aed 55%,#db2777);box-shadow:0 8px 22px rgba(79,70,229,.45)}' +
    '#qb-cookies .todas:hover{transform:translateY(-1px);box-shadow:0 12px 28px rgba(79,70,229,.55)}' +
    '#qb-cookies .todas.llama{animation:qbcLlama .75s ease}' +
    '@keyframes qbcLlama{0%{transform:scale(1);box-shadow:0 0 0 0 rgba(124,58,237,.75)}30%{transform:scale(1.1)}50%{transform:scale(.97)}70%{transform:scale(1.05);box-shadow:0 0 0 16px rgba(124,58,237,0)}100%{transform:scale(1);box-shadow:0 8px 22px rgba(79,70,229,.45)}}' +
    'html.qb-cookies-bloqueo,html.qb-cookies-bloqueo body{overflow:hidden!important;overscroll-behavior:none}' +
    '@media (max-width:720px){#qb-cookies{flex-wrap:wrap;gap:12px;bottom:10px;padding:15px}#qb-cookies .ico{display:none}#qb-cookies .btns{width:100%;flex-direction:column-reverse}#qb-cookies .btns button{width:100%}}';

  var estiloPuesto = false, abierto = false;
  function mostrar() {
    if (abierto) return; abierto = true;
    if (!estiloPuesto) { var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st); estiloPuesto = true; }
    var enPolitica = /politica-privacidad/.test(location.pathname);
    var capa = null;
    if (!enPolitica) { capa = document.createElement('div'); capa.id = 'qb-cookies-capa'; document.body.appendChild(capa); }
    var el = document.createElement('div'); el.id = 'qb-cookies';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', enPolitica ? 'false' : 'true'); el.setAttribute('aria-label', 'Aviso de cookies y privacidad');
    el.innerHTML = '<span class="ico">🍪</span>' +
      '<div class="txt"><b>Tu privacidad es importante para nosotros</b><span>Usamos cookies propias de estadística para entender cómo se usa el sitio y mejorarlo, conforme a la Ley N.° 29733. ' +
      'Si eliges «Solo necesarias», contamos tu visita de forma anónima, sin guardar nada que te identifique. Puedes cambiar tu elección cuando quieras. ' +
      '<a href="politica-privacidad.html"' + (enPolitica ? '' : ' target="_blank" rel="noopener"') + '>Política de Privacidad y Cookies</a></span>' +
      '<div class="aviso-mini">Elige una opción para continuar navegando 👉</div></div>' +
      '<div class="btns"><button type="button" class="necesarias" id="qb-cookies-nec">Solo necesarias</button>' +
      '<button type="button" class="todas" id="qb-cookies-ok">Aceptar todas</button></div>';
    document.body.appendChild(el);
    var btnOk = document.getElementById('qb-cookies-ok');

    var eventos = ['click', 'mousedown', 'wheel', 'touchmove', 'keydown'], ultimo = 0;
    function llamar(e) {
      if (el.contains(e.target)) return;
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      var ahora = Date.now(); if (ahora - ultimo < 450) return; ultimo = ahora;
      el.classList.add('intentando');
      btnOk.classList.remove('llama'); void btnOk.offsetWidth; btnOk.classList.add('llama');
    }
    if (!enPolitica) {
      document.documentElement.classList.add('qb-cookies-bloqueo');
      eventos.forEach(function (ev) { window.addEventListener(ev, llamar, { capture: true, passive: false }); });
    }
    function elegir(tipo) {
      var antes = window.qubiraEleccion();
      try { localStorage.setItem(CLAVE, JSON.stringify({ v: VERSION, tipo: tipo, fecha: new Date().toISOString() })); } catch (e) {}
      // Si retira el consentimiento, se borran los identificadores que ya existieran
      if (tipo === 'necesarias') {
        try { ['qb_v', 'qubira_visitor_id'].forEach(function (k) { localStorage.removeItem(k); }); ['qb_s', 'qb_t', 'qubira_utm'].forEach(function (k) { sessionStorage.removeItem(k); }); } catch (e) {}
      }
      eventos.forEach(function (ev) { window.removeEventListener(ev, llamar, { capture: true }); });
      el.remove(); if (capa) capa.remove(); document.documentElement.classList.remove('qb-cookies-bloqueo');
      abierto = false;
      if (!antes) { try { window.dispatchEvent(new CustomEvent('qubira-consent', { detail: tipo })); } catch (e) {} }
      else if (antes !== tipo) { location.reload(); } // al cambiar de opción, los contadores arrancan con la nueva
    }
    btnOk.addEventListener('click', function () { elegir('todas'); });
    document.getElementById('qb-cookies-nec').addEventListener('click', function () { elegir('necesarias'); });
    btnOk.focus({ preventScroll: true });
  }
  window.qubiraConfigurarCookies = function () { if (document.body) mostrar(); };
  // Enlaces «Configuración de cookies» en cualquier página
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-configurar-cookies]');
    if (a) { e.preventDefault(); mostrar(); }
  });
  if (leer()) return;
  if (document.body) mostrar(); else document.addEventListener('DOMContentLoaded', mostrar);
})();

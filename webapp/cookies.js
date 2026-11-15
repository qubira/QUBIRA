/* ============================================================
   QUBIRA — Aviso de cookies y privacidad (consentimiento libre).
   Barra inferior que NO bloquea la página, con dos opciones:
   - «Aceptar todas»: estadísticas completas (código de visitante, recorrido).
   - «Solo necesarias»: la visita se cuenta de forma anónima, sin guardar
     ningún identificador en el navegador ni la IP.
   Antes de elegir no se registra nada. La elección (dato estrictamente
   necesario) se guarda en localStorage «qubira_cookies» con fecha y versión.
   Al elegir se emite el evento «qubira-consent» (detail: 'todas' | 'necesarias').
   ============================================================ */
(function () {
  var CLAVE = 'qubira_cookies', VERSION = 2;
  function leer() {
    try { var d = JSON.parse(localStorage.getItem(CLAVE) || 'null'); return d && d.v >= VERSION ? d : null; } catch (e) { return null; }
  }
  // 'todas' | 'necesarias' | null (aún no eligió)
  window.qubiraEleccion = function () { var d = leer(); return d ? (d.tipo === 'necesarias' ? 'necesarias' : 'todas') : null; };
  // Compatibilidad: true solo si aceptó todas
  window.qubiraConsentimiento = function () { return window.qubiraEleccion() === 'todas'; };
  if (leer()) return;

  var css =
    '#qb-cookies{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483646;width:min(980px,calc(100% - 24px));' +
    'background:#fff;color:#111827;border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.35);padding:16px 18px;display:flex;gap:16px;align-items:center;' +
    'font:14px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;animation:qbcIn .35s ease}' +
    '@keyframes qbcIn{from{transform:translate(-50%,20px);opacity:0}to{transform:translate(-50%,0);opacity:1}}' +
    /* El sitio usa un cursor personalizado: dentro del aviso se usa el del sistema */
    '#qb-cookies,#qb-cookies *{cursor:auto!important}#qb-cookies button,#qb-cookies a{cursor:pointer!important}' +
    '#qb-cookies .ico{font-size:26px;flex:none}' +
    '#qb-cookies .txt{flex:1;min-width:0}#qb-cookies .txt b{display:block;font-size:14.5px;margin-bottom:2px}' +
    '#qb-cookies .txt span{color:#4b5563;font-size:13px}#qb-cookies a{color:#4f46e5;font-weight:700;text-decoration:underline}' +
    '#qb-cookies .btns{display:flex;gap:8px;flex:none}' +
    '#qb-cookies button{border-radius:12px;font:700 13.5px/1 inherit;padding:12px 18px;white-space:nowrap;transition:background .2s,color .2s}' +
    '#qb-cookies .todas{border:0;background:#111827;color:#fff}#qb-cookies .todas:hover{background:#4f46e5}' +
    '#qb-cookies .necesarias{border:1.5px solid #d1d5db;background:#fff;color:#374151}#qb-cookies .necesarias:hover{border-color:#111827;color:#111827}' +
    '@media (max-width:700px){#qb-cookies{flex-wrap:wrap;gap:10px;bottom:10px;padding:14px}#qb-cookies .ico{display:none}#qb-cookies .btns{width:100%}#qb-cookies .btns button{flex:1}}';

  function mostrar() {
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    var el = document.createElement('div'); el.id = 'qb-cookies';
    el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Aviso de cookies y privacidad');
    var enPolitica = /politica-privacidad/.test(location.pathname);
    el.innerHTML = '<span class="ico">🍪</span>' +
      '<div class="txt"><b>Usamos cookies</b><span>Con tu permiso usamos cookies de estadística para entender cómo se usa el sitio y mejorarlo (Ley N.° 29733). ' +
      'Si eliges «Solo necesarias», contamos tu visita de forma anónima, sin guardar nada que te identifique. ' +
      '<a href="politica-privacidad.html"' + (enPolitica ? '' : ' target="_blank" rel="noopener"') + '>Política de Privacidad</a></span></div>' +
      '<div class="btns"><button type="button" class="necesarias" id="qb-cookies-nec">Solo necesarias</button>' +
      '<button type="button" class="todas" id="qb-cookies-ok">Aceptar todas</button></div>';
    document.body.appendChild(el);
    function elegir(tipo) {
      try { localStorage.setItem(CLAVE, JSON.stringify({ v: VERSION, tipo: tipo, fecha: new Date().toISOString() })); } catch (e) {}
      el.remove();
      try { window.dispatchEvent(new CustomEvent('qubira-consent', { detail: tipo })); } catch (e) {}
    }
    document.getElementById('qb-cookies-ok').addEventListener('click', function () { elegir('todas'); });
    document.getElementById('qb-cookies-nec').addEventListener('click', function () { elegir('necesarias'); });
  }
  if (document.body) mostrar(); else document.addEventListener('DOMContentLoaded', mostrar);
})();

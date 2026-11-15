/* ============================================================
   QUBIRA — Aviso de cookies y privacidad (obligatorio).
   Hasta aceptar no se guarda ningún dato de seguimiento ni se cuenta la
   visita (los contadores esperan el evento «qubira-consent»).
   La aceptación se guarda en localStorage («qubira_cookies»), con fecha y
   versión: si la política cambia (VERSION), se vuelve a pedir.
   En la propia página de la política el aviso no bloquea la lectura.
   ============================================================ */
(function () {
  var CLAVE = 'qubira_cookies', VERSION = 1;
  function aceptado() {
    try { var d = JSON.parse(localStorage.getItem(CLAVE) || 'null'); return !!(d && d.v >= VERSION); } catch (e) { return false; }
  }
  window.qubiraConsentimiento = aceptado;
  if (aceptado()) return;

  var enPolitica = /politica-privacidad/.test(location.pathname);
  var css = '#qb-cookies{position:fixed;inset:0;z-index:2147483646;display:flex;align-items:flex-end;justify-content:center;background:rgba(10,12,20,.55);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);padding:16px;font-family:inherit}' +
    '#qb-cookies.leer{inset:auto 0 0 0;background:none;backdrop-filter:none;-webkit-backdrop-filter:none}' +
    '#qb-cookies .qbc{background:#fff;color:#111827;max-width:620px;width:100%;border-radius:18px;padding:22px 22px 18px;box-shadow:0 24px 60px rgba(0,0,0,.35);animation:qbcIn .35s ease}' +
    '@keyframes qbcIn{from{transform:translateY(24px);opacity:0}to{transform:none;opacity:1}}' +
    '#qb-cookies h3{margin:0 0 8px;font-size:18px;font-weight:800;display:flex;align-items:center;gap:8px}' +
    '#qb-cookies p{margin:0 0 12px;font-size:13.5px;line-height:1.55;color:#374151}' +
    '#qb-cookies ul{margin:0 0 14px;padding:0;list-style:none;display:grid;gap:8px}' +
    '#qb-cookies li{display:flex;gap:10px;font-size:12.8px;line-height:1.45;color:#374151;background:#f8fafc;border:1px solid #eef2f7;border-radius:12px;padding:9px 12px}' +
    '#qb-cookies li b{color:#111827}#qb-cookies .qbc-acc{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap}' +
    '#qb-cookies a{color:#4f46e5;font-weight:700;font-size:13px;text-decoration:underline}' +
    '#qb-cookies button{border:0;border-radius:12px;background:#111827;color:#fff;font:700 14px/1 inherit;padding:13px 22px;cursor:pointer;flex:1 1 220px}' +
    '#qb-cookies button:hover{background:#4f46e5}' +
    'html.qb-cookies-bloqueo,html.qb-cookies-bloqueo body{overflow:hidden!important}' +
    '@media (min-width:700px){#qb-cookies:not(.leer){align-items:center}}';

  function mostrar() {
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    var el = document.createElement('div'); el.id = 'qb-cookies';
    if (enPolitica) el.className = 'leer';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Aviso de cookies y privacidad');
    el.innerHTML = '<div class="qbc">' +
      '<h3>🍪 Cookies y privacidad</h3>' +
      '<p>Para usar este sitio necesitamos tu autorización para guardar información en tu navegador y registrar tu visita de forma estadística, conforme a la Ley N.° 29733 de Protección de Datos Personales.</p>' +
      '<ul>' +
      '<li><span>🔒</span><span><b>Necesarias:</b> recuerdan esta autorización y, si inicias sesión, mantienen tu sesión segura.</span></li>' +
      '<li><span>📊</span><span><b>Estadísticas:</b> páginas visitadas, tiempo y clics, con un código aleatorio que no te identifica por tu nombre. No vendemos ni compartimos estos datos.</span></li>' +
      '</ul>' +
      '<div class="qbc-acc"><a href="politica-privacidad.html"' + (enPolitica ? '' : ' target="_blank" rel="noopener"') + '>Leer la Política de Privacidad</a>' +
      '<button type="button" id="qb-cookies-ok">Aceptar y continuar</button></div></div>';
    document.body.appendChild(el);
    if (!enPolitica) document.documentElement.classList.add('qb-cookies-bloqueo');
    var btn = document.getElementById('qb-cookies-ok');
    btn.focus({ preventScroll: true });
    btn.addEventListener('click', function () {
      try { localStorage.setItem(CLAVE, JSON.stringify({ v: VERSION, fecha: new Date().toISOString() })); } catch (e) {}
      el.remove(); document.documentElement.classList.remove('qb-cookies-bloqueo');
      try { window.dispatchEvent(new Event('qubira-consent')); } catch (e) {}
    });
  }
  if (document.body) mostrar(); else document.addEventListener('DOMContentLoaded', mostrar);
})();

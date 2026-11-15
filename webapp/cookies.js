/* ============================================================
   QUBIRA — Aviso de cookies y privacidad (obligatorio).
   Barra inferior discreta: la página se ve, pero no se puede desplazar ni usar
   hasta aceptar; cualquier intento resalta el botón «Aceptar».
   Hasta aceptar no se guarda ningún dato de seguimiento ni se cuenta la visita
   (los contadores esperan el evento «qubira-consent»).
   La aceptación se guarda en localStorage («qubira_cookies») con fecha y versión.
   En la página de la política el aviso no bloquea la lectura.
   ============================================================ */
(function () {
  var CLAVE = 'qubira_cookies', VERSION = 1;
  function aceptado() {
    try { var d = JSON.parse(localStorage.getItem(CLAVE) || 'null'); return !!(d && d.v >= VERSION); } catch (e) { return false; }
  }
  window.qubiraConsentimiento = aceptado;
  if (aceptado()) return;

  var enPolitica = /politica-privacidad/.test(location.pathname);
  var css =
    /* Capa invisible que captura los intentos de usar la página (sin oscurecerla) */
    '#qb-cookies-capa{position:fixed;inset:0;z-index:2147483645;background:transparent}' +
    '#qb-cookies{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483646;width:min(960px,calc(100% - 24px));' +
    'background:#fff;color:#111827;border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.35);padding:16px 18px;display:flex;gap:16px;align-items:center;' +
    'font:14px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;animation:qbcIn .35s ease}' +
    '@keyframes qbcIn{from{transform:translate(-50%,20px);opacity:0}to{transform:translate(-50%,0);opacity:1}}' +
    /* El sitio usa un cursor personalizado: dentro del aviso se fuerza el del sistema */
    '#qb-cookies,#qb-cookies *,#qb-cookies-capa{cursor:auto!important}#qb-cookies button,#qb-cookies a{cursor:pointer!important}' +
    '#qb-cookies .ico{font-size:26px;flex:none}' +
    '#qb-cookies .txt{flex:1;min-width:0}#qb-cookies .txt b{display:block;font-size:14.5px;margin-bottom:2px}' +
    '#qb-cookies .txt span{color:#4b5563;font-size:13px}#qb-cookies a{color:#4f46e5;font-weight:700;text-decoration:underline}' +
    '#qb-cookies button{flex:none;border:0;border-radius:12px;background:#111827;color:#fff;font:700 14px/1 inherit;padding:13px 22px;white-space:nowrap;transition:background .2s}' +
    '#qb-cookies button:hover{background:#4f46e5}' +
    '#qb-cookies button.llama{animation:qbcLlama .7s ease}' +
    '@keyframes qbcLlama{0%{transform:scale(1);box-shadow:0 0 0 0 rgba(79,70,229,.7);background:#4f46e5}' +
    '30%{transform:scale(1.08)}50%{transform:scale(.97)}70%{transform:scale(1.04);box-shadow:0 0 0 14px rgba(79,70,229,0)}100%{transform:scale(1);box-shadow:0 0 0 0 rgba(79,70,229,0)}}' +
    '#qb-cookies .aviso-mini{display:none;color:#4f46e5;font-size:12px;font-weight:700;margin-top:4px}' +
    '#qb-cookies.intentando .aviso-mini{display:block}' +
    'html.qb-cookies-bloqueo,html.qb-cookies-bloqueo body{overflow:hidden!important;overscroll-behavior:none}' +
    '@media (max-width:640px){#qb-cookies{flex-wrap:wrap;gap:10px;bottom:10px;padding:14px}#qb-cookies .ico{display:none}#qb-cookies button{width:100%}}';

  function mostrar() {
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    var capa = null;
    if (!enPolitica) { capa = document.createElement('div'); capa.id = 'qb-cookies-capa'; document.body.appendChild(capa); }
    var el = document.createElement('div'); el.id = 'qb-cookies';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Aviso de cookies y privacidad');
    el.innerHTML = '<span class="ico">🍪</span>' +
      '<div class="txt"><b>Usamos cookies</b><span>Para usar este sitio necesitamos tu autorización para guardar información en tu navegador y registrar tu visita de forma estadística (Ley N.° 29733). ' +
      'No vendemos ni compartimos tus datos. <a href="politica-privacidad.html"' + (enPolitica ? '' : ' target="_blank" rel="noopener"') + '>Ver Política de Privacidad</a></span>' +
      '<div class="aviso-mini">Acepta las cookies para continuar navegando 👉</div></div>' +
      '<button type="button" id="qb-cookies-ok">Aceptar y continuar</button>';
    document.body.appendChild(el);
    var btn = document.getElementById('qb-cookies-ok');
    if (enPolitica) { btn.addEventListener('click', aceptar); return; }

    document.documentElement.classList.add('qb-cookies-bloqueo');
    // Cualquier intento de usar la página resalta el botón «Aceptar»
    var ultimo = 0;
    function llamar(e) {
      if (el.contains(e.target)) return;
      if (e.cancelable) e.preventDefault();
      var ahora = Date.now(); if (ahora - ultimo < 450) return; ultimo = ahora;
      el.classList.add('intentando');
      btn.classList.remove('llama'); void btn.offsetWidth; btn.classList.add('llama');
    }
    var eventos = ['click', 'mousedown', 'wheel', 'touchmove', 'keydown'];
    eventos.forEach(function (ev) { window.addEventListener(ev, llamar, { capture: true, passive: false }); });
    function aceptar() {
      try { localStorage.setItem(CLAVE, JSON.stringify({ v: VERSION, fecha: new Date().toISOString() })); } catch (e) {}
      (eventos || []).forEach(function (ev) { window.removeEventListener(ev, llamar, { capture: true }); });
      el.remove(); if (capa) capa.remove(); document.documentElement.classList.remove('qb-cookies-bloqueo');
      try { window.dispatchEvent(new Event('qubira-consent')); } catch (e) {}
    }
    btn.addEventListener('click', aceptar);
  }
  if (document.body) mostrar(); else document.addEventListener('DOMContentLoaded', mostrar);
})();

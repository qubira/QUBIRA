'use strict';

require('dotenv').config();

const express      = require('express');
const cors         = require('cors');
const path         = require('path');
const rateLimit    = require('express-rate-limit');
const cookieParser = require('cookie-parser');
const { testConnection } = require('./src/db');
const { requireWebAuth } = require('./src/middleware/webAuth');

const authRouter     = require('./src/routes/auth');
const usuariosRouter = require('./src/routes/usuarios');
const videosRouter   = require('./src/routes/videos');
const casesRouter    = require('./src/routes/cases');
const tiktokRouter   = require('./src/routes/tiktok');
const estadisticasRouter = require('./src/routes/estadisticas');

const app    = express();
const PORT   = process.env.PORT || 3000;
/* OJO: esta carpeta NO se llama "public" a propósito. En Vercel,
   cualquier carpeta llamada así en la raíz del proyecto se sirve como
   archivo estático directo desde su CDN, sin pasar por Express —
   eso saltearía requireWebAuth y expondría control.html/.js/.css sin
   login. Al llamarse "webapp" todo pasa sí o sí por este servidor. */
const PUBLIC = path.join(__dirname, 'webapp');

/* ============================================================
   MIDDLEWARES GLOBALES
   ============================================================ */
app.use(cors({
  origin: process.env.NODE_ENV === 'production'
    ? (process.env.ALLOWED_ORIGINS || '').split(',').map(o => o.trim())
    : '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));

/* Encabezados de seguridad (sin CSP de scripts para no romper fuentes,
   videos ni el chatbot; sí se bloquea que otro sitio incruste esta página). */
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
    'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
    'Content-Security-Policy': "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self' https://wa.me https://api.whatsapp.com",
  });
  next();
});

app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

/* ============================================================
   BLOQUEO ABSOLUTO — archivos que NUNCA deben exponerse
   (defensa en profundidad aunque no estén en webapp/)
   ============================================================ */
const BLOCKED_PATTERNS = [
  /\.env(\.|$)/i,
  /package(-lock)?\.json$/i,
  /^\/node_modules\//i,
  /^\/src\//i,
  /^\/server\.js$/i,
];

app.use((req, res, next) => {
  if (BLOCKED_PATTERNS.some(r => r.test(req.path))) {
    return res.status(403).json({ ok: false, error: 'Acceso denegado' });
  }
  next();
});

/* ============================================================
   RATE LIMITING
   ============================================================ */
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { ok: false, error: 'Demasiados intentos. Espera 15 minutos.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 120,
  message: { ok: false, error: 'Demasiadas peticiones' },
});

/* ============================================================
   RUTAS API
   ============================================================ */
app.use('/api/auth/login', loginLimiter);
app.use('/api',            apiLimiter);
app.use('/api/auth',       authRouter);
app.use('/api/usuarios',   usuariosRouter);
app.use('/api/videos',     videosRouter);
app.use('/api/cases',      casesRouter);
app.use('/api/tiktok',     tiktokRouter);
app.use('/api/estadisticas', estadisticasRouter);
// Callback de TikTok (OCM): la URI registrada en TikTok es la de este sitio;
// el intercambio del código y los tokens los hace la API central.
app.get('/api/tiktok/callback', (req, res) => {
  const api = (process.env.QUBIRA_API_URL || 'https://api-qubira.onrender.com').replace(/\/$/, '');
  const qs = new URLSearchParams(req.query).toString();
  res.redirect(302, `${api}/api/public/ocm/tiktok/callback${qs ? '?' + qs : ''}`);
});

/* Health check (sin exponer entorno) */
app.get('/api/health', (req, res) => {
  res.json({ ok: true, status: 'running' });
});

/* ============================================================
   RUTAS HTML PÚBLICAS
   ============================================================ */
app.get('/', (_, res) => res.sendFile(path.join(PUBLIC, 'Index.html')));
// Dirección corta impresa en las constancias: «Verifique esta constancia en qubira.vercel.app/verificar»
app.get(['/verificar', '/verificar/'], (_, res) => res.sendFile(path.join(PUBLIC, 'constancia.html')));

/* SEO: robots.txt y sitemap.xml (páginas públicas). Las privadas no se indexan. */
const SITIO = (process.env.SITIO_URL || 'https://qubira.vercel.app').replace(/\/$/, '');
const PAGINAS_PUBLICAS = [
  ['/', 'weekly', '1.0'], ['/proyectos.html', 'weekly', '0.9'], ['/presencia.html', 'monthly', '0.8'],
  ['/bolsa-trabajo.html', 'daily', '0.8'], ['/constancia.html', 'monthly', '0.5'], ['/politica-privacidad.html', 'yearly', '0.3'],
];
app.get('/robots.txt', (_, res) => {
  res.type('text/plain').send(`User-agent: *
Allow: /
Disallow: /control
Disallow: /login
Disallow: /api/
Disallow: /qubiralogin.html
Disallow: /control.html

Sitemap: ${SITIO}/sitemap.xml
`);
});
app.get('/sitemap.xml', (_, res) => {
  const hoy = new Date().toISOString().slice(0, 10);
  res.type('application/xml').send('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    PAGINAS_PUBLICAS.map(([ruta, frec, prio]) => `  <url><loc>${SITIO}${ruta}</loc><lastmod>${hoy}</lastmod><changefreq>${frec}</changefreq><priority>${prio}</priority></url>`).join('\n') +
    '\n</urlset>\n');
});

/* /login → si ya tiene sesión válida redirige a /control */
app.get('/login', async (req, res) => {
  res.set({
    'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
    'Pragma': 'no-cache',
    'Expires': '0',
  });
  const token = req.cookies?.qubira_session;
  if (token) {
    try {
      const jwt    = require('jsonwebtoken');
      const { pool } = require('./src/db');
      jwt.verify(token, process.env.JWT_SECRET);
      const { rows } = await pool.query(
        'SELECT id FROM sesiones WHERE token=$1 AND expires_at>NOW()', [token]
      );
      if (rows.length) return res.redirect('/control');
    } catch { /* token inválido — sirve login normal */ }
  }
  res.sendFile(path.join(PUBLIC, 'qubiralogin.html'));
});

/* ============================================================
   RUTAS Y ASSETS PROTEGIDOS — solo usuarios autenticados
   ============================================================ */
const noCacheHeaders = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  'Pragma': 'no-cache',
  'Expires': '0',
};

app.get('/control', requireWebAuth, (_, res) => {
  res.set(noCacheHeaders);
  res.sendFile(path.join(PUBLIC, 'control.html'));
});
app.get('/control.js', requireWebAuth, (_, res) => {
  res.set(noCacheHeaders);
  res.sendFile(path.join(PUBLIC, 'control.js'));
});
app.get('/control.css', requireWebAuth, (_, res) => {
  res.set(noCacheHeaders);
  res.sendFile(path.join(PUBLIC, 'control.css'));
});

/* ============================================================
   ARCHIVOS ESTÁTICOS PÚBLICOS
   Solo sirve lo que queda en webapp/ (Index, login, styles, etc.)
   Los archivos protegidos ya fueron manejados arriba.
   ============================================================ */
app.use(express.static(PUBLIC, {
  index: false,
  setHeaders(res, filePath) {
    /* Nunca cachear archivos HTML/JS/CSS para que el auto-reload y actualizaciones funcionen siempre */
    if (/\.(js|css|html)$/i.test(filePath)) {
      res.set({
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0',
      });
    }
  },
}));

/* ============================================================
   404 para rutas API no encontradas
   ============================================================ */
app.use('/api/*', (req, res) => {
  res.status(404).json({ ok: false, error: `Ruta ${req.path} no encontrada` });
});

/* Página 404 con diseño (navegadores); JSON para el resto */
app.use((req, res) => {
  if (req.method === 'GET' && req.accepts('html')) return res.status(404).sendFile(path.join(PUBLIC, '404.html'));
  res.status(404).json({ ok: false, error: 'No encontrado' });
});

/* ============================================================
   MANEJADOR GLOBAL DE ERRORES
   ============================================================ */
app.use((err, req, res, next) => {
  console.error('[SERVER] Error no manejado:', err.message);
  res.status(500).json({ ok: false, error: 'Error interno del servidor' });
});

/* ============================================================
   INICIO DEL SERVIDOR
   Solo cuando este archivo se ejecuta directamente (node server.js,
   npm start/dev — desarrollo local o un host con proceso persistente
   como Render/Railway). En Vercel, api/index.js hace require() de este
   módulo para tomar `app` y lo sirve como función serverless por
   request — ahí NO se debe llamar app.listen(), Vercel maneja eso.
   ============================================================ */
if (require.main === module) {
  (async () => {
    try {
      await testConnection();
    } catch {
      process.exit(1); /* acá sí tiene sentido: es un proceso propio, no uno compartido */
    }
    app.listen(PORT, () => {
      console.log(`[SERVER] QUBIRA corriendo en http://localhost:${PORT}`);
      console.log(`[SERVER] Entorno: ${process.env.NODE_ENV || 'development'}`);
    });
  })();
}

module.exports = app;

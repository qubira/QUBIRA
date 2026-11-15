'use strict';

/* ============================================================
   Cifras públicas reales para la página de inicio (franja de cifras).
   Salen de los proyectos registrados en ADG (ti.projects): no se inventan.
   Se guardan 10 minutos en memoria para no consultar la base en cada visita.
   ============================================================ */

const express = require('express');
const { pool } = require('../db');

const router = express.Router();
let cache = null, cacheEn = 0;

router.get('/', async (req, res) => {
  try {
    if (!cache || Date.now() - cacheEn > 10 * 60 * 1000) {
      const { rows: [r] } = await pool.query(`
        SELECT COUNT(*)::int AS proyectos,
               COUNT(DISTINCT NULLIF(TRIM(COALESCE(company_name, client)), ''))::int AS clientes,
               COUNT(*) FILTER (WHERE show_on_web)::int AS casos
        FROM ti.projects`);
      cache = r; cacheEn = Date.now();
    }
    res.set('Cache-Control', 'public, max-age=600');
    res.json({ ok: true, ...cache });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

module.exports = router;

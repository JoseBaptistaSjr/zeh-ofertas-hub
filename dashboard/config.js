/* =========================================================
   Zeh Ofertas — Configuração central da API
   ========================================================= */

const API_BASE_URL =
  window.location.hostname === 'localhost' ||
  window.location.hostname === '127.0.0.1'
    ? 'http://localhost:3000'
    : 'https://zeh-ofertas-hub.onrender.com';

/* =========================================================
   Zeh Ofertas — Configuração central da API
   ========================================================= */

// Servido pela própria API (http://localhost:3000/dashboard/): mesma origem.
// Aberto de outro lugar (ex.: Live Server), aponta para a API local.
const API_BASE_URL = window.location.pathname.startsWith('/dashboard')
  ? window.location.origin
  : 'http://localhost:3000';

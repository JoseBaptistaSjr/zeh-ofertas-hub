/* =========================================================
   Zeh Ofertas — Auth (login page)
   ========================================================= */

const API = 'http://localhost:3000';

// Redirecionar imediatamente se já autenticado
if (localStorage.getItem('token')) {
  window.location.href = 'index.html';
}

const form      = document.getElementById('login-form');
const loginBtn  = document.getElementById('login-btn');
const errorEl   = document.getElementById('login-error');

form.addEventListener('submit', async e => {
  e.preventDefault();
  errorEl.textContent = '';
  loginBtn.disabled   = true;
  loginBtn.textContent = 'Entrando…';

  const email    = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;

  try {
    const res = await fetch(API + '/auth/login', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ email, password }),
    });

    const data = await res.json();

    if (!res.ok) {
      const msg = data?.message ?? `Erro ${res.status}`;
      throw new Error(Array.isArray(msg) ? msg.join('; ') : msg);
    }

    localStorage.setItem('token', data.accessToken);
    window.location.href = 'index.html';
  } catch (err) {
    errorEl.textContent  = err.message || 'Falha ao conectar com o servidor.';
    loginBtn.disabled    = false;
    loginBtn.textContent = 'Entrar';
  }
});

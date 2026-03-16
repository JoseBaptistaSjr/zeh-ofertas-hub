/* =========================================================
   Zeh Ofertas Dashboard — Vanilla JS
   ========================================================= */

const API = 'http://localhost:3000';

// ── Auth guard ────────────────────────────────────────────
// Redirecionar para login se não houver token.

const token = localStorage.getItem('token');
if (!token && !window.location.pathname.includes('login.html')) {
  window.location.href = 'login.html';
}

// ── State ─────────────────────────────────────────────────

let state = {
  page: 1,
  limit: 12,
  total: 0,
  search: '',
  store: '',
  status: '',
  category: '',
  orderByClicks: '',
  offers: [],
};

// ── DOM refs ──────────────────────────────────────────────

const $ = id => document.getElementById(id);

const offersGrid    = $('offers-grid');
const spinner       = $('spinner');
const listFeedback  = $('list-feedback');
const pagination    = $('pagination');
const pagePrev      = $('page-prev');
const pageNext      = $('page-next');
const pageInfo      = $('page-info');

const metricTotal   = $('metric-total');
const metricClicks  = $('metric-clicks');
const metricTop     = $('metric-top');
const activeCount   = $('active-count');

const formToggle    = $('form-toggle');
const createForm    = $('create-form');
const offerForm     = $('offer-form');
const formFeedback  = $('form-feedback');
const submitBtn     = $('submit-btn');
const cancelBtn     = $('cancel-btn');

const filterSearch   = $('filter-search');
const filterStore    = $('filter-store');
const filterStatus   = $('filter-status');
const filterCategory = $('filter-category');
const filterOrder    = $('filter-order');
const filterClear    = $('filter-clear');

const confirmModal  = $('confirm-modal');
const confirmTitle  = $('confirm-title');
const confirmMsg    = $('confirm-message');
const confirmOk     = $('confirm-ok');
const confirmCancel = $('confirm-cancel');

const editModal     = $('edit-modal');
const editForm      = $('edit-form');
const editFeedback  = $('edit-feedback');
const editCancel    = $('edit-cancel');

const bulkActionsBar  = $('bulk-actions-bar');
const bulkCount       = $('bulk-count');
const bulkDeleteBtn   = $('bulk-delete-btn');
const bulkCancelBtn   = $('bulk-cancel-btn');

const logoutBtn         = $('logout-btn');
const importCsvBtn      = $('import-csv-btn');
const importCsvInput    = $('import-csv-input');
const importFeedback    = $('import-feedback');
const analyticsTable    = $('analytics-table');
const analyticsBody     = $('analytics-body');
const analyticsFeedback = $('analytics-feedback');

// ── Helpers ───────────────────────────────────────────────

function formatBRL(value) {
  return Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function discountPct(original, discounted) {
  if (!original || original <= discounted) return null;
  return Math.round((1 - discounted / original) * 100);
}

function setFeedback(el, msg, type) {
  el.textContent = msg;
  el.className = 'feedback ' + (type || '');
}

function clearFeedback(el) {
  el.textContent = '';
  el.className = 'feedback';
}

function showSpinner() { spinner.hidden = false; }
function hideSpinner() { spinner.hidden = true; }

function storeName(store) {
  const map = { AMAZON: 'Amazon', MERCADO_LIVRE: 'Mercado Livre', MAGALU: 'Magazine Luiza', SHOPEE: 'Shopee', OTHER: 'Outra' };
  return map[store] || store;
}

function statusLabel(status) {
  const map = { ACTIVE: 'Ativa', INACTIVE: 'Inativa', EXPIRED: 'Expirada' };
  return map[status] || status;
}

function categoryLabel(category) {
  const map = { TECH: 'Tech & Gamer', HOME: 'Casa & Cozinha', SMARTPHONES: 'Smartphones', AUDIO: 'Áudio & Vídeo', BEAUTY: 'Beleza', OTHER: 'Outros' };
  return map[category] || category;
}

function logout() {
  localStorage.removeItem('token');
  window.location.href = 'login.html';
}

// ── Confirm dialog ────────────────────────────────────────

function openConfirm({ title, message, dangerLabel = 'Confirmar', onOk }) {
  confirmTitle.textContent = title;
  confirmMsg.textContent   = message;
  confirmOk.textContent    = dangerLabel;
  confirmModal.hidden      = false;

  const cleanup = () => {
    confirmModal.hidden = true;
    confirmOk.removeEventListener('click', handleOk);
    confirmCancel.removeEventListener('click', handleCancel);
  };

  const handleOk     = () => { cleanup(); onOk(); };
  const handleCancel = () => cleanup();

  confirmOk.addEventListener('click', handleOk);
  confirmCancel.addEventListener('click', handleCancel);
}

confirmModal.addEventListener('click', e => {
  if (e.target === confirmModal) confirmModal.hidden = true;
});

// ── API calls ─────────────────────────────────────────────

async function apiFetch(path, options = {}) {
  const res = await fetch(API + path, {
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${localStorage.getItem('token')}`,
    },
    ...options,
  });

  if (res.status === 401) {
    localStorage.removeItem('token');
    window.location.href = 'login.html';
    return;
  }

  if (res.status === 204 || res.status === 201 && options.method === 'DELETE') {
    return null;
  }

  const text = await res.text();
  const data = text ? JSON.parse(text) : null;

  if (!res.ok) {
    const msg = data?.message ?? `Erro ${res.status}`;
    throw new Error(Array.isArray(msg) ? msg.join('; ') : msg);
  }

  return data;
}

// ── Load offers ───────────────────────────────────────────

async function loadOffers() {
  showSpinner();
  clearFeedback(listFeedback);
  offersGrid.innerHTML = '';
  pagination.hidden = true;

  const params = new URLSearchParams({
    page: state.page,
    limit: state.limit,
  });
  if (state.store)          params.set('store',          state.store);
  if (state.status)         params.set('status',         state.status);
  if (state.category)       params.set('category',       state.category);
  if (state.orderByClicks)  params.set('orderByClicks',  state.orderByClicks);
  if (state.search && state.search.length >= 3) params.set('search', state.search);

  try {
    const res = await apiFetch('/offers?' + params.toString());
    state.offers = res.data;
    state.total  = res.total;
    renderOffers(res.data);
    renderPagination(res.total, res.page, res.limit);
    updateMetrics(res.data, res.total);
  } catch (err) {
    setFeedback(listFeedback, 'Erro ao carregar ofertas: ' + err.message, 'error');
  } finally {
    hideSpinner();
  }
}

// ── Render offers ─────────────────────────────────────────

function renderOffers(offers) {
  selectedIds.clear();
  updateBulkBar();

  if (!offers.length) {
    offersGrid.innerHTML = '<div class="empty-state"><p>Nenhuma oferta encontrada.</p></div>';
    return;
  }

  offersGrid.innerHTML = offers.map(offer => {
    const pct = discountPct(offer.originalPrice, offer.discountedPrice);
    const imageHtml = offer.imageUrl
      ? `<img class="offer-card-image" src="${escHtml(offer.imageUrl)}" alt="${escHtml(offer.title)}" loading="lazy" onerror="this.replaceWith(makePlaceholder())" />`
      : `<div class="offer-card-image-placeholder">🛍️</div>`;

    return `
      <article class="offer-card" data-id="${offer.id}">
        <input type="checkbox" class="offer-select" id="select-${offer.id}" data-id="${offer.id}" aria-label="Selecionar oferta" />
        ${imageHtml}
        <div class="offer-card-body">
          <div class="offer-card-header">
            <span class="offer-card-title">${escHtml(offer.title)}</span>
            <span class="badge badge-${offer.status.toLowerCase()}">${statusLabel(offer.status)}</span>
          </div>
          <div class="offer-card-prices">
            <span class="price-discounted">${formatBRL(offer.discountedPrice)}</span>
            ${offer.originalPrice ? `<span class="price-original">${formatBRL(offer.originalPrice)}</span>` : ''}
            ${pct ? `<span class="price-discount-pct">-${pct}%</span>` : ''}
          </div>
          <div class="offer-card-meta">
            <span>${escHtml(storeName(offer.store))}</span>
            <span>·</span>
            <span>${escHtml(categoryLabel(offer.category ?? 'OTHER'))}</span>
            <span>·</span>
            <span class="offer-card-clicks${state.orderByClicks ? ' clicks-highlight' : ''}">👆 ${offer.clicks ?? 0} cliques</span>
          </div>
          ${offer.description ? `<p style="font-size:.8rem;color:var(--color-text-muted);line-height:1.4">${escHtml(offer.description)}</p>` : ''}
        </div>
        <div class="offer-card-actions">
          <button class="btn btn-ghost btn-sm" onclick="handleEdit('${offer.id}')">Editar</button>
          <button class="btn btn-ghost btn-sm" onclick="handlePublish('${offer.id}', '${escHtml(offer.title)}')">Publicar</button>
          <button class="btn btn-ghost btn-sm" onclick="handleDelete('${offer.id}', '${escHtml(offer.title)}')">Excluir</button>
          <a class="btn btn-ghost btn-sm" href="${escHtml(offer.link)}" target="_blank" rel="noopener">Ver oferta</a>
        </div>
      </article>
    `;
  }).join('');
}

function escHtml(str) {
  return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

// Called by inline onerror on images
window.makePlaceholder = function() {
  const div = document.createElement('div');
  div.className = 'offer-card-image-placeholder';
  div.textContent = '🛍️';
  return div;
};

// ── Metrics ───────────────────────────────────────────────

function updateMetrics(offers, total) {
  metricTotal.textContent = total;

  const totalClicks = state.offers.reduce((sum, o) => sum + Number(o.clicks ?? 0), 0);
  metricClicks.textContent = totalClicks;

  const activeOffers = state.offers.filter(o => o.status === 'ACTIVE');
  activeCount.textContent = `${activeOffers.length} ativas`;

  if (offers.length) {
    const top = [...offers].sort((a, b) => Number(b.clicks ?? 0) - Number(a.clicks ?? 0))[0];
    metricTop.textContent = top.title;
    metricTop.title       = `${Number(top.clicks ?? 0)} cliques`;
  } else {
    metricTop.textContent = '—';
  }
}

// ── Analytics ─────────────────────────────────────────────

async function loadAnalytics() {
  analyticsFeedback.textContent = '';
  analyticsTable.hidden = true;

  try {
    const result = await apiFetch('/offers/analytics');
    if (!result) return;

    // Atualizar card de cliques totais com dado autoritativo da API
    metricClicks.textContent = Number(result.totalClicks ?? 0);
    metricTotal.textContent  = Number(result.totalOffers ?? 0);

    // Renderizar tabela por loja
    const storeNames = { AMAZON: 'Amazon', MERCADO_LIVRE: 'Mercado Livre', MAGALU: 'Magazine Luiza', SHOPEE: 'Shopee', OTHER: 'Outra' };

    if (result.offersByStore.length === 0) {
      analyticsFeedback.textContent = 'Nenhum dado disponível.';
      return;
    }

    analyticsBody.innerHTML = result.offersByStore.map(row => `
      <tr>
        <td>${storeNames[row.store] ?? row.store}</td>
        <td>${row.offerCount}</td>
        <td>${Number(row.totalClicks ?? 0)}</td>
      </tr>
    `).join('');

    analyticsTable.hidden = false;
  } catch (err) {
    analyticsFeedback.textContent = 'Erro ao carregar analytics: ' + err.message;
  }
}

// ── Pagination ────────────────────────────────────────────

function renderPagination(total, page, limit) {
  const totalPages = Math.ceil(total / limit);
  if (totalPages <= 1) { pagination.hidden = true; return; }

  pagination.hidden     = false;
  pagePrev.disabled     = page <= 1;
  pageNext.disabled     = page >= totalPages;
  pageInfo.textContent  = `Página ${page} de ${totalPages}`;
}

pagePrev.addEventListener('click', () => { state.page--; loadOffers(); });
pageNext.addEventListener('click', () => { state.page++; loadOffers(); });

// ── Filters ───────────────────────────────────────────────

let searchTimer;

filterSearch.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.search = filterSearch.value.trim();
    state.page   = 1;
    loadOffers();
  }, 400);
});

filterStore.addEventListener('change', () => {
  state.store = filterStore.value;
  state.page  = 1;
  loadOffers();
});

filterStatus.addEventListener('change', () => {
  state.status = filterStatus.value;
  state.page   = 1;
  loadOffers();
});

filterCategory.addEventListener('change', () => {
  state.category = filterCategory.value;
  state.page     = 1;
  loadOffers();
});

filterOrder.addEventListener('change', () => {
  state.orderByClicks = filterOrder.value;
  state.page          = 1;
  loadOffers();
});

filterClear.addEventListener('click', () => {
  filterSearch.value    = '';
  filterStore.value     = '';
  filterStatus.value    = '';
  filterCategory.value  = '';
  filterOrder.value     = '';
  state.search        = '';
  state.store         = '';
  state.status        = '';
  state.category      = '';
  state.orderByClicks = '';
  state.page          = 1;
  loadOffers();
});

// ── Create form ───────────────────────────────────────────

formToggle.addEventListener('click', () => {
  const expanded = formToggle.getAttribute('aria-expanded') === 'true';
  formToggle.setAttribute('aria-expanded', String(!expanded));
  createForm.hidden = expanded;
});

cancelBtn.addEventListener('click', () => {
  createForm.hidden = true;
  formToggle.setAttribute('aria-expanded', 'false');
  offerForm.reset();
  clearFeedback(formFeedback);
});

offerForm.addEventListener('submit', async e => {
  e.preventDefault();
  clearFeedback(formFeedback);
  submitBtn.disabled = true;

  const fd = new FormData(offerForm);
  const body = {
    title:           fd.get('title'),
    originalPrice:   parseFloat(fd.get('originalPrice')),
    discountedPrice: parseFloat(fd.get('discountedPrice')),
    link:            fd.get('link'),
    store:           fd.get('store'),
    status:          fd.get('status'),
    category:        fd.get('category') || 'OTHER',
  };

  const imageUrl    = fd.get('imageUrl')?.trim();
  const description = fd.get('description')?.trim();
  if (imageUrl)    body.imageUrl    = imageUrl;
  if (description) body.description = description;

  try {
    await apiFetch('/offers', { method: 'POST', body: JSON.stringify(body) });
    setFeedback(formFeedback, 'Oferta criada com sucesso!', 'success');
    offerForm.reset();
    createForm.hidden = true;
    formToggle.setAttribute('aria-expanded', 'false');
    state.page = 1;
    loadOffers();
  } catch (err) {
    setFeedback(formFeedback, 'Erro: ' + err.message, 'error');
  } finally {
    submitBtn.disabled = false;
  }
});

// ── Delete ────────────────────────────────────────────────

window.handleDelete = function(id, title) {
  openConfirm({
    title:       'Excluir oferta',
    message:     `Tem certeza que deseja excluir "${title}"? Esta ação é irreversível.`,
    dangerLabel: 'Excluir',
    onOk: async () => {
      try {
        await apiFetch(`/offers/${id}`, { method: 'DELETE' });
        loadOffers();
      } catch (err) {
        setFeedback(listFeedback, 'Erro ao excluir: ' + err.message, 'error');
      }
    },
  });
};

// ── Publish ───────────────────────────────────────────────

window.handlePublish = function(id, title) {
  openConfirm({
    title:       'Publicar oferta',
    message:     `Publicar "${title}" no Instagram via Make.com?`,
    dangerLabel: 'Publicar',
    onOk: async () => {
      try {
        await apiFetch(`/offers/${id}/publish`, { method: 'POST' });
        setFeedback(listFeedback, 'Oferta publicada com sucesso!', 'success');
        setTimeout(() => clearFeedback(listFeedback), 4000);
      } catch (err) {
        setFeedback(listFeedback, 'Erro ao publicar: ' + err.message, 'error');
      }
    },
  });
};

// ── Edit ──────────────────────────────────────────────────

window.handleEdit = function(id) {
  const offer = state.offers.find(o => o.id === id);
  if (!offer) return;

  $('edit-id').value              = offer.id;
  $('edit-title').value           = offer.title ?? '';
  $('edit-originalPrice').value   = offer.originalPrice ?? '';
  $('edit-discountedPrice').value = offer.discountedPrice ?? '';
  $('edit-store').value           = offer.store ?? '';
  $('edit-status').value          = offer.status ?? '';
  $('edit-category').value        = offer.category ?? 'OTHER';
  $('edit-description').value     = offer.description ?? '';
  clearFeedback(editFeedback);
  editModal.hidden = false;
};

editCancel.addEventListener('click', () => { editModal.hidden = true; });

editModal.addEventListener('click', e => {
  if (e.target === editModal) editModal.hidden = true;
});

editForm.addEventListener('submit', async e => {
  e.preventDefault();
  clearFeedback(editFeedback);

  const id   = $('edit-id').value;
  const body = {};

  const title           = $('edit-title').value.trim();
  const originalPrice   = parseFloat($('edit-originalPrice').value);
  const discountedPrice = parseFloat($('edit-discountedPrice').value);
  const store           = $('edit-store').value;
  const status          = $('edit-status').value;
  const category        = $('edit-category').value;
  const description     = $('edit-description').value.trim();

  if (title)             body.title           = title;
  if (!isNaN(originalPrice))   body.originalPrice   = originalPrice;
  if (!isNaN(discountedPrice)) body.discountedPrice = discountedPrice;
  if (store)             body.store           = store;
  if (status)            body.status          = status;
  if (category)          body.category        = category;
  if (description)       body.description     = description;

  try {
    await apiFetch(`/offers/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
    editModal.hidden = true;
    loadOffers();
  } catch (err) {
    setFeedback(editFeedback, 'Erro: ' + err.message, 'error');
  }
});

// ── Seleção múltipla ──────────────────────────────────────

const selectedIds = new Set();

function updateBulkBar() {
  if (selectedIds.size === 0) {
    bulkActionsBar.hidden = true;
    return;
  }
  bulkCount.textContent = `${selectedIds.size} selecionada${selectedIds.size > 1 ? 's' : ''}`;
  bulkActionsBar.hidden = false;
}

function clearSelection() {
  selectedIds.clear();
  document.querySelectorAll('.offer-select:checked').forEach(cb => { cb.checked = false; });
  document.querySelectorAll('.offer-card.selected').forEach(card => card.classList.remove('selected'));
  updateBulkBar();
}

offersGrid.addEventListener('change', e => {
  const cb = e.target.closest('.offer-select');
  if (!cb) return;
  const id   = cb.dataset.id;
  const card = cb.closest('.offer-card');
  if (cb.checked) {
    selectedIds.add(id);
    card.classList.add('selected');
  } else {
    selectedIds.delete(id);
    card.classList.remove('selected');
  }
  updateBulkBar();
});

bulkCancelBtn.addEventListener('click', () => clearSelection());

bulkDeleteBtn.addEventListener('click', () => {
  const ids = [...selectedIds];
  openConfirm({
    title:       'Excluir ofertas',
    message:     `Excluir ${ids.length} oferta${ids.length > 1 ? 's' : ''}? Esta ação é irreversível.`,
    dangerLabel: 'Excluir',
    onOk: async () => {
      try {
        await apiFetch('/offers/bulk-delete', {
          method: 'POST',
          body: JSON.stringify({ ids }),
        });
        clearSelection();
        loadOffers();
      } catch (err) {
        setFeedback(listFeedback, 'Erro ao excluir: ' + err.message, 'error');
      }
    },
  });
});

// ── CSV Import ────────────────────────────────────────────

importCsvBtn.addEventListener('click', () => {
  clearFeedback(importFeedback);
  importCsvInput.click();
});

importCsvInput.addEventListener('change', async () => {
  const file = importCsvInput.files[0];
  if (!file) return;
  importCsvInput.value = '';

  importCsvBtn.disabled = true;
  setFeedback(importFeedback, 'Importando…', '');

  try {
    const formData = new FormData();
    formData.append('file', file);

    const res = await fetch(API + '/offers/import/csv', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` },
      body: formData,
    });

    if (res.status === 401) {
      localStorage.removeItem('token');
      window.location.href = 'login.html';
      return;
    }

    const result = await res.json();

    if (!res.ok) {
      const msg = result?.message ?? `Erro ${res.status}`;
      throw new Error(Array.isArray(msg) ? msg.join('; ') : msg);
    }

    let summary = `Importadas: ${result.imported} | Falhas: ${result.failed}`;
    if (result.errors?.length) {
      summary += '\n' + result.errors.slice(0, 5).join('\n');
      if (result.errors.length > 5) summary += `\n… e mais ${result.errors.length - 5} erros.`;
    }

    setFeedback(importFeedback, summary, result.failed > 0 ? 'error' : 'success');

    if (result.imported > 0) loadOffers();
  } catch (err) {
    setFeedback(importFeedback, 'Erro na importação: ' + err.message, 'error');
  } finally {
    importCsvBtn.disabled = false;
  }
});

// ── Shopee CSV Import ──────────────────────────────────────

const importShopeeCsvBtn   = $('import-shopee-csv-btn');
const importShopeeCsvInput = $('import-shopee-csv-input');

importShopeeCsvBtn.addEventListener('click', () => {
  clearFeedback(importFeedback);
  importShopeeCsvInput.click();
});

importShopeeCsvInput.addEventListener('change', async () => {
  const file = importShopeeCsvInput.files[0];
  if (!file) return;
  importShopeeCsvInput.value = '';

  importShopeeCsvBtn.disabled = true;
  setFeedback(importFeedback, 'Importando Shopee CSV…', '');

  try {
    const formData = new FormData();
    formData.append('file', file);

    const res = await fetch(API + '/offers/import/shopee-csv', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` },
      body: formData,
    });

    if (res.status === 401) {
      localStorage.removeItem('token');
      window.location.href = 'login.html';
      return;
    }

    const result = await res.json();

    if (!res.ok) {
      const msg = result?.message ?? `Erro ${res.status}`;
      throw new Error(Array.isArray(msg) ? msg.join('; ') : msg);
    }

    let summary = `Importadas: ${result.imported} | Falhas: ${result.failed}`;
    if (result.errors?.length) {
      summary += '\n' + result.errors.slice(0, 5).join('\n');
      if (result.errors.length > 5) summary += `\n… e mais ${result.errors.length - 5} erros.`;
    }

    setFeedback(importFeedback, summary, result.failed > 0 ? 'error' : 'success');

    if (result.imported > 0) loadOffers();
  } catch (err) {
    setFeedback(importFeedback, 'Erro na importação: ' + err.message, 'error');
  } finally {
    importShopeeCsvBtn.disabled = false;
  }
});

// ── Cleanup ───────────────────────────────────────────────

$('cleanup-btn').addEventListener('click', () => {
  openConfirm({
    title:       'Limpeza automática',
    message:     'Remover ofertas com 0 cliques criadas há mais de 72h?',
    dangerLabel: 'Remover',
    onOk: async () => {
      try {
        const result = await apiFetch('/offers/cleanup', { method: 'POST' });
        setFeedback(importFeedback, `${result.deleted} oferta${result.deleted !== 1 ? 's' : ''} removida${result.deleted !== 1 ? 's' : ''}.`, result.deleted > 0 ? 'success' : '');
        if (result.deleted > 0) loadOffers();
      } catch (err) {
        setFeedback(importFeedback, 'Erro na limpeza: ' + err.message, 'error');
      }
    },
  });
});

// ── Logout ────────────────────────────────────────────────

logoutBtn.addEventListener('click', () => logout());

// ── Init ──────────────────────────────────────────────────

// Garantir que os modais começam ocultos, independente do HTML/CSS.
// O atributo [hidden] pode ser sobrescrito por display: flex do CSS.
confirmModal.hidden = true;
editModal.hidden    = true;

loadOffers();
loadAnalytics();

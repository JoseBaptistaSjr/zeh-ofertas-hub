/* =========================================================
   Zeh Ofertas Dashboard — Vanilla JS
   ========================================================= */

const API = API_BASE_URL;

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
  publishTarget: '',
  importBatch: '',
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

const btnAppCreate    = $('btn-app-create');
const btnSocialCreate = $('btn-social-create');

const modalApp          = $('modal-app');
const formApp           = $('form-app');
const formAppFeedback   = $('form-app-feedback');
const formAppSubmit     = $('form-app-submit');

const modalSocial         = $('modal-social');
const formSocial          = $('form-social');
const formSocialFeedback  = $('form-social-feedback');
const formSocialSubmit    = $('form-social-submit');

const filterSearch         = $('filter-search');
const filterStore          = $('filter-store');
const filterStatus         = $('filter-status');
const filterCategory       = $('filter-category');
const filterOrder          = $('filter-order');
const filterPublishTarget  = $('filter-publish-target');
const filterBatch          = $('filter-batch');
const filterClear          = $('filter-clear');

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

function publishTargetBadge(target) {
  const map = {
    APP_ONLY:  { label: '📱 App',      cls: 'badge-publish-app' },
    INSTAGRAM: { label: '📸 Instagram', cls: 'badge-publish-instagram' },
    BOTH:      { label: '📱📸 Ambos',   cls: 'badge-publish-both' },
  };
  const info = map[target] ?? map['APP_ONLY'];
  return `<span class="badge ${info.cls}">${info.label}</span>`;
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
  if (state.store)           params.set('store',           state.store);
  if (state.status)          params.set('status',          state.status);
  if (state.category)        params.set('category',        state.category);
  if (state.orderByClicks)   params.set('orderByClicks',   state.orderByClicks);
  if (state.publishTarget)   params.set('publishTarget',   state.publishTarget);
  if (state.importBatch)     params.set('importBatch',     state.importBatch);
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

    const canPublishInstagram = offer.publishTarget === 'INSTAGRAM' || offer.publishTarget === 'BOTH';
    const isRepublish = canPublishInstagram && !!offer.publishedAt;
    const publishBtnLabel = isRepublish ? 'Republicar' : 'Publicar no Instagram';
    const publishedAtInfo = offer.publishedAt
      ? `<span class="offer-published-at">Publicado em ${new Date(offer.publishedAt).toLocaleString('pt-BR')}</span>`
      : '';

    const couponBadge = offer.couponCode
      ? `<span class="badge badge-coupon">🏷️ ${escHtml(offer.couponCode)}</span>`
      : '';

    const now = Date.now();
    const expiresAtBadge = offer.expiresAt && new Date(offer.expiresAt).getTime() > now
      ? `<span class="badge badge-expires">⏰ Expira ${new Date(offer.expiresAt).toLocaleString('pt-BR', { day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' })}</span>`
      : '';
    const publishBtn = canPublishInstagram
      ? `<button class="btn btn-ghost btn-sm" onclick="handlePublish('${offer.id}')">${publishBtnLabel}</button>`
      : '';

    const offerVideoUrl = offer.videoUrl || offer.video_url || null;
    const reelBtn = canPublishInstagram
      ? `<button class="btn btn-ghost btn-sm" onclick="openReelModal('${offer.id}', '${escHtml(offerVideoUrl || '')}')">${offerVideoUrl ? '🎬 Reel (Auto)' : '🎬 Reel'}</button>`
      : '';

    return `
      <article class="offer-card" data-id="${offer.id}">
        <input type="checkbox" class="offer-select" id="select-${offer.id}" data-id="${offer.id}" aria-label="Selecionar oferta" />
        ${imageHtml}
        <div class="offer-card-body">
          <div class="offer-card-header">
            <span class="offer-card-title">${escHtml(offer.title)}</span>
            <span class="badge badge-${offer.status.toLowerCase()}">${statusLabel(offer.status)}</span>
            ${publishTargetBadge(offer.publishTarget ?? 'APP_ONLY')}
            ${couponBadge}
            ${expiresAtBadge}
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
          ${publishedAtInfo}
        </div>
        <div class="offer-card-actions">
          <button class="btn btn-ghost btn-sm" onclick="handleEdit('${offer.id}')">Editar</button>
          ${publishBtn}
          ${reelBtn}
          <button class="btn btn-ghost btn-sm" onclick="handleDuplicate('${offer.id}')">Duplicar</button>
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
    const [result, appOnlyRes, instagramRes, bothRes] = await Promise.all([
      apiFetch('/offers/analytics'),
      apiFetch('/offers/analytics?publishTarget=APP_ONLY'),
      apiFetch('/offers/analytics?publishTarget=INSTAGRAM'),
      apiFetch('/offers/analytics?publishTarget=BOTH'),
    ]);

    if (!result) return;

    // Atualizar card de cliques totais com dado autoritativo da API
    metricClicks.textContent = Number(result.totalClicks ?? 0);
    metricTotal.textContent  = Number(result.totalOffers ?? 0);

    // Mobile analytics: APP_ONLY + BOTH
    const mobileClicks  = Number(appOnlyRes?.totalClicks ?? 0) + Number(bothRes?.totalClicks ?? 0);
    const mobileOffers  = Number(appOnlyRes?.totalOffers ?? 0) + Number(bothRes?.totalOffers ?? 0);
    const mobileTopList = [...(appOnlyRes?.topOffers ?? []), ...(bothRes?.topOffers ?? [])]
      .sort((a, b) => b.clicks - a.clicks);

    $('analytics-mobile-clicks').textContent = mobileClicks;
    $('analytics-mobile-offers').textContent = mobileOffers;
    $('analytics-mobile-top').textContent    = mobileTopList[0]?.title ?? '—';

    // Social analytics: INSTAGRAM + BOTH
    const socialClicks  = Number(instagramRes?.totalClicks ?? 0) + Number(bothRes?.totalClicks ?? 0);
    const socialOffers  = Number(instagramRes?.totalOffers ?? 0) + Number(bothRes?.totalOffers ?? 0);
    const socialTopList = [...(instagramRes?.topOffers ?? []), ...(bothRes?.topOffers ?? [])]
      .sort((a, b) => b.clicks - a.clicks);

    $('analytics-social-clicks').textContent = socialClicks;
    $('analytics-social-offers').textContent = socialOffers;
    $('analytics-social-top').textContent    = socialTopList[0]?.title ?? '—';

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

filterPublishTarget.addEventListener('change', () => {
  state.publishTarget = filterPublishTarget.value;
  state.page          = 1;
  loadOffers();
});

filterBatch.addEventListener('change', () => {
  state.importBatch = filterBatch.value;
  state.page        = 1;
  loadOffers();
});

filterClear.addEventListener('click', () => {
  filterSearch.value         = '';
  filterStore.value          = '';
  filterStatus.value         = '';
  filterCategory.value       = '';
  filterOrder.value          = '';
  filterPublishTarget.value  = '';
  filterBatch.value          = '';
  state.search         = '';
  state.store          = '';
  state.status         = '';
  state.category       = '';
  state.orderByClicks  = '';
  state.publishTarget  = '';
  state.importBatch    = '';
  state.page           = 1;
  loadOffers();
});

// ── Create offer (reutilizável) ───────────────────────────

async function createOffer(offerData, { form, modal, feedbackEl, submitEl, successMessage = 'Oferta criada com sucesso!' }) {
  clearFeedback(feedbackEl);
  submitEl.disabled = true;

  try {
    await apiFetch('/offers', { method: 'POST', body: JSON.stringify(offerData) });
    setFeedback(feedbackEl, successMessage, 'success');
    form.reset();
    setTimeout(() => {
      modal.hidden = true;
      clearFeedback(feedbackEl);
    }, 800);
    state.page = 1;
    loadOffers();
    loadAnalytics();
  } catch (err) {
    setFeedback(feedbackEl, 'Erro: ' + err.message, 'error');
  } finally {
    submitEl.disabled = false;
  }
}

function buildOfferBody(fd, defaultPublishTarget) {
  const body = {
    title:           fd.get('title'),
    originalPrice:   parseFloat(fd.get('originalPrice')),
    discountedPrice: parseFloat(fd.get('discountedPrice')),
    link:            fd.get('link'),
    store:           fd.get('store'),
    status:          fd.get('status'),
    category:        fd.get('category') || 'OTHER',
    publishTarget:   fd.get('publishTarget') || defaultPublishTarget,
  };
  const imageUrl    = fd.get('imageUrl')?.trim();
  const description = fd.get('description')?.trim();
  const couponCode  = fd.get('couponCode')?.trim();
  const expiresAt   = fd.get('expiresAt')?.trim();
  if (imageUrl)    body.imageUrl    = imageUrl;
  if (description) body.description = description;
  if (couponCode)  body.couponCode  = couponCode;
  if (expiresAt)   body.expiresAt   = new Date(expiresAt).toISOString();
  return body;
}

// ── Modal App ─────────────────────────────────────────────

function closeModalApp() {
  modalApp.hidden = true;
  formApp.reset();
  clearFeedback(formAppFeedback);
}

btnAppCreate.addEventListener('click', () => { modalApp.hidden = false; });
$('modal-app-close').addEventListener('click', closeModalApp);
$('form-app-cancel').addEventListener('click', closeModalApp);
modalApp.addEventListener('click', e => { if (e.target === modalApp) closeModalApp(); });

formApp.addEventListener('submit', async e => {
  e.preventDefault();
  const body = buildOfferBody(new FormData(formApp), 'APP_ONLY');
  await createOffer(body, { form: formApp, modal: modalApp, feedbackEl: formAppFeedback, submitEl: formAppSubmit });
});

// ── Modal Social ──────────────────────────────────────────

function closeModalSocial() {
  modalSocial.hidden = true;
  formSocial.reset();
  clearFeedback(formSocialFeedback);
}

btnSocialCreate.addEventListener('click', () => { modalSocial.hidden = false; });
$('modal-social-close').addEventListener('click', closeModalSocial);
$('form-social-cancel').addEventListener('click', closeModalSocial);
modalSocial.addEventListener('click', e => { if (e.target === modalSocial) closeModalSocial(); });

formSocial.addEventListener('submit', async e => {
  e.preventDefault();
  const body = buildOfferBody(new FormData(formSocial), 'INSTAGRAM');
  await createOffer(body, {
    form: formSocial,
    modal: modalSocial,
    feedbackEl: formSocialFeedback,
    submitEl: formSocialSubmit,
    successMessage: 'Oferta criada! O vídeo será extraído automaticamente se disponível.',
  });
});

// ── Instagram Preview ──────────────────────────────────────

const STORE_LABELS = {
  AMAZON: 'Amazon', MERCADO_LIVRE: 'Mercado Livre',
  MAGALU: 'Magazine Luiza', SHOPEE: 'Shopee', OTHER: 'Outra',
};

function formatBRL(val) {
  const n = parseFloat(val);
  if (isNaN(n)) return null;
  return n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function buildPreviewText({ title, originalPrice, discountedPrice, store, couponCode }) {
  const orig = formatBRL(originalPrice);
  const disc = formatBRL(discountedPrice);
  const origN = parseFloat(originalPrice);
  const discN = parseFloat(discountedPrice);
  const storeLabel = STORE_LABELS[store] || store || '—';

  let text = `🚨 OFERTA DETECTADA!\n${title || '—'}\n`;
  if (orig && disc && origN > discN) {
    text += `\n❌ De: R$ ${orig}`;
  }
  if (disc) {
    text += `\n✅ Por: R$ ${disc}`;
  }
  if (couponCode && couponCode.trim()) {
    text += `\n🎟️ Cupom: ${couponCode.trim()}`;
  }
  text += `\n\n🛒 Loja: ${storeLabel}`;
  text += `\n🔗 Link nos Stories e no Destaque!`;
  text += `\n\n#ofertas #promocao #achadinhos #ofertasdozeh #desconto`;
  return text;
}

function generateSocialPreview() {
  const text = buildPreviewText({
    title:          $('social-title').value,
    originalPrice:  $('social-originalPrice').value,
    discountedPrice:$('social-discountedPrice').value,
    store:          $('social-store').value,
    couponCode:     $('social-couponCode').value,
  });
  $('social-insta-preview').textContent = text;
}

function generateEditPreview() {
  const pt = $('edit-publishTarget').value;
  const section = $('edit-insta-preview-section');
  if (pt === 'INSTAGRAM' || pt === 'BOTH') {
    section.hidden = false;
    const text = buildPreviewText({
      title:          $('edit-title').value,
      originalPrice:  $('edit-originalPrice').value,
      discountedPrice:$('edit-discountedPrice').value,
      store:          $('edit-store').value,
      couponCode:     $('edit-couponCode').value,
    });
    $('edit-insta-preview').textContent = text;
  } else {
    section.hidden = true;
  }
}

// Listeners — modal social
['social-title', 'social-originalPrice', 'social-discountedPrice', 'social-couponCode']
  .forEach(id => $(id).addEventListener('input', generateSocialPreview));
$('social-store').addEventListener('change', generateSocialPreview);

btnSocialCreate.addEventListener('click', generateSocialPreview);

// Listeners — modal edição
['edit-title', 'edit-originalPrice', 'edit-discountedPrice', 'edit-couponCode']
  .forEach(id => $(id).addEventListener('input', generateEditPreview));
['edit-store', 'edit-publishTarget']
  .forEach(id => $(id).addEventListener('change', generateEditPreview));

// Copiar legenda
$('social-copy-caption').addEventListener('click', async () => {
  const text = $('social-insta-preview').textContent;
  if (!text.trim()) return;
  try {
    await navigator.clipboard.writeText(text);
    const btn = $('social-copy-caption');
    btn.textContent = 'Copiado!';
    setTimeout(() => { btn.textContent = 'Copiar Legenda'; }, 1500);
  } catch { /* sem permissão de clipboard */ }
});

$('edit-copy-caption').addEventListener('click', async () => {
  const text = $('edit-insta-preview').textContent;
  if (!text.trim()) return;
  try {
    await navigator.clipboard.writeText(text);
    const btn = $('edit-copy-caption');
    btn.textContent = 'Copiado!';
    setTimeout(() => { btn.textContent = 'Copiar Legenda'; }, 1500);
  } catch { /* sem permissão de clipboard */ }
});

// ── Duplicate ─────────────────────────────────────────────

window.handleDuplicate = async function(id) {
  try {
    await apiFetch(`/offers/${id}/duplicate`, { method: 'POST' });
    setFeedback(listFeedback, 'Oferta duplicada com sucesso! (status: Pendente)', 'success');
    state.page = 1;
    loadOffers();
  } catch (err) {
    setFeedback(listFeedback, 'Erro ao duplicar: ' + err.message, 'error');
  }
};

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

window.handlePublish = function(id) {
  const offer = state.offers.find(o => o.id === id);
  if (!offer) return;

  const isRepublish = !!offer.publishedAt;

  const doPublish = async () => {
    try {
      await apiFetch(`/offers/${id}/publish`, { method: 'POST' });
      const updated = await apiFetch(`/offers/${id}/mark-published`, { method: 'PATCH' });
      if (updated) {
        const idx = state.offers.findIndex(o => o.id === id);
        if (idx !== -1) state.offers[idx] = updated;
        renderOffers(state.offers);
      }
      setFeedback(listFeedback, 'Oferta publicada com sucesso!', 'success');
      setTimeout(() => clearFeedback(listFeedback), 4000);
    } catch (err) {
      setFeedback(listFeedback, 'Erro ao publicar: ' + err.message, 'error');
    }
  };

  if (isRepublish) {
    openConfirm({
      title:       'Republicar oferta',
      message:     `"${offer.title}" já foi publicada em ${new Date(offer.publishedAt).toLocaleString('pt-BR')}. Deseja publicar novamente?`,
      dangerLabel: 'Republicar',
      onOk:        doPublish,
    });
  } else {
    openConfirm({
      title:       'Publicar oferta',
      message:     `Publicar "${offer.title}" no Instagram via Make.com?`,
      dangerLabel: 'Publicar',
      onOk:        doPublish,
    });
  }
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
  $('edit-publishTarget').value   = offer.publishTarget ?? 'APP_ONLY';
  $('edit-description').value     = offer.description ?? '';
  $('edit-couponCode').value      = offer.couponCode ?? '';
  $('edit-expiresAt').value       = offer.expiresAt
    ? new Date(offer.expiresAt).toISOString().slice(0, 16)
    : '';
  clearFeedback(editFeedback);
  generateEditPreview();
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
  const publishTarget   = $('edit-publishTarget').value;
  const description     = $('edit-description').value.trim();
  const couponCode      = $('edit-couponCode').value.trim();
  const expiresAtRaw    = $('edit-expiresAt').value;

  if (title)             body.title           = title;
  if (!isNaN(originalPrice))   body.originalPrice   = originalPrice;
  if (!isNaN(discountedPrice)) body.discountedPrice = discountedPrice;
  if (store)             body.store           = store;
  if (status)            body.status          = status;
  if (category)          body.category        = category;
  if (publishTarget)     body.publishTarget   = publishTarget;
  if (description)       body.description     = description;
  body.couponCode = couponCode || null;
  body.expiresAt  = expiresAtRaw ? new Date(expiresAtRaw).toISOString() : null;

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

// ── Rollback import ───────────────────────────────────────

$('btn-rollback').addEventListener('click', () => {
  openConfirm({
    title:       'Desfazer importação',
    message:     'Remover todas as ofertas da última importação em lote? Esta ação é irreversível.',
    dangerLabel: 'Desfazer',
    onOk: async () => {
      try {
        const result = await apiFetch('/offers/import/rollback', { method: 'POST' });
        const msg = result.batchId
          ? `${result.deleted} oferta${result.deleted !== 1 ? 's' : ''} removida${result.deleted !== 1 ? 's' : ''} (batch: ${result.batchId.slice(0, 8)}…)`
          : 'Nenhuma importação em lote encontrada.';
        setFeedback(importFeedback, msg, result.deleted > 0 ? 'success' : '');
        if (result.deleted > 0) { loadOffers(); loadAnalytics(); }
      } catch (err) {
        setFeedback(importFeedback, 'Erro ao desfazer: ' + err.message, 'error');
      }
    },
  });
});

// ── Logout ────────────────────────────────────────────────

logoutBtn.addEventListener('click', () => logout());

// ── Init ──────────────────────────────────────────────────

// Garantir que os modais começam ocultos, independente do HTML/CSS.
// O atributo [hidden] pode ser sobrescrito por display: flex do CSS.
confirmModal.hidden  = true;
editModal.hidden     = true;
modalApp.hidden      = true;
modalSocial.hidden   = true;

async function loadBatches() {
  try {
    const batches = await apiFetch('/offers/batches');
    if (!Array.isArray(batches)) return;

    filterBatch.innerHTML = '<option value="">Todos os Lotes</option>';
    batches.forEach(uuid => {
      const opt = document.createElement('option');
      opt.value       = uuid;
      opt.textContent = `Lote ${uuid.slice(0, 8)}…`;
      filterBatch.appendChild(opt);
    });
  } catch {
    // silencia — filtro de lote é acessório
  }
}

/* ── Reel Status Polling ────────────────────────────────── */

/**
 * Inicia polling do status de publicação de um Reel.
 * @param {string} queueId - UUID do item na publish_queue
 * @param {string} elementId - ID do elemento DOM a atualizar
 * @param {object} [options] - Opções adicionais
 * @param {number} [options.intervalMs=10000] - Intervalo de polling em ms
 * @param {function} [options.onPublished] - Callback quando publicado
 * @param {function} [options.onFailed] - Callback quando falhou
 */
function trackReelStatus(queueId, elementId, options = {}) {
  const intervalMs = options.intervalMs || 10000;
  const onPublished = options.onPublished || null;
  const onFailed = options.onFailed || null;

  const initialEl = document.getElementById(elementId);
  if (initialEl) {
    initialEl.innerHTML = '<span class="reel-status reel-status-pending">⏳ Verificando...</span>';
  }

  const intervalId = setInterval(async () => {
    const el = document.getElementById(elementId);
    if (!el) {
      clearInterval(intervalId);
      return;
    }

    try {
      const data = await apiFetch(`/offers/reel-status/${queueId}`);
      if (!data) {
        clearInterval(intervalId);
        el.innerHTML = '<span class="reel-status reel-status-failed">❌ Erro ao verificar</span>';
        return;
      }

      const { status, errorLog, attempts } = data;

      switch (status) {
        case 'PENDING_UPLOAD':
          el.innerHTML = '<span class="reel-status reel-status-pending">⏳ Na fila...</span>';
          break;

        case 'UPLOADING':
          el.innerHTML = '<span class="reel-status reel-status-processing">⬆️ Enviando vídeo...</span>';
          break;

        case 'PROCESSING_AT_META':
          el.innerHTML = `<span class="reel-status reel-status-processing">🔄 Meta processando... (tentativa ${attempts || 0})</span>`;
          break;

        case 'PUBLISHED':
          clearInterval(intervalId);
          el.innerHTML = '<span class="reel-status reel-status-published">✅ Reel publicado!</span>';
          if (onPublished) onPublished(queueId);
          break;

        case 'FAILED': {
          clearInterval(intervalId);
          const errorText = errorLog ? escHtml(errorLog).substring(0, 150) : 'Erro desconhecido';
          el.innerHTML = `<span class="reel-status reel-status-failed" title="${escHtml(errorLog || '')}">❌ Falhou: ${errorText}</span>`;
          if (onFailed) onFailed(queueId, errorLog);
          break;
        }

        default:
          el.innerHTML = `<span class="reel-status reel-status-pending">❓ ${escHtml(status)}</span>`;
      }

    } catch {
      const retryEl = document.getElementById(elementId);
      if (retryEl) {
        retryEl.innerHTML = '<span class="reel-status reel-status-pending">⚠️ Reconectando...</span>';
      }
    }
  }, intervalMs);

  return intervalId;
}

/**
 * Chama POST /offers/:id/publish-reel, exibe status no card e inicia polling.
 * @param {string} offerId
 * @param {string} videoUrl
 */
async function handlePublishReel(offerId, videoUrl) {
  try {
    const result = await apiFetch(`/offers/${offerId}/publish-reel`, {
      method: 'POST',
      body: JSON.stringify({ videoUrl }),
    });

    const card = document.querySelector(`[data-id="${offerId}"]`);
    if (card) {
      const statusContainer = document.createElement('div');
      statusContainer.id = `reel-status-${result.queueId}`;
      statusContainer.className = 'reel-status-container';
      card.querySelector('.offer-card-body')?.appendChild(statusContainer);

      trackReelStatus(result.queueId, `reel-status-${result.queueId}`, {
        onPublished: () => {
          setFeedback(listFeedback, '🎬 Reel publicado com sucesso!', 'success');
        },
        onFailed: (_, error) => {
          setFeedback(listFeedback, `Reel falhou: ${error || 'erro desconhecido'}`, 'error');
        },
      });
    }

    setFeedback(listFeedback, '🎬 Reel enfileirado! Legenda gerada. Acompanhe o status...', 'success');

  } catch (err) {
    setFeedback(listFeedback, 'Erro ao enfileirar reel: ' + err.message, 'error');
  }
}

/* ── Reel Modal ─────────────────────────────────────────── */

window.openReelModal = function(offerId, videoUrl) {
  const instruction = videoUrl
    ? '✅ Vídeo detectado automaticamente! Clique em Enviar ou altere a URL se necessário.'
    : 'Cole a URL do vídeo do produto. O sistema vai baixar, gerar a legenda via IA e publicar no Instagram.';

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'reel-modal';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');

  overlay.innerHTML = `
    <div class="modal" style="max-width:480px">
      <h2 class="modal-title">🎬 Publicar Reel</h2>
      <p style="font-size:.85rem;color:var(--color-text-muted);margin-bottom:1rem">
        ${escHtml(instruction)}
      </p>
      <div class="form-group">
        <label for="reel-video-url">URL do Vídeo</label>
        <input id="reel-video-url" type="url" placeholder="https://..." required
               style="width:100%;padding:.5rem .75rem;border:1px solid var(--color-border);border-radius:var(--radius-sm);font-size:.9rem" />
      </div>
      <p id="reel-modal-feedback" class="feedback" aria-live="polite"></p>
      <div class="modal-actions" style="margin-top:1rem">
        <button id="reel-submit-btn" class="btn btn-primary">🚀 Enviar para Fila</button>
        <button id="reel-cancel-btn" class="btn btn-ghost">Cancelar</button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  const input = document.getElementById('reel-video-url');

  if (videoUrl) {
    input.value = videoUrl;
  }
  const submitBtn = document.getElementById('reel-submit-btn');
  const cancelBtn = document.getElementById('reel-cancel-btn');
  const feedback = document.getElementById('reel-modal-feedback');

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.remove();
  });

  cancelBtn.addEventListener('click', () => overlay.remove());

  submitBtn.addEventListener('click', async () => {
    const videoUrl = input.value.trim();
    if (!videoUrl) {
      setFeedback(feedback, 'Insira a URL do vídeo', 'error');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = '⏳ Enviando...';
    clearFeedback(feedback);

    try {
      await handlePublishReel(offerId, videoUrl);
      setFeedback(feedback, '✅ Reel enfileirado!', 'success');
      setTimeout(() => overlay.remove(), 1500);
    } catch (err) {
      setFeedback(feedback, 'Erro: ' + (err.message || 'Falha ao enfileirar'), 'error');
      submitBtn.disabled = false;
      submitBtn.textContent = '🚀 Enviar para Fila';
    }
  });

  setTimeout(() => input.focus(), 100);
};

/* ── Maestro Force Publish ──────────────────────────────── */

const forcePublishBtn = $('force-publish-btn');

if (forcePublishBtn) {
  forcePublishBtn.addEventListener('click', async () => {
    // Blindagem contra múltiplos cliques
    if (forcePublishBtn.disabled) return;
    forcePublishBtn.disabled = true;
    const originalText = forcePublishBtn.textContent;
    forcePublishBtn.textContent = '⏳ Acordando...';

    try {
      const result = await apiFetch('/instagram/publish/force', { method: 'POST' });
      setFeedback(listFeedback, result?.message || '🎬 Maestro acionado com sucesso!', 'success');
      setTimeout(() => clearFeedback(listFeedback), 5000);
    } catch (err) {
      setFeedback(listFeedback, 'Erro ao acionar Maestro: ' + (err.message || 'falha desconhecida'), 'error');
    } finally {
      forcePublishBtn.disabled = false;
      forcePublishBtn.textContent = originalText;
    }
  });
}

/* ── Init ──────────────────────────────────────────────── */

loadOffers();
loadAnalytics();
loadBatches();

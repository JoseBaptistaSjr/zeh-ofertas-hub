/* =========================================================
   Zeh Ofertas — Garimpo Shopee (triagem manual)
   ========================================================= */

/* ── Auth guard ─────────────────────────────────────────── */
const token = localStorage.getItem('token');
if (!token) window.location.href = 'login.html';

const API = API_BASE_URL;

/* ── DOM refs ────────────────────────────────────────────── */
const $ = id => document.getElementById(id);

const searchForm    = $('search-form');
const searchKeyword = $('search-keyword');
const searchSort    = $('search-sort');
const searchLimit   = $('search-limit');
const searchBtn     = $('search-btn');
const spinner       = $('spinner');
const searchFeedback = $('search-feedback');
const resultSummary = $('result-summary');
const resultCount   = $('result-count');
const selectAll     = $('select-all');
const garimpoGrid   = $('garimpo-grid');
const pagination    = $('pagination');
const pagePrev      = $('page-prev');
const pageNext      = $('page-next');
const pageInfo      = $('page-info');
const bulkBar       = $('bulk-bar');
const bulkCount     = $('bulk-count');
const bulkImportBtn = $('bulk-import-btn');
const bulkCancelBtn = $('bulk-cancel-btn');
const logoutBtn     = $('logout-btn');
const csvFile       = $('csv-file');
const csvReadBtn    = $('csv-read-btn');
const csvFeedback   = $('csv-feedback');

/* ── State ───────────────────────────────────────────────── */
let searchState = { keyword: '', sortType: 1, limit: 20, page: 1 };
let products    = [];
const selectedIds = new Set();
const importedIds = new Set();

/* ── Helpers ─────────────────────────────────────────────── */
function escHtml(str) {
  return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

function formatBRL(value) {
  return Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function setFeedback(msg, type) {
  searchFeedback.textContent = msg;
  searchFeedback.className = 'feedback ' + (type || '');
}

function clearFeedback() {
  searchFeedback.textContent = '';
  searchFeedback.className = 'feedback';
}

function showSpinner() { spinner.hidden = false; }
function hideSpinner() { spinner.hidden = true; }

/**
 * Normaliza preço vindo da Shopee Affiliate API.
 * A API productOfferV2 retorna priceMin/priceMax em centavos (÷ 100).
 * Fonte: shopee.service.ts → `node.priceMin / 100`
 */
function normalizePrice(value) {
  if (!value) return 0;
  return Number(value) / 100;
}

/* ── API ─────────────────────────────────────────────────── */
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

/* ── CSV helpers ─────────────────────────────────────────── */

function parseBRL(str) {
  if (!str) return 0;
  let s = String(str).replace(/R\$\s*/gi, '').trim();
  const milMatch = s.match(/^([\d,.]+)\s*mil$/i);
  if (milMatch) return parseBRL(milMatch[1]) * 1000;
  s = s.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(s);
  return isNaN(n) ? 0 : n;
}

function findColumn(row, ...candidates) {
  for (const key of Object.keys(row)) {
    const k = key.toLowerCase().trim();
    if (candidates.some(c => k.includes(c.toLowerCase()))) return row[key];
  }
  return '';
}

/* ── CSV handler ─────────────────────────────────────────── */

csvReadBtn.addEventListener('click', () => {
  const file = csvFile.files[0];
  if (!file) {
    csvFeedback.textContent = 'Selecione um arquivo CSV';
    csvFeedback.className = 'feedback error';
    return;
  }

  csvFeedback.textContent = '';
  csvFeedback.className = 'feedback';
  csvReadBtn.disabled = true;
  csvReadBtn.textContent = '⏳ Lendo…';

  Papa.parse(file, {
    header: true,
    skipEmptyLines: true,
    complete(results) {
      csvReadBtn.disabled = false;
      csvReadBtn.textContent = 'Ler Planilha';

      // normalizePrice ÷ 100 → multiply raw price by 100 so display is correct
      const mapped = results.data.map((row, i) => {
        const name       = findColumn(row, 'item name', 'nome do item', 'nome', 'name', 'product name');
        const price      = parseBRL(findColumn(row, 'price', 'preço', 'preco'));
        const commission = findColumn(row, 'commission rate', 'taxa de comissão', 'comissão', 'commission');
        const offerLink  = findColumn(row, 'offer link', 'link da oferta', 'offerlink');
        const productLink = findColumn(row, 'product link', 'link do produto', 'productlink');
        const salesRaw   = findColumn(row, 'sales', 'vendas');
        const shopName   = findColumn(row, 'shop name', 'nome da loja', 'loja');
        const itemIdRaw  = findColumn(row, 'item id', 'id do item', 'itemid');

        return {
          itemId:           itemIdRaw || `csv-${i}-${Math.random().toString(36).substr(2, 6)}`,
          productName:      name || 'Sem título',
          imageUrl:         '',
          priceMin:         price * 100,   // normalizePrice ÷ 100 restores original value
          priceMax:         price * 100,
          priceDiscountRate: 0,
          commissionRate:   parseFloat(String(commission).replace('%', '').replace(',', '.')) || 0,
          offerLink:        offerLink || productLink || '',
          productLink:      productLink || offerLink || '',
          sales:            parseInt(salesRaw) || 0,
          ratingStar:       0,
          shopName:         shopName || 'Shopee',
        };
      }).filter(p => p.productName !== 'Sem título' || p.offerLink);

      if (mapped.length === 0) {
        csvFeedback.textContent = 'Nenhum produto encontrado no CSV. Verifique os headers.';
        csvFeedback.className = 'feedback error';
        return;
      }

      // Replace grid state with CSV data
      products = mapped;
      selectedIds.clear();
      selectAll.checked = false;
      pagination.hidden  = true;
      updateBulkBar();

      resultCount.textContent = `${mapped.length} produto${mapped.length !== 1 ? 's' : ''} carregado${mapped.length !== 1 ? 's' : ''} do CSV`;
      resultSummary.hidden = false;

      renderGrid(products);
      fetchMissingImages(products); // dispara em background, sem await

      csvFeedback.textContent = `CSV lido com sucesso: ${mapped.length} produto${mapped.length !== 1 ? 's' : ''} encontrado${mapped.length !== 1 ? 's' : ''}`;
      csvFeedback.className = 'feedback success';

      // Scroll to grid
      garimpoGrid.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    error(err) {
      csvReadBtn.disabled = false;
      csvReadBtn.textContent = 'Ler Planilha';
      csvFeedback.textContent = 'Erro ao ler o CSV: ' + err.message;
      csvFeedback.className = 'feedback error';
    },
  });
});

/* ── Logout ──────────────────────────────────────────────── */
logoutBtn.addEventListener('click', () => {
  localStorage.removeItem('token');
  window.location.href = 'login.html';
});

/* ── Seleção ─────────────────────────────────────────────── */
function updateBulkBar() {
  const count = selectedIds.size;
  if (count > 0) {
    bulkBar.hidden = false;
    bulkCount.textContent = `${count} produto${count !== 1 ? 's' : ''} selecionado${count !== 1 ? 's' : ''}`;
  } else {
    bulkBar.hidden = true;
  }
}

function toggleCard(itemId, checked) {
  const card = garimpoGrid.querySelector(`[data-item-id="${CSS.escape(itemId)}"]`);
  const cb   = garimpoGrid.querySelector(`input[data-item-id="${CSS.escape(itemId)}"]`);
  if (checked) {
    selectedIds.add(itemId);
    card?.classList.add('selected');
    if (cb) cb.checked = true;
  } else {
    selectedIds.delete(itemId);
    card?.classList.remove('selected');
    if (cb) cb.checked = false;
  }
  updateBulkBar();
}

function clearSelection() {
  [...selectedIds].forEach(id => toggleCard(id, false));
  selectedIds.clear();
  selectAll.checked = false;
  updateBulkBar();
}

selectAll.addEventListener('change', () => {
  const check = selectAll.checked;
  products.forEach(p => {
    if (!importedIds.has(p.itemId)) toggleCard(p.itemId, check);
  });
});

bulkCancelBtn.addEventListener('click', clearSelection);

/* ── Render grid ─────────────────────────────────────────── */
function markImported(itemId) {
  importedIds.add(itemId);
  selectedIds.delete(itemId);

  const card = garimpoGrid.querySelector(`[data-item-id="${CSS.escape(itemId)}"]`);
  if (!card) return;

  card.classList.remove('selected');
  card.classList.add('imported');

  const cb = card.querySelector('input[type=checkbox]');
  if (cb) { cb.checked = false; cb.disabled = true; }

  const btn = card.querySelector('.import-single-btn');
  if (btn) {
    btn.textContent = '✓ Importado';
    btn.className = 'btn btn-imported btn-sm';
    btn.disabled = true;
  }

  updateBulkBar();
}

function renderGrid(data) {
  if (!data || data.length === 0) {
    garimpoGrid.innerHTML = '<div class="empty-state"><p>Nenhum produto encontrado.</p></div>';
    return;
  }

  garimpoGrid.innerHTML = data.map(p => {
    const discounted = normalizePrice(p.priceMin);
    const original   = normalizePrice(p.priceMax);
    const showOrig   = original > discounted && original > 0;
    const disc       = p.priceDiscountRate > 0 ? p.priceDiscountRate : null;
    const comm       = Number(p.commissionRate ?? 0);
    const alreadyImported = importedIds.has(p.itemId);

    const importBtnHtml = alreadyImported
      ? `<button class="btn btn-imported btn-sm" disabled>✓ Importado</button>`
      : `<button class="btn btn-primary btn-sm import-single-btn" data-item-id="${escHtml(p.itemId)}">Importar</button>`;

    const imageHtml = p.imageUrl
      ? `<img class="garimpo-card-image" src="${escHtml(p.imageUrl)}" alt="${escHtml(p.productName)}" loading="lazy" onerror="this.src=''" />`
      : `<div class="garimpo-card-image-placeholder loading" id="img-placeholder-${escHtml(p.itemId)}"><span class="placeholder-text">🔍 Buscando imagem...</span></div>`;

    return `
      <article class="garimpo-card${alreadyImported ? ' imported' : ''}" data-item-id="${escHtml(p.itemId)}">
        <input
          type="checkbox"
          class="garimpo-card-select"
          data-item-id="${escHtml(p.itemId)}"
          ${alreadyImported ? 'disabled' : ''}
          aria-label="Selecionar ${escHtml(p.productName)}"
        />
        ${imageHtml}
        <div class="garimpo-card-body">
          <span class="garimpo-card-title" title="${escHtml(p.productName)}">${escHtml(p.productName)}</span>
          <div class="garimpo-card-prices">
            <span class="price-discounted">${formatBRL(discounted)}</span>
            ${showOrig ? `<span class="price-original">${formatBRL(original)}</span>` : ''}
            ${disc ? `<span class="badge-discount-high">${disc}% OFF</span>` : ''}
          </div>
          <div class="garimpo-card-meta">
            <span class="${comm > 10 ? 'badge-commission-high' : ''}">💰 ${comm}% comissão</span>
            ${p.sales ? `<span>📦 ${p.sales} vendidos</span>` : ''}
            ${p.ratingStar ? `<span>⭐ ${Number(p.ratingStar).toFixed(1)}</span>` : ''}
            <span>🏪 ${escHtml(p.shopName ?? '')}</span>
          </div>
        </div>
        <div class="garimpo-card-actions">
          <a class="btn btn-ghost btn-sm" href="${escHtml(p.offerLink ?? p.productLink ?? '#')}" target="_blank" rel="noopener noreferrer">Ver na Shopee</a>
          ${importBtnHtml}
        </div>
      </article>`;
  }).join('');

  /* Eventos de checkbox individuais */
  garimpoGrid.querySelectorAll('input.garimpo-card-select').forEach(cb => {
    cb.addEventListener('change', () => toggleCard(cb.dataset.itemId, cb.checked));
  });

  /* Eventos de importação individual */
  garimpoGrid.querySelectorAll('.import-single-btn').forEach(btn => {
    btn.addEventListener('click', () => handleImportSingle(btn.dataset.itemId, btn));
  });
}

/* ── Image fetching ──────────────────────────────────────── */

function makeImageFallback() {
  const div = document.createElement('div');
  div.className = 'garimpo-card-image-placeholder';
  div.innerHTML = '<span class="placeholder-text">🖼️ Sem imagem</span>';
  return div;
}

async function fetchMissingImages(productsArray) {
  const missing = productsArray.filter(p => !p.imageUrl && (p.productLink || p.offerLink));
  if (missing.length === 0) return;

  for (const product of missing) {
    const placeholder = document.getElementById(`img-placeholder-${product.itemId}`);
    const link = product.productLink || product.offerLink;

    try {
      const result = await apiFetch('/tools/extract-image', {
        method: 'POST',
        body: JSON.stringify({ link }),
      });

      if (result && result.status === 'SUCCESS' && result.imageUrl) {
        product.imageUrl = result.imageUrl;

        if (placeholder) {
          const img = document.createElement('img');
          img.className = 'garimpo-card-image';
          img.src = result.imageUrl;
          img.alt = product.productName || '';
          img.loading = 'lazy';
          img.onerror = function() { this.replaceWith(makeImageFallback()); };
          placeholder.replaceWith(img);
        }

        // Atualiza preço original e desconto se o backend extraiu valor maior
        if (result.originalPrice) {
          const currentPriceReais = normalizePrice(product.priceMin);

          if (result.originalPrice > currentPriceReais) {
            // Calcula o fator de escala para manter o formato raw de priceMax
            const factor = currentPriceReais > 0 ? product.priceMin / currentPriceReais : 1;
            product.priceMax = result.originalPrice * factor;
            product.priceDiscountRate = Math.round((1 - currentPriceReais / result.originalPrice) * 100);

            const card = document.querySelector(`[data-item-id="${product.itemId}"]`);
            if (card) {
              const pricesDiv = card.querySelector('.garimpo-card-prices');
              if (pricesDiv) {
                const pct = product.priceDiscountRate;
                pricesDiv.innerHTML =
                  `<span class="price-discounted">${formatBRL(currentPriceReais)}</span>` +
                  `<span class="price-original">${formatBRL(result.originalPrice)}</span>` +
                  (pct > 0 ? `<span class="badge-discount-high">${pct}% OFF</span>` : '');
              }
            }
          }
        }
      } else {
        if (placeholder) {
          placeholder.classList.remove('loading');
          placeholder.innerHTML = '<span class="placeholder-text">🖼️ Sem imagem</span>';
        }
      }
    } catch {
      if (placeholder) {
        placeholder.classList.remove('loading');
        placeholder.innerHTML = '<span class="placeholder-text">⚠️ Erro</span>';
      }
    }

    await new Promise(r => setTimeout(r, 300));
  }
}

/* ── Importação individual ───────────────────────────────── */
async function handleImportSingle(itemId, btn) {
  const product = products.find(p => p.itemId === itemId);
  if (!product) return;

  btn.disabled = true;
  btn.textContent = '…';

  try {
    await apiFetch('/offers', {
      method: 'POST',
      body: JSON.stringify(buildOfferPayload(product)),
    });
    markImported(itemId);
  } catch (err) {
    btn.disabled = false;
    btn.textContent = 'Importar';
    setFeedback('Erro ao importar: ' + err.message, 'error');
  }
}

/* ── Payload de oferta ───────────────────────────────────── */
function buildOfferPayload(p) {
  return {
    title:           p.productName,
    originalPrice:   normalizePrice(p.priceMax) || normalizePrice(p.priceMin),
    discountedPrice: normalizePrice(p.priceMin),
    link:            p.offerLink ?? p.productLink,
    imageUrl:        p.imageUrl   || undefined,
    store:           'SHOPEE',
    status:          'ACTIVE',
    category:        'OTHER',
    publishTarget:   'APP_ONLY',
  };
}

/* ── Importação em massa (sequencial) ────────────────────── */
bulkImportBtn.addEventListener('click', async () => {
  const toImport = [...selectedIds].filter(id => !importedIds.has(id));
  if (toImport.length === 0) return;

  bulkImportBtn.disabled = true;
  bulkCancelBtn.disabled = true;
  clearFeedback();

  let done = 0;
  let failed = 0;
  const total = toImport.length;

  for (const itemId of toImport) {
    bulkImportBtn.textContent = `Importando (${done + 1}/${total})…`;

    const product = products.find(p => p.itemId === itemId);
    if (!product) { failed++; continue; }

    try {
      await apiFetch('/offers', {
        method: 'POST',
        body: JSON.stringify(buildOfferPayload(product)),
      });
      markImported(itemId);
      done++;
    } catch {
      failed++;
    }
  }

  bulkImportBtn.disabled = false;
  bulkCancelBtn.disabled = false;
  bulkImportBtn.textContent = 'Importar selecionados';

  clearSelection();

  const msg = failed === 0
    ? `${done} produto${done !== 1 ? 's' : ''} importado${done !== 1 ? 's' : ''} com sucesso.`
    : `${done} importado${done !== 1 ? 's' : ''}, ${failed} falha${failed !== 1 ? 's' : ''}.`;
  setFeedback(msg, failed === 0 ? 'success' : '');
});

/* ── Busca ───────────────────────────────────────────────── */
async function doSearch(page = 1) {
  clearFeedback();
  selectedIds.clear();
  selectAll.checked = false;
  resultSummary.hidden = true;
  pagination.hidden    = true;
  garimpoGrid.innerHTML = '';
  bulkBar.hidden       = true;

  const keyword  = searchKeyword.value.trim();
  const sortType = Number(searchSort.value) || 1;
  const limit    = Math.min(50, Math.max(1, Number(searchLimit.value) || 20));

  searchState = { keyword, sortType, limit, page };

  searchBtn.disabled = true;
  searchBtn.textContent = '⏳ Buscando…';
  showSpinner();

  try {
    const params = new URLSearchParams({
      keyword, sortType, limit, page,
    });
    const result = await apiFetch(`/shopee/search?${params}`);

    products = result?.data ?? [];
    const pInfo = result?.pageInfo ?? { page, limit, hasNextPage: false };

    if (products.length === 0) {
      setFeedback('Nenhum produto encontrado para esta busca.', '');
      return;
    }

    /* Resumo */
    resultCount.textContent = `${products.length} produto${products.length !== 1 ? 's' : ''} encontrado${products.length !== 1 ? 's' : ''}`;
    resultSummary.hidden = false;

    /* Grid */
    renderGrid(products);
    fetchMissingImages(products); // dispara em background, sem await

    /* Paginação */
    pagination.hidden    = false;
    pagePrev.disabled    = page <= 1;
    pageNext.disabled    = !pInfo.hasNextPage;
    pageInfo.textContent = `Página ${page}`;

  } catch (err) {
    setFeedback('Erro: ' + err.message, 'error');
  } finally {
    hideSpinner();
    searchBtn.disabled = false;
    searchBtn.textContent = '🔍 Buscar na Shopee';
  }
}

searchForm.addEventListener('submit', e => {
  e.preventDefault();
  doSearch(1);
});

/* ── Paginação ───────────────────────────────────────────── */
pagePrev.addEventListener('click', () => doSearch(searchState.page - 1));
pageNext.addEventListener('click', () => doSearch(searchState.page + 1));

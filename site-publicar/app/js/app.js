import {
  store,
  ACCOUNT_TYPES,
  ACCOUNT_COLORS,
  PAYMENT_METHODS,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  getCategoryMeta,
  getAccountTypeMeta
} from './store.js';

import {
  formatBRL,
  parseCurrencyInput,
  formatInputBRL,
  currentMonthKey,
  shiftMonthKey,
  formatMonthLabel,
  formatDateBR,
  formatDateShortBR,
  formatDateGroupLabel,
  todayISO,
  daysUntil,
  escapeHTML,
  downloadTextFile
} from './utils.js';

import { renderDonutChart, renderCashflowChart } from './charts.js';

const ui = {
  tab: 'home',
  monthKey: currentMonthKey(),
  txFilterType: 'all',
  txFilterAccount: 'all',
  txSearch: '',
  billsFilter: 'all',
  deferredInstallPrompt: null
};

const els = {
  main: document.getElementById('mainContent'),
  monthLabel: document.getElementById('monthLabel'),
  topbarSub: document.getElementById('topbarSub'),
  privacyIcon: document.getElementById('privacyIcon'),
  billsNavBadge: document.getElementById('billsNavBadge'),
  sheetBackdrop: document.getElementById('sheetBackdrop'),
  sheetContent: document.getElementById('sheetContent'),
  toastContainer: document.getElementById('toastContainer'),
  backupFileInput: document.getElementById('backupFileInput')
};

function showToast(message) {
  const div = document.createElement('div');
  div.className = 'toast';
  div.textContent = message;
  els.toastContainer.appendChild(div);
  setTimeout(() => div.remove(), 2900);
}

function applyTheme() {
  const theme = store.state.settings.theme || 'light';
  const isDark = theme === 'dark';
  const statusColor = isDark ? '#0B1117' : '#0F766E';
  document.documentElement.setAttribute('data-theme', theme);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', statusColor);
  }
  if (window.AndroidBridge && typeof window.AndroidBridge.setStatusBarColor === 'function') {
    window.AndroidBridge.setStatusBarColor(statusColor, isDark);
  }
}

function renderPrivacyIcon() {
  const hidden = store.state.settings.hideBalances;
  els.privacyIcon.innerHTML = hidden
    ? `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`
    : `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
}

function updateNavUI() {
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.tab === ui.tab);
  });

  const billsSum = store.getBillsSummary(ui.monthKey);
  if (billsSum.pendingCount > 0) {
    els.billsNavBadge.textContent = billsSum.pendingCount > 9 ? '9+' : String(billsSum.pendingCount);
    els.billsNavBadge.hidden = false;
  } else {
    els.billsNavBadge.hidden = true;
  }

  const subtitles = {
    home: 'Resumo financeiro',
    transactions: 'Créditos e débitos',
    bills: 'Contas a pagar',
    accounts: 'Contas e cartões'
  };
  els.topbarSub.textContent = subtitles[ui.tab] || 'Controle pessoal';
  els.monthLabel.textContent = formatMonthLabel(ui.monthKey);

  const fabBtn = document.getElementById('btnMainFab');
  if (fabBtn) {
    const fabLabels = {
      home: 'Novo lançamento',
      transactions: 'Novo lançamento',
      bills: 'Nova conta a pagar',
      accounts: 'Nova conta ou carteira'
    };
    fabBtn.setAttribute('aria-label', fabLabels[ui.tab] || 'Novo lançamento');
  }
}

function renderTransactionRow(tx, hide) {
  const meta = getCategoryMeta(tx.category, tx.type);
  const acc = store.getAccount(tx.accountId);
  const toAcc = tx.toAccountId ? store.getAccount(tx.toAccountId) : null;
  const sign = tx.type === 'debit' ? '-' : tx.type === 'transfer' ? '' : '+';
  const payLabel = PAYMENT_METHODS.find((p) => p.id === tx.paymentMethod)?.label || '';

  const accountInfo = tx.type === 'transfer'
    ? `${acc?.name || 'Origem'} → ${toAcc?.name || 'Destino'}`
    : `${acc?.name || 'Conta'}${payLabel ? ' • ' + payLabel : ''}`;

  const iconBg = tx.type === 'debit'
    ? 'var(--debit-soft)'
    : tx.type === 'transfer'
      ? 'var(--transfer-soft)'
      : 'var(--credit-soft)';

  return `
    <button type="button" class="tx-item" data-edit-tx="${tx.id}">
      <div class="tx-icon" style="background:${iconBg}">${meta.icon}</div>
      <div class="tx-body">
        <div class="tx-title">${escapeHTML(tx.description || tx.category)}</div>
        <div class="tx-meta">
          <span>${escapeHTML(accountInfo)}</span>
          <span class="tx-badge">${escapeHTML(tx.category)}</span>
        </div>
      </div>
      <div class="tx-amount ${tx.type}">
        ${sign}${formatBRL(tx.amount, hide)}
      </div>
    </button>
  `;
}

function renderBillStatusBadge(bill) {
  const status = store.getBillStatus(bill);
  const diff = daysUntil(bill.dueDate);
  if (status === 'paid') return `<span class="status-pill paid">Paga</span>`;
  if (status === 'overdue') return `<span class="status-pill overdue">Vencida há ${Math.abs(diff)}d</span>`;
  if (status === 'today') return `<span class="status-pill today">Vence hoje</span>`;
  if (status === 'soon') return `<span class="status-pill soon">Vence em ${diff}d</span>`;
  return `<span class="status-pill pending">Vence ${formatDateShortBR(bill.dueDate)}</span>`;
}

// =========================================================
// TAB 1: INÍCIO (HOME)
// =========================================================
function renderHome() {
  const hide = store.state.settings.hideBalances;
  const consolidated = store.getConsolidatedBalances();
  const monthSum = store.getMonthSummary(ui.monthKey);
  const billsSum = store.getBillsSummary(ui.monthKey);
  const pendingBills = billsSum.bills.filter((b) => !b.paid).slice(0, 3);
  const hasSalary = store.hasSalaryInMonth(ui.monthKey);
  const salCfg = store.state.salaryConfig;
  const cashflow = store.getCashflowHistory(ui.monthKey, 6);

  const recentTx = store.state.transactions
    .filter((t) => t.date && t.date.startsWith(ui.monthKey))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0))
    .slice(0, 5);

  const demoBanner = store.state.isDemoData ? `
    <div class="demo-banner">
      <span><strong>Modo demonstração:</strong> dados de exemplo carregados para testar.</span>
      <div class="demo-banner-actions">
        <button type="button" class="btn btn-primary btn-xs" data-action="start-fresh">Zerar</button>
        <button type="button" class="btn btn-soft btn-xs" data-action="dismiss-demo">OK</button>
      </div>
    </div>
  ` : '';

  const salaryBanner = !hasSalary ? `
    <div class="salary-banner">
      <div>
        <div class="salary-banner-title">💼 Salário de ${formatMonthLabel(ui.monthKey)}</div>
        <div class="salary-banner-sub">
          ${salCfg.amount > 0
            ? `Previsto: ${formatBRL(salCfg.amount, hide)} (dia ${salCfg.payDay})`
            : 'Configure ou lance sua entrada de salário'}
        </div>
      </div>
      <button type="button" class="btn btn-credit btn-sm" data-action="quick-salary">Receber</button>
    </div>
  ` : '';

  const accountsCards = store.state.accounts.map((acc) => {
    const bal = store.getAccountBalance(acc.id);
    const typeMeta = getAccountTypeMeta(acc.type);
    const isCard = acc.type === 'credito';
    const displayLabel = isCard ? 'Fatura em aberto' : typeMeta.label;
    const displayVal = isCard ? Math.abs(Math.min(0, bal)) : bal;
    return `
      <div class="acc-mini-card" data-open-account-tx="${acc.id}">
        <div class="acc-mini-bar" style="background:${acc.color}"></div>
        <div class="acc-mini-top">
          <div class="acc-mini-name">${escapeHTML(acc.name)}</div>
          <span>${typeMeta.icon}</span>
        </div>
        <div class="acc-mini-type">${escapeHTML(displayLabel)}</div>
        <div class="acc-mini-bal" style="color:${isCard && displayVal > 0 ? 'var(--debit)' : 'var(--text-primary)'}">
          ${formatBRL(displayVal, hide)}
        </div>
      </div>
    `;
  }).join('');

  const upcomingBillsHtml = pendingBills.length
    ? pendingBills.map((b) => `
        <div class="bill-card">
          <div class="bill-main" data-edit-bill="${b.id}">
            <div class="bill-top-row">
              <span class="bill-title">${escapeHTML(b.title)}</span>
              ${renderBillStatusBadge(b)}
            </div>
            <div class="bill-sub">${escapeHTML(b.category)} • Vencimento ${formatDateBR(b.dueDate)}</div>
          </div>
          <div class="bill-right">
            <div class="bill-amount">${formatBRL(b.amount, hide)}</div>
            <button type="button" class="btn btn-primary btn-xs" data-pay-bill="${b.id}">Pagar</button>
          </div>
        </div>
      `).join('')
    : `<div class="empty-state" style="padding:12px 0">Todas as contas deste mês estão em dia! 🎉</div>`;

  return `
    ${demoBanner}

    <section class="hero-card">
      <div class="hero-top">
        <div>
          <div class="hero-label">Saldo disponível em contas</div>
          <div class="hero-balance">${formatBRL(consolidated.liquidTotal, hide)}</div>
        </div>
        <div class="hero-sub-badge">
          ${monthSum.balance >= 0 ? 'Superávit' : 'Déficit'}: ${formatBRL(monthSum.balance, hide)}
        </div>
      </div>

      <div class="hero-metrics">
        <div class="hero-metric-box">
          <div class="hero-metric-label">▲ Créditos / Salário</div>
          <div class="hero-metric-val">${formatBRL(monthSum.income, hide)}</div>
        </div>
        <div class="hero-metric-box">
          <div class="hero-metric-label">▼ Débitos / Gastos</div>
          <div class="hero-metric-val">${formatBRL(monthSum.expenses, hide)}</div>
        </div>
      </div>

      <div class="hero-foot">
        <span>Contas pendentes: <strong>${formatBRL(billsSum.pending, hide)}</strong></span>
        ${consolidated.creditDebt > 0
          ? `<span>Cartões: <strong>${formatBRL(consolidated.creditDebt, hide)}</strong></span>`
          : `<span>Economia: <strong>${monthSum.savingsRate}%</strong></span>`}
      </div>
    </section>

    <section class="quick-actions">
      <button type="button" class="quick-btn" data-new-tx="salary">
        <div class="quick-icon salary">💼</div>
        <span class="quick-label">Salário</span>
      </button>
      <button type="button" class="quick-btn" data-new-tx="debit">
        <div class="quick-icon debit">−</div>
        <span class="quick-label">Débito</span>
      </button>
      <button type="button" class="quick-btn" data-new-tx="credit">
        <div class="quick-icon credit">+</div>
        <span class="quick-label">Crédito</span>
      </button>
      <button type="button" class="quick-btn" data-new-tx="transfer">
        <div class="quick-icon transfer">⇄</div>
        <span class="quick-label">Transferir</span>
      </button>
    </section>

    ${salaryBanner}

    <section>
      <div class="section-head">
        <div class="section-title">Minhas Contas</div>
        <button type="button" class="link-btn" data-go-tab="accounts">Gerenciar</button>
      </div>
      <div class="accounts-scroll">${accountsCards}</div>
    </section>

    <section class="card">
      <div class="section-head">
        <div class="section-title">Próximas Contas a Pagar</div>
        <button type="button" class="link-btn" data-go-tab="bills">Ver todas (${billsSum.bills.length})</button>
      </div>
      <div class="tx-list">${upcomingBillsHtml}</div>
    </section>

    <section class="card">
      <div class="section-head">
        <div class="section-title">Gastos por Categoria</div>
        <span style="font-size:11.5px;color:var(--text-muted)">${formatMonthLabel(ui.monthKey)}</span>
      </div>
      ${renderDonutChart(monthSum.categoryBreakdown, monthSum.expenses, hide)}
    </section>

    <section class="card">
      <div class="section-head">
        <div class="section-title">Fluxo dos Últimos 6 Meses</div>
      </div>
      ${renderCashflowChart(cashflow, ui.monthKey, hide)}
    </section>

    <section class="card">
      <div class="section-head">
        <div class="section-title">Últimos Lançamentos</div>
        <button type="button" class="link-btn" data-go-tab="transactions">Ver extrato</button>
      </div>
      ${recentTx.length
        ? `<div class="tx-list">${recentTx.map((t) => renderTransactionRow(t, hide)).join('')}</div>`
        : `<div class="empty-state">Nenhum lançamento em ${formatMonthLabel(ui.monthKey)}.</div>`}
    </section>
  `;
}

// =========================================================
// TAB 2: EXTRATO (CRÉDITOS E DÉBITOS)
// =========================================================
function renderTransactions() {
  const hide = store.state.settings.hideBalances;
  const q = ui.txSearch.trim().toLowerCase();

  const filtered = store.state.transactions
    .filter((tx) => tx.date && tx.date.startsWith(ui.monthKey))
    .filter((tx) => {
      if (ui.txFilterType === 'all') return true;
      if (ui.txFilterType === 'credit_all') return tx.type === 'credit' || tx.type === 'salary';
      return tx.type === ui.txFilterType;
    })
    .filter((tx) => {
      if (ui.txFilterAccount === 'all') return true;
      return tx.accountId === ui.txFilterAccount || tx.toAccountId === ui.txFilterAccount;
    })
    .filter((tx) => {
      if (!q) return true;
      const accName = store.getAccount(tx.accountId)?.name || '';
      return (
        (tx.description || '').toLowerCase().includes(q) ||
        (tx.category || '').toLowerCase().includes(q) ||
        (tx.notes || '').toLowerCase().includes(q) ||
        accName.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));

  let sumIn = 0;
  let sumOut = 0;
  for (const tx of filtered) {
    if (tx.type === 'credit' || tx.type === 'salary') sumIn += tx.amount;
    if (tx.type === 'debit') sumOut += tx.amount;
  }

  // Agrupa por data
  const groups = new Map();
  for (const tx of filtered) {
    if (!groups.has(tx.date)) groups.set(tx.date, []);
    groups.get(tx.date).push(tx);
  }

  let groupedHtml = '';
  if (filtered.length === 0) {
    groupedHtml = `
      <div class="card empty-state">
        <div class="empty-icon">🧾</div>
        <p>Nenhum lançamento encontrado com os filtros atuais.</p>
        <button type="button" class="btn btn-primary btn-sm" data-new-tx="debit">+ Registrar Lançamento</button>
      </div>
    `;
  } else {
    for (const [dateISO, items] of groups.entries()) {
      groupedHtml += `
        <div class="tx-group-title">${formatDateGroupLabel(dateISO)}</div>
        <div class="tx-list">
          ${items.map((tx) => renderTransactionRow(tx, hide)).join('')}
        </div>
      `;
    }
  }

  const filterChips = [
    { id: 'all', label: 'Todos' },
    { id: 'debit', label: 'Débitos' },
    { id: 'credit_all', label: 'Créditos' },
    { id: 'salary', label: 'Salários' },
    { id: 'transfer', label: 'Transferências' }
  ];

  const accountOptions = store.state.accounts.map((a) =>
    `<option value="${a.id}" ${ui.txFilterAccount === a.id ? 'selected' : ''}>${escapeHTML(a.name)}</option>`
  ).join('');

  return `
    <div class="kpi-strip">
      <div class="kpi-box">
        <div class="kpi-label">Créditos</div>
        <div class="kpi-val is-credit">${formatBRL(sumIn, hide)}</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Débitos</div>
        <div class="kpi-val is-debit">${formatBRL(sumOut, hide)}</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Líquido</div>
        <div class="kpi-val">${formatBRL(sumIn - sumOut, hide)}</div>
      </div>
    </div>

    <div class="search-box">
      <span class="search-icon">🔍</span>
      <input type="search" id="txSearchInput" placeholder="Buscar descrição, categoria ou conta..." value="${escapeHTML(ui.txSearch)}" />
    </div>

    <div class="chips-row">
      ${filterChips.map((c) => `
        <button type="button" class="chip-btn ${ui.txFilterType === c.id ? 'is-active' : ''}" data-tx-filter="${c.id}">
          ${c.label}
        </button>
      `).join('')}
    </div>

    <div class="field">
      <select id="txAccountSelect" aria-label="Filtrar por conta">
        <option value="all">Todas as contas</option>
        ${accountOptions}
      </select>
    </div>

    <div>${groupedHtml}</div>
  `;
}

// =========================================================
// TAB 3: CONTAS A PAGAR (BILLS)
// =========================================================
function renderBills() {
  const hide = store.state.settings.hideBalances;
  const sum = store.getBillsSummary(ui.monthKey);

  const visibleBills = sum.bills.filter((b) => {
    if (ui.billsFilter === 'pending') return !b.paid;
    if (ui.billsFilter === 'paid') return b.paid;
    return true;
  });

  const billsHtml = visibleBills.length
    ? visibleBills.map((b) => {
        const acc = store.getAccount(b.accountId);
        const catMeta = getCategoryMeta(b.category, 'debit');
        return `
          <div class="bill-card ${b.paid ? 'is-paid' : ''}">
            <div class="tx-icon" style="background:var(--bg-input)">${catMeta.icon}</div>
            <div class="bill-main" data-edit-bill="${b.id}">
              <div class="bill-top-row">
                <span class="bill-title">${escapeHTML(b.title)}</span>
                ${b.recurring ? `<span class="status-pill recurring">Fixa</span>` : ''}
              </div>
              <div class="bill-sub">
                ${escapeHTML(acc?.name || 'Sem conta')} • ${b.paid ? `Paga em ${formatDateBR(b.paidDate)}` : `Vence ${formatDateBR(b.dueDate)}`}
              </div>
              <div style="margin-top:5px">${renderBillStatusBadge(b)}</div>
            </div>
            <div class="bill-right">
              <div class="bill-amount">${formatBRL(b.amount, hide)}</div>
              ${b.paid
                ? `<button type="button" class="btn btn-soft btn-xs" data-unpay-bill="${b.id}">Desfazer</button>`
                : `<button type="button" class="btn btn-primary btn-xs" data-pay-bill="${b.id}">Pagar</button>`}
            </div>
          </div>
        `;
      }).join('')
    : `
      <div class="card empty-state">
        <div class="empty-icon">📅</div>
        <p>Nenhuma conta a pagar ${ui.billsFilter === 'pending' ? 'pendente ' : ui.billsFilter === 'paid' ? 'paga ' : ''}em ${formatMonthLabel(ui.monthKey)}.</p>
        <button type="button" class="btn btn-primary btn-sm" data-new-bill>+ Adicionar Conta</button>
      </div>
    `;

  return `
    <div class="kpi-strip">
      <div class="kpi-box">
        <div class="kpi-label">Total do mês</div>
        <div class="kpi-val">${formatBRL(sum.total, hide)}</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Já pago</div>
        <div class="kpi-val is-credit">${formatBRL(sum.paid, hide)}</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">A pagar</div>
        <div class="kpi-val ${sum.overdueCount > 0 ? 'is-debit' : 'is-warning'}">${formatBRL(sum.pending, hide)}</div>
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
      <div class="chips-row">
        <button type="button" class="chip-btn ${ui.billsFilter === 'all' ? 'is-active' : ''}" data-bills-filter="all">Todas (${sum.bills.length})</button>
        <button type="button" class="chip-btn ${ui.billsFilter === 'pending' ? 'is-active' : ''}" data-bills-filter="pending">Pendentes (${sum.pendingCount})</button>
        <button type="button" class="chip-btn ${ui.billsFilter === 'paid' ? 'is-active' : ''}" data-bills-filter="paid">Pagas (${sum.bills.length - sum.pendingCount})</button>
      </div>
      <button type="button" class="btn btn-primary btn-sm" data-new-bill>+ Conta</button>
    </div>

    <div class="tx-list">${billsHtml}</div>
  `;
}

// =========================================================
// TAB 4: CARTEIRAS & CONTAS BANCÁRIAS
// =========================================================
function renderAccounts() {
  const hide = store.state.settings.hideBalances;
  const cons = store.getConsolidatedBalances();
  const salCfg = store.state.salaryConfig;
  const salAcc = store.getAccount(salCfg.accountId);

  const accountCards = store.state.accounts.map((acc) => {
    const bal = store.getAccountBalance(acc.id);
    const stats = store.getAccountStatsForMonth(acc.id, ui.monthKey);
    const typeMeta = getAccountTypeMeta(acc.type);
    const isCard = acc.type === 'credito';

    let creditLimitHtml = '';
    if (isCard && acc.creditLimit > 0) {
      const used = Math.max(0, -bal);
      const avail = Math.max(0, acc.creditLimit - used);
      const pct = Math.min(100, Math.round((used / acc.creditLimit) * 100));
      creditLimitHtml = `
        <div class="limit-wrap">
          <div class="limit-labels">
            <span>Usado: ${formatBRL(used, hide)} (${pct}%)</span>
            <span>Disponível: ${formatBRL(avail, hide)}</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill ${pct >= 80 ? 'is-high' : ''}" style="width:${pct}%"></div>
          </div>
        </div>
      `;
    }

    return `
      <div class="account-full-card">
        <div class="account-full-accent" style="background:${acc.color}"></div>
        <div class="account-full-head">
          <div>
            <div class="account-full-name">${typeMeta.icon} ${escapeHTML(acc.name)}</div>
            <div class="account-full-sub">${escapeHTML(typeMeta.label)}${acc.institution ? ' • ' + escapeHTML(acc.institution) : ''}</div>
          </div>
          <div>
            <div style="font-size:10.5px;color:var(--text-muted);text-align:right">${isCard ? 'Fatura atual' : 'Saldo atual'}</div>
            <div class="account-full-bal" style="color:${isCard && bal < 0 ? 'var(--debit)' : bal < 0 ? 'var(--debit)' : 'var(--text-primary)'}">
              ${formatBRL(isCard ? Math.abs(Math.min(0, bal)) : bal, hide)}
            </div>
          </div>
        </div>

        <div class="account-full-stats">
          <span class="stat-in">▲ Créditos: ${formatBRL(stats.credits, hide)}</span>
          <span class="stat-out">▼ Débitos: ${formatBRL(stats.debits, hide)}</span>
        </div>

        ${creditLimitHtml}

        <div class="account-full-actions">
          <button type="button" class="btn btn-soft btn-xs" data-open-account-tx="${acc.id}">Extrato</button>
          <button type="button" class="btn btn-soft btn-xs" data-new-tx-account="${acc.id}">+ Lançar</button>
          <button type="button" class="btn btn-soft btn-xs" data-edit-account="${acc.id}" style="margin-left:auto">Editar</button>
        </div>
      </div>
    `;
  }).join('');

  return `
    <div class="kpi-strip">
      <div class="kpi-box">
        <div class="kpi-label">Em contas</div>
        <div class="kpi-val is-credit">${formatBRL(cons.liquidTotal, hide)}</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Em cartões</div>
        <div class="kpi-val is-debit">${formatBRL(cons.creditDebt, hide)}</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Patrimônio</div>
        <div class="kpi-val">${formatBRL(cons.netWorth, hide)}</div>
      </div>
    </div>

    <section class="card">
      <div class="section-head" style="margin-bottom:6px">
        <div class="section-title">💼 Salário Padrão Mensal</div>
        <button type="button" class="link-btn" data-action="edit-salary-config">Configurar</button>
      </div>
      <div style="font-size:13px;color:var(--text-secondary);display:flex;justify-content:space-between;align-items:center;gap:10px">
        <div>
          <strong>${formatBRL(salCfg.amount, hide)}</strong> todo dia <strong>${salCfg.payDay}</strong>
          <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px">Conta destino: ${escapeHTML(salAcc?.name || 'Não definida')}</div>
        </div>
        <button type="button" class="btn btn-credit btn-sm" data-action="quick-salary">Lançar</button>
      </div>
    </section>

    <div class="section-head" style="margin-bottom:-4px">
      <div class="section-title">Suas Contas e Cartões (${store.state.accounts.length})</div>
      <button type="button" class="btn btn-primary btn-sm" data-new-account>+ Nova Conta</button>
    </div>

    <div class="tx-list">${accountCards}</div>
  `;
}

// =========================================================
// RENDER PRINCIPAL
// =========================================================
function render() {
  applyTheme();
  renderPrivacyIcon();
  updateNavUI();

  if (ui.tab === 'home') {
    els.main.innerHTML = renderHome();
  } else if (ui.tab === 'transactions') {
    els.main.innerHTML = renderTransactions();
    bindTransactionFilters();
  } else if (ui.tab === 'bills') {
    els.main.innerHTML = renderBills();
  } else if (ui.tab === 'accounts') {
    els.main.innerHTML = renderAccounts();
  }
}

function bindTransactionFilters() {
  const searchInput = document.getElementById('txSearchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      ui.txSearch = e.target.value;
      render();
      const restored = document.getElementById('txSearchInput');
      if (restored) {
        restored.focus();
        restored.setSelectionRange(restored.value.length, restored.value.length);
      }
    });
  }
  const accSelect = document.getElementById('txAccountSelect');
  if (accSelect) {
    accSelect.addEventListener('change', (e) => {
      ui.txFilterAccount = e.target.value;
      render();
    });
  }
}

// =========================================================
// BOTTOM SHEETS (MODAIS)
// =========================================================
function openSheet(html) {
  els.sheetContent.innerHTML = html;
  els.sheetBackdrop.hidden = false;
  els.sheetContent.querySelector('.sheet-close')?.addEventListener('click', closeSheet);
}

function closeSheet() {
  els.sheetBackdrop.hidden = true;
  els.sheetContent.innerHTML = '';
}

// Integração com o botão Voltar nativo do Android
window.__closeActiveSheet = () => {
  if (!els.sheetBackdrop.hidden) {
    closeSheet();
    return true;
  }
  return false;
};

// --- Modal: Nova / Editar Transação ---
function openTransactionSheet({ type = 'debit', editTx = null, defaultAccountId = null, prefill = null } = {}) {
  let activeType = editTx?.type || type;
  let selectedCategory = editTx?.category || prefill?.category || (
    activeType === 'salary' ? 'Salário' : activeType === 'credit' ? 'Pix Recebido' : 'Alimentação'
  );

  const renderForm = () => {
    const categories = activeType === 'debit' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
    if (activeType !== 'transfer' && !categories.some((c) => c.id === selectedCategory)) {
      selectedCategory = activeType === 'salary' ? 'Salário' : activeType === 'credit' ? 'Pix Recebido' : categories[0].id;
    }

    const accId = editTx?.accountId || defaultAccountId || (activeType === 'salary' ? store.state.salaryConfig.accountId : store.state.accounts[0]?.id);
    const toAccId = editTx?.toAccountId || store.state.accounts.find((a) => a.id !== accId)?.id || accId;
    const defaultDate = editTx?.date || prefill?.date || todayISO();
    const defaultVal = editTx ? formatInputBRL(editTx.amount) : (prefill?.amount ? formatInputBRL(prefill.amount) : '');
    const defaultDesc = editTx?.description ?? prefill?.description ?? (activeType === 'salary' ? store.state.salaryConfig.description || 'Salário Mensal' : '');
    const defaultPay = editTx?.paymentMethod || (activeType === 'salary' ? 'transferencia' : activeType === 'debit' ? 'pix' : 'pix');
    const defaultNotes = editTx?.notes || '';

    const accountOptions = (selectedId) => store.state.accounts.map((a) => {
      const bal = store.getAccountBalance(a.id);
      return `<option value="${a.id}" ${a.id === selectedId ? 'selected' : ''}>${escapeHTML(a.name)} (${formatBRL(bal, store.state.settings.hideBalances)})</option>`;
    }).join('');

    const payOptions = PAYMENT_METHODS.map((p) =>
      `<option value="${p.id}" ${p.id === defaultPay ? 'selected' : ''}>${p.label}</option>`
    ).join('');

    const title = editTx ? 'Editar Lançamento' : (
      activeType === 'salary' ? 'Entrada de Salário' :
      activeType === 'credit' ? 'Novo Crédito / Entrada' :
      activeType === 'transfer' ? 'Transferência entre Contas' : 'Novo Débito / Gasto'
    );

    const submitClass = activeType === 'debit' ? 'btn-debit' : activeType === 'transfer' ? 'btn-primary' : 'btn-credit';

    openSheet(`
      <div class="sheet-header">
        <div class="sheet-title">${title}</div>
        <button type="button" class="sheet-close" aria-label="Fechar">×</button>
      </div>

      <div class="segmented" id="txTypeSegmented">
        <button type="button" class="seg-btn ${activeType === 'debit' ? 'is-active' : ''}" data-type="debit">Débito</button>
        <button type="button" class="seg-btn ${activeType === 'credit' ? 'is-active' : ''}" data-type="credit">Crédito</button>
        <button type="button" class="seg-btn ${activeType === 'salary' ? 'is-active' : ''}" data-type="salary">Salário</button>
        <button type="button" class="seg-btn ${activeType === 'transfer' ? 'is-active' : ''}" data-type="transfer">Transf.</button>
      </div>

      <form class="form-grid" id="txForm">
        <div class="field">
          <label for="txAmount">Valor</label>
          <div class="amount-input-wrap">
            <span class="amount-prefix">R$</span>
            <input type="text" inputmode="decimal" id="txAmount" class="amount-input" placeholder="0,00" value="${escapeHTML(defaultVal)}" required />
          </div>
        </div>

        <div class="field">
          <label for="txDesc">Descrição</label>
          <input type="text" id="txDesc" placeholder="${activeType === 'salary' ? 'Ex: Salário Mensal, 13º, Adiantamento' : activeType === 'transfer' ? 'Ex: Pagamento de fatura, Reserva' : 'Ex: Supermercado, Pix recebido, Aluguel'}" value="${escapeHTML(defaultDesc)}" required />
        </div>

        ${activeType === 'transfer' ? `
          <div class="form-row-2">
            <div class="field">
              <label for="txAccount">Conta de Origem</label>
              <select id="txAccount">${accountOptions(accId)}</select>
            </div>
            <div class="field">
              <label for="txToAccount">Conta de Destino</label>
              <select id="txToAccount">${accountOptions(toAccId)}</select>
            </div>
          </div>
        ` : `
          <div class="form-row-2">
            <div class="field">
              <label for="txAccount">${activeType === 'debit' ? 'Debitar da Conta' : 'Creditar na Conta'}</label>
              <select id="txAccount">${accountOptions(accId)}</select>
            </div>
            <div class="field">
              <label for="txPayMethod">Forma</label>
              <select id="txPayMethod">${payOptions}</select>
            </div>
          </div>
        `}

        <div class="form-row-2">
          <div class="field">
            <label for="txDate">Data</label>
            <input type="date" id="txDate" value="${defaultDate}" required />
          </div>
          <div class="field">
            <label for="txNotes">Observação (opcional)</label>
            <input type="text" id="txNotes" placeholder="Nota rápida" value="${escapeHTML(defaultNotes)}" />
          </div>
        </div>

        ${activeType !== 'transfer' ? `
          <div class="field">
            <label>Categoria</label>
            <div class="category-grid" id="txCategoryGrid">
              ${categories.map((c) => `
                <button type="button" class="cat-chip ${c.id === selectedCategory ? 'is-active' : ''}" data-cat="${escapeHTML(c.id)}">
                  <span>${c.icon}</span>
                  <span>${escapeHTML(c.id)}</span>
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <div class="form-actions">
          ${editTx ? `<button type="button" class="btn btn-danger-soft" id="btnDeleteTx">Excluir</button>` : ''}
          <button type="submit" class="btn ${submitClass} btn-block">${editTx ? 'Salvar Alterações' : 'Confirmar Lançamento'}</button>
        </div>
      </form>
    `);

    // Trocar aba do tipo mantendo valores digitados
    document.getElementById('txTypeSegmented')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-type]');
      if (!btn) return;
      const curAmount = parseCurrencyInput(document.getElementById('txAmount')?.value || '');
      const curDesc = document.getElementById('txDesc')?.value || '';
      const curDate = document.getElementById('txDate')?.value || '';
      activeType = btn.dataset.type;
      if (activeType === 'salary' && !editTx && !curAmount && !curDesc) {
        prefill = {
          description: store.state.salaryConfig.description || 'Salário Mensal',
          amount: store.state.salaryConfig.amount || '',
          date: curDate || undefined
        };
      } else if (!editTx) {
        prefill = {
          description: curDesc,
          amount: curAmount || '',
          date: curDate || undefined
        };
      }
      renderForm();
    });

    document.getElementById('txCategoryGrid')?.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-cat]');
      if (!chip) return;
      selectedCategory = chip.dataset.cat;
      document.querySelectorAll('#txCategoryGrid .cat-chip').forEach((el) => {
        el.classList.toggle('is-active', el.dataset.cat === selectedCategory);
      });
    });

    document.getElementById('btnDeleteTx')?.addEventListener('click', () => {
      if (confirm('Deseja excluir este lançamento? O saldo da conta será atualizado automaticamente.')) {
        store.deleteTransaction(editTx.id);
        closeSheet();
        showToast('Lançamento excluído.');
      }
    });

    document.getElementById('txForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const amount = parseCurrencyInput(document.getElementById('txAmount').value);
      if (amount <= 0) {
        showToast('Informe um valor maior que R$ 0,00.');
        return;
      }
      const accountId = document.getElementById('txAccount').value;
      const toAccountId = activeType === 'transfer' ? document.getElementById('txToAccount').value : undefined;
      if (activeType === 'transfer' && accountId === toAccountId) {
        showToast('Escolha contas de origem e destino diferentes.');
        return;
      }

      const dateVal = document.getElementById('txDate').value || todayISO();
      store.saveTransaction({
        id: editTx?.id,
        type: activeType,
        amount,
        description: document.getElementById('txDesc').value.trim(),
        category: activeType === 'transfer' ? 'Transferência' : selectedCategory,
        accountId,
        toAccountId,
        paymentMethod: activeType === 'transfer' ? 'transferencia' : (document.getElementById('txPayMethod')?.value || 'pix'),
        date: dateVal,
        notes: document.getElementById('txNotes').value.trim()
      });

      // Muda para o mês do lançamento para o usuário ver imediatamente
      ui.monthKey = dateVal.slice(0, 7);
      closeSheet();
      showToast(editTx ? 'Lançamento atualizado!' : 'Lançamento registrado com sucesso!');
    });
  };

  renderForm();
}

// --- Modal: Nova / Editar Conta a Pagar ---
function openBillSheet(editBill = null) {
  const defaultDue = editBill?.dueDate || `${ui.monthKey}-${String(Math.min(28, new Date().getDate())).padStart(2, '0')}`;
  const defaultAcc = editBill?.accountId || store.state.accounts[0]?.id || '';
  const defaultCat = editBill?.category || 'Contas de Casa';

  openSheet(`
    <div class="sheet-header">
      <div class="sheet-title">${editBill ? 'Editar Conta a Pagar' : 'Nova Conta a Pagar'}</div>
      <button type="button" class="sheet-close" aria-label="Fechar">×</button>
    </div>

    <form class="form-grid" id="billForm">
      <div class="field">
        <label for="billTitle">Nome da Conta</label>
        <input type="text" id="billTitle" placeholder="Ex: Aluguel, Energia, Internet, Cartão" value="${escapeHTML(editBill?.title || '')}" required />
      </div>

      <div class="form-row-2">
        <div class="field">
          <label for="billAmount">Valor (R$)</label>
          <input type="text" inputmode="decimal" id="billAmount" placeholder="0,00" value="${editBill ? formatInputBRL(editBill.amount) : ''}" required />
        </div>
        <div class="field">
          <label for="billDue">Vencimento</label>
          <input type="date" id="billDue" value="${defaultDue}" required />
        </div>
      </div>

      <div class="form-row-2">
        <div class="field">
          <label for="billCategory">Categoria</label>
          <select id="billCategory">
            ${EXPENSE_CATEGORIES.map((c) => `<option value="${escapeHTML(c.id)}" ${c.id === defaultCat ? 'selected' : ''}>${c.icon} ${escapeHTML(c.id)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="billAccount">Conta para débito</label>
          <select id="billAccount">
            ${store.state.accounts.map((a) => `<option value="${a.id}" ${a.id === defaultAcc ? 'selected' : ''}>${escapeHTML(a.name)}</option>`).join('')}
          </select>
        </div>
      </div>

      <label class="switch-row">
        <span>🔁 Conta fixa mensal (repetir ao pagar)</span>
        <input type="checkbox" id="billRecurring" ${editBill?.recurring ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--accent)" />
      </label>

      <div class="field">
        <label for="billNotes">Observação (opcional)</label>
        <input type="text" id="billNotes" placeholder="Ex: Código de barras, débito automático..." value="${escapeHTML(editBill?.notes || '')}" />
      </div>

      <div class="form-actions">
        ${editBill ? `<button type="button" class="btn btn-danger-soft" id="btnDeleteBill">Excluir</button>` : ''}
        <button type="submit" class="btn btn-primary btn-block">${editBill ? 'Salvar Conta' : 'Adicionar Conta'}</button>
      </div>
    </form>
  `);

  document.getElementById('btnDeleteBill')?.addEventListener('click', () => {
    if (confirm('Excluir esta conta a pagar?')) {
      store.deleteBill(editBill.id);
      closeSheet();
      showToast('Conta removida.');
    }
  });

  document.getElementById('billForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const amount = parseCurrencyInput(document.getElementById('billAmount').value);
    if (amount <= 0) {
      showToast('Informe um valor válido.');
      return;
    }
    const dueDate = document.getElementById('billDue').value;
    store.saveBill({
      id: editBill?.id,
      title: document.getElementById('billTitle').value.trim(),
      amount,
      dueDate,
      category: document.getElementById('billCategory').value,
      accountId: document.getElementById('billAccount').value,
      recurring: document.getElementById('billRecurring').checked,
      notes: document.getElementById('billNotes').value.trim()
    });
    ui.monthKey = dueDate.slice(0, 7);
    closeSheet();
    showToast(editBill ? 'Conta atualizada!' : 'Conta a pagar cadastrada!');
  });
}

// --- Modal: Pagar Conta (gera Débito automático na conta) ---
function openPayBillSheet(billId) {
  const bill = store.state.bills.find((b) => b.id === billId);
  if (!bill) return;

  openSheet(`
    <div class="sheet-header">
      <div class="sheet-title">Confirmar Pagamento</div>
      <button type="button" class="sheet-close" aria-label="Fechar">×</button>
    </div>

    <div class="card" style="background:var(--bg-elevated);margin-bottom:14px">
      <div style="font-size:14.5px;font-weight:750">${escapeHTML(bill.title)}</div>
      <div style="font-size:12px;color:var(--text-muted);margin-top:2px">
        Vencimento: ${formatDateBR(bill.dueDate)} • Um débito será lançado automaticamente na conta escolhida.
      </div>
    </div>

    <form class="form-grid" id="payBillForm">
      <div class="form-row-2">
        <div class="field">
          <label for="payAmount">Valor pago (R$)</label>
          <input type="text" inputmode="decimal" id="payAmount" value="${formatInputBRL(bill.amount)}" required />
        </div>
        <div class="field">
          <label for="payDate">Data do pagamento</label>
          <input type="date" id="payDate" value="${todayISO()}" required />
        </div>
      </div>

      <div class="field">
        <label for="payAccount">Debitar de qual conta?</label>
        <select id="payAccount">
          ${store.state.accounts.map((a) => {
            const bal = store.getAccountBalance(a.id);
            return `<option value="${a.id}" ${a.id === bill.accountId ? 'selected' : ''}>${escapeHTML(a.name)} (${formatBRL(bal, store.state.settings.hideBalances)})</option>`;
          }).join('')}
        </select>
      </div>

      <div class="field">
        <label for="payMethod">Forma de pagamento</label>
        <select id="payMethod">
          ${PAYMENT_METHODS.map((p) => `<option value="${p.id}" ${p.id === 'pix' ? 'selected' : ''}>${p.label}</option>`).join('')}
        </select>
      </div>

      <button type="submit" class="btn btn-primary btn-block">Confirmar e Debitar da Conta</button>
    </form>
  `);

  document.getElementById('payBillForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const amount = parseCurrencyInput(document.getElementById('payAmount').value);
    if (amount <= 0) {
      showToast('Valor inválido.');
      return;
    }
    store.payBill(bill.id, {
      amount,
      paidDate: document.getElementById('payDate').value || todayISO(),
      accountId: document.getElementById('payAccount').value,
      paymentMethod: document.getElementById('payMethod').value
    });
    closeSheet();
    showToast(bill.recurring ? 'Conta paga e próximo mês agendado!' : 'Conta paga e debitada da conta!');
  });
}

// --- Modal: Nova / Editar Conta Bancária / Cartão ---
function openAccountSheet(editAcc = null) {
  let selectedColor = editAcc?.color || ACCOUNT_COLORS[0];

  openSheet(`
    <div class="sheet-header">
      <div class="sheet-title">${editAcc ? 'Editar Conta' : 'Nova Conta / Cartão'}</div>
      <button type="button" class="sheet-close" aria-label="Fechar">×</button>
    </div>

    <form class="form-grid" id="accountForm">
      <div class="field">
        <label for="accName">Nome da Conta</label>
        <input type="text" id="accName" placeholder="Ex: Nubank, Itaú Salário, Carteira" value="${escapeHTML(editAcc?.name || '')}" required />
      </div>

      <div class="form-row-2">
        <div class="field">
          <label for="accType">Tipo</label>
          <select id="accType">
            ${ACCOUNT_TYPES.map((t) => `<option value="${t.id}" ${(editAcc?.type || 'corrente') === t.id ? 'selected' : ''}>${t.icon} ${t.label}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="accInst">Descrição curta</label>
          <input type="text" id="accInst" placeholder="Ex: Banco / Uso" value="${escapeHTML(editAcc?.institution || '')}" />
        </div>
      </div>

      <div class="form-row-2">
        <div class="field">
          <label for="accInitial">Saldo inicial (R$)</label>
          <input type="text" inputmode="decimal" id="accInitial" value="${editAcc ? formatInputBRL(editAcc.initialBalance) : '0,00'}" />
        </div>
        <div class="field" id="accLimitField" style="${(editAcc?.type || 'corrente') === 'credito' ? '' : 'opacity:0.5'}">
          <label for="accLimit">Limite (se cartão)</label>
          <input type="text" inputmode="decimal" id="accLimit" value="${editAcc?.creditLimit ? formatInputBRL(editAcc.creditLimit) : '0,00'}" />
        </div>
      </div>

      <div class="field">
        <label>Cor da conta</label>
        <div class="color-swatches" id="accSwatches">
          ${ACCOUNT_COLORS.map((c) => `<button type="button" class="swatch ${c === selectedColor ? 'is-active' : ''}" data-color="${c}" style="background:${c}" aria-label="Cor ${c}"></button>`).join('')}
        </div>
      </div>

      <div class="form-actions">
        ${editAcc ? `<button type="button" class="btn btn-danger-soft" id="btnDeleteAcc">Excluir</button>` : ''}
        <button type="submit" class="btn btn-primary btn-block">${editAcc ? 'Salvar Conta' : 'Criar Conta'}</button>
      </div>
    </form>
  `);

  document.getElementById('accType')?.addEventListener('change', (e) => {
    const lf = document.getElementById('accLimitField');
    if (lf) lf.style.opacity = e.target.value === 'credito' ? '1' : '0.5';
  });

  document.getElementById('accSwatches')?.addEventListener('click', (e) => {
    const sw = e.target.closest('[data-color]');
    if (!sw) return;
    selectedColor = sw.dataset.color;
    document.querySelectorAll('#accSwatches .swatch').forEach((el) => {
      el.classList.toggle('is-active', el.dataset.color === selectedColor);
    });
  });

  document.getElementById('btnDeleteAcc')?.addEventListener('click', () => {
    if (confirm('Excluir esta conta?')) {
      const res = store.deleteAccount(editAcc.id);
      if (!res.ok) {
        showToast(res.reason);
      } else {
        closeSheet();
        showToast('Conta excluída.');
      }
    }
  });

  document.getElementById('accountForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const type = document.getElementById('accType').value;
    store.saveAccount({
      id: editAcc?.id,
      name: document.getElementById('accName').value.trim(),
      institution: document.getElementById('accInst').value.trim(),
      type,
      initialBalance: parseCurrencyInput(document.getElementById('accInitial').value),
      creditLimit: type === 'credito' ? parseCurrencyInput(document.getElementById('accLimit').value) : 0,
      color: selectedColor
    });
    closeSheet();
    showToast(editAcc ? 'Conta atualizada!' : 'Conta criada!');
  });
}

// --- Modal: Configurar Salário Padrão ---
function openSalaryConfigSheet() {
  const cfg = store.state.salaryConfig;
  openSheet(`
    <div class="sheet-header">
      <div class="sheet-title">Configurar Salário Mensal</div>
      <button type="button" class="sheet-close" aria-label="Fechar">×</button>
    </div>

    <form class="form-grid" id="salaryCfgForm">
      <div class="field">
        <label for="salDesc">Descrição padrão</label>
        <input type="text" id="salDesc" value="${escapeHTML(cfg.description || 'Salário Mensal')}" required />
      </div>

      <div class="form-row-2">
        <div class="field">
          <label for="salAmount">Valor líquido (R$)</label>
          <input type="text" inputmode="decimal" id="salAmount" value="${cfg.amount ? formatInputBRL(cfg.amount) : ''}" placeholder="0,00" required />
        </div>
        <div class="field">
          <label for="salDay">Dia do pagamento</label>
          <input type="number" min="1" max="31" id="salDay" value="${cfg.payDay || 5}" required />
        </div>
      </div>

      <div class="field">
        <label for="salAccount">Conta que recebe o salário</label>
        <select id="salAccount">
          ${store.state.accounts.map((a) => `<option value="${a.id}" ${a.id === cfg.accountId ? 'selected' : ''}>${escapeHTML(a.name)}</option>`).join('')}
        </select>
      </div>

      <button type="submit" class="btn btn-credit btn-block">Salvar Configuração</button>
    </form>
  `);

  document.getElementById('salaryCfgForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    store.updateSalaryConfig({
      description: document.getElementById('salDesc').value.trim() || 'Salário Mensal',
      amount: parseCurrencyInput(document.getElementById('salAmount').value),
      payDay: Number(document.getElementById('salDay').value) || 5,
      accountId: document.getElementById('salAccount').value
    });
    closeSheet();
    showToast('Configuração de salário salva!');
  });
}

// --- Modal: Ajustes, Backup & Instalação PWA ---
function openSettingsSheet() {
  const isDark = store.state.settings.theme === 'dark';

  openSheet(`
    <div class="sheet-header">
      <div class="sheet-title">Ajustes e Backup</div>
      <button type="button" class="sheet-close" aria-label="Fechar">×</button>
    </div>

    <div class="settings-group">
      <div class="settings-group-title">Preferências</div>
      <button type="button" class="settings-row" id="btnToggleTheme">
        <div>
          <div class="settings-row-title">${isDark ? '☀️ Mudar para Tema Claro' : '🌙 Mudar para Tema Escuro'}</div>
          <div class="settings-row-sub">Aparência do aplicativo no celular</div>
        </div>
        <span>›</span>
      </button>
      <button type="button" class="settings-row" id="btnOpenSalCfg">
        <div>
          <div class="settings-row-title">💼 Configurar Salário Mensal</div>
          <div class="settings-row-sub">Valor padrão, dia de recebimento e conta</div>
        </div>
        <span>›</span>
      </button>
    </div>

    <div class="settings-group">
      <div class="settings-group-title">Backup e Exportação (Offline)</div>
      <button type="button" class="settings-row" id="btnExportJSON">
        <div>
          <div class="settings-row-title">💾 Exportar Backup Completo (.json)</div>
          <div class="settings-row-sub">Salva todas as contas, salários e histórico</div>
        </div>
        <span>↓</span>
      </button>
      <button type="button" class="settings-row" id="btnImportJSON">
        <div>
          <div class="settings-row-title">📂 Restaurar Backup (.json)</div>
          <div class="settings-row-sub">Recupera seus dados de um arquivo salvo</div>
        </div>
        <span>↑</span>
      </button>
      <button type="button" class="settings-row" id="btnExportCSV">
        <div>
          <div class="settings-row-title">📊 Exportar Extrato para Excel (.csv)</div>
          <div class="settings-row-sub">Planilha compatível com Excel e Google Sheets</div>
        </div>
        <span>↓</span>
      </button>
    </div>

    <div class="settings-group">
      <div class="settings-group-title">Aplicativo no Celular</div>
      ${window.AndroidBridge ? `
        <div class="card" style="background:var(--bg-elevated);font-size:12px;color:var(--text-secondary);line-height:1.5">
          <strong>✅ App Android instalado (v1.0.0)</strong><br/>
          Seus dados ficam salvos offline no celular. Use os botões acima sempre que quiser guardar um backup.
        </div>
      ` : ui.deferredInstallPrompt ? `
        <button type="button" class="btn btn-primary btn-block" id="btnInstallPwa">📲 Instalar MeuSaldo na Tela Inicial</button>
      ` : `
        <div class="card" style="background:var(--bg-elevated);font-size:12px;color:var(--text-secondary);line-height:1.5">
          <strong>Android (Chrome):</strong> toque no menu <b>⋮</b> → <b>Adicionar à tela inicial</b> / <b>Instalar app</b>.<br/>
          <strong>iPhone (Safari):</strong> toque em <b>Compartilhar</b> → <b>Adicionar à Tela de Início</b>.<br/>
          Após instalado, funciona 100% offline no celular!
        </div>
      `}
    </div>

    <div class="settings-group">
      <div class="settings-group-title">Gerenciar Dados Locais</div>
      <div class="form-row-2">
        <button type="button" class="btn btn-soft btn-sm" id="btnLoadDemo">Carregar Exemplo</button>
        <button type="button" class="btn btn-danger-soft btn-sm" id="btnResetAll">Começar do Zero</button>
      </div>
    </div>

    <div class="settings-group" style="margin-bottom:0">
      <div class="settings-group-title">Sobre o App</div>
      <div class="card" style="background:var(--bg-elevated);font-size:12.5px;color:var(--text-secondary);line-height:1.6">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
          <strong style="color:var(--text-primary);font-size:13.5px">MeuSaldo — Gestão Financeira</strong>
          <span class="tx-badge">v1.0.0</span>
        </div>
        <div>Criador: <strong style="color:var(--text-primary)">Bruno Rocha</strong></div>
        <div style="font-size:11.5px;color:var(--text-muted);margin-top:6px;padding-top:6px;border-top:1px solid var(--border-subtle)">
          © 2027 Bruno Rocha. Todos os direitos reservados.
        </div>
      </div>
    </div>
  `);

  document.getElementById('btnToggleTheme')?.addEventListener('click', () => {
    store.setTheme(isDark ? 'light' : 'dark');
    openSettingsSheet();
  });

  document.getElementById('btnOpenSalCfg')?.addEventListener('click', () => openSalaryConfigSheet());

  document.getElementById('btnExportJSON')?.addEventListener('click', () => {
    const filename = `meusaldo-backup-${todayISO()}.json`;
    downloadTextFile(filename, store.exportJSON(), 'application/json;charset=utf-8');
    showToast('Backup JSON exportado!');
  });

  document.getElementById('btnImportJSON')?.addEventListener('click', () => {
    els.backupFileInput.value = '';
    els.backupFileInput.click();
  });

  document.getElementById('btnExportCSV')?.addEventListener('click', () => {
    const filename = `meusaldo-extrato-${todayISO()}.csv`;
    downloadTextFile(filename, store.exportCSV(), 'text/csv;charset=utf-8');
    showToast('Planilha CSV exportada!');
  });

  document.getElementById('btnInstallPwa')?.addEventListener('click', async () => {
    if (!ui.deferredInstallPrompt) return;
    ui.deferredInstallPrompt.prompt();
    await ui.deferredInstallPrompt.userChoice;
    ui.deferredInstallPrompt = null;
    closeSheet();
  });

  document.getElementById('btnLoadDemo')?.addEventListener('click', () => {
    if (confirm('Substituir os dados atuais pelos dados de exemplo?')) {
      store.loadDemoData();
      ui.monthKey = currentMonthKey();
      closeSheet();
      showToast('Dados de exemplo carregados.');
    }
  });

  document.getElementById('btnResetAll')?.addEventListener('click', () => {
    if (confirm('Limpar todos os lançamentos e contas e começar do zero?')) {
      store.resetToEmpty();
      ui.monthKey = currentMonthKey();
      closeSheet();
      showToast('App zerado e pronto para uso!');
    }
  });
}

// =========================================================
// EVENTOS GLOBAIS E DELEGAÇÃO
// =========================================================
document.getElementById('btnTogglePrivacy').addEventListener('click', () => {
  store.toggleHideBalances();
});

document.getElementById('btnOpenSettings').addEventListener('click', () => {
  openSettingsSheet();
});

document.getElementById('btnPrevMonth').addEventListener('click', () => {
  ui.monthKey = shiftMonthKey(ui.monthKey, -1);
  render();
});

document.getElementById('btnNextMonth').addEventListener('click', () => {
  ui.monthKey = shiftMonthKey(ui.monthKey, 1);
  render();
});

document.getElementById('btnCurrentMonth').addEventListener('click', () => {
  ui.monthKey = currentMonthKey();
  render();
});

document.getElementById('btnMainFab').addEventListener('click', () => {
  if (ui.tab === 'bills') {
    openBillSheet();
  } else if (ui.tab === 'accounts') {
    openAccountSheet();
  } else {
    openTransactionSheet({ type: 'debit' });
  }
});

document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => {
    ui.tab = btn.dataset.tab;
    els.main.scrollTop = 0;
    render();
  });
});

els.sheetBackdrop.addEventListener('click', (e) => {
  if (e.target === els.sheetBackdrop) closeSheet();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !els.sheetBackdrop.hidden) closeSheet();
});

els.backupFileInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      store.importJSON(String(reader.result));
      closeSheet();
      showToast('Backup restaurado com sucesso!');
    } catch (err) {
      showToast('Arquivo de backup inválido.');
    }
  };
  reader.readAsText(file);
});

// Delegação de cliques dentro do conteúdo principal
els.main.addEventListener('click', (e) => {
  const target = e.target.closest('button, [data-edit-tx], [data-edit-bill], [data-open-account-tx]');
  if (!target) return;

  if (target.dataset.goTab) {
    ui.tab = target.dataset.goTab;
    els.main.scrollTop = 0;
    render();
    return;
  }

  if (target.dataset.newTx) {
    const t = target.dataset.newTx;
    if (t === 'salary') {
      const cfg = store.state.salaryConfig;
      openTransactionSheet({
        type: 'salary',
        defaultAccountId: cfg.accountId,
        prefill: { description: cfg.description || 'Salário Mensal', amount: cfg.amount || '' }
      });
    } else {
      openTransactionSheet({ type: t });
    }
    return;
  }

  if (target.dataset.newTxAccount) {
    openTransactionSheet({ type: 'debit', defaultAccountId: target.dataset.newTxAccount });
    return;
  }

  if (target.dataset.editTx) {
    const tx = store.state.transactions.find((t) => t.id === target.dataset.editTx);
    if (tx) openTransactionSheet({ editTx: tx });
    return;
  }

  if (target.dataset.txFilter) {
    ui.txFilterType = target.dataset.txFilter;
    render();
    return;
  }

  if (target.dataset.billsFilter) {
    ui.billsFilter = target.dataset.billsFilter;
    render();
    return;
  }

  if (target.hasAttribute('data-new-bill')) {
    openBillSheet();
    return;
  }

  if (target.dataset.editBill) {
    const bill = store.state.bills.find((b) => b.id === target.dataset.editBill);
    if (bill) openBillSheet(bill);
    return;
  }

  if (target.dataset.payBill) {
    openPayBillSheet(target.dataset.payBill);
    return;
  }

  if (target.dataset.unpayBill) {
    if (confirm('Desfazer o pagamento desta conta e remover o débito gerado?')) {
      store.unpayBill(target.dataset.unpayBill);
      showToast('Pagamento desfeito.');
    }
    return;
  }

  if (target.hasAttribute('data-new-account')) {
    openAccountSheet();
    return;
  }

  if (target.dataset.editAccount) {
    const acc = store.getAccount(target.dataset.editAccount);
    if (acc) openAccountSheet(acc);
    return;
  }

  if (target.dataset.openAccountTx) {
    ui.txFilterAccount = target.dataset.openAccountTx;
    ui.txFilterType = 'all';
    ui.tab = 'transactions';
    els.main.scrollTop = 0;
    render();
    return;
  }

  if (target.dataset.selectMonth) {
    ui.monthKey = target.dataset.selectMonth;
    render();
    return;
  }

  if (target.dataset.action === 'quick-salary') {
    const cfg = store.state.salaryConfig;
    const payDay = String(Math.min(28, cfg.payDay || 5)).padStart(2, '0');
    openTransactionSheet({
      type: 'salary',
      defaultAccountId: cfg.accountId,
      prefill: {
        description: cfg.description || 'Salário Mensal',
        amount: cfg.amount || '',
        date: `${ui.monthKey}-${payDay}`
      }
    });
    return;
  }

  if (target.dataset.action === 'edit-salary-config') {
    openSalaryConfigSheet();
    return;
  }

  if (target.dataset.action === 'dismiss-demo') {
    store.dismissDemoBanner();
    return;
  }

  if (target.dataset.action === 'start-fresh') {
    if (confirm('Limpar os dados de exemplo e começar com suas próprias contas do zero?')) {
      store.resetToEmpty();
      showToast('Pronto! Cadastre seu saldo e comece a usar.');
    }
    return;
  }
});

// PWA: Service Worker & Prompt de Instalação
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  ui.deferredInstallPrompt = e;
});

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('SW não registrado:', err);
    });
  });
}

// Atalhos do manifest (?action=debit ou ?action=salary)
function handleUrlShortcuts() {
  const params = new URLSearchParams(location.search);
  const action = params.get('action');
  if (action === 'debit') {
    openTransactionSheet({ type: 'debit' });
  } else if (action === 'salary') {
    const cfg = store.state.salaryConfig;
    openTransactionSheet({
      type: 'salary',
      defaultAccountId: cfg.accountId,
      prefill: { description: cfg.description || 'Salário Mensal', amount: cfg.amount || '' }
    });
  }
}

store.subscribe(() => render());
render();
handleUrlShortcuts();

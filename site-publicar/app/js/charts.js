import { formatBRL, formatShortMonthLabel, escapeHTML } from './utils.js';

export function renderDonutChart(breakdown, totalExpenses, hideBalances = false) {
  if (!breakdown.length || totalExpenses <= 0) {
    return `
      <div class="empty-chart">
        <div class="empty-chart-icon">📊</div>
        <p>Nenhum débito registrado neste mês.</p>
      </div>
    `;
  }

  const size = 156;
  const stroke = 20;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  // Agrupa top 5 + "Outras" se houver muitas categorias
  const top = breakdown.slice(0, 5);
  const rest = breakdown.slice(5);
  if (rest.length > 0) {
    const restTotal = rest.reduce((acc, item) => acc + item.total, 0);
    top.push({
      category: 'Outras',
      total: restTotal,
      percent: Math.round((restTotal / totalExpenses) * 100),
      meta: { icon: '•••', color: '#94A3B8' }
    });
  }

  let offset = 0;
  const segments = top.map((item) => {
    const ratio = item.total / totalExpenses;
    const length = Math.max(2, ratio * circumference - 2);
    const seg = `
      <circle
        cx="${size / 2}"
        cy="${size / 2}"
        r="${radius}"
        fill="none"
        stroke="${item.meta.color}"
        stroke-width="${stroke}"
        stroke-dasharray="${length} ${circumference - length}"
        stroke-dashoffset="${-offset}"
        stroke-linecap="butt"
      />
    `;
    offset += ratio * circumference;
    return seg;
  }).join('');

  const legend = top.map((item) => `
    <div class="legend-row">
      <div class="legend-left">
        <span class="legend-dot" style="background:${item.meta.color}"></span>
        <span class="legend-name">${escapeHTML(item.category)}</span>
      </div>
      <div class="legend-right">
        <span class="legend-val">${formatBRL(item.total, hideBalances)}</span>
        <span class="legend-pct">${item.percent}%</span>
      </div>
    </div>
  `).join('');

  return `
    <div class="donut-layout">
      <div class="donut-wrap">
        <svg viewBox="0 0 ${size} ${size}" class="donut-svg" aria-label="Gastos por categoria">
          <circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="none" stroke="var(--border-subtle)" stroke-width="${stroke}"/>
          <g transform="rotate(-90 ${size / 2} ${size / 2})">
            ${segments}
          </g>
        </svg>
        <div class="donut-center">
          <span class="donut-center-label">Total gasto</span>
          <strong class="donut-center-val">${formatBRL(totalExpenses, hideBalances)}</strong>
        </div>
      </div>
      <div class="donut-legend">${legend}</div>
    </div>
  `;
}

export function renderCashflowChart(history, activeMonthKey, hideBalances = false) {
  const maxVal = Math.max(
    100,
    ...history.map((h) => Math.max(h.income, h.expenses))
  );

  const bars = history.map((item) => {
    const incH = Math.max(item.income > 0 ? 6 : 2, Math.round((item.income / maxVal) * 100));
    const expH = Math.max(item.expenses > 0 ? 6 : 2, Math.round((item.expenses / maxVal) * 100));
    const isActive = item.monthKey === activeMonthKey;
    const title = `${formatShortMonthLabel(item.monthKey)}: Entradas ${formatBRL(item.income, hideBalances)} | Saídas ${formatBRL(item.expenses, hideBalances)}`;

    return `
      <button type="button" class="cf-col ${isActive ? 'is-active' : ''}" data-select-month="${item.monthKey}" title="${escapeHTML(title)}">
        <div class="cf-bars">
          <div class="cf-bar cf-bar-in" style="height:${incH}%"></div>
          <div class="cf-bar cf-bar-out" style="height:${expH}%"></div>
        </div>
        <span class="cf-label">${formatShortMonthLabel(item.monthKey)}</span>
      </button>
    `;
  }).join('');

  return `
    <div class="cf-chart">
      <div class="cf-head">
        <span class="cf-key"><i class="dot-in"></i> Créditos / Salário</span>
        <span class="cf-key"><i class="dot-out"></i> Débitos / Gastos</span>
      </div>
      <div class="cf-grid">${bars}</div>
    </div>
  `;
}

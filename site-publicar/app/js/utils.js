// Utilitários de formatação BRL, datas pt-BR e helpers seguros

const BRL_FORMATTER = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const COMPACT_BRL_FORMATTER = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  notation: 'compact',
  maximumFractionDigits: 1
});

export const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

export const MONTH_SHORT = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'
];

export function formatBRL(value, hide = false) {
  if (hide) return 'R$ •••••';
  const num = Number(value) || 0;
  return BRL_FORMATTER.format(num);
}

export function formatCompactBRL(value, hide = false) {
  if (hide) return 'R$ •••';
  const num = Number(value) || 0;
  if (Math.abs(num) < 1000) return BRL_FORMATTER.format(num);
  return COMPACT_BRL_FORMATTER.format(num);
}

export function parseCurrencyInput(raw) {
  if (typeof raw === 'number') return roundMoney(raw);
  const str = String(raw || '').trim();
  if (!str) return 0;
  // Remove tudo exceto dígitos, vírgula e ponto
  const cleaned = str.replace(/[^\d,.-]/g, '');
  if (!cleaned) return 0;
  // Se contém vírgula, assume formato pt-BR (1.234,56)
  if (cleaned.includes(',')) {
    const normalized = cleaned.replace(/\./g, '').replace(',', '.');
    return roundMoney(parseFloat(normalized) || 0);
  }
  return roundMoney(parseFloat(cleaned) || 0);
}

export function formatInputBRL(value) {
  const num = Number(value) || 0;
  return num.toFixed(2).replace('.', ',');
}

export function roundMoney(num) {
  return Math.round((Number(num) + Number.EPSILON) * 100) / 100;
}

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function currentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function shiftMonthKey(monthKey, delta) {
  const [y, m] = monthKey.split('-').map(Number);
  const date = new Date(y, m - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

export function formatShortMonthLabel(monthKey) {
  const [, m] = monthKey.split('-').map(Number);
  return MONTH_SHORT[m - 1] || '';
}

export function addMonthsToISO(isoDate, months = 1) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const targetMonthIndex = m - 1 + months;
  const targetYear = y + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDay = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  const clampedDay = Math.min(d, lastDay);
  return `${targetYear}-${String(normalizedMonth + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export function formatDateBR(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
}

export function formatDateShortBR(isoDate) {
  if (!isoDate) return '';
  const [, m, d] = isoDate.split('-').map(Number);
  return `${String(d).padStart(2, '0')} ${MONTH_SHORT[m - 1]}`;
}

export function formatDateGroupLabel(isoDate) {
  const today = todayISO();
  if (isoDate === today) return 'Hoje';
  const [ty, tm, td] = today.split('-').map(Number);
  const yest = new Date(ty, tm - 1, td - 1);
  const yestISO = `${yest.getFullYear()}-${String(yest.getMonth() + 1).padStart(2, '0')}-${String(yest.getDate()).padStart(2, '0')}`;
  if (isoDate === yestISO) return 'Ontem';
  const [y, m, d] = isoDate.split('-').map(Number);
  return `${d} de ${MONTH_SHORT[m - 1].toLowerCase()}. de ${y}`;
}

export function daysUntil(isoDate) {
  const today = todayISO();
  const [ty, tm, td] = today.split('-').map(Number);
  const [y, m, d] = isoDate.split('-').map(Number);
  const t0 = Date.UTC(ty, tm - 1, td);
  const t1 = Date.UTC(y, m - 1, d);
  return Math.round((t1 - t0) / 86400000);
}

export function escapeHTML(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function downloadTextFile(filename, content, mimeType) {
  if (window.AndroidBridge && typeof window.AndroidBridge.saveFile === 'function') {
    window.AndroidBridge.saveFile(filename, content, mimeType);
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

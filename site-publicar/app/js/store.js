import {
  uid,
  roundMoney,
  currentMonthKey,
  shiftMonthKey,
  addMonthsToISO,
  todayISO,
  daysUntil
} from './utils.js';

const STORAGE_KEY = 'meusaldo_pwa_state_v1';

export const ACCOUNT_TYPES = [
  { id: 'corrente', label: 'Conta Corrente', icon: '🏦' },
  { id: 'poupanca', label: 'Poupança', icon: '🐷' },
  { id: 'carteira', label: 'Carteira (Dinheiro)', icon: '💵' },
  { id: 'credito', label: 'Cartão de Crédito', icon: '💳' },
  { id: 'investimento', label: 'Investimentos', icon: '📈' }
];

export const ACCOUNT_COLORS = [
  '#0F766E', '#7C3AED', '#EA580C', '#2563EB',
  '#059669', '#DC2626', '#D97706', '#0891B2', '#334155'
];

export const PAYMENT_METHODS = [
  { id: 'pix', label: 'Pix' },
  { id: 'debito', label: 'Débito' },
  { id: 'credito', label: 'Crédito' },
  { id: 'boleto', label: 'Boleto' },
  { id: 'dinheiro', label: 'Dinheiro' },
  { id: 'transferencia', label: 'Transferência' }
];

export const EXPENSE_CATEGORIES = [
  { id: 'Moradia', icon: '🏠', color: '#0F766E' },
  { id: 'Contas de Casa', icon: '⚡', color: '#D97706' },
  { id: 'Alimentação', icon: '🛒', color: '#EA580C' },
  { id: 'Transporte', icon: '🚗', color: '#2563EB' },
  { id: 'Saúde', icon: '💊', color: '#DC2626' },
  { id: 'Assinaturas', icon: '📱', color: '#7C3AED' },
  { id: 'Lazer', icon: '🎬', color: '#DB2777' },
  { id: 'Compras', icon: '🛍️', color: '#0891B2' },
  { id: 'Educação', icon: '📚', color: '#4F46E5' },
  { id: 'Cartão / Fatura', icon: '💳', color: '#475569' },
  { id: 'Impostos', icon: '📄', color: '#64748B' },
  { id: 'Outros', icon: '📦', color: '#94A3B8' }
];

export const INCOME_CATEGORIES = [
  { id: 'Salário', icon: '💼', color: '#059669' },
  { id: 'Adiantamento', icon: '🗓️', color: '#0D9488' },
  { id: 'Benefícios (VR/VA)', icon: '🍽️', color: '#10B981' },
  { id: 'Freelance / Extra', icon: '⚡', color: '#0284C7' },
  { id: 'Rendimentos', icon: '📈', color: '#7C3AED' },
  { id: 'Reembolso', icon: '↩️', color: '#D97706' },
  { id: 'Pix Recebido', icon: '📲', color: '#16A34A' },
  { id: 'Outros Créditos', icon: '✨', color: '#64748B' }
];

export function getCategoryMeta(name, type = 'debit') {
  if (type === 'transfer') {
    return { id: 'Transferência', icon: '⇄', color: '#4F46E5' };
  }
  const all = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];
  return all.find((c) => c.id === name) || { id: name || 'Outros', icon: '💰', color: '#64748B' };
}

export function getAccountTypeMeta(typeId) {
  return ACCOUNT_TYPES.find((t) => t.id === typeId) || ACCOUNT_TYPES[0];
}

function buildSeedState() {
  const m0 = currentMonthKey();
  const m1 = shiftMonthKey(m0, -1);
  const m2 = shiftMonthKey(m0, -2);
  const m3 = shiftMonthKey(m0, -3);
  const m4 = shiftMonthKey(m0, -4);
  const m5 = shiftMonthKey(m0, -5);

  const accNubank = 'acc_nubank';
  const accSalario = 'acc_itau';
  const accCarteira = 'acc_carteira';
  const accCartao = 'acc_cartao';

  const accounts = [
    {
      id: accSalario,
      name: 'Conta Salário',
      institution: 'Banco Principal',
      type: 'corrente',
      initialBalance: 1450.0,
      creditLimit: 0,
      color: '#EA580C'
    },
    {
      id: accNubank,
      name: 'Conta Digital',
      institution: 'Dia a dia & Pix',
      type: 'corrente',
      initialBalance: 820.0,
      creditLimit: 0,
      color: '#7C3AED'
    },
    {
      id: accCarteira,
      name: 'Carteira',
      institution: 'Dinheiro físico',
      type: 'carteira',
      initialBalance: 180.0,
      creditLimit: 0,
      color: '#059669'
    },
    {
      id: accCartao,
      name: 'Cartão Crédito',
      institution: 'Fatura mensal',
      type: 'credito',
      initialBalance: 0,
      creditLimit: 3500.0,
      color: '#0F766E'
    }
  ];

  const paidRentTxId = 'tx_seed_rent';
  const paidNetTxId = 'tx_seed_net';

  const transactions = [
    // Meses anteriores (para gráfico de 6 meses ficar rico e realista)
    { id: 'tx_m5_sal', type: 'salary', amount: 4600, description: 'Salário Mensal', category: 'Salário', accountId: accSalario, paymentMethod: 'transferencia', date: `${m5}-05`, notes: '', createdAt: 1 },
    { id: 'tx_m5_exp', type: 'debit', amount: 3420, description: 'Contas e gastos do mês', category: 'Moradia', accountId: accSalario, paymentMethod: 'pix', date: `${m5}-12`, notes: '', createdAt: 2 },

    { id: 'tx_m4_sal', type: 'salary', amount: 4600, description: 'Salário Mensal', category: 'Salário', accountId: accSalario, paymentMethod: 'transferencia', date: `${m4}-05`, notes: '', createdAt: 3 },
    { id: 'tx_m4_exp', type: 'debit', amount: 3890, description: 'Contas e mercado', category: 'Alimentação', accountId: accNubank, paymentMethod: 'debito', date: `${m4}-14`, notes: '', createdAt: 4 },

    { id: 'tx_m3_sal', type: 'salary', amount: 4800, description: 'Salário Mensal', category: 'Salário', accountId: accSalario, paymentMethod: 'transferencia', date: `${m3}-05`, notes: '', createdAt: 5 },
    { id: 'tx_m3_ext', type: 'credit', amount: 450, description: 'Serviço extra', category: 'Freelance / Extra', accountId: accNubank, paymentMethod: 'pix', date: `${m3}-19`, notes: '', createdAt: 6 },
    { id: 'tx_m3_exp', type: 'debit', amount: 3610, description: 'Despesas mensais', category: 'Moradia', accountId: accSalario, paymentMethod: 'pix', date: `${m3}-10`, notes: '', createdAt: 7 },

    { id: 'tx_m2_sal', type: 'salary', amount: 4800, description: 'Salário Mensal', category: 'Salário', accountId: accSalario, paymentMethod: 'transferencia', date: `${m2}-05`, notes: '', createdAt: 8 },
    { id: 'tx_m2_exp', type: 'debit', amount: 4120, description: 'Despesas e manutenção', category: 'Transporte', accountId: accNubank, paymentMethod: 'debito', date: `${m2}-16`, notes: '', createdAt: 9 },

    { id: 'tx_m1_sal', type: 'salary', amount: 4800, description: 'Salário Mensal', category: 'Salário', accountId: accSalario, paymentMethod: 'transferencia', date: `${m1}-05`, notes: '', createdAt: 10 },
    { id: 'tx_m1_vr', type: 'credit', amount: 650, description: 'Vale Alimentação', category: 'Benefícios (VR/VA)', accountId: accNubank, paymentMethod: 'transferencia', date: `${m1}-05`, notes: '', createdAt: 11 },
    { id: 'tx_m1_exp', type: 'debit', amount: 3740, description: 'Contas e compras do mês', category: 'Alimentação', accountId: accSalario, paymentMethod: 'pix', date: `${m1}-11`, notes: '', createdAt: 12 },

    // Mês atual
    { id: 'tx_cur_sal', type: 'salary', amount: 4800, description: 'Salário Mensal', category: 'Salário', accountId: accSalario, paymentMethod: 'transferencia', date: `${m0}-05`, notes: 'Folha mensal', createdAt: 20 },
    { id: 'tx_cur_trf', type: 'transfer', amount: 1500, description: 'Reserva para gastos do dia a dia', category: 'Transferência', accountId: accSalario, toAccountId: accNubank, paymentMethod: 'pix', date: `${m0}-06`, notes: '', createdAt: 21 },
    { id: paidRentTxId, type: 'debit', amount: 1350, description: 'Aluguel + Condomínio', category: 'Moradia', accountId: accSalario, paymentMethod: 'pix', date: `${m0}-08`, notes: 'Pago via Pix', billId: 'bill_rent', createdAt: 22 },
    { id: paidNetTxId, type: 'debit', amount: 119.9, description: 'Internet Fibra', category: 'Contas de Casa', accountId: accNubank, paymentMethod: 'boleto', date: `${m0}-10`, notes: '', billId: 'bill_net', createdAt: 23 },
    { id: 'tx_cur_mkt', type: 'debit', amount: 486.4, description: 'Supermercado do mês', category: 'Alimentação', accountId: accNubank, paymentMethod: 'debito', date: `${m0}-12`, notes: '', createdAt: 24 },
    { id: 'tx_cur_fuel', type: 'debit', amount: 210.0, description: 'Combustível', category: 'Transporte', accountId: accCartao, paymentMethod: 'credito', date: `${m0}-15`, notes: '', createdAt: 25 },
    { id: 'tx_cur_pix', type: 'credit', amount: 380.0, description: 'Pix reembolso / extra', category: 'Pix Recebido', accountId: accNubank, paymentMethod: 'pix', date: `${m0}-18`, notes: '', createdAt: 26 },
    { id: 'tx_cur_farm', type: 'debit', amount: 94.5, description: 'Farmácia', category: 'Saúde', accountId: accCartao, paymentMethod: 'credito', date: `${m0}-20`, notes: '', createdAt: 27 },
    { id: 'tx_cur_pad', type: 'debit', amount: 42.0, description: 'Padaria e café', category: 'Alimentação', accountId: accCarteira, paymentMethod: 'dinheiro', date: `${m0}-22`, notes: '', createdAt: 28 }
  ];

  const bills = [
    {
      id: 'bill_rent',
      seriesId: 'ser_rent',
      title: 'Aluguel + Condomínio',
      amount: 1350.0,
      dueDate: `${m0}-10`,
      category: 'Moradia',
      accountId: accSalario,
      recurring: true,
      paid: true,
      paidDate: `${m0}-08`,
      transactionId: paidRentTxId,
      notes: 'Vence todo dia 10'
    },
    {
      id: 'bill_net',
      seriesId: 'ser_net',
      title: 'Internet Fibra',
      amount: 119.9,
      dueDate: `${m0}-12`,
      category: 'Contas de Casa',
      accountId: accNubank,
      recurring: true,
      paid: true,
      paidDate: `${m0}-10`,
      transactionId: paidNetTxId,
      notes: ''
    },
    {
      id: 'bill_luz',
      seriesId: 'ser_luz',
      title: 'Conta de Energia',
      amount: 218.5,
      dueDate: `${m0}-26`,
      category: 'Contas de Casa',
      accountId: accNubank,
      recurring: true,
      paid: false,
      paidDate: null,
      transactionId: null,
      notes: 'Boleto / Pix QR'
    },
    {
      id: 'bill_agua',
      seriesId: 'ser_agua',
      title: 'Conta de Água',
      amount: 84.3,
      dueDate: `${m0}-28`,
      category: 'Contas de Casa',
      accountId: accNubank,
      recurring: true,
      paid: false,
      paidDate: null,
      transactionId: null,
      notes: ''
    },
    {
      id: 'bill_cel',
      seriesId: 'ser_cel',
      title: 'Plano de Celular',
      amount: 69.9,
      dueDate: `${m0}-29`,
      category: 'Assinaturas',
      accountId: accCartao,
      recurring: true,
      paid: false,
      paidDate: null,
      transactionId: null,
      notes: ''
    }
  ];

  return {
    version: 1,
    isDemoData: true,
    accounts,
    transactions,
    bills,
    salaryConfig: {
      description: 'Salário Mensal',
      amount: 4800.0,
      payDay: 5,
      accountId: accSalario
    },
    settings: {
      theme: 'light',
      hideBalances: false
    }
  };
}

function buildEmptyState() {
  const defaultAccId = uid('acc');
  return {
    version: 1,
    isDemoData: false,
    accounts: [
      {
        id: defaultAccId,
        name: 'Conta Principal',
        institution: 'Minha Conta',
        type: 'corrente',
        initialBalance: 0,
        creditLimit: 0,
        color: '#0F766E'
      },
      {
        id: uid('acc'),
        name: 'Carteira',
        institution: 'Dinheiro',
        type: 'carteira',
        initialBalance: 0,
        creditLimit: 0,
        color: '#059669'
      }
    ],
    transactions: [],
    bills: [],
    salaryConfig: {
      description: 'Salário Mensal',
      amount: 0,
      payDay: 5,
      accountId: defaultAccId
    },
    settings: {
      theme: 'light',
      hideBalances: false
    }
  };
}

class FinanceStore {
  constructor() {
    this.state = this.load();
    this.listeners = new Set();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.accounts) && Array.isArray(parsed.transactions)) {
          return {
            version: 1,
            isDemoData: Boolean(parsed.isDemoData),
            accounts: parsed.accounts,
            transactions: parsed.transactions,
            bills: Array.isArray(parsed.bills) ? parsed.bills : [],
            salaryConfig: parsed.salaryConfig || {
              description: 'Salário Mensal',
              amount: 0,
              payDay: 5,
              accountId: parsed.accounts[0]?.id || ''
            },
            settings: {
              theme: parsed.settings?.theme || 'light',
              hideBalances: Boolean(parsed.settings?.hideBalances)
            }
          };
        }
      }
    } catch (e) {
      console.warn('Falha ao carregar dados locais:', e);
    }
    const seeded = buildSeedState();
    this.persist(seeded);
    return seeded;
  }

  persist(nextState = this.state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch (e) {
      console.warn('Falha ao salvar no localStorage:', e);
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    this.persist();
    this.listeners.forEach((fn) => fn(this.state));
  }

  // --- Configurações ---
  toggleHideBalances() {
    this.state.settings.hideBalances = !this.state.settings.hideBalances;
    this.notify();
  }

  setTheme(theme) {
    this.state.settings.theme = theme;
    this.notify();
  }

  dismissDemoBanner() {
    this.state.isDemoData = false;
    this.notify();
  }

  resetToEmpty() {
    const theme = this.state.settings.theme;
    this.state = buildEmptyState();
    this.state.settings.theme = theme;
    this.notify();
  }

  loadDemoData() {
    const theme = this.state.settings.theme;
    this.state = buildSeedState();
    this.state.settings.theme = theme;
    this.notify();
  }

  updateSalaryConfig(patch) {
    this.state.salaryConfig = {
      ...this.state.salaryConfig,
      ...patch,
      amount: roundMoney(patch.amount ?? this.state.salaryConfig.amount),
      payDay: Math.min(31, Math.max(1, Number(patch.payDay ?? this.state.salaryConfig.payDay) || 5))
    };
    this.notify();
  }

  // --- Contas ---
  getAccount(id) {
    return this.state.accounts.find((a) => a.id === id) || null;
  }

  getAccountBalance(accountId) {
    const acc = this.getAccount(accountId);
    if (!acc) return 0;
    let total = Number(acc.initialBalance) || 0;
    for (const tx of this.state.transactions) {
      if (tx.type === 'credit' || tx.type === 'salary') {
        if (tx.accountId === accountId) total += Number(tx.amount) || 0;
      } else if (tx.type === 'debit') {
        if (tx.accountId === accountId) total -= Number(tx.amount) || 0;
      } else if (tx.type === 'transfer') {
        if (tx.accountId === accountId) total -= Number(tx.amount) || 0;
        if (tx.toAccountId === accountId) total += Number(tx.amount) || 0;
      }
    }
    return roundMoney(total);
  }

  getAccountStatsForMonth(accountId, monthKey) {
    let credits = 0;
    let debits = 0;
    for (const tx of this.state.transactions) {
      if (!tx.date || !tx.date.startsWith(monthKey)) continue;
      if ((tx.type === 'credit' || tx.type === 'salary') && tx.accountId === accountId) {
        credits += Number(tx.amount) || 0;
      } else if (tx.type === 'debit' && tx.accountId === accountId) {
        debits += Number(tx.amount) || 0;
      } else if (tx.type === 'transfer') {
        if (tx.accountId === accountId) debits += Number(tx.amount) || 0;
        if (tx.toAccountId === accountId) credits += Number(tx.amount) || 0;
      }
    }
    return { credits: roundMoney(credits), debits: roundMoney(debits) };
  }

  getConsolidatedBalances() {
    let liquidTotal = 0;
    let creditDebt = 0;
    for (const acc of this.state.accounts) {
      const bal = this.getAccountBalance(acc.id);
      if (acc.type === 'credito') {
        if (bal < 0) creditDebt += Math.abs(bal);
      } else {
        liquidTotal += bal;
      }
    }
    return {
      liquidTotal: roundMoney(liquidTotal),
      creditDebt: roundMoney(creditDebt),
      netWorth: roundMoney(liquidTotal - creditDebt)
    };
  }

  saveAccount(data) {
    const clean = {
      name: String(data.name || '').trim(),
      institution: String(data.institution || '').trim(),
      type: data.type || 'corrente',
      initialBalance: roundMoney(data.initialBalance || 0),
      creditLimit: roundMoney(data.creditLimit || 0),
      color: data.color || '#0F766E'
    };
    if (data.id) {
      const idx = this.state.accounts.findIndex((a) => a.id === data.id);
      if (idx !== -1) {
        this.state.accounts[idx] = { ...this.state.accounts[idx], ...clean };
      }
    } else {
      const created = { id: uid('acc'), ...clean };
      this.state.accounts.push(created);
      if (!this.state.salaryConfig.accountId) {
        this.state.salaryConfig.accountId = created.id;
      }
    }
    this.notify();
  }

  deleteAccount(accountId) {
    if (this.state.accounts.length <= 1) {
      return { ok: false, reason: 'É necessário manter pelo menos uma conta cadastrada.' };
    }
    const usedTx = this.state.transactions.some(
      (t) => t.accountId === accountId || t.toAccountId === accountId
    );
    const usedBill = this.state.bills.some((b) => b.accountId === accountId);
    if (usedTx || usedBill) {
      return {
        ok: false,
        reason: 'Esta conta possui lançamentos ou contas a pagar vinculados. Exclua ou mova-os antes.'
      };
    }
    this.state.accounts = this.state.accounts.filter((a) => a.id !== accountId);
    if (this.state.salaryConfig.accountId === accountId) {
      this.state.salaryConfig.accountId = this.state.accounts[0]?.id || '';
    }
    this.notify();
    return { ok: true };
  }

  // --- Transações (Débitos, Créditos, Salários, Transferências) ---
  saveTransaction(data) {
    const clean = {
      type: data.type || 'debit',
      amount: Math.abs(roundMoney(data.amount || 0)),
      description: String(data.description || '').trim(),
      category: data.type === 'transfer'
        ? 'Transferência'
        : (data.category || (data.type === 'salary' ? 'Salário' : data.type === 'credit' ? 'Outros Créditos' : 'Outros')),
      accountId: data.accountId,
      toAccountId: data.type === 'transfer' ? data.toAccountId : undefined,
      paymentMethod: data.paymentMethod || (data.type === 'transfer' ? 'transferencia' : 'pix'),
      date: data.date || todayISO(),
      notes: String(data.notes || '').trim(),
      billId: data.billId || undefined
    };

    if (data.id) {
      const idx = this.state.transactions.findIndex((t) => t.id === data.id);
      if (idx !== -1) {
        this.state.transactions[idx] = { ...this.state.transactions[idx], ...clean };
        // Sincroniza valor caso esteja vinculada a uma conta paga
        if (this.state.transactions[idx].billId) {
          const bill = this.state.bills.find((b) => b.id === this.state.transactions[idx].billId);
          if (bill) {
            bill.amount = clean.amount;
            bill.paidDate = clean.date;
            bill.accountId = clean.accountId;
          }
        }
      }
      this.notify();
      return data.id;
    } else {
      const id = uid('tx');
      this.state.transactions.push({
        id,
        ...clean,
        createdAt: Date.now()
      });
      this.notify();
      return id;
    }
  }

  deleteTransaction(txId) {
    const tx = this.state.transactions.find((t) => t.id === txId);
    if (!tx) return;
    // Se pertencia a uma conta a pagar, volta a conta para pendente
    if (tx.billId) {
      const bill = this.state.bills.find((b) => b.id === tx.billId);
      if (bill && bill.transactionId === txId) {
        bill.paid = false;
        bill.paidDate = null;
        bill.transactionId = null;
      }
    }
    this.state.transactions = this.state.transactions.filter((t) => t.id !== txId);
    this.notify();
  }

  getMonthSummary(monthKey) {
    let income = 0;
    let salaryIncome = 0;
    let otherCredits = 0;
    let expenses = 0;
    const byCategory = {};

    for (const tx of this.state.transactions) {
      if (!tx.date || !tx.date.startsWith(monthKey)) continue;
      const val = Number(tx.amount) || 0;
      if (tx.type === 'salary') {
        income += val;
        salaryIncome += val;
      } else if (tx.type === 'credit') {
        income += val;
        otherCredits += val;
      } else if (tx.type === 'debit') {
        expenses += val;
        const cat = tx.category || 'Outros';
        byCategory[cat] = roundMoney((byCategory[cat] || 0) + val);
      }
    }

    const categoryBreakdown = Object.entries(byCategory)
      .map(([category, total]) => ({
        category,
        total,
        percent: expenses > 0 ? Math.round((total / expenses) * 100) : 0,
        meta: getCategoryMeta(category, 'debit')
      }))
      .sort((a, b) => b.total - a.total);

    const balance = roundMoney(income - expenses);
    const savingsRate = income > 0 ? Math.round((balance / income) * 100) : 0;

    return {
      income: roundMoney(income),
      salaryIncome: roundMoney(salaryIncome),
      otherCredits: roundMoney(otherCredits),
      expenses: roundMoney(expenses),
      balance,
      savingsRate,
      categoryBreakdown
    };
  }

  getCashflowHistory(endMonthKey, monthsCount = 6) {
    const result = [];
    for (let i = monthsCount - 1; i >= 0; i--) {
      const mk = shiftMonthKey(endMonthKey, -i);
      const sum = this.getMonthSummary(mk);
      result.push({
        monthKey: mk,
        income: sum.income,
        expenses: sum.expenses
      });
    }
    return result;
  }

  hasSalaryInMonth(monthKey) {
    return this.state.transactions.some(
      (tx) => tx.type === 'salary' && tx.date && tx.date.startsWith(monthKey)
    );
  }

  // --- Contas a Pagar (Bills) ---
  getBillsForMonth(monthKey) {
    return this.state.bills
      .filter((b) => b.dueDate && b.dueDate.startsWith(monthKey))
      .sort((a, b) => {
        if (a.paid !== b.paid) return a.paid ? 1 : -1;
        return a.dueDate.localeCompare(b.dueDate);
      });
  }

  getBillStatus(bill) {
    if (bill.paid) return 'paid';
    const diff = daysUntil(bill.dueDate);
    if (diff < 0) return 'overdue';
    if (diff === 0) return 'today';
    if (diff <= 5) return 'soon';
    return 'pending';
  }

  getBillsSummary(monthKey) {
    const bills = this.getBillsForMonth(monthKey);
    let total = 0;
    let paid = 0;
    let pending = 0;
    let overdueCount = 0;
    let pendingCount = 0;

    for (const b of bills) {
      const val = Number(b.amount) || 0;
      total += val;
      if (b.paid) {
        paid += val;
      } else {
        pending += val;
        pendingCount++;
        if (daysUntil(b.dueDate) < 0) overdueCount++;
      }
    }

    return {
      bills,
      total: roundMoney(total),
      paid: roundMoney(paid),
      pending: roundMoney(pending),
      overdueCount,
      pendingCount
    };
  }

  saveBill(data) {
    const clean = {
      title: String(data.title || '').trim(),
      amount: Math.abs(roundMoney(data.amount || 0)),
      dueDate: data.dueDate || todayISO(),
      category: data.category || 'Contas de Casa',
      accountId: data.accountId || this.state.accounts[0]?.id || '',
      recurring: Boolean(data.recurring),
      notes: String(data.notes || '').trim()
    };

    if (data.id) {
      const idx = this.state.bills.findIndex((b) => b.id === data.id);
      if (idx !== -1) {
        this.state.bills[idx] = { ...this.state.bills[idx], ...clean };
      }
    } else {
      this.state.bills.push({
        id: uid('bill'),
        seriesId: clean.recurring ? uid('ser') : null,
        ...clean,
        paid: false,
        paidDate: null,
        transactionId: null
      });
    }
    this.notify();
  }

  payBill(billId, { accountId, paidDate, amount, paymentMethod } = {}) {
    const bill = this.state.bills.find((b) => b.id === billId);
    if (!bill || bill.paid) return;

    const finalAmount = Math.abs(roundMoney(amount ?? bill.amount));
    const finalAccount = accountId || bill.accountId || this.state.accounts[0]?.id;
    const finalDate = paidDate || todayISO();

    const txId = uid('tx');
    this.state.transactions.push({
      id: txId,
      type: 'debit',
      amount: finalAmount,
      description: bill.title,
      category: bill.category || 'Contas de Casa',
      accountId: finalAccount,
      paymentMethod: paymentMethod || 'pix',
      date: finalDate,
      notes: bill.notes ? `Conta paga • ${bill.notes}` : 'Pagamento de conta',
      billId: bill.id,
      createdAt: Date.now()
    });

    bill.paid = true;
    bill.amount = finalAmount;
    bill.accountId = finalAccount;
    bill.paidDate = finalDate;
    bill.transactionId = txId;

    // Se for conta fixa mensal, gera automaticamente a do mês seguinte se ainda não existir
    if (bill.recurring) {
      const nextDue = addMonthsToISO(bill.dueDate, 1);
      const nextMonth = nextDue.slice(0, 7);
      const seriesKey = bill.seriesId || bill.id;
      bill.seriesId = seriesKey;

      const existsNext = this.state.bills.some(
        (b) => (b.seriesId === seriesKey || b.title === bill.title) && b.dueDate.startsWith(nextMonth)
      );
      if (!existsNext) {
        this.state.bills.push({
          id: uid('bill'),
          seriesId: seriesKey,
          title: bill.title,
          amount: bill.amount,
          dueDate: nextDue,
          category: bill.category,
          accountId: bill.accountId,
          recurring: true,
          paid: false,
          paidDate: null,
          transactionId: null,
          notes: bill.notes
        });
      }
    }

    this.notify();
  }

  unpayBill(billId) {
    const bill = this.state.bills.find((b) => b.id === billId);
    if (!bill || !bill.paid) return;
    if (bill.transactionId) {
      this.state.transactions = this.state.transactions.filter((t) => t.id !== bill.transactionId);
    }
    bill.paid = false;
    bill.paidDate = null;
    bill.transactionId = null;
    this.notify();
  }

  deleteBill(billId) {
    const bill = this.state.bills.find((b) => b.id === billId);
    if (!bill) return;
    // Mantém o histórico financeiro ou apenas desvincula a transação
    if (bill.transactionId) {
      const tx = this.state.transactions.find((t) => t.id === bill.transactionId);
      if (tx) tx.billId = undefined;
    }
    this.state.bills = this.state.bills.filter((b) => b.id !== billId);
    this.notify();
  }

  // --- Backup & Exportação ---
  exportJSON() {
    return JSON.stringify({
      exportedAt: new Date().toISOString(),
      app: 'MeuSaldo',
      data: this.state
    }, null, 2);
  }

  importJSON(jsonText) {
    const parsed = JSON.parse(jsonText);
    const payload = parsed?.data || parsed;
    if (!payload || !Array.isArray(payload.accounts) || !Array.isArray(payload.transactions)) {
      throw new Error('Arquivo de backup inválido.');
    }
    this.state = {
      version: 1,
      isDemoData: false,
      accounts: payload.accounts,
      transactions: payload.transactions,
      bills: Array.isArray(payload.bills) ? payload.bills : [],
      salaryConfig: payload.salaryConfig || {
        description: 'Salário Mensal',
        amount: 0,
        payDay: 5,
        accountId: payload.accounts[0]?.id || ''
      },
      settings: {
        theme: payload.settings?.theme || this.state.settings.theme || 'light',
        hideBalances: Boolean(payload.settings?.hideBalances)
      }
    };
    this.notify();
  }

  exportCSV(monthKey = null) {
    const header = ['Data', 'Tipo', 'Descrição', 'Categoria', 'Conta', 'Conta Destino', 'Pagamento', 'Valor (R$)', 'Observações'];
    const typeLabels = {
      debit: 'Débito',
      credit: 'Crédito',
      salary: 'Salário',
      transfer: 'Transferência'
    };

    const rows = this.state.transactions
      .filter((t) => !monthKey || (t.date && t.date.startsWith(monthKey)))
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((tx) => {
        const acc = this.getAccount(tx.accountId)?.name || '';
        const toAcc = tx.toAccountId ? (this.getAccount(tx.toAccountId)?.name || '') : '';
        const signed = tx.type === 'debit' ? -Math.abs(tx.amount) : Math.abs(tx.amount);
        const valBR = signed.toFixed(2).replace('.', ',');
        return [
          tx.date,
          typeLabels[tx.type] || tx.type,
          tx.description,
          tx.category,
          acc,
          toAcc,
          tx.paymentMethod || '',
          valBR,
          tx.notes || ''
        ].map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(';');
      });

    // UTF-8 BOM para abrir com acentos perfeitos no Excel BR
    return '\uFEFF' + [header.join(';'), ...rows].join('\r\n');
  }
}

export const store = new FinanceStore();

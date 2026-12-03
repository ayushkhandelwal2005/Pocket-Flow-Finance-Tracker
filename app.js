/* ==========================================================================
   Pocket Flow — Personal Finance Tracker Core Logic & UI Controller
   Pure browser-only static JS (also exports pure helpers for Node.js tests)
   ========================================================================== */

(function (globalScope) {
  'use strict';

  const STORAGE_KEY = 'pocket_flow_finance_state_v1';

  const CURRENCY_CONFIG = {
    INR: { symbol: '₹', locale: 'en-IN', name: 'Indian Rupee (INR ₹)' },
    USD: { symbol: '$', locale: 'en-US', name: 'US Dollar (USD $)' },
    GBP: { symbol: '£', locale: 'en-GB', name: 'British Pound (GBP £)' },
    EUR: { symbol: '€', locale: 'de-DE', name: 'Euro (EUR €)' },
    JPY: { symbol: '¥', locale: 'ja-JP', name: 'Japanese Yen (JPY ¥)' },
    AUD: { symbol: 'A$', locale: 'en-AU', name: 'Australian Dollar (AUD A$)' },
    CAD: { symbol: 'C$', locale: 'en-CA', name: 'Canadian Dollar (CAD C$)' },
    SGD: { symbol: 'S$', locale: 'en-SG', name: 'Singapore Dollar (SGD S$)' },
    AED: { symbol: 'AED ', locale: 'en-AE', name: 'UAE Dirham (AED)' }
  };

  const DEFAULT_CATEGORIES = [
    'Food & dining',
    'Groceries',
    'Transport',
    'Shopping',
    'Entertainment',
    'Education',
    'Rent',
    'Utilities',
    'Healthcare',
    'Travel',
    'Investments',
    'Insurance',
    'Subscriptions',
    'Income',
    'Transfers',
    'Other'
  ];

  const DEFAULT_ACCOUNTS = [
    'HDFC Savings',
    'SBI Checking',
    'ICICI Credit Card',
    'Cash Wallet',
    'Zerodha / Investments'
  ];

  const DEFAULT_SETTINGS = {
    appName: 'Pocket Flow',
    country: 'India',
    currency: 'INR',
    multiAccount: true,
    theme: 'sand',
    incomeSources: ['Allowance / Family Support', 'Investment Returns / Dividends']
  };

  const DEFAULT_BUDGETS = [
    { category: 'Rent', limit: 9500, isExample: true },
    { category: 'Food & dining', limit: 4000, isExample: true },
    { category: 'Groceries', limit: 3500, isExample: true },
    { category: 'Transport', limit: 1800, isExample: true },
    { category: 'Subscriptions', limit: 1200, isExample: true },
    { category: 'Shopping', limit: 3000, isExample: true }
  ];

  const MERCHANT_RULES = [
    { pattern: /swiggy|zomato|restaurant|cafe|coffee|starbucks|dominos|pizza|burger|dining|chai/i, category: 'Food & dining' },
    { pattern: /dmart|bigbasket|blinkit|zepto|instamart|grocery|groceries|supermarket|reliance fresh|milk/i, category: 'Groceries' },
    { pattern: /uber|ola|rapido|metro|irctc|petrol|fuel|diesel|bus|auto|parking|toll/i, category: 'Transport' },
    { pattern: /amazon|flipkart|myntra|ajio|nykaa|mall|store|shopping|apparel/i, category: 'Shopping' },
    { pattern: /bookmyshow|pvr|inox|cinema|movie|concert|gaming|steam/i, category: 'Entertainment' },
    { pattern: /tuition|course|cfa|udemy|coursera|university|college|books|exam|school|prep/i, category: 'Education' },
    { pattern: /rent|hostel|pg |lease|landlord/i, category: 'Rent' },
    { pattern: /jio|airtel|vodafone|broadband|electricity|water bill|gas bill|recharge|wifi|internet|utility/i, category: 'Utilities' },
    { pattern: /apollo|pharmacy|medplus|hospital|clinic|doctor|health|medical|lab/i, category: 'Healthcare' },
    { pattern: /indigo|air india|makemytrip|goibibo|hotel|flight|train|airbnb|trip|travel/i, category: 'Travel' },
    { pattern: /zerodha|groww|sip|mutual fund|etf|ppf|nps|stock|equity/i, category: 'Investments' },
    { pattern: /insurance|lic|policy|premium|hdfc ergo|star health/i, category: 'Insurance' },
    { pattern: /netflix|spotify|prime|youtube|apple|icloud|subscription|hotstar|chatgpt/i, category: 'Subscriptions' },
    { pattern: /allowance|family|salary|stipend|dividend|interest|refund|freelance|payout/i, category: 'Income' },
    { pattern: /transfer|self transfer|neft to self|imps to self|wallet topup/i, category: 'Transfers' }
  ];

  // In-memory only API session (never stored in localStorage)
  let aiSession = {
    provider: 'openai',
    model: 'gpt-4o-mini',
    apiKey: '',
    connected: false
  };

  let appState = null;
  let charts = {};
  let pendingCsvImport = null;

  function uid(prefix) {
    return (prefix || 'id') + '_' + Math.random().toString(36).slice(2, 9) + '_' + Date.now().toString(36);
  }

  function isoDateOffset(monthsAgo, dayOfMonth) {
    const now = new Date();
    const d = new Date(now.getFullYear(), now.getMonth() - monthsAgo, dayOfMonth);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  function buildDemoTransactions() {
    const today = new Date();
    const curDay = Math.min(today.getDate(), 28);
    const rows = [
      // 3 months ago
      { date: isoDateOffset(3, 1), description: 'Family Allowance Monthly Transfer', amount: 18000, type: 'income', category: 'Income', account: 'HDFC Savings', notes: 'Monthly allowance' },
      { date: isoDateOffset(3, 3), description: 'Monthly Hostel / PG Rent', amount: 9500, type: 'expense', category: 'Rent', account: 'HDFC Savings', notes: 'Fixed monthly rent' },
      { date: isoDateOffset(3, 5), description: 'JioFiber Broadband Bill', amount: 799, type: 'expense', category: 'Utilities', account: 'HDFC Savings', notes: '' },
      { date: isoDateOffset(3, 7), description: 'DMart Monthly Groceries', amount: 2450, type: 'expense', category: 'Groceries', account: 'HDFC Savings', notes: '' },
      { date: isoDateOffset(3, 9), description: 'Netflix Standard Plan', amount: 649, type: 'expense', category: 'Subscriptions', account: 'ICICI Credit Card', notes: '' },
      { date: isoDateOffset(3, 12), description: 'Swiggy Order - Dinner', amount: 420, type: 'expense', category: 'Food & dining', account: 'HDFC Savings', notes: '' },
      { date: isoDateOffset(3, 15), description: 'Dividend Payout - Equity ETF', amount: 2200, type: 'income', category: 'Income', account: 'Zerodha / Investments', notes: 'Quarterly ETF dividend' },
      { date: isoDateOffset(3, 19), description: 'Uber Auto & Metro Commute', amount: 580, type: 'expense', category: 'Transport', account: 'Cash Wallet', notes: '' },

      // 2 months ago
      { date: isoDateOffset(2, 1), description: 'Family Allowance Monthly Transfer', amount: 18000, type: 'income', category: 'Income', account: 'HDFC Savings', notes: 'Monthly allowance' },
      { date: isoDateOffset(2, 3), description: 'Monthly Hostel / PG Rent', amount: 9500, type: 'expense', category: 'Rent', account: 'HDFC Savings', notes: '' },
      { date: isoDateOffset(2, 5), description: 'JioFiber Broadband Bill', amount: 799, type: 'expense', category: 'Utilities', account: 'HDFC Savings', notes: '' },
      { date: isoDateOffset(2, 8), description: 'BigBasket Weekly Groceries', amount: 2180, type: 'expense', category: 'Groceries', account: 'HDFC Savings', notes: '' },
      { date: isoDateOffset(2, 9), description: 'Netflix Standard Plan', amount: 649, type: 'expense', category: 'Subscriptions', account: 'ICICI Credit Card', notes: '' },
      { date: isoDateOffset(2, 14), description: 'Zomato Lunch Order', amount: 360, type: 'expense', category: 'Food & dining', account: 'HDFC Savings', notes: '' },
      { date: isoDateOffset(2, 18), description: 'Spotify Student Plan', amount: 59, type: 'expense', category: 'Subscriptions', account: 'ICICI Credit Card', notes: '' },
      { date: isoDateOffset(2, 20), description: 'CFA Prep Books & Study Guide', amount: 4800, type: 'expense', category: 'Education', account: 'ICICI Credit Card', notes: 'Exam study materials' },
      { date: isoDateOffset(2, 24), description: 'Transfer to Investment Account', amount: 3000, type: 'transfer', category: 'Transfers', account: 'HDFC Savings', toAccount: 'Zerodha / Investments', notes: 'Monthly SIP top-up' },

      // 1 month ago
      { date: isoDateOffset(1, 1), description: 'Family Allowance Monthly Transfer', amount: 18000, type: 'income', category: 'Income', account: 'HDFC Savings', notes: '' },
      { date: isoDateOffset(1, 3), description: 'Monthly Hostel / PG Rent', amount: 9500, type: 'expense', category: 'Rent', account: 'HDFC Savings', notes: '' },
      { date: isoDateOffset(1, 5), description: 'JioFiber Broadband Bill', amount: 799, type: 'expense', category: 'Utilities', account: 'HDFC Savings', notes: '' },
      { date: isoDateOffset(1, 9), description: 'Netflix Standard Plan', amount: 649, type: 'expense', category: 'Subscriptions', account: 'ICICI Credit Card', notes: '' },
      { date: isoDateOffset(1, 11), description: 'Blinkit Groceries', amount: 1940, type: 'expense', category: 'Groceries', account: 'HDFC Savings', notes: '' },
      { date: isoDateOffset(1, 13), description: 'Swiggy Cafe Coffee', amount: 290, type: 'expense', category: 'Food & dining', account: 'HDFC Savings', notes: '' },
      { date: isoDateOffset(1, 16), description: 'Mutual Fund Returns Payout', amount: 3400, type: 'income', category: 'Income', account: 'Zerodha / Investments', notes: 'Investment return' },
      { date: isoDateOffset(1, 18), description: 'Spotify Student Plan', amount: 59, type: 'expense', category: 'Subscriptions', account: 'ICICI Credit Card', notes: '' },
      { date: isoDateOffset(1, 22), description: 'Swiggy Group Dinner Celebration', amount: 2650, type: 'expense', category: 'Food & dining', account: 'ICICI Credit Card', notes: 'Group dinner' },
      { date: isoDateOffset(1, 25), description: 'Apollo Pharmacy Healthcare', amount: 620, type: 'expense', category: 'Healthcare', account: 'HDFC Savings', notes: '' },

      // Current month
      { date: isoDateOffset(0, 1), description: 'Family Allowance Monthly Transfer', amount: 18000, type: 'income', category: 'Income', account: 'HDFC Savings', notes: 'Monthly allowance' },
      { date: isoDateOffset(0, Math.min(2, curDay)), description: 'Monthly Hostel / PG Rent', amount: 9500, type: 'expense', category: 'Rent', account: 'HDFC Savings', notes: '' },
      { date: isoDateOffset(0, Math.min(3, curDay)), description: 'Swiggy Lunch Bowl', amount: 340, type: 'expense', category: 'Food & dining', account: 'HDFC Savings', notes: '' },
      { date: isoDateOffset(0, Math.min(3, curDay)), description: 'Transfer to Cash Wallet', amount: 1500, type: 'transfer', category: 'Transfers', account: 'HDFC Savings', toAccount: 'Cash Wallet', notes: 'ATM withdrawal' }
    ];

    return rows.map((r, idx) => ({
      id: 'demo_' + (idx + 1),
      date: r.date,
      description: r.description,
      amount: Math.abs(Number(r.amount)),
      type: r.type,
      category: r.category,
      account: r.account,
      toAccount: r.toAccount || '',
      notes: r.notes || '',
      referenceNumber: '',
      isDemo: true
    }));
  }

  function createInitialState(mode) {
    const isDemo = mode === 'demo';
    return {
      initialized: mode !== null,
      hasDemoData: isDemo,
      settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
      accounts: DEFAULT_ACCOUNTS.slice(),
      categories: DEFAULT_CATEGORIES.slice(),
      budgets: JSON.parse(JSON.stringify(DEFAULT_BUDGETS)),
      transactions: isDemo ? buildDemoTransactions() : []
    };
  }

  function loadState() {
    try {
      const raw = globalScope.localStorage ? globalScope.localStorage.getItem(STORAGE_KEY) : null;
      if (!raw) return createInitialState(null);
      const parsed = JSON.parse(raw);
      return {
        initialized: Boolean(parsed.initialized),
        hasDemoData: Boolean(parsed.hasDemoData),
        settings: Object.assign({}, DEFAULT_SETTINGS, parsed.settings || {}),
        accounts: Array.isArray(parsed.accounts) && parsed.accounts.length ? parsed.accounts : DEFAULT_ACCOUNTS.slice(),
        categories: Array.isArray(parsed.categories) && parsed.categories.length ? parsed.categories : DEFAULT_CATEGORIES.slice(),
        budgets: Array.isArray(parsed.budgets) ? parsed.budgets : JSON.parse(JSON.stringify(DEFAULT_BUDGETS)),
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : []
      };
    } catch (err) {
      return createInitialState(null);
    }
  }

  function saveState() {
    try {
      if (globalScope.localStorage) {
        globalScope.localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
      }
    } catch (err) {
      // Ignore storage quota/sandbox errors gracefully
    }
  }

  function formatMoney(amount, currencyCode) {
    const code = currencyCode || (appState && appState.settings.currency) || 'INR';
    const cfg = CURRENCY_CONFIG[code] || CURRENCY_CONFIG.INR;
    const val = Number(amount) || 0;
    try {
      return new Intl.NumberFormat(cfg.locale, {
        style: 'currency',
        currency: code,
        maximumFractionDigits: code === 'JPY' ? 0 : 2
      }).format(val);
    } catch (e) {
      return cfg.symbol + val.toFixed(2);
    }
  }

  function filterTransactionsByPeriod(transactions, period, referenceDate) {
    const now = referenceDate ? new Date(referenceDate) : new Date();
    const list = Array.isArray(transactions) ? transactions : [];
    if (period === 'all_time') return list.slice();

    return list.filter((tx) => {
      const d = new Date(tx.date + 'T00:00:00');
      if (isNaN(d.getTime())) return false;
      if (period === 'this_month') {
        return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
      }
      if (period === 'last_30') {
        const diffDays = (now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24);
        return diffDays >= -1 && diffDays <= 30;
      }
      if (period === 'this_quarter') {
        const curQ = Math.floor(now.getMonth() / 3);
        const txQ = Math.floor(d.getMonth() / 3);
        return d.getFullYear() === now.getFullYear() && txQ === curQ;
      }
      if (period === 'this_year') {
        return d.getFullYear() === now.getFullYear();
      }
      return true;
    });
  }

  function computeMetrics(transactions) {
    let totalIncome = 0;
    let totalExpenses = 0;
    let totalTransfers = 0;
    const byCategory = {};
    const byMonth = {};

    (transactions || []).forEach((tx) => {
      const amt = Math.abs(Number(tx.amount) || 0);
      const monthKey = (tx.date || '').slice(0, 7);
      if (monthKey && !byMonth[monthKey]) {
        byMonth[monthKey] = { income: 0, expense: 0 };
      }

      if (tx.type === 'income') {
        totalIncome += amt;
        if (monthKey) byMonth[monthKey].income += amt;
      } else if (tx.type === 'expense') {
        totalExpenses += amt;
        const cat = tx.category || 'Other';
        byCategory[cat] = (byCategory[cat] || 0) + amt;
        if (monthKey) byMonth[monthKey].expense += amt;
      } else if (tx.type === 'transfer') {
        totalTransfers += amt;
      }
    });

    const netCashFlow = totalIncome - totalExpenses;
    const savingsAmount = netCashFlow;
    const savingsRate = totalIncome > 0 ? (savingsAmount / totalIncome) * 100 : 0;

    return {
      totalIncome,
      totalExpenses,
      totalTransfers,
      netCashFlow,
      savingsAmount,
      savingsRate,
      byCategory,
      byMonth
    };
  }

  function computeBudgetStatus(budgets, transactions, referenceDate) {
    const monthTx = filterTransactionsByPeriod(transactions, 'this_month', referenceDate);
    const spentByCat = {};
    monthTx.forEach((tx) => {
      if (tx.type === 'expense') {
        const cat = tx.category || 'Other';
        spentByCat[cat] = (spentByCat[cat] || 0) + Math.abs(Number(tx.amount) || 0);
      }
    });

    return (budgets || []).map((b) => {
      const limit = Math.max(0, Number(b.limit) || 0);
      const spent = spentByCat[b.category] || 0;
      const remaining = limit - spent;
      const pct = limit > 0 ? (spent / limit) * 100 : 0;
      let status = 'on_track';
      if (limit > 0 && spent > limit) status = 'over';
      else if (limit > 0 && pct >= 80) status = 'near';
      return {
        category: b.category,
        limit,
        spent,
        remaining,
        pct,
        status,
        isExample: Boolean(b.isExample)
      };
    });
  }

  function autoCategorize(description, type) {
    if (type === 'transfer') return 'Transfers';
    const text = String(description || '');
    for (let i = 0; i < MERCHANT_RULES.length; i++) {
      if (MERCHANT_RULES[i].pattern.test(text)) {
        if (type === 'income' && MERCHANT_RULES[i].category !== 'Income') continue;
        return MERCHANT_RULES[i].category;
      }
    }
    return type === 'income' ? 'Income' : 'Other';
  }

  function parseFlexibleDate(raw) {
    if (!raw) return null;
    const s = String(raw).trim();
    // YYYY-MM-DD or YYYY/MM/DD
    let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (m) {
      const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        const dt = new Date(y, mo - 1, d);
        if (dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d) {
          return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        }
      }
      return null;
    }
    // DD/MM/YYYY or DD-MM-YYYY
    m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (m) {
      const a = Number(m[1]), b = Number(m[2]), y = Number(m[3]);
      // Prefer DD/MM/YYYY for India/default; fallback to MM/DD/YYYY if b > 12
      let d = a, mo = b;
      if (mo > 12 && a <= 12) {
        mo = a;
        d = b;
      }
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        const dt = new Date(y, mo - 1, d);
        if (dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d) {
          return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        }
      }
      return null;
    }
    // Fallback JS Date.parse for "12 Nov 2026" etc.
    const parsed = Date.parse(s);
    if (!isNaN(parsed)) {
      const dt = new Date(parsed);
      return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    }
    return null;
  }

  function parseNumericAmount(raw) {
    if (raw === null || raw === undefined) return NaN;
    const cleaned = String(raw).replace(/[₹$£€,\s]/g, '').trim();
    if (!cleaned) return NaN;
    const val = Number(cleaned);
    return Number.isFinite(val) ? val : NaN;
  }

  function suggestColumnMapping(headers) {
    const map = {
      date: '',
      description: '',
      debit: '',
      credit: '',
      amount: '',
      balance: '',
      reference: '',
      account: ''
    };
    (headers || []).forEach((h) => {
      const low = String(h).toLowerCase().trim();
      if (!map.date && /date|txn.?dt|value.?dt/.test(low)) map.date = h;
      else if (!map.description && /desc|narration|particular|merchant|memo|remark/.test(low)) map.description = h;
      else if (!map.debit && /debit|withdraw|dr\b/.test(low)) map.debit = h;
      else if (!map.credit && /credit|deposit|cr\b/.test(low)) map.credit = h;
      else if (!map.amount && /\bamount\b|\bamt\b/.test(low)) map.amount = h;
      else if (!map.balance && /balance|bal\b/.test(low)) map.balance = h;
      else if (!map.reference && /ref|utr|cheque|txn.?id/.test(low)) map.reference = h;
      else if (!map.account && /account|acct/.test(low)) map.account = h;
    });
    return map;
  }

  function normalizeDesc(str) {
    return String(str || '').toLowerCase().replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function processCsvRows(rows, mapping, existingTransactions, defaultAccount) {
    const valid = [];
    const skipped = [];
    const seenKeys = new Set();

    (existingTransactions || []).forEach((tx) => {
      seenKeys.add(`${tx.date}|${Math.abs(Number(tx.amount)).toFixed(2)}|${normalizeDesc(tx.description)}`);
      if (tx.referenceNumber) seenKeys.add(`ref:${String(tx.referenceNumber).trim().toLowerCase()}`);
    });

    (rows || []).forEach((row, index) => {
      const rowNum = index + 2;
      const rawDate = mapping.date ? row[mapping.date] : '';
      const rawDesc = mapping.description ? row[mapping.description] : '';
      const date = parseFlexibleDate(rawDate);
      const description = String(rawDesc || '').trim();

      if (!date) {
        skipped.push({ rowNum, raw: row, reason: `Invalid or missing date ("${rawDate || ''}")` });
        return;
      }
      if (!description) {
        skipped.push({ rowNum, raw: row, reason: 'Missing description' });
        return;
      }

      let amount = NaN;
      let type = 'expense';

      const debitVal = mapping.debit ? parseNumericAmount(row[mapping.debit]) : NaN;
      const creditVal = mapping.credit ? parseNumericAmount(row[mapping.credit]) : NaN;
      const singleAmt = mapping.amount ? parseNumericAmount(row[mapping.amount]) : NaN;

      if (!isNaN(debitVal) && debitVal > 0 && (isNaN(creditVal) || creditVal === 0)) {
        amount = debitVal;
        type = 'expense';
      } else if (!isNaN(creditVal) && creditVal > 0 && (isNaN(debitVal) || debitVal === 0)) {
        amount = creditVal;
        type = 'income';
      } else if (!isNaN(singleAmt) && singleAmt !== 0) {
        type = singleAmt < 0 ? 'expense' : (/allowance|salary|credit|dividend|refund|deposit|stipend|return/i.test(description) ? 'income' : 'expense');
        amount = Math.abs(singleAmt);
      }

      if (isNaN(amount) || amount <= 0) {
        skipped.push({ rowNum, raw: row, reason: 'Missing or zero/invalid amount' });
        return;
      }

      if (/self transfer|transfer to/i.test(description)) {
        type = 'transfer';
      }

      const ref = mapping.reference ? String(row[mapping.reference] || '').trim() : '';
      const acct = mapping.account && row[mapping.account] ? String(row[mapping.account]).trim() : (defaultAccount || 'HDFC Savings');
      const key = `${date}|${amount.toFixed(2)}|${normalizeDesc(description)}`;
      const refKey = ref ? `ref:${ref.toLowerCase()}` : '';
      const isDuplicate = seenKeys.has(key) || (refKey && seenKeys.has(refKey));

      seenKeys.add(key);
      if (refKey) seenKeys.add(refKey);

      valid.push({
        id: uid('csv'),
        date,
        description,
        amount,
        type,
        category: autoCategorize(description, type),
        account: acct,
        toAccount: '',
        notes: ref ? `Ref: ${ref}` : '',
        referenceNumber: ref,
        balance: mapping.balance ? row[mapping.balance] : '',
        isDuplicate,
        selected: !isDuplicate,
        isDemo: false
      });
    });

    return { valid, skipped };
  }

  function detectRecurringPayments(transactions) {
    const expenses = (transactions || []).filter((t) => t.type === 'expense');
    const groups = {};

    expenses.forEach((tx) => {
      const norm = normalizeDesc(tx.description)
        .replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|20\d{2}|order|bill|plan)\b/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      const key = norm || normalizeDesc(tx.description);
      if (!groups[key]) groups[key] = [];
      groups[key].push(tx);
    });

    const results = [];
    Object.keys(groups).forEach((key) => {
      const list = groups[key].slice().sort((a, b) => a.date.localeCompare(b.date));
      if (list.length < 2) return;

      const amounts = list.map((t) => Math.abs(Number(t.amount)));
      const avgAmt = amounts.reduce((s, v) => s + v, 0) / amounts.length;
      const maxDev = Math.max(...amounts.map((v) => Math.abs(v - avgAmt) / (avgAmt || 1)));
      if (maxDev > 0.25) return;

      const intervals = [];
      for (let i = 1; i < list.length; i++) {
        const diff = (new Date(list[i].date) - new Date(list[i - 1].date)) / (1000 * 60 * 60 * 24);
        intervals.push(diff);
      }
      const avgInterval = intervals.reduce((s, v) => s + v, 0) / intervals.length;
      const isMonthlyLike = avgInterval >= 24 && avgInterval <= 36;
      const isWeeklyLike = avgInterval >= 5 && avgInterval <= 9;
      if (!isMonthlyLike && !isWeeklyLike && list.length < 3) return;

      const confidence = list.length >= 3 && (isMonthlyLike || isWeeklyLike) ? 'Likely Recurring' : 'Possible Recurring';
      results.push({
        merchant: list[list.length - 1].description,
        category: list[list.length - 1].category,
        count: list.length,
        avgAmount: avgAmt,
        cadence: isWeeklyLike ? 'Weekly (~7d)' : isMonthlyLike ? 'Monthly (~30d)' : `Every ~${Math.round(avgInterval)}d`,
        lastDate: list[list.length - 1].date,
        confidence
      });
    });

    return results.sort((a, b) => (a.confidence === b.confidence ? b.avgAmount - a.avgAmount : a.confidence === 'Likely Recurring' ? -1 : 1));
  }

  function detectUnusualSpending(transactions) {
    const expenses = (transactions || []).filter((t) => t.type === 'expense');
    const byCat = {};
    expenses.forEach((tx) => {
      const cat = tx.category || 'Other';
      if (!byCat[cat]) byCat[cat] = [];
      byCat[cat].push(tx);
    });

    const flags = [];
    Object.keys(byCat).forEach((cat) => {
      const list = byCat[cat];
      if (list.length < 3) return;
      const amounts = list.map((t) => Math.abs(Number(t.amount)));
      const mean = amounts.reduce((s, v) => s + v, 0) / amounts.length;
      const variance = amounts.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / (amounts.length - 1);
      const std = Math.sqrt(variance);

      list.forEach((tx) => {
        const amt = Math.abs(Number(tx.amount));
        const ratio = mean > 0 ? amt / mean : 1;
        const threshold = std > 0 ? Math.max(mean * 1.75, mean + 1.3 * std) : mean * 1.8;
        if (amt > threshold && ratio >= 1.75) {
          flags.push({
            transaction: tx,
            category: cat,
            amount: amt,
            categoryAverage: mean,
            ratio,
            reason: `${ratio.toFixed(1)}× higher than your ${cat} historical average (${formatMoney(mean)})`
          });
        }
      });
    });

    return flags.sort((a, b) => b.ratio - a.ratio);
  }

  function answerLocalQuestion(question, state) {
    const q = String(question || '').toLowerCase();
    const cur = state.settings.currency;
    const allTx = state.transactions || [];
    const monthTx = filterTransactionsByPeriod(allTx, 'this_month');
    const monthMetrics = computeMetrics(monthTx);
    const allMetrics = computeMetrics(allTx);
    const budgets = computeBudgetStatus(state.budgets, allTx);
    const recurring = detectRecurringPayments(allTx);

    if (!allTx.length) {
      return 'Your workspace currently has no transactions. Add a transaction, import a CSV statement, or load fictional demo data in Settings to generate real calculations.';
    }

    const sortedCatsMonth = Object.entries(monthMetrics.byCategory).sort((a, b) => b[1] - a[1]);
    const sortedCatsAll = Object.entries(allMetrics.byCategory).sort((a, b) => b[1] - a[1]);

    if (/save|savings|saved/.test(q)) {
      return `Actual figures for this month: Income is ${formatMoney(monthMetrics.totalIncome, cur)}, Expenses are ${formatMoney(monthMetrics.totalExpenses, cur)}, leaving Net Savings of ${formatMoney(monthMetrics.savingsAmount, cur)} (Savings Rate: ${monthMetrics.savingsRate.toFixed(1)}%, excluding transfers). Across all recorded history, your cumulative savings rate is ${allMetrics.savingsRate.toFixed(1)}%.`;
    }

    if (/where|most of my money|largest|top|biggest/.test(q)) {
      const target = sortedCatsMonth.length ? sortedCatsMonth : sortedCatsAll;
      const scopeLabel = sortedCatsMonth.length ? 'this month' : 'across all recorded history';
      const top3 = target.slice(0, 3).map(([c, v], i) => `${i + 1}. ${c}: ${formatMoney(v, cur)}`).join('\n');
      return `Your largest expenditure categories ${scopeLabel}:\n${top3}`;
    }

    if (/exceed|budget|limit|improve/.test(q)) {
      const over = budgets.filter((b) => b.status === 'over');
      const near = budgets.filter((b) => b.status === 'near');
      if (!budgets.length) return 'No monthly budgets are configured yet. Create category limits in the Budgets tab to track overspending.';
      let msg = '';
      if (over.length) {
        msg += `Categories exceeding budget this month: ${over.map((b) => `${b.category} (${formatMoney(b.spent, cur)} / ${formatMoney(b.limit, cur)})`).join(', ')}. `;
      } else {
        msg += 'No categories are currently over their monthly budget limits. ';
      }
      if (near.length) {
        msg += `Approaching limit (>=80%): ${near.map((b) => `${b.category} (${b.pct.toFixed(0)}%)`).join(', ')}. `;
      }
      if (sortedCatsAll.length) {
        msg += `Tip: Your highest overall spend category is ${sortedCatsAll[0][0]} (${formatMoney(sortedCatsAll[0][1], cur)}); trimming 10% there would save ~${formatMoney(sortedCatsAll[0][1] * 0.1, cur)}.`;
      }
      return msg.trim();
    }

    if (/recurring|subscription|repeat|bill/.test(q)) {
      if (!recurring.length) return 'No recurring payment patterns were detected yet (at least 2 consistent historical transactions per merchant are needed).';
      const lines = recurring.slice(0, 5).map((r) => `- ${r.merchant} (${r.confidence}): ~${formatMoney(r.avgAmount, cur)} · ${r.cadence}`);
      return `Heuristic recurring payment patterns detected:\n${lines.join('\n')}\n(Note: These are pattern-based observations, not confirmed subscriptions.)`;
    }

    if (/increase|compare|previous|trend/.test(q)) {
      const months = Object.keys(allMetrics.byMonth).sort();
      if (months.length < 2) return `Only ${months.length} month of data is available so far, so month-over-month comparison is not yet possible.`;
      const prev = months[months.length - 2];
      const curr = months[months.length - 1];
      const prevExp = allMetrics.byMonth[prev].expense;
      const currExp = allMetrics.byMonth[curr].expense;
      const diff = currExp - prevExp;
      const pct = prevExp > 0 ? (diff / prevExp) * 100 : 0;
      return `Month-over-month comparison (${prev} vs ${curr}): Expenses changed from ${formatMoney(prevExp, cur)} to ${formatMoney(currExp, cur)} (${diff >= 0 ? '+' : ''}${formatMoney(diff, cur)}, ${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%).`;
    }

    return `Summary across ${allTx.length} transactions (all time): Income ${formatMoney(allMetrics.totalIncome, cur)}, Expenses ${formatMoney(allMetrics.totalExpenses, cur)}, Net Cash Flow ${formatMoney(allMetrics.netCashFlow, cur)} (Savings Rate: ${allMetrics.savingsRate.toFixed(1)}%). Top expense category: ${sortedCatsAll[0] ? `${sortedCatsAll[0][0]} (${formatMoney(sortedCatsAll[0][1], cur)})` : 'N/A'}.`;
  }

  /* ========================================================================
     Browser UI Layer (Skipped cleanly when imported in Node.js tests)
     ======================================================================== */
  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) {
      module.exports = {
        computeMetrics,
        filterTransactionsByPeriod,
        computeBudgetStatus,
        autoCategorize,
        parseFlexibleDate,
        parseNumericAmount,
        suggestColumnMapping,
        processCsvRows,
        detectRecurringPayments,
        detectUnusualSpending,
        answerLocalQuestion,
        createInitialState
      };
    }
    return;
  }

  // Browser-only helpers
  function $(id) {
    return document.getElementById(id);
  }

  function showToast(msg) {
    const container = $('toastContainer');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme || 'sand');
  }

  function switchView(viewId) {
    document.querySelectorAll('.view-section').forEach((s) => s.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach((n) => n.classList.remove('active'));
    const target = $('view-' + viewId);
    if (target) target.classList.add('active');
    const navBtn = document.querySelector(`.nav-item[data-view="${viewId}"]`);
    if (navBtn) navBtn.classList.add('active');

    const titles = {
      overview: 'Overview',
      transactions: 'Transactions',
      import: 'CSV Statement Import',
      analytics: 'Financial Analytics',
      budgets: 'Budget Management',
      insights: 'Spending Insights',
      analyst: 'AI Financial Analyst',
      settings: 'Settings & Data'
    };
    $('pageTitle').textContent = titles[viewId] || 'Overview';

    // Close mobile drawer
    $('sidebar').classList.remove('open');
    $('sidebarOverlay').classList.remove('open');

    renderAll();
  }

  function populateSelectOptions() {
    const catOpts = appState.categories.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    const acctOpts = appState.accounts.map((a) => `<option value="${escapeHtml(a)}">${escapeHtml(a)}</option>`).join('');

    if ($('txCategory')) $('txCategory').innerHTML = catOpts;
    if ($('txAccount')) $('txAccount').innerHTML = acctOpts;
    if ($('txToAccount')) $('txToAccount').innerHTML = acctOpts;
    if ($('csvDefaultAccount')) $('csvDefaultAccount').innerHTML = acctOpts;
    if ($('budgetCategoryInput')) {
      $('budgetCategoryInput').innerHTML = appState.categories
        .filter((c) => c !== 'Income' && c !== 'Transfers')
        .map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`)
        .join('');
    }
    if ($('filterCategory')) {
      $('filterCategory').innerHTML = `<option value="all">All Categories</option>` + catOpts;
    }
    if ($('filterAccount')) {
      $('filterAccount').innerHTML = `<option value="all">All Accounts</option>` + acctOpts;
    }
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getSelectedOverviewPeriod() {
    const active = document.querySelector('#overviewPeriodPills .pill-btn.active');
    return active ? active.dataset.period : 'this_month';
  }

  function destroyChart(key) {
    if (charts[key]) {
      charts[key].destroy();
      delete charts[key];
    }
  }

  function getChartColors() {
    return ['#9a6b3b', '#2f6f4e', '#1d5f9e', '#6747a8', '#c04040', '#b7791f', '#0f766e', '#7c3aed', '#475569', '#db2777'];
  }

  function renderOverview() {
    const period = getSelectedOverviewPeriod();
    const filtered = filterTransactionsByPeriod(appState.transactions, period);
    const m = computeMetrics(filtered);
    const cur = appState.settings.currency;

    $('kpiNetCashFlow').textContent = formatMoney(m.netCashFlow, cur);
    $('kpiNetCashFlow').style.color = m.netCashFlow >= 0 ? 'var(--income)' : 'var(--expense)';
    $('kpiIncome').textContent = formatMoney(m.totalIncome, cur);
    $('kpiExpenses').textContent = formatMoney(m.totalExpenses, cur);
    $('kpiSavingsRate').textContent = `${m.savingsRate.toFixed(1)}%`;
    $('kpiSavingsSub').textContent = m.totalIncome > 0
      ? `${formatMoney(m.savingsAmount, cur)} saved · Transfers excluded`
      : 'Add income to compute savings rate';

    // Useful spending observation
    const topCats = Object.entries(m.byCategory).sort((a, b) => b[1] - a[1]);
    if (!filtered.length) {
      $('overviewObservation').textContent = 'No transactions recorded for this period yet. Add an entry, import a CSV, or switch the period filter.';
    } else if (topCats.length) {
      const [topCat, topVal] = topCats[0];
      const share = m.totalExpenses > 0 ? ((topVal / m.totalExpenses) * 100).toFixed(0) : 0;
      $('overviewObservation').textContent = `${topCat} accounts for ${share}% of your expenses (${formatMoney(topVal, cur)}) in this period. Transfers (${formatMoney(m.totalTransfers, cur)}) are excluded from income and expense totals.`;
    } else {
      $('overviewObservation').textContent = `You recorded ${formatMoney(m.totalIncome, cur)} in income with zero expenses in this period.`;
    }

    // Monthly Income vs Expense Chart
    const months = Object.keys(m.byMonth).sort();
    destroyChart('overviewMonthly');
    if (typeof Chart !== 'undefined' && $('chartOverviewMonthly')) {
      charts.overviewMonthly = new Chart($('chartOverviewMonthly'), {
        type: 'bar',
        data: {
          labels: months.length ? months : ['No Data'],
          datasets: [
            { label: 'Income', data: months.length ? months.map((k) => m.byMonth[k].income) : [0], backgroundColor: '#1f7a52', borderRadius: 6 },
            { label: 'Expenses', data: months.length ? months.map((k) => m.byMonth[k].expense) : [0], backgroundColor: '#b8423a', borderRadius: 6 }
          ]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
      });
    }

    // Expense Breakdown Doughnut
    destroyChart('overviewCategory');
    if (typeof Chart !== 'undefined' && $('chartOverviewCategory')) {
      const labels = topCats.length ? topCats.map(([c]) => c) : ['No Expenses'];
      const vals = topCats.length ? topCats.map(([, v]) => v) : [1];
      charts.overviewCategory = new Chart($('chartOverviewCategory'), {
        type: 'doughnut',
        data: {
          labels,
          datasets: [{ data: vals, backgroundColor: topCats.length ? getChartColors() : ['#d4d4d4'], borderWidth: 0 }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right' } } }
      });
    }

    // Recent transactions
    const recent = filtered.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
    $('overviewRecentBody').innerHTML = recent.length
      ? recent.map((tx) => `
        <tr>
          <td>${escapeHtml(tx.date)}</td>
          <td>${escapeHtml(tx.description)} ${tx.isDemo ? '<span class="badge badge-warning">FICTIONAL DEMO</span>' : ''}</td>
          <td><span class="badge badge-neutral">${escapeHtml(tx.category)}</span></td>
          <td class="text-right num" style="font-weight:600;color:${tx.type === 'income' ? 'var(--income)' : tx.type === 'transfer' ? 'var(--transfer)' : 'var(--expense)'}">
            ${tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}${formatMoney(tx.amount, cur)}
          </td>
        </tr>`).join('')
      : '<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:18px;">No transactions in this period.</td></tr>';

    // Budget progress snapshot
    const bStatus = computeBudgetStatus(appState.budgets, appState.transactions);
    $('overviewBudgetList').innerHTML = bStatus.length
      ? bStatus.slice(0, 5).map((b) => `
        <div style="margin-bottom:12px;">
          <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:600;">
            <span>${escapeHtml(b.category)} ${b.isExample ? '<span class="badge badge-neutral">Example</span>' : ''}</span>
            <span class="num">${formatMoney(b.spent, cur)} / ${formatMoney(b.limit, cur)}</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill ${b.status === 'over' ? 'over' : b.status === 'near' ? 'warn' : ''}" style="width:${Math.min(b.pct, 100)}%"></div>
          </div>
        </div>`).join('')
      : '<p style="color:var(--text-muted);font-size:13px;">No budgets configured yet.</p>';
  }

  function renderTransactions() {
    const search = ($('txSearch').value || '').toLowerCase();
    const catFilter = $('filterCategory').value;
    const typeFilter = $('filterType').value;
    const acctFilter = $('filterAccount').value;
    const cur = appState.settings.currency;

    const list = appState.transactions
      .filter((tx) => {
        if (catFilter !== 'all' && tx.category !== catFilter) return false;
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (acctFilter !== 'all' && tx.account !== acctFilter && tx.toAccount !== acctFilter) return false;
        if (search) {
          const hay = `${tx.description} ${tx.notes} ${tx.category} ${tx.account} ${tx.referenceNumber || ''}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));

    $('txCountLabel').textContent = `${list.length} transaction${list.length === 1 ? '' : 's'} shown`;

    const catOptionsHtml = (selected) =>
      appState.categories.map((c) => `<option value="${escapeHtml(c)}" ${c === selected ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('');

    $('txTableBody').innerHTML = list.length
      ? list.map((tx) => `
        <tr>
          <td>${escapeHtml(tx.date)}</td>
          <td>
            <div style="font-weight:600;">${escapeHtml(tx.description)} ${tx.isDemo ? '<span class="badge badge-warning">DEMO</span>' : ''}</div>
            ${tx.notes ? `<div style="font-size:11.5px;color:var(--text-muted);">${escapeHtml(tx.notes)}</div>` : ''}
          </td>
          <td><span class="badge badge-${tx.type}">${tx.type}</span></td>
          <td>
            <select class="select reclassify-select" data-id="${escapeHtml(tx.id)}" style="padding:4px 8px;font-size:12px;min-width:130px;">
              ${catOptionsHtml(tx.category)}
            </select>
          </td>
          <td>${escapeHtml(tx.account)}${tx.type === 'transfer' && tx.toAccount ? ` → ${escapeHtml(tx.toAccount)}` : ''}</td>
          <td class="text-right num" style="font-weight:700;color:${tx.type === 'income' ? 'var(--income)' : tx.type === 'transfer' ? 'var(--transfer)' : 'var(--expense)'}">
            ${tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}${formatMoney(tx.amount, cur)}
          </td>
          <td class="text-right">
            <button class="btn btn-danger btn-sm delete-tx-btn" data-id="${escapeHtml(tx.id)}">Delete</button>
          </td>
        </tr>`).join('')
      : '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:24px;">No matching transactions found.</td></tr>';
  }

  function renderAnalytics() {
    const period = $('analyticsPeriodSelect').value || 'all_time';
    const filtered = filterTransactionsByPeriod(appState.transactions, period);
    const m = computeMetrics(filtered);
    const cur = appState.settings.currency;

    $('anIncome').textContent = formatMoney(m.totalIncome, cur);
    $('anExpenses').textContent = formatMoney(m.totalExpenses, cur);
    $('anNetCashFlow').textContent = formatMoney(m.netCashFlow, cur);
    $('anSavings').textContent = formatMoney(m.savingsAmount, cur);
    $('anSavingsRate').textContent = `${m.savingsRate.toFixed(1)}%`;

    if (typeof Chart === 'undefined') return;
    const months = Object.keys(m.byMonth).sort();
    const topCats = Object.entries(m.byCategory).sort((a, b) => b[1] - a[1]);

    // 1. Expense distribution
    destroyChart('anDist');
    charts.anDist = new Chart($('chartAnDist'), {
      type: 'pie',
      data: {
        labels: topCats.length ? topCats.map(([c]) => c) : ['No Data'],
        datasets: [{ data: topCats.length ? topCats.map(([, v]) => v) : [1], backgroundColor: topCats.length ? getChartColors() : ['#ccc'] }]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right' } } }
    });

    // 2. Monthly Income vs Expense
    destroyChart('anMonthly');
    charts.anMonthly = new Chart($('chartAnMonthly'), {
      type: 'bar',
      data: {
        labels: months.length ? months : ['No Data'],
        datasets: [
          { label: 'Income', data: months.length ? months.map((k) => m.byMonth[k].income) : [0], backgroundColor: '#1f7a52' },
          { label: 'Expenditure', data: months.length ? months.map((k) => m.byMonth[k].expense) : [0], backgroundColor: '#b8423a' }
        ]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
    });

    // 3. Category-wise spending trends (top 4 categories over months)
    const top4Cats = topCats.slice(0, 4).map(([c]) => c);
    const palette = getChartColors();
    destroyChart('anCatTrend');
    charts.anCatTrend = new Chart($('chartAnCatTrend'), {
      type: 'line',
      data: {
        labels: months.length ? months : ['No Data'],
        datasets: top4Cats.map((cat, idx) => ({
          label: cat,
          data: months.map((mo) =>
            filtered
              .filter((t) => t.type === 'expense' && t.category === cat && t.date.startsWith(mo))
              .reduce((s, t) => s + Number(t.amount), 0)
          ),
          borderColor: palette[idx % palette.length],
          tension: 0.25,
          fill: false
        }))
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
    });

    // 4. Changes in spending over time
    destroyChart('anSpendOverTime');
    charts.anSpendOverTime = new Chart($('chartAnSpendOverTime'), {
      type: 'line',
      data: {
        labels: months.length ? months : ['No Data'],
        datasets: [{
          label: 'Total Monthly Expenses',
          data: months.length ? months.map((k) => m.byMonth[k].expense) : [0],
          borderColor: '#9a6b3b',
          backgroundColor: 'rgba(154,107,59,0.15)',
          fill: true,
          tension: 0.3
        }]
      },
      options: { responsive: true, maintainAspectRatio: false }
    });

    // 5. Largest spending categories
    destroyChart('anLargest');
    charts.anLargest = new Chart($('chartAnLargest'), {
      type: 'bar',
      data: {
        labels: topCats.length ? topCats.slice(0, 8).map(([c]) => c) : ['No Data'],
        datasets: [{
          label: 'Amount Spent',
          data: topCats.length ? topCats.slice(0, 8).map(([, v]) => v) : [0],
          backgroundColor: '#1d5f9e',
          borderRadius: 6
        }]
      },
      options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
    });
  }

  function renderBudgets() {
    const cur = appState.settings.currency;
    const rows = computeBudgetStatus(appState.budgets, appState.transactions);
    $('budgetsGrid').innerHTML = rows.length
      ? rows.map((b) => `
        <div class="card">
          <div class="card-header" style="margin-bottom:8px;">
            <div>
              <div class="card-title">${escapeHtml(b.category)}</div>
              <div class="card-subtitle">${b.isExample ? 'Example Limit (editable)' : 'Custom Limit'}</div>
            </div>
            <span class="badge ${b.status === 'over' ? 'badge-expense' : b.status === 'near' ? 'badge-warning' : 'badge-income'}">
              ${b.status === 'over' ? 'Over Budget' : b.status === 'near' ? 'Near Limit' : 'On Track'}
            </span>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:13px;">
            <span>Spent: <strong class="num">${formatMoney(b.spent, cur)}</strong></span>
            <span>Limit: <strong class="num">${formatMoney(b.limit, cur)}</strong></span>
          </div>
          <div class="progress-track">
            <div class="progress-fill ${b.status === 'over' ? 'over' : b.status === 'near' ? 'warn' : ''}" style="width:${Math.min(b.pct, 100)}%"></div>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--text-secondary);margin-top:6px;">
            <span class="num">${b.remaining >= 0 ? `Remaining: ${formatMoney(b.remaining, cur)}` : `Exceeded by ${formatMoney(Math.abs(b.remaining), cur)}`} (${b.pct.toFixed(0)}%)</span>
            <button class="btn btn-danger btn-sm remove-budget-btn" data-cat="${escapeHtml(b.category)}">Remove</button>
          </div>
        </div>`).join('')
      : '<div class="card"><p style="color:var(--text-muted);">No budgets configured yet. Add one above.</p></div>';
  }

  function renderInsights() {
    const cur = appState.settings.currency;
    const allTx = appState.transactions;
    const monthMetrics = computeMetrics(filterTransactionsByPeriod(allTx, 'this_month'));
    const allMetrics = computeMetrics(allTx);

    // Category trends table
    const cats = Object.keys(allMetrics.byCategory).sort((a, b) => allMetrics.byCategory[b] - allMetrics.byCategory[a]);
    $('insightsTrendBody').innerHTML = cats.length
      ? cats.map((cat) => {
        const total = allMetrics.byCategory[cat] || 0;
        const thisMonth = monthMetrics.byCategory[cat] || 0;
        const share = allMetrics.totalExpenses > 0 ? (total / allMetrics.totalExpenses) * 100 : 0;
        return `
          <tr>
            <td><strong>${escapeHtml(cat)}</strong></td>
            <td class="text-right num">${formatMoney(thisMonth, cur)}</td>
            <td class="text-right num">${formatMoney(total, cur)}</td>
            <td class="text-right num">${share.toFixed(1)}%</td>
          </tr>`;
      }).join('')
      : '<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:16px;">No expense data available yet.</td></tr>';

    // Recurring payments
    const recurring = detectRecurringPayments(allTx);
    $('insightsRecurringList').innerHTML = recurring.length
      ? recurring.map((r) => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--border-color);">
          <div>
            <div style="font-weight:600;font-size:13.5px;">${escapeHtml(r.merchant)}</div>
            <div style="font-size:12px;color:var(--text-muted);">${escapeHtml(r.category)} · ${escapeHtml(r.cadence)} · ${r.count} occurrences (last: ${escapeHtml(r.lastDate)})</div>
          </div>
          <div style="text-align:right;">
            <div class="num" style="font-weight:700;">${formatMoney(r.avgAmount, cur)}</div>
            <span class="badge ${r.confidence === 'Likely Recurring' ? 'badge-transfer' : 'badge-neutral'}">${escapeHtml(r.confidence)}</span>
          </div>
        </div>`).join('')
      : '<p style="color:var(--text-muted);font-size:13px;">No recurring patterns detected yet. At least 2 consistent historical entries are required.</p>';

    // Unusual spending
    const unusual = detectUnusualSpending(allTx);
    $('insightsUnusualList').innerHTML = unusual.length
      ? unusual.map((u) => `
        <div style="padding:10px 12px;border-radius:8px;background:var(--warning-soft);margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;font-weight:700;font-size:13.5px;">
            <span>${escapeHtml(u.transaction.description)} (${escapeHtml(u.transaction.date)})</span>
            <span class="num">${formatMoney(u.amount, cur)}</span>
          </div>
          <div style="font-size:12px;margin-top:4px;">Category: <strong>${escapeHtml(u.category)}</strong> · ${escapeHtml(u.reason)}</div>
        </div>`).join('')
      : '<p style="color:var(--text-muted);font-size:13px;">No unusual statistical spending spikes flagged in your current history.</p>';
  }

  function renderSettings() {
    $('settingAppName').value = appState.settings.appName;
    $('settingCountry').value = appState.settings.country;
    $('settingCurrency').value = appState.settings.currency;
    $('settingTheme').value = appState.settings.theme;
    $('settingMultiAccount').checked = Boolean(appState.settings.multiAccount);

    $('settingsAccountsList').innerHTML = appState.accounts
      .map((a) => `<span class="badge badge-neutral" style="gap:6px;padding:5px 10px;">${escapeHtml(a)} <button class="remove-acct-btn" data-acct="${escapeHtml(a)}" style="border:none;background:none;cursor:pointer;color:var(--expense);font-weight:700;">×</button></span>`)
      .join(' ');

    $('settingsCategoriesList').innerHTML = appState.categories
      .map((c) => `<span class="badge badge-neutral" style="gap:6px;padding:5px 10px;">${escapeHtml(c)} ${DEFAULT_CATEGORIES.includes(c) ? '' : `<button class="remove-cat-btn" data-cat="${escapeHtml(c)}" style="border:none;background:none;cursor:pointer;color:var(--expense);font-weight:700;">×</button>`}</span>`)
      .join(' ');
  }

  function renderAll() {
    applyTheme(appState.settings.theme);
    $('brandTitle').textContent = appState.settings.appName || 'Pocket Flow';
    $('brandSubtitle').textContent = `${appState.settings.country} · ${appState.settings.currency}`;
    $('demoBadge').style.display = appState.hasDemoData ? 'block' : 'none';
    $('txToAccountWrap').style.display = $('txType').value === 'transfer' ? 'block' : 'none';
    $('txAccountWrap').style.display = appState.settings.multiAccount ? 'block' : 'none';

    populateSelectOptions();
    renderOverview();
    renderTransactions();
    renderAnalytics();
    renderBudgets();
    renderInsights();
    renderSettings();
  }

  // CSV Import Wizard handlers
  function handleCsvText(csvText) {
    if (typeof Papa === 'undefined') {
      showToast('CSV parser library not loaded.');
      return;
    }
    const parsed = Papa.parse(csvText, { header: true, skipEmptyLines: true });
    if (!parsed.meta || !parsed.meta.fields || !parsed.meta.fields.length) {
      showToast('Could not detect CSV column headers.');
      return;
    }
    const headers = parsed.meta.fields;
    const suggested = suggestColumnMapping(headers);
    pendingCsvImport = { headers, rows: parsed.data, mapping: suggested, preview: null };

    const colOpts = `<option value="">-- Ignore --</option>` + headers.map((h) => `<option value="${escapeHtml(h)}">${escapeHtml(h)}</option>`).join('');
    ['mapDate', 'mapDesc', 'mapDebit', 'mapCredit', 'mapAmount', 'mapBalance', 'mapRef', 'mapAccount'].forEach((id) => {
      $(id).innerHTML = colOpts;
    });
    $('mapDate').value = suggested.date;
    $('mapDesc').value = suggested.description;
    $('mapDebit').value = suggested.debit;
    $('mapCredit').value = suggested.credit;
    $('mapAmount').value = suggested.amount;
    $('mapBalance').value = suggested.balance;
    $('mapRef').value = suggested.reference;
    $('mapAccount').value = suggested.account;

    $('csvMappingPanel').style.display = 'block';
    runCsvPreview();
  }

  function runCsvPreview() {
    if (!pendingCsvImport) return;
    const mapping = {
      date: $('mapDate').value,
      description: $('mapDesc').value,
      debit: $('mapDebit').value,
      credit: $('mapCredit').value,
      amount: $('mapAmount').value,
      balance: $('mapBalance').value,
      reference: $('mapRef').value,
      account: $('mapAccount').value
    };
    const res = processCsvRows(pendingCsvImport.rows, mapping, appState.transactions, $('csvDefaultAccount').value);
    pendingCsvImport.preview = res;

    $('csvStatsSummary').textContent = `${res.valid.length} valid rows (${res.valid.filter((r) => r.isDuplicate).length} potential duplicates) · ${res.skipped.length} skipped`;
    const cur = appState.settings.currency;

    $('csvPreviewBody').innerHTML = res.valid.length
      ? res.valid.map((r, idx) => `
        <tr style="${r.isDuplicate ? 'background:var(--warning-soft);' : ''}">
          <td><input type="checkbox" class="csv-row-check" data-idx="${idx}" ${r.selected ? 'checked' : ''}></td>
          <td>${escapeHtml(r.date)}</td>
          <td>${escapeHtml(r.description)} ${r.isDuplicate ? '<span class="badge badge-warning">Potential Duplicate</span>' : ''}</td>
          <td><span class="badge badge-${r.type}">${r.type}</span></td>
          <td>${escapeHtml(r.category)}</td>
          <td>${escapeHtml(r.account)}</td>
          <td class="text-right num">${formatMoney(r.amount, cur)}</td>
        </tr>`).join('')
      : '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:16px;">No valid rows matched current column mapping.</td></tr>';

    $('csvSkippedList').innerHTML = res.skipped.length
      ? res.skipped.map((s) => `<li>Row ${s.rowNum}: ${escapeHtml(s.reason)}</li>`).join('')
      : '<li style="color:var(--income);">No invalid or skipped rows.</li>';

    $('csvPreviewPanel').style.display = 'block';
  }

  // AI Analyst
  function appendChatMessage(role, text) {
    const box = $('analystChatBox');
    const div = document.createElement('div');
    div.className = `chat-msg ${role}`;
    div.textContent = text;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
  }

  function buildAggregatedSummaryForAI() {
    const cur = appState.settings.currency;
    const monthMetrics = computeMetrics(filterTransactionsByPeriod(appState.transactions, 'this_month'));
    const allMetrics = computeMetrics(appState.transactions);
    const budgets = computeBudgetStatus(appState.budgets, appState.transactions).map((b) => ({
      category: b.category,
      limit: b.limit,
      spent: b.spent,
      status: b.status
    }));
    return {
      currency: cur,
      thisMonth: {
        income: monthMetrics.totalIncome,
        expenses: monthMetrics.totalExpenses,
        netCashFlow: monthMetrics.netCashFlow,
        savingsRatePct: Number(monthMetrics.savingsRate.toFixed(1)),
        categoryTotals: monthMetrics.byCategory
      },
      allTime: {
        income: allMetrics.totalIncome,
        expenses: allMetrics.totalExpenses,
        netCashFlow: allMetrics.netCashFlow,
        savingsRatePct: Number(allMetrics.savingsRate.toFixed(1)),
        monthlyTrend: allMetrics.byMonth
      },
      budgets
    };
  }

  async function handleAnalystSend(questionText) {
    const q = (questionText || $('analystInput').value).trim();
    if (!q) return;
    $('analystInput').value = '';
    appendChatMessage('user', q);

    if (!aiSession.connected || !aiSession.apiKey) {
      const reply = answerLocalQuestion(q, appState);
      appendChatMessage('assistant', `[Local Engine · Actual Figures]\n${reply}`);
      return;
    }

    appendChatMessage('assistant', `Querying ${aiSession.provider} (${aiSession.model}) with aggregated summaries only...`);
    const placeholder = $('analystChatBox').lastElementChild;

    try {
      const summary = buildAggregatedSummaryForAI();
      const systemPrompt = 'You are a concise personal finance analyst. Only use the provided aggregated financial summary JSON. Distinguish actual figures from recommendations. Never invent numbers.';
      const userPayload = `Aggregated Financial Summary (no raw rows or merchant names):\n${JSON.stringify(summary)}\n\nQuestion: ${q}`;

      let answer = '';
      if (aiSession.provider === 'gemini') {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(aiSession.model)}:generateContent?key=${encodeURIComponent(aiSession.apiKey)}`;
        const resp = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPayload}` }] }]
          })
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error((data.error && data.error.message) || 'Gemini request failed');
        answer = data.candidates?.[0]?.content?.parts?.[0]?.text || 'No response returned.';
      } else {
        const endpoint = aiSession.provider === 'grok'
          ? 'https://api.x.ai/v1/chat/completions'
          : 'https://api.openai.com/v1/chat/completions';
        const resp = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${aiSession.apiKey}`
          },
          body: JSON.stringify({
            model: aiSession.model,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPayload }
            ]
          })
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error((data.error && data.error.message) || 'Provider request failed');
        answer = data.choices?.[0]?.message?.content || 'No response returned.';
      }
      placeholder.textContent = `[${aiSession.provider.toUpperCase()} · ${aiSession.model}]\n${answer}`;
    } catch (err) {
      const fallback = answerLocalQuestion(q, appState);
      placeholder.textContent = `External provider error (${err.message}). Falling back to Local Engine:\n${fallback}`;
    }
  }

  // Exports
  function downloadBlob(filename, content, mimeType) {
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

  function exportCsv() {
    const headers = ['Date', 'Description', 'Type', 'Category', 'Amount', 'Account', 'ToAccount', 'Reference', 'Notes'];
    const esc = (v) => `"${String(v || '').replace(/"/g, '""')}"`;
    const rows = appState.transactions.map((t) =>
      [t.date, t.description, t.type, t.category, t.amount, t.account, t.toAccount || '', t.referenceNumber || '', t.notes || ''].map(esc).join(',')
    );
    downloadBlob('pocket-flow-transactions.csv', [headers.join(','), ...rows].join('\n'), 'text/csv;charset=utf-8');
    showToast('Exported transactions CSV.');
  }

  function exportJsonBackup() {
    downloadBlob('pocket-flow-backup.json', JSON.stringify(appState, null, 2), 'application/json');
    showToast('Exported unencrypted JSON backup. Store privately.');
  }

  function generateMonthlyReportText() {
    const cur = appState.settings.currency;
    const monthTx = filterTransactionsByPeriod(appState.transactions, 'this_month');
    const m = computeMetrics(monthTx);
    const budgets = computeBudgetStatus(appState.budgets, appState.transactions);
    const lines = [
      `${appState.settings.appName} — Monthly Financial Report`,
      `Generated: ${new Date().toISOString().slice(0, 10)} | Currency: ${cur}`,
      '============================================================',
      `Total Income:      ${formatMoney(m.totalIncome, cur)}`,
      `Total Expenses:    ${formatMoney(m.totalExpenses, cur)}`,
      `Net Cash Flow:     ${formatMoney(m.netCashFlow, cur)}`,
      `Savings Rate:      ${m.savingsRate.toFixed(1)}% (Transfers excluded)`,
      '',
      'Category Breakdown:',
      ...Object.entries(m.byCategory).sort((a, b) => b[1] - a[1]).map(([c, v]) => `  - ${c}: ${formatMoney(v, cur)}`),
      '',
      'Monthly Budgets:',
      ...budgets.map((b) => `  - ${b.category}: ${formatMoney(b.spent, cur)} / ${formatMoney(b.limit, cur)} (${b.pct.toFixed(0)}%)`)
    ];
    return lines.join('\n');
  }

  function exportPdfReport() {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      showToast('jsPDF library unavailable; exporting TXT instead.');
      downloadBlob('pocket-flow-monthly-report.txt', generateMonthlyReportText(), 'text/plain;charset=utf-8');
      return;
    }
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const lines = generateMonthlyReportText().split('\n');
    doc.setFontSize(11);
    let y = 18;
    lines.forEach((line) => {
      if (y > 280) {
        doc.addPage();
        y = 18;
      }
      doc.text(line, 14, y);
      y += 6.5;
    });
    doc.save('pocket-flow-monthly-report.pdf');
    showToast('Downloaded monthly PDF report.');
  }

  function showConfirmModal(title, message, onConfirm) {
    $('confirmModalTitle').textContent = title;
    $('confirmModalMsg').textContent = message;
    $('confirmModal').classList.add('open');
    $('confirmModalOk').onclick = () => {
      $('confirmModal').classList.remove('open');
      onConfirm();
    };
  }

  function initEvents() {
    // Sidebar navigation
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    $('mobileMenuBtn').addEventListener('click', () => {
      $('sidebar').classList.add('open');
      $('sidebarOverlay').classList.add('open');
    });
    $('sidebarOverlay').addEventListener('click', () => {
      $('sidebar').classList.remove('open');
      $('sidebarOverlay').classList.remove('open');
    });

    // Quick actions
    $('topAddTxBtn').addEventListener('click', () => {
      switchView('transactions');
      $('txDesc').focus();
    });
    $('topImportCsvBtn').addEventListener('click', () => switchView('import'));

    // Welcome modal
    $('welcomeDemoBtn').addEventListener('click', () => {
      appState = createInitialState('demo');
      saveState();
      $('welcomeModal').classList.remove('open');
      renderAll();
      showToast('Loaded fictional demo data.');
    });
    $('welcomeCleanBtn').addEventListener('click', () => {
      appState = createInitialState('clean');
      saveState();
      $('welcomeModal').classList.remove('open');
      renderAll();
      showToast('Started with a clean workspace.');
    });
    $('welcomeCsvBtn').addEventListener('click', () => {
      appState = createInitialState('clean');
      saveState();
      $('welcomeModal').classList.remove('open');
      renderAll();
      switchView('import');
    });

    // Overview period filter
    document.querySelectorAll('#overviewPeriodPills .pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#overviewPeriodPills .pill-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        renderOverview();
      });
    });

    // Transaction form
    $('txDate').value = new Date().toISOString().slice(0, 10);
    $('txType').addEventListener('change', () => {
      const t = $('txType').value;
      $('txToAccountWrap').style.display = t === 'transfer' ? 'block' : 'none';
      if (t === 'transfer') $('txCategory').value = 'Transfers';
      else if (t === 'income') $('txCategory').value = 'Income';
    });

    $('txForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const date = $('txDate').value;
      const description = $('txDesc').value.trim();
      const amount = Math.abs(Number($('txAmount').value));
      const type = $('txType').value;
      const category = $('txCategory').value;
      const account = $('txAccount').value;
      const toAccount = type === 'transfer' ? $('txToAccount').value : '';
      const notes = $('txNotes').value.trim();

      if (!date || !description || isNaN(amount) || amount <= 0) {
        showToast('Please enter a valid date, description, and positive amount.');
        return;
      }
      if (type === 'transfer' && account === toAccount) {
        showToast('Source and destination accounts must differ for a transfer.');
        return;
      }

      appState.transactions.push({
        id: uid('tx'),
        date,
        description,
        amount,
        type,
        category,
        account,
        toAccount,
        notes,
        isDemo: false
      });
      saveState();
      $('txForm').reset();
      $('txDate').value = new Date().toISOString().slice(0, 10);
      renderAll();
      showToast('Transaction added.');
    });

    // Transaction filters & table delegation
    ['txSearch', 'filterCategory', 'filterType', 'filterAccount'].forEach((id) => {
      $(id).addEventListener('input', renderTransactions);
      $(id).addEventListener('change', renderTransactions);
    });

    $('txTableBody').addEventListener('change', (e) => {
      if (e.target.classList.contains('reclassify-select')) {
        const tx = appState.transactions.find((t) => t.id === e.target.dataset.id);
        if (tx) {
          tx.category = e.target.value;
          saveState();
          renderAll();
          showToast('Category updated.');
        }
      }
    });

    $('txTableBody').addEventListener('click', (e) => {
      if (e.target.classList.contains('delete-tx-btn')) {
        const id = e.target.dataset.id;
        showConfirmModal('Delete Transaction', 'Remove this transaction from your ledger?', () => {
          appState.transactions = appState.transactions.filter((t) => t.id !== id);
          saveState();
          renderAll();
          showToast('Transaction deleted.');
        });
      }
    });

    $('exportCsvBtn').addEventListener('click', exportCsv);

    // CSV Import
    $('csvFileInput').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => handleCsvText(ev.target.result);
      reader.readAsText(file);
    });
    const dz = $('csvDropzone');
    dz.addEventListener('click', () => $('csvFileInput').click());
    dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('dragover'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
    dz.addEventListener('drop', (e) => {
      e.preventDefault();
      dz.classList.remove('dragover');
      const file = e.dataTransfer.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (ev) => handleCsvText(ev.target.result);
        reader.readAsText(file);
      }
    });

    ['mapDate', 'mapDesc', 'mapDebit', 'mapCredit', 'mapAmount', 'mapBalance', 'mapRef', 'mapAccount', 'csvDefaultAccount'].forEach((id) => {
      $(id).addEventListener('change', runCsvPreview);
    });

    $('csvPreviewBody').addEventListener('change', (e) => {
      if (e.target.classList.contains('csv-row-check') && pendingCsvImport) {
        const idx = Number(e.target.dataset.idx);
        pendingCsvImport.preview.valid[idx].selected = e.target.checked;
      }
    });

    $('csvSaveImportBtn').addEventListener('click', () => {
      if (!pendingCsvImport || !pendingCsvImport.preview) return;
      const chosen = pendingCsvImport.preview.valid.filter((r) => r.selected);
      if (!chosen.length) {
        showToast('No rows selected to import.');
        return;
      }
      chosen.forEach((r) => {
        appState.transactions.push({
          id: r.id,
          date: r.date,
          description: r.description,
          amount: r.amount,
          type: r.type,
          category: r.category,
          account: r.account,
          toAccount: '',
          notes: r.notes,
          referenceNumber: r.referenceNumber,
          isDemo: false
        });
      });
      saveState();
      pendingCsvImport = null;
      $('csvMappingPanel').style.display = 'none';
      $('csvPreviewPanel').style.display = 'none';
      $('csvFileInput').value = '';
      renderAll();
      switchView('transactions');
      showToast(`Imported ${chosen.length} transactions.`);
    });

    $('loadSampleCsvBtn').addEventListener('click', () => {
      const sample = [
        'Date,Description,Debit,Credit,Balance,Reference Number,Account Name',
        `${isoDateOffset(0, 1)},Family Allowance Monthly Transfer,,18000,59556,REF-901501,HDFC Savings`,
        `${isoDateOffset(0, 2)},Monthly Hostel / PG Rent,9500,,50056,REF-901502,HDFC Savings`,
        `${isoDateOffset(0, 2)},Swiggy Dinner Order,480,,49576,REF-901503,HDFC Savings`,
        `${isoDateOffset(0, 2)},Netflix Standard Plan,649,,48927,REF-901504,ICICI Credit Card`
      ].join('\n');
      handleCsvText(sample);
      showToast('Loaded sample CSV into mapping wizard.');
    });

    // Analytics period
    $('analyticsPeriodSelect').addEventListener('change', renderAnalytics);

    // Budgets
    $('budgetForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const category = $('budgetCategoryInput').value;
      const limit = Number($('budgetLimitInput').value);
      if (!category || isNaN(limit) || limit <= 0) {
        showToast('Enter a valid positive budget limit.');
        return;
      }
      const existing = appState.budgets.find((b) => b.category === category);
      if (existing) {
        existing.limit = limit;
        existing.isExample = false;
      } else {
        appState.budgets.push({ category, limit, isExample: false });
      }
      saveState();
      $('budgetLimitInput').value = '';
      renderAll();
      showToast(`Saved monthly budget for ${category}.`);
    });

    $('budgetsGrid').addEventListener('click', (e) => {
      if (e.target.classList.contains('remove-budget-btn')) {
        const cat = e.target.dataset.cat;
        appState.budgets = appState.budgets.filter((b) => b.category !== cat);
        saveState();
        renderAll();
        showToast(`Removed ${cat} budget.`);
      }
    });

    // AI Analyst
    $('analystForm').addEventListener('submit', (e) => {
      e.preventDefault();
      handleAnalystSend();
    });
    document.querySelectorAll('.analyst-chip').forEach((btn) => {
      btn.addEventListener('click', () => handleAnalystSend(btn.textContent));
    });

    $('aiProviderSelect').addEventListener('change', () => {
      const p = $('aiProviderSelect').value;
      const defaults = { openai: 'gpt-4o-mini', grok: 'grok-2-latest', gemini: 'gemini-2.5-flash' };
      $('aiModelInput').value = defaults[p] || 'gpt-4o-mini';
    });

    $('aiConnectBtn').addEventListener('click', () => {
      const key = $('aiApiKeyInput').value.trim();
      if (!key) {
        showToast('Enter an API key to connect.');
        return;
      }
      aiSession.provider = $('aiProviderSelect').value;
      aiSession.model = $('aiModelInput').value.trim() || 'gpt-4o-mini';
      aiSession.apiKey = key;
      aiSession.connected = true;
      $('aiApiKeyInput').value = '';
      $('aiStatusBadge').textContent = `Connected: ${aiSession.provider} (${aiSession.model}) · Tab Memory Only`;
      $('aiStatusBadge').className = 'badge badge-income';
      showToast('AI provider connected in tab memory.');
    });

    $('aiDisconnectBtn').addEventListener('click', () => {
      aiSession.apiKey = '';
      aiSession.connected = false;
      $('aiStatusBadge').textContent = 'Local Engine Active (No API Key)';
      $('aiStatusBadge').className = 'badge badge-neutral';
      showToast('Disconnected AI provider and cleared key from tab memory.');
    });

    // Settings
    $('saveSettingsBtn').addEventListener('click', () => {
      appState.settings.appName = $('settingAppName').value.trim() || 'Pocket Flow';
      appState.settings.country = $('settingCountry').value.trim() || 'India';
      appState.settings.currency = $('settingCurrency').value;
      appState.settings.theme = $('settingTheme').value;
      appState.settings.multiAccount = $('settingMultiAccount').checked;
      saveState();
      renderAll();
      showToast('Settings saved.');
    });

    $('addAccountBtn').addEventListener('click', () => {
      const name = $('newAccountInput').value.trim();
      if (!name || appState.accounts.includes(name)) return;
      appState.accounts.push(name);
      $('newAccountInput').value = '';
      saveState();
      renderAll();
      showToast('Account added.');
    });

    $('settingsAccountsList').addEventListener('click', (e) => {
      if (e.target.classList.contains('remove-acct-btn')) {
        if (appState.accounts.length <= 1) {
          showToast('At least one account is required.');
          return;
        }
        const acct = e.target.dataset.acct;
        appState.accounts = appState.accounts.filter((a) => a !== acct);
        saveState();
        renderAll();
      }
    });

    $('addCategoryBtn').addEventListener('click', () => {
      const name = $('newCategoryInput').value.trim();
      if (!name || appState.categories.includes(name)) return;
      appState.categories.push(name);
      $('newCategoryInput').value = '';
      saveState();
      renderAll();
      showToast('Category added.');
    });

    $('settingsCategoriesList').addEventListener('click', (e) => {
      if (e.target.classList.contains('remove-cat-btn')) {
        const cat = e.target.dataset.cat;
        appState.categories = appState.categories.filter((c) => c !== cat);
        saveState();
        renderAll();
      }
    });

    $('exportJsonBtn').addEventListener('click', exportJsonBackup);
    $('importJsonBtn').addEventListener('click', () => $('importJsonInput').click());
    $('importJsonInput').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const parsed = JSON.parse(ev.target.result);
          if (!parsed || !Array.isArray(parsed.transactions)) throw new Error('Invalid backup structure');
          appState = parsed;
          appState.initialized = true;
          saveState();
          renderAll();
          showToast('JSON backup restored.');
        } catch (err) {
          showToast('Could not restore backup: ' + err.message);
        }
      };
      reader.readAsText(file);
    });

    $('settingsCsvExportBtn').addEventListener('click', exportCsv);
    $('exportPdfBtn').addEventListener('click', exportPdfReport);
    $('exportTxtBtn').addEventListener('click', () => {
      downloadBlob('pocket-flow-monthly-report.txt', generateMonthlyReportText(), 'text/plain;charset=utf-8');
      showToast('Downloaded monthly TXT report.');
    });

    $('restoreDemoBtn').addEventListener('click', () => {
      showConfirmModal('Restore Fictional Demo Data', 'This will replace your current ledger with fictional demo transactions.', () => {
        appState = createInitialState('demo');
        saveState();
        renderAll();
        showToast('Demo data restored.');
      });
    });

    $('clearWorkspaceBtn').addEventListener('click', () => {
      showConfirmModal('Clear Workspace', 'This permanently deletes all transactions and resets budgets in this browser.', () => {
        appState = createInitialState('clean');
        saveState();
        renderAll();
        showToast('Workspace cleared.');
      });
    });

    $('confirmModalCancel').addEventListener('click', () => $('confirmModal').classList.remove('open'));
  }

  window.addEventListener('DOMContentLoaded', () => {
    appState = loadState();
    initEvents();
    renderAll();
    if (!appState.initialized) {
      $('welcomeModal').classList.add('open');
    }
    appendChatMessage('assistant', 'Hello! I am your local Financial Analyst. Ask any question about your spending, savings rate, budgets, or recurring bills—no API key required.');
  });
})(typeof window !== 'undefined' ? window : globalThis);

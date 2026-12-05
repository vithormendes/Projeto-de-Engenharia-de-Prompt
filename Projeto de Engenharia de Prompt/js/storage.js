/**
 * FinControlStorage — Camada de persistência em LocalStorage e validação de dados.
 * Não utiliza dados fictícios como movimentações do usuário.
 */
(function (global) {
  'use strict';

  const STORAGE_KEYS = {
    TRANSACTIONS: 'fincontrol_transactions_v1',
    CATEGORIES: 'fincontrol_categories_v1',
    BUDGETS: 'fincontrol_budgets_v1'
  };

  const DEFAULT_CATEGORIES = {
    receita: ['Salário', 'Mesada', 'Trabalhos Extras', 'Investimentos', 'Outros'],
    despesa: ['Alimentação', 'Transporte', 'Moradia', 'Lazer', 'Educação', 'Saúde', 'Outros']
  };

  const DEFAULT_BUDGETS = {
    globalMonthlyLimit: null, // valor numérico ou null
    alertThreshold: 80,       // percentual (70, 80, 90)
    categoryLimits: {}        // { "Alimentação": 800, ... }
  };

  function safeParse(jsonStr, fallback) {
    try {
      const parsed = JSON.parse(jsonStr);
      return parsed !== null && parsed !== undefined ? parsed : fallback;
    } catch {
      return fallback;
    }
  }

  function generateId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return 'tx_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  function getCategories() {
    const raw = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
    if (!raw) {
      const initial = {
        receita: [...DEFAULT_CATEGORIES.receita],
        despesa: [...DEFAULT_CATEGORIES.despesa]
      };
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(initial));
      return initial;
    }
    const parsed = safeParse(raw, null);
    if (!parsed || !Array.isArray(parsed.receita) || !Array.isArray(parsed.despesa)) {
      const fallback = {
        receita: [...DEFAULT_CATEGORIES.receita],
        despesa: [...DEFAULT_CATEGORIES.despesa]
      };
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(fallback));
      return fallback;
    }
    return parsed;
  }

  function saveCategories(categories) {
    localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(categories));
  }

  function addCategory(type, name) {
    const cleanName = String(name || '').trim();
    if (type !== 'receita' && type !== 'despesa') {
      return { ok: false, error: 'Tipo de categoria inválido.' };
    }
    if (!cleanName || cleanName.length < 2) {
      return { ok: false, error: 'Informe um nome com pelo menos 2 caracteres.' };
    }
    if (cleanName.length > 40) {
      return { ok: false, error: 'O nome da categoria deve ter no máximo 40 caracteres.' };
    }

    const cats = getCategories();
    const exists = cats[type].some(c => c.toLowerCase() === cleanName.toLowerCase());
    if (exists) {
      return { ok: false, error: 'Já existe uma categoria com este nome.' };
    }

    cats[type].push(cleanName);
    saveCategories(cats);
    return { ok: true, categories: cats, added: cleanName };
  }

  function deleteCategory(type, name) {
    const cats = getCategories();
    if (!cats[type]) return { ok: false, error: 'Tipo inválido.' };
    if (cats[type].length <= 1) {
      return { ok: false, error: 'É necessário manter pelo menos uma categoria.' };
    }

    const txs = getTransactions();
    const inUse = txs.some(t => t.type === type && t.category === name);
    if (inUse) {
      return { ok: false, error: 'Não é possível excluir: há movimentações vinculadas a esta categoria.' };
    }

    cats[type] = cats[type].filter(c => c !== name);
    saveCategories(cats);

    // Remove limite vinculado se for despesa
    if (type === 'despesa') {
      const budgets = getBudgets();
      if (budgets.categoryLimits && budgets.categoryLimits[name] !== undefined) {
        delete budgets.categoryLimits[name];
        saveBudgets(budgets);
      }
    }

    return { ok: true, categories: cats };
  }

  function getTransactions() {
    const raw = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
    if (!raw) return [];
    const parsed = safeParse(raw, []);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(t => t && typeof t.id === 'string' && (t.type === 'receita' || t.type === 'despesa'))
      .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
  }

  function saveTransactions(list) {
    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(list));
  }

  function validateTransactionInput(input) {
    const errors = {};
    const description = String(input.description || '').trim();
    const amount = Number(input.amount);
    const date = String(input.date || '').trim();
    const category = String(input.category || '').trim();
    const type = input.type;

    if (type !== 'receita' && type !== 'despesa') {
      errors.type = 'Tipo inválido.';
    }
    if (!description || description.length < 2) {
      errors.description = 'Informe uma descrição válida (mínimo 2 caracteres).';
    } else if (description.length > 100) {
      errors.description = 'A descrição deve ter no máximo 100 caracteres.';
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      errors.amount = 'Informe um valor numérico maior que zero.';
    } else if (amount > 999999999.99) {
      errors.amount = 'Valor excede o limite permitido.';
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      errors.date = 'Informe uma data válida.';
    } else {
      const parsedDate = new Date(date + 'T00:00:00');
      if (Number.isNaN(parsedDate.getTime())) {
        errors.date = 'Data inválida.';
      }
    }

    if (!category) {
      errors.category = 'Selecione uma categoria.';
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors,
      clean: {
        type,
        description,
        amount: Math.round(amount * 100) / 100,
        date,
        category
      }
    };
  }

  function addTransaction(input) {
    const check = validateTransactionInput(input);
    if (!check.valid) return { ok: false, errors: check.errors };

    const txs = getTransactions();
    const record = {
      id: generateId(),
      ...check.clean,
      createdAt: Date.now()
    };
    txs.unshift(record);
    saveTransactions(txs);
    return { ok: true, transaction: record };
  }

  function updateTransaction(id, input) {
    const check = validateTransactionInput(input);
    if (!check.valid) return { ok: false, errors: check.errors };

    const txs = getTransactions();
    const idx = txs.findIndex(t => t.id === id);
    if (idx === -1) return { ok: false, error: 'Movimentação não encontrada.' };

    txs[idx] = {
      ...txs[idx],
      ...check.clean,
      updatedAt: Date.now()
    };
    saveTransactions(txs);
    return { ok: true, transaction: txs[idx] };
  }

  function deleteTransaction(id) {
    const txs = getTransactions();
    const filtered = txs.filter(t => t.id !== id);
    if (filtered.length === txs.length) {
      return { ok: false, error: 'Movimentação não encontrada.' };
    }
    saveTransactions(filtered);
    return { ok: true };
  }

  function getBudgets() {
    const raw = localStorage.getItem(STORAGE_KEYS.BUDGETS);
    if (!raw) return { ...DEFAULT_BUDGETS, categoryLimits: {} };
    const parsed = safeParse(raw, null);
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_BUDGETS, categoryLimits: {} };
    }
    return {
      globalMonthlyLimit: typeof parsed.globalMonthlyLimit === 'number' && parsed.globalMonthlyLimit > 0
        ? parsed.globalMonthlyLimit
        : null,
      alertThreshold: [70, 80, 90].includes(Number(parsed.alertThreshold))
        ? Number(parsed.alertThreshold)
        : 80,
      categoryLimits: parsed.categoryLimits && typeof parsed.categoryLimits === 'object'
        ? parsed.categoryLimits
        : {}
    };
  }

  function saveBudgets(budgets) {
    localStorage.setItem(STORAGE_KEYS.BUDGETS, JSON.stringify(budgets));
  }

  function setGlobalBudget(limit, threshold) {
    const num = Number(limit);
    if (!Number.isFinite(num) || num <= 0) {
      return { ok: false, error: 'Informe um limite mensal maior que zero.' };
    }
    const budgets = getBudgets();
    budgets.globalMonthlyLimit = Math.round(num * 100) / 100;
    budgets.alertThreshold = [70, 80, 90].includes(Number(threshold)) ? Number(threshold) : 80;
    saveBudgets(budgets);
    return { ok: true, budgets };
  }

  function clearGlobalBudget() {
    const budgets = getBudgets();
    budgets.globalMonthlyLimit = null;
    saveBudgets(budgets);
    return { ok: true, budgets };
  }

  function setCategoryBudget(category, limit) {
    const num = Number(limit);
    if (!category) return { ok: false, error: 'Selecione uma categoria.' };
    if (!Number.isFinite(num) || num <= 0) {
      return { ok: false, error: 'Informe um limite maior que zero.' };
    }
    const budgets = getBudgets();
    budgets.categoryLimits[category] = Math.round(num * 100) / 100;
    saveBudgets(budgets);
    return { ok: true, budgets };
  }

  function removeCategoryBudget(category) {
    const budgets = getBudgets();
    delete budgets.categoryLimits[category];
    saveBudgets(budgets);
    return { ok: true, budgets };
  }

  global.FinControlStorage = {
    getCategories,
    addCategory,
    deleteCategory,
    getTransactions,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    getBudgets,
    setGlobalBudget,
    clearGlobalBudget,
    setCategoryBudget,
    removeCategoryBudget
  };
})(window);

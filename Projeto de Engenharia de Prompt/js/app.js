/**
 * FinControl — Controlador principal da aplicação.
 */
(function () {
  'use strict';

  const Storage = window.FinControlStorage;
  const Charts = window.FinControlCharts;

  const VIEW_META = {
    dashboard: {
      title: 'Dashboard Financeiro',
      subtitle: 'Visão geral das suas finanças pessoais'
    },
    receitas: {
      title: 'Cadastro de Receitas',
      subtitle: 'Registre entradas de dinheiro e acompanhe seus ganhos'
    },
    despesas: {
      title: 'Cadastro de Despesas',
      subtitle: 'Registre seus gastos pessoais por categoria'
    },
    historico: {
      title: 'Histórico Financeiro',
      subtitle: 'Pesquise, filtre, edite ou exclua suas movimentações'
    },
    planejamento: {
      title: 'Planejamento Financeiro',
      subtitle: 'Defina limites mensais e receba alertas de orçamento'
    },
    relatorios: {
      title: 'Relatórios Financeiros',
      subtitle: 'Análises mensais, anuais e evolução do seu saldo'
    }
  };

  let currentView = 'dashboard';
  let pendingConfirmCallback = null;

  // ---------- Utilitários ----------
  function formatBRL(value) {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value || 0);
  }

  function formatDateBR(isoDate) {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '';
    const [y, m, d] = isoDate.split('-');
    return `${d}/${m}/${y}`;
  }

  function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getCurrentMonthISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }

  function formatMonthLabel(ym) {
    if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return ym;
    const [y, m] = ym.split('-').map(Number);
    const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    return `${months[m - 1]}/${String(y).slice(2)}`;
  }

  function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3400);
  }

  // ---------- Navegação ----------
  function switchView(viewName) {
    if (!VIEW_META[viewName]) return;
    currentView = viewName;

    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });

    document.querySelectorAll('.view').forEach(sec => {
      sec.classList.toggle('active', sec.id === `view-${viewName}`);
    });

    document.getElementById('page-title').textContent = VIEW_META[viewName].title;
    document.getElementById('page-subtitle').textContent = VIEW_META[viewName].subtitle;

    closeMobileSidebar();
    renderCurrentView();
  }

  function openMobileSidebar() {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebar-overlay').classList.add('active');
  }

  function closeMobileSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-overlay').classList.remove('active');
  }

  // ---------- Modais ----------
  function openModal(id) {
    document.getElementById(id).classList.remove('hidden');
  }

  function closeModal(id) {
    document.getElementById(id).classList.add('hidden');
  }

  function askConfirmation(title, message, onConfirm) {
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-message').textContent = message;
    pendingConfirmCallback = onConfirm;
    openModal('modal-confirm');
  }

  // ---------- Categorias ----------
  function populateCategorySelects() {
    const cats = Storage.getCategories();

    const recSelect = document.getElementById('receita-categoria');
    const despSelect = document.getElementById('despesa-categoria');
    const filterCatSelect = document.getElementById('filter-category');
    const budgetCatSelect = document.getElementById('budget-cat-select');

    const fillSelect = (el, items, selectedVal) => {
      if (!el) return;
      el.innerHTML = '';
      items.forEach(cat => {
        const opt = document.createElement('option');
        opt.value = cat;
        opt.textContent = cat;
        el.appendChild(opt);
      });
      if (selectedVal && items.includes(selectedVal)) {
        el.value = selectedVal;
      }
    };

    fillSelect(recSelect, cats.receita, recSelect.value);
    fillSelect(despSelect, cats.despesa, despSelect.value);
    fillSelect(budgetCatSelect, cats.despesa, budgetCatSelect.value);

    // Filter category includes all unique categories
    const prevFilter = filterCatSelect.value;
    filterCatSelect.innerHTML = '<option value="todas">Todas as categorias</option>';
    const allCats = Array.from(new Set([...cats.receita, ...cats.despesa])).sort((a, b) => a.localeCompare(b));
    allCats.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c;
      opt.textContent = c;
      filterCatSelect.appendChild(opt);
    });
    if (prevFilter && (prevFilter === 'todas' || allCats.includes(prevFilter))) {
      filterCatSelect.value = prevFilter;
    }
  }

  function renderCategoriesModal() {
    const cats = Storage.getCategories();
    const renderList = (elId, type, items) => {
      const ul = document.getElementById(elId);
      ul.innerHTML = '';
      items.forEach(cat => {
        const li = document.createElement('li');
        li.className = 'cat-list-item';
        li.innerHTML = `
          <span>${escapeHTML(cat)}</span>
          <button type="button" class="cat-del-btn" data-del-cat="${escapeHTML(cat)}" data-cat-type="${type}">Excluir</button>
        `;
        ul.appendChild(li);
      });
    };

    renderList('list-cat-receita', 'receita', cats.receita);
    renderList('list-cat-despesa', 'despesa', cats.despesa);
  }

  // ---------- Formulários de Receita e Despesa ----------
  function clearFormErrors(prefix) {
    ['descricao', 'valor', 'data', 'categoria'].forEach(field => {
      const errEl = document.getElementById(`err-${prefix}-${field}`);
      const inpEl = document.getElementById(`${prefix}-${field}`);
      if (errEl) errEl.textContent = '';
      if (inpEl) inpEl.classList.remove('input-error');
    });
  }

  function showFormErrors(prefix, errors) {
    const map = {
      description: 'descricao',
      amount: 'valor',
      date: 'data',
      category: 'categoria'
    };
    Object.entries(errors).forEach(([key, msg]) => {
      const f = map[key];
      if (!f) return;
      const errEl = document.getElementById(`err-${prefix}-${f}`);
      const inpEl = document.getElementById(`${prefix}-${f}`);
      if (errEl) errEl.textContent = msg;
      if (inpEl) inpEl.classList.add('input-error');
    });
  }

  function handleTransactionSubmit(type, formEl, prefix) {
    clearFormErrors(prefix);
    const description = document.getElementById(`${prefix}-descricao`).value;
    const amount = document.getElementById(`${prefix}-valor`).value;
    const date = document.getElementById(`${prefix}-data`).value;
    const category = document.getElementById(`${prefix}-categoria`).value;

    const result = Storage.addTransaction({ type, description, amount, date, category });
    if (!result.ok) {
      showFormErrors(prefix, result.errors || {});
      showToast('Verifique os campos destacados.', 'error');
      return;
    }

    formEl.reset();
    document.getElementById(`${prefix}-data`).value = getTodayISO();
    populateCategorySelects();
    showToast(type === 'receita' ? 'Receita cadastrada com sucesso!' : 'Despesa cadastrada com sucesso!');
    renderAllDependentViews();
  }

  function renderRecentByType(type, containerId) {
    const txs = Storage.getTransactions().filter(t => t.type === type).slice(0, 6);
    const el = document.getElementById(containerId);
    if (!txs.length) {
      el.innerHTML = `<div class="empty-state">Nenhuma ${type} cadastrada ainda.</div>`;
      return;
    }
    el.innerHTML = txs.map(t => `
      <div class="recent-item">
        <div class="recent-info">
          <div class="recent-desc">${escapeHTML(t.description)}</div>
          <div class="recent-meta">${escapeHTML(t.category)} • ${formatDateBR(t.date)}</div>
        </div>
        <div class="recent-amount ${type === 'receita' ? 'text-green' : 'text-red'}">
          ${type === 'receita' ? '+' : '-'} ${formatBRL(t.amount)}
        </div>
      </div>
    `).join('');
  }

  // ---------- Dashboard ----------
  function renderDashboard() {
    const txs = Storage.getTransactions();
    const currentMonth = getCurrentMonthISO();

    let totalReceitas = 0;
    let countReceitas = 0;
    let totalDespesas = 0;
    let countDespesas = 0;
    let monthReceitas = 0;
    let monthDespesas = 0;

    txs.forEach(t => {
      if (t.type === 'receita') {
        totalReceitas += t.amount;
        countReceitas++;
        if (t.date.startsWith(currentMonth)) monthReceitas += t.amount;
      } else {
        totalDespesas += t.amount;
        countDespesas++;
        if (t.date.startsWith(currentMonth)) monthDespesas += t.amount;
      }
    });

    const saldoAtual = totalReceitas - totalDespesas;
    const resultadoMensal = monthReceitas - monthDespesas;

    const saldoEl = document.getElementById('kpi-saldo-atual');
    saldoEl.textContent = formatBRL(saldoAtual);
    saldoEl.className = 'kpi-value ' + (saldoAtual >= 0 ? 'text-blue' : 'text-red');

    document.getElementById('kpi-total-receitas').textContent = formatBRL(totalReceitas);
    document.getElementById('kpi-receitas-count').textContent = `${countReceitas} lançamento(s)`;

    document.getElementById('kpi-total-despesas').textContent = formatBRL(totalDespesas);
    document.getElementById('kpi-despesas-count').textContent = `${countDespesas} lançamento(s)`;

    const resEl = document.getElementById('kpi-resultado-mensal');
    resEl.textContent = formatBRL(resultadoMensal);
    resEl.className = 'kpi-value ' + (resultadoMensal >= 0 ? 'text-green' : 'text-red');
    document.getElementById('kpi-resultado-mes-label').textContent = `Referência: ${formatMonthLabel(currentMonth)}`;

    // Budget Alert Banner & Summary
    renderDashboardBudget(monthDespesas, currentMonth);

    // Chart 1: Last 6 months bar chart
    const months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months.push(ym);
    }

    const incByMonth = months.map(ym =>
      txs.filter(t => t.type === 'receita' && t.date.startsWith(ym)).reduce((s, t) => s + t.amount, 0)
    );
    const expByMonth = months.map(ym =>
      txs.filter(t => t.type === 'despesa' && t.date.startsWith(ym)).reduce((s, t) => s + t.amount, 0)
    );

    const hasBarData = incByMonth.some(v => v > 0) || expByMonth.some(v => v > 0);
    document.getElementById('empty-dashboard-bar').classList.toggle('hidden', hasBarData);
    if (hasBarData) {
      Charts.drawGroupedBarChart(
        document.getElementById('chart-dashboard-bar'),
        months.map(formatMonthLabel),
        incByMonth,
        expByMonth
      );
    }

    // Chart 2: Current month expenses by category
    const catTotals = {};
    txs
      .filter(t => t.type === 'despesa' && t.date.startsWith(currentMonth))
      .forEach(t => {
        catTotals[t.category] = (catTotals[t.category] || 0) + t.amount;
      });
    const donutItems = Object.entries(catTotals)
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);

    document.getElementById('empty-dashboard-donut').classList.toggle('hidden', donutItems.length > 0);
    Charts.drawDonutChart(
      document.getElementById('chart-dashboard-donut'),
      document.getElementById('legend-dashboard-donut'),
      donutItems
    );

    // Recent transactions
    const recentEl = document.getElementById('dashboard-recent-list');
    const recent = txs.slice(0, 5);
    if (!recent.length) {
      recentEl.innerHTML = '<div class="empty-state">Nenhuma movimentação registrada ainda. Comece cadastrando uma receita ou despesa!</div>';
    } else {
      recentEl.innerHTML = recent.map(t => `
        <div class="recent-item">
          <div class="recent-info">
            <div class="recent-desc">${escapeHTML(t.description)}</div>
            <div class="recent-meta">${escapeHTML(t.category)} • ${formatDateBR(t.date)}</div>
          </div>
          <div class="recent-amount ${t.type === 'receita' ? 'text-green' : 'text-red'}">
            ${t.type === 'receita' ? '+' : '-'} ${formatBRL(t.amount)}
          </div>
        </div>
      `).join('');
    }
  }

  function renderDashboardBudget(monthExpenses, currentMonth) {
    const budgets = Storage.getBudgets();
    const alertBanner = document.getElementById('dashboard-budget-alert');
    const summaryBox = document.getElementById('dashboard-budget-summary');

    if (!budgets.globalMonthlyLimit) {
      alertBanner.classList.add('hidden');
      summaryBox.innerHTML = `
        <div class="empty-state">
          Nenhum limite mensal definido para ${formatMonthLabel(currentMonth)}.<br>
          <button type="button" class="btn btn-primary btn-sm" style="margin-top:10px" data-quick-nav="planejamento">Definir Limite Agora</button>
        </div>
      `;
      return;
    }

    const limit = budgets.globalMonthlyLimit;
    const pct = (monthExpenses / limit) * 100;
    const clampedPct = Math.min(100, pct);
    const remaining = limit - monthExpenses;
    let statusClass = 'ok';

    if (pct >= 100) {
      statusClass = 'danger';
      alertBanner.className = 'alert-banner danger';
      alertBanner.innerHTML = `
        <span><strong>Atenção:</strong> Você ultrapassou o limite mensal de ${formatBRL(limit)} (${pct.toFixed(1)}% utilizado).</span>
        <button type="button" class="btn btn-secondary btn-sm" data-quick-nav="planejamento">Ver Planejamento</button>
      `;
      alertBanner.classList.remove('hidden');
    } else if (pct >= budgets.alertThreshold) {
      statusClass = 'warning';
      alertBanner.className = 'alert-banner warning';
      alertBanner.innerHTML = `
        <span><strong>Alerta de Orçamento:</strong> Você já utilizou ${pct.toFixed(1)}% do seu limite mensal (${formatBRL(monthExpenses)} de ${formatBRL(limit)}).</span>
        <button type="button" class="btn btn-secondary btn-sm" data-quick-nav="planejamento">Ver Planejamento</button>
      `;
      alertBanner.classList.remove('hidden');
    } else {
      alertBanner.classList.add('hidden');
    }

    summaryBox.innerHTML = `
      <div class="progress-header">
        <strong>Gasto em ${formatMonthLabel(currentMonth)}: ${formatBRL(monthExpenses)}</strong>
        <span>Limite: ${formatBRL(limit)}</span>
      </div>
      <div class="progress-track">
        <div class="progress-fill ${statusClass}" style="width: ${clampedPct.toFixed(1)}%"></div>
      </div>
      <div class="progress-meta">
        <span>${pct.toFixed(1)}% utilizado</span>
        <span>${remaining >= 0 ? `Disponível: ${formatBRL(remaining)}` : `Excedido em: ${formatBRL(Math.abs(remaining))}`}</span>
      </div>
    `;
  }

  // ---------- Histórico ----------
  function getFilteredTransactions() {
    const search = document.getElementById('filter-search').value.trim().toLowerCase();
    const type = document.getElementById('filter-type').value;
    const category = document.getElementById('filter-category').value;
    const startDate = document.getElementById('filter-start-date').value;
    const endDate = document.getElementById('filter-end-date').value;

    return Storage.getTransactions().filter(t => {
      if (type !== 'todos' && t.type !== type) return false;
      if (category !== 'todas' && t.category !== category) return false;
      if (startDate && t.date < startDate) return false;
      if (endDate && t.date > endDate) return false;
      if (search && !t.description.toLowerCase().includes(search) && !t.category.toLowerCase().includes(search)) {
        return false;
      }
      return true;
    });
  }

  function renderHistory() {
    const list = getFilteredTransactions();
    const tbody = document.getElementById('history-table-body');
    const emptyEl = document.getElementById('history-empty');

    let sumRec = 0;
    let sumDesp = 0;
    list.forEach(t => {
      if (t.type === 'receita') sumRec += t.amount;
      else sumDesp += t.amount;
    });

    document.getElementById('hist-count').textContent = list.length;
    document.getElementById('hist-sum-receitas').textContent = formatBRL(sumRec);
    document.getElementById('hist-sum-despesas').textContent = formatBRL(sumDesp);
    const saldoEl = document.getElementById('hist-sum-saldo');
    saldoEl.textContent = formatBRL(sumRec - sumDesp);
    saldoEl.className = (sumRec - sumDesp) >= 0 ? 'text-green' : 'text-red';

    if (!list.length) {
      tbody.innerHTML = '';
      emptyEl.classList.remove('hidden');
      return;
    }

    emptyEl.classList.add('hidden');
    tbody.innerHTML = list.map(t => `
      <tr>
        <td>${formatDateBR(t.date)}</td>
        <td><strong>${escapeHTML(t.description)}</strong></td>
        <td><span class="badge badge-cat">${escapeHTML(t.category)}</span></td>
        <td><span class="badge badge-${t.type}">${t.type === 'receita' ? 'Receita' : 'Despesa'}</span></td>
        <td class="text-right ${t.type === 'receita' ? 'text-green' : 'text-red'}">
          <strong>${t.type === 'receita' ? '+' : '-'} ${formatBRL(t.amount)}</strong>
        </td>
        <td class="text-center">
          <div class="table-actions">
            <button type="button" class="btn-table edit" data-edit-tx="${t.id}">Editar</button>
            <button type="button" class="btn-table delete" data-del-tx="${t.id}">Excluir</button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  function openEditTransactionModal(id) {
    const tx = Storage.getTransactions().find(t => t.id === id);
    if (!tx) return;

    document.getElementById('edit-tx-id').value = tx.id;
    document.getElementById('edit-tx-type').value = tx.type;
    document.getElementById('edit-tx-descricao').value = tx.description;
    document.getElementById('edit-tx-valor').value = tx.amount;
    document.getElementById('edit-tx-data').value = tx.date;

    populateEditCategoryOptions(tx.type, tx.category);
    clearEditErrors();
    openModal('modal-edit-tx');
  }

  function populateEditCategoryOptions(type, selected) {
    const cats = Storage.getCategories()[type] || [];
    const sel = document.getElementById('edit-tx-categoria');
    sel.innerHTML = '';
    cats.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c;
      opt.textContent = c;
      sel.appendChild(opt);
    });
    if (selected && cats.includes(selected)) {
      sel.value = selected;
    }
  }

  function clearEditErrors() {
    ['err-edit-descricao', 'err-edit-valor', 'err-edit-data'].forEach(id => {
      document.getElementById(id).textContent = '';
    });
  }

  function exportFilteredCSV() {
    const list = getFilteredTransactions();
    if (!list.length) {
      showToast('Não há movimentações para exportar.', 'info');
      return;
    }
    const header = ['Data', 'Tipo', 'Categoria', 'Descrição', 'Valor (R$)'];
    const rows = list.map(t => [
      formatDateBR(t.date),
      t.type === 'receita' ? 'Receita' : 'Despesa',
      `"${t.category.replace(/"/g, '""')}"`,
      `"${t.description.replace(/"/g, '""')}"`,
      t.amount.toFixed(2).replace('.', ',')
    ]);
    const csv = [header.join(';'), ...rows.map(r => r.join(';'))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fincontrol_historico_${getTodayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Arquivo CSV exportado!');
  }

  // ---------- Planejamento ----------
  function renderPlanning() {
    const monthInput = document.getElementById('budget-month');
    if (!monthInput.value) monthInput.value = getCurrentMonthISO();
    const refMonth = monthInput.value;

    const budgets = Storage.getBudgets();
    const limitInput = document.getElementById('budget-global-limit');
    const threshSelect = document.getElementById('budget-alert-threshold');

    if (budgets.globalMonthlyLimit) {
      limitInput.value = budgets.globalMonthlyLimit;
    } else {
      limitInput.value = '';
    }
    threshSelect.value = String(budgets.alertThreshold);

    const txs = Storage.getTransactions().filter(t => t.type === 'despesa' && t.date.startsWith(refMonth));
    const totalSpent = txs.reduce((s, t) => s + t.amount, 0);

    const panel = document.getElementById('budget-global-progress');
    if (!budgets.globalMonthlyLimit) {
      panel.innerHTML = `<div class="empty-state">Defina um limite mensal acima para acompanhar seu orçamento em ${formatMonthLabel(refMonth)}.</div>`;
    } else {
      const limit = budgets.globalMonthlyLimit;
      const pct = (totalSpent / limit) * 100;
      const clamped = Math.min(100, pct);
      const status = pct >= 100 ? 'danger' : pct >= budgets.alertThreshold ? 'warning' : 'ok';
      const remaining = limit - totalSpent;

      panel.innerHTML = `
        <div class="progress-header">
          <strong>Utilizado em ${formatMonthLabel(refMonth)}: ${formatBRL(totalSpent)}</strong>
          <span>Meta: ${formatBRL(limit)}</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill ${status}" style="width: ${clamped.toFixed(1)}%"></div>
        </div>
        <div class="progress-meta">
          <span>${pct.toFixed(1)}% do orçamento</span>
          <span class="${remaining < 0 ? 'text-red' : 'text-green'}">
            ${remaining >= 0 ? `Restam ${formatBRL(remaining)}` : `Ultrapassado em ${formatBRL(Math.abs(remaining))}`}
          </span>
        </div>
      `;
    }

    // Category limits
    const catListEl = document.getElementById('budget-categories-list');
    const entries = Object.entries(budgets.categoryLimits || {});
    if (!entries.length) {
      catListEl.innerHTML = '<div class="empty-state">Nenhum limite por categoria configurado.</div>';
      return;
    }

    catListEl.innerHTML = entries.map(([cat, catLimit]) => {
      const catSpent = txs.filter(t => t.category === cat).reduce((s, t) => s + t.amount, 0);
      const pct = (catSpent / catLimit) * 100;
      const clamped = Math.min(100, pct);
      const status = pct >= 100 ? 'danger' : pct >= budgets.alertThreshold ? 'warning' : 'ok';

      return `
        <div class="budget-cat-item">
          <div class="budget-cat-top">
            <div>
              <strong>${escapeHTML(cat)}</strong>
              <span style="color:var(--text-muted); font-size:0.8rem"> — ${formatBRL(catSpent)} de ${formatBRL(catLimit)}</span>
            </div>
            <button type="button" class="cat-del-btn" data-remove-cat-budget="${escapeHTML(cat)}">Remover</button>
          </div>
          <div class="progress-track">
            <div class="progress-fill ${status}" style="width: ${clamped.toFixed(1)}%"></div>
          </div>
          <div class="progress-meta">
            <span>${pct.toFixed(1)}% utilizado</span>
            <span>${catSpent > catLimit ? 'Limite excedido!' : `Disponível: ${formatBRL(catLimit - catSpent)}`}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  // ---------- Relatórios ----------
  function populateReportYears() {
    const txs = Storage.getTransactions();
    const currentYear = new Date().getFullYear();
    const years = new Set([currentYear]);
    txs.forEach(t => {
      const y = Number(t.date.slice(0, 4));
      if (y) years.add(y);
    });
    const sorted = Array.from(years).sort((a, b) => b - a);
    const sel = document.getElementById('report-year');
    const prev = sel.value;
    sel.innerHTML = sorted.map(y => `<option value="${y}">${y}</option>`).join('');
    if (prev && sorted.includes(Number(prev))) sel.value = prev;
  }

  function renderReports() {
    populateReportYears();
    const periodType = document.getElementById('report-period-type').value;
    const monthInput = document.getElementById('report-month');
    if (!monthInput.value) monthInput.value = getCurrentMonthISO();

    document.getElementById('report-month-wrap').classList.toggle('hidden', periodType !== 'mensal');
    document.getElementById('report-year-wrap').classList.toggle('hidden', periodType !== 'anual');

    const allTxs = Storage.getTransactions();
    let filtered = [];
    let barLabels = [];
    let barInc = [];
    let barExp = [];

    if (periodType === 'mensal') {
      const ym = monthInput.value;
      filtered = allTxs.filter(t => t.date.startsWith(ym));
      document.getElementById('rep-bar-subtitle').textContent = `Resumo de ${formatMonthLabel(ym)}`;

      // Group by week of month (Sem 1..4)
      const weeks = ['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4+'];
      barLabels = weeks;
      barInc = [0, 0, 0, 0];
      barExp = [0, 0, 0, 0];
      filtered.forEach(t => {
        const day = Number(t.date.slice(8, 10));
        const idx = day <= 7 ? 0 : day <= 14 ? 1 : day <= 21 ? 2 : 3;
        if (t.type === 'receita') barInc[idx] += t.amount;
        else barExp[idx] += t.amount;
      });
    } else {
      const year = document.getElementById('report-year').value;
      filtered = allTxs.filter(t => t.date.startsWith(year + '-'));
      document.getElementById('rep-bar-subtitle').textContent = `Meses de ${year}`;

      const monthsShort = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
      barLabels = monthsShort;
      barInc = new Array(12).fill(0);
      barExp = new Array(12).fill(0);
      filtered.forEach(t => {
        const mIdx = Number(t.date.slice(5, 7)) - 1;
        if (mIdx >= 0 && mIdx < 12) {
          if (t.type === 'receita') barInc[mIdx] += t.amount;
          else barExp[mIdx] += t.amount;
        }
      });
    }

    const totalInc = filtered.filter(t => t.type === 'receita').reduce((s, t) => s + t.amount, 0);
    const totalExp = filtered.filter(t => t.type === 'despesa').reduce((s, t) => s + t.amount, 0);
    const net = totalInc - totalExp;
    const savingsRate = totalInc > 0 ? ((net / totalInc) * 100) : 0;

    document.getElementById('rep-receitas').textContent = formatBRL(totalInc);
    document.getElementById('rep-despesas').textContent = formatBRL(totalExp);
    const resEl = document.getElementById('rep-resultado');
    resEl.textContent = formatBRL(net);
    resEl.className = 'kpi-value ' + (net >= 0 ? 'text-green' : 'text-red');
    document.getElementById('rep-economia').textContent = `${savingsRate.toFixed(1)}%`;

    // Bar chart
    const hasBar = filtered.length > 0;
    document.getElementById('empty-report-bar').classList.toggle('hidden', hasBar);
    if (hasBar) {
      Charts.drawGroupedBarChart(document.getElementById('chart-report-bar'), barLabels, barInc, barExp);
    }

    // Donut chart (expenses by category)
    const expCatMap = {};
    filtered.filter(t => t.type === 'despesa').forEach(t => {
      expCatMap[t.category] = (expCatMap[t.category] || 0) + t.amount;
    });
    const donutData = Object.entries(expCatMap)
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);

    document.getElementById('empty-report-donut').classList.toggle('hidden', donutData.length > 0);
    Charts.drawDonutChart(
      document.getElementById('chart-report-donut'),
      document.getElementById('legend-report-donut'),
      donutData
    );

    // Line chart: Balance evolution over time (all transactions chronological)
    const chrono = [...allTxs].sort((a, b) => a.date.localeCompare(b.date));
    const hasLine = chrono.length > 0;
    document.getElementById('empty-report-line').classList.toggle('hidden', hasLine);
    if (hasLine) {
      const dateMap = new Map();
      chrono.forEach(t => {
        const delta = t.type === 'receita' ? t.amount : -t.amount;
        dateMap.set(t.date, (dateMap.get(t.date) || 0) + delta);
      });
      const lineLabels = [];
      const lineValues = [];
      let running = 0;
      dateMap.forEach((delta, dt) => {
        running += delta;
        lineLabels.push(formatDateBR(dt));
        lineValues.push(running);
      });
      Charts.drawLineChart(document.getElementById('chart-report-line'), lineLabels, lineValues);
    }

    // Category breakdown table
    const tbody = document.getElementById('report-category-table');
    const emptyTable = document.getElementById('report-table-empty');
    if (!filtered.length) {
      tbody.innerHTML = '';
      emptyTable.classList.remove('hidden');
      return;
    }

    emptyTable.classList.add('hidden');
    const grouped = {};
    filtered.forEach(t => {
      const key = `${t.type}::${t.category}`;
      if (!grouped[key]) grouped[key] = { type: t.type, category: t.category, count: 0, total: 0 };
      grouped[key].count++;
      grouped[key].total += t.amount;
    });

    const rows = Object.values(grouped).sort((a, b) => b.total - a.total);
    tbody.innerHTML = rows.map(r => {
      const base = r.type === 'receita' ? totalInc : totalExp;
      const pct = base > 0 ? ((r.total / base) * 100).toFixed(1) : '0.0';
      return `
        <tr>
          <td><strong>${escapeHTML(r.category)}</strong></td>
          <td><span class="badge badge-${r.type}">${r.type === 'receita' ? 'Receita' : 'Despesa'}</span></td>
          <td class="text-right">${r.count}</td>
          <td class="text-right ${r.type === 'receita' ? 'text-green' : 'text-red'}"><strong>${formatBRL(r.total)}</strong></td>
          <td class="text-right">${pct}%</td>
        </tr>
      `;
    }).join('');
  }

  // ---------- Renderização Geral ----------
  function renderCurrentView() {
    if (currentView === 'dashboard') renderDashboard();
    else if (currentView === 'receitas') renderRecentByType('receita', 'recent-receitas-list');
    else if (currentView === 'despesas') renderRecentByType('despesa', 'recent-despesas-list');
    else if (currentView === 'historico') renderHistory();
    else if (currentView === 'planejamento') renderPlanning();
    else if (currentView === 'relatorios') renderReports();
  }

  function renderAllDependentViews() {
    renderCurrentView();
    if (currentView !== 'receitas') renderRecentByType('receita', 'recent-receitas-list');
    if (currentView !== 'despesas') renderRecentByType('despesa', 'recent-despesas-list');
  }

  // ---------- Inicialização e Eventos ----------
  function init() {
    // Default dates
    const today = getTodayISO();
    document.getElementById('receita-data').value = today;
    document.getElementById('despesa-data').value = today;
    document.getElementById('budget-month').value = getCurrentMonthISO();
    document.getElementById('report-month').value = getCurrentMonthISO();

    populateCategorySelects();

    // Sidebar navigation
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    // Quick nav buttons (delegated so dynamic buttons also work)
    document.addEventListener('click', (e) => {
      const quickBtn = e.target.closest('[data-quick-nav]');
      if (quickBtn) {
        switchView(quickBtn.dataset.quickNav);
      }

      const closeModalBtn = e.target.closest('[data-close-modal]');
      if (closeModalBtn) {
        closeModal(closeModalBtn.dataset.closeModal);
      }

      const addCatBtn = e.target.closest('[data-add-category]');
      if (addCatBtn) {
        document.getElementById('new-cat-type').value = addCatBtn.dataset.addCategory;
        document.getElementById('err-new-category').textContent = '';
        renderCategoriesModal();
        openModal('modal-categories');
      }

      const delCatBtn = e.target.closest('[data-del-cat]');
      if (delCatBtn) {
        const catName = delCatBtn.dataset.delCat;
        const catType = delCatBtn.dataset.catType;
        askConfirmation(
          'Excluir Categoria',
          `Deseja realmente excluir a categoria "${catName}"?`,
          () => {
            const res = Storage.deleteCategory(catType, catName);
            if (!res.ok) {
              showToast(res.error, 'error');
              return;
            }
            populateCategorySelects();
            renderCategoriesModal();
            renderAllDependentViews();
            showToast('Categoria excluída.');
          }
        );
      }

      const editTxBtn = e.target.closest('[data-edit-tx]');
      if (editTxBtn) {
        openEditTransactionModal(editTxBtn.dataset.editTx);
      }

      const delTxBtn = e.target.closest('[data-del-tx]');
      if (delTxBtn) {
        const id = delTxBtn.dataset.delTx;
        askConfirmation(
          'Excluir Movimentação',
          'Tem certeza que deseja excluir esta movimentação? Esta ação não poderá ser desfeita.',
          () => {
            const res = Storage.deleteTransaction(id);
            if (res.ok) {
              showToast('Movimentação excluída.');
              renderAllDependentViews();
            }
          }
        );
      }

      const remCatBudgetBtn = e.target.closest('[data-remove-cat-budget]');
      if (remCatBudgetBtn) {
        Storage.removeCategoryBudget(remCatBudgetBtn.dataset.removeCatBudget);
        renderPlanning();
        showToast('Limite da categoria removido.');
      }
    });

    // Mobile sidebar controls
    document.getElementById('sidebar-toggle').addEventListener('click', openMobileSidebar);
    document.getElementById('sidebar-close').addEventListener('click', closeMobileSidebar);
    document.getElementById('sidebar-overlay').addEventListener('click', closeMobileSidebar);

    // Open categories modal from sidebar
    document.getElementById('btn-open-categories').addEventListener('click', () => {
      document.getElementById('err-new-category').textContent = '';
      renderCategoriesModal();
      openModal('modal-categories');
    });

    // New category form
    document.getElementById('form-new-category').addEventListener('submit', (e) => {
      e.preventDefault();
      const nameInput = document.getElementById('new-cat-name');
      const typeSelect = document.getElementById('new-cat-type');
      const errEl = document.getElementById('err-new-category');
      errEl.textContent = '';

      const res = Storage.addCategory(typeSelect.value, nameInput.value);
      if (!res.ok) {
        errEl.textContent = res.error;
        return;
      }

      nameInput.value = '';
      populateCategorySelects();
      renderCategoriesModal();
      showToast(`Categoria "${res.added}" adicionada!`);
    });

    // Receita form
    const formReceita = document.getElementById('form-receita');
    formReceita.addEventListener('submit', (e) => {
      e.preventDefault();
      handleTransactionSubmit('receita', formReceita, 'receita');
    });
    formReceita.addEventListener('reset', () => {
      setTimeout(() => {
        document.getElementById('receita-data').value = getTodayISO();
        clearFormErrors('receita');
      }, 0);
    });

    // Despesa form
    const formDespesa = document.getElementById('form-despesa');
    formDespesa.addEventListener('submit', (e) => {
      e.preventDefault();
      handleTransactionSubmit('despesa', formDespesa, 'despesa');
    });
    formDespesa.addEventListener('reset', () => {
      setTimeout(() => {
        document.getElementById('despesa-data').value = getTodayISO();
        clearFormErrors('despesa');
      }, 0);
    });

    // Edit transaction modal
    document.getElementById('edit-tx-type').addEventListener('change', (e) => {
      populateEditCategoryOptions(e.target.value);
    });

    document.getElementById('form-edit-tx').addEventListener('submit', (e) => {
      e.preventDefault();
      clearEditErrors();
      const id = document.getElementById('edit-tx-id').value;
      const res = Storage.updateTransaction(id, {
        type: document.getElementById('edit-tx-type').value,
        description: document.getElementById('edit-tx-descricao').value,
        amount: document.getElementById('edit-tx-valor').value,
        date: document.getElementById('edit-tx-data').value,
        category: document.getElementById('edit-tx-categoria').value
      });

      if (!res.ok) {
        if (res.errors) {
          if (res.errors.description) document.getElementById('err-edit-descricao').textContent = res.errors.description;
          if (res.errors.amount) document.getElementById('err-edit-valor').textContent = res.errors.amount;
          if (res.errors.date) document.getElementById('err-edit-data').textContent = res.errors.date;
        } else {
          showToast(res.error || 'Erro ao atualizar.', 'error');
        }
        return;
      }

      closeModal('modal-edit-tx');
      showToast('Movimentação atualizada com sucesso!');
      renderAllDependentViews();
    });

    // Confirmation modal action
    document.getElementById('btn-confirm-action').addEventListener('click', () => {
      closeModal('modal-confirm');
      if (typeof pendingConfirmCallback === 'function') {
        const cb = pendingConfirmCallback;
        pendingConfirmCallback = null;
        cb();
      }
    });

    // History filters
    ['filter-search', 'filter-type', 'filter-category', 'filter-start-date', 'filter-end-date'].forEach(id => {
      document.getElementById(id).addEventListener('input', renderHistory);
      document.getElementById(id).addEventListener('change', renderHistory);
    });

    document.getElementById('btn-clear-filters').addEventListener('click', () => {
      document.getElementById('filter-search').value = '';
      document.getElementById('filter-type').value = 'todos';
      document.getElementById('filter-category').value = 'todas';
      document.getElementById('filter-start-date').value = '';
      document.getElementById('filter-end-date').value = '';
      renderHistory();
    });

    document.getElementById('btn-export-csv').addEventListener('click', exportFilteredCSV);

    // Budget planning forms
    document.getElementById('budget-month').addEventListener('change', renderPlanning);

    document.getElementById('form-budget-global').addEventListener('submit', (e) => {
      e.preventDefault();
      const errEl = document.getElementById('err-budget-global');
      errEl.textContent = '';
      const limit = document.getElementById('budget-global-limit').value;
      const threshold = document.getElementById('budget-alert-threshold').value;
      const res = Storage.setGlobalBudget(limit, threshold);
      if (!res.ok) {
        errEl.textContent = res.error;
        return;
      }
      showToast('Limite mensal salvo com sucesso!');
      renderPlanning();
    });

    document.getElementById('btn-remove-global-budget').addEventListener('click', () => {
      Storage.clearGlobalBudget();
      document.getElementById('budget-global-limit').value = '';
      showToast('Limite mensal removido.');
      renderPlanning();
    });

    document.getElementById('form-budget-category').addEventListener('submit', (e) => {
      e.preventDefault();
      const errEl = document.getElementById('err-budget-cat');
      errEl.textContent = '';
      const cat = document.getElementById('budget-cat-select').value;
      const limit = document.getElementById('budget-cat-limit').value;
      const res = Storage.setCategoryBudget(cat, limit);
      if (!res.ok) {
        errEl.textContent = res.error;
        return;
      }
      document.getElementById('budget-cat-limit').value = '';
      showToast(`Limite definido para "${cat}".`);
      renderPlanning();
    });

    // Reports controls
    document.getElementById('report-period-type').addEventListener('change', renderReports);
    document.getElementById('report-month').addEventListener('change', renderReports);
    document.getElementById('report-year').addEventListener('change', renderReports);
    document.getElementById('btn-print-report').addEventListener('click', () => window.print());

    // Redraw charts on resize
    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (currentView === 'dashboard' || currentView === 'relatorios') {
          renderCurrentView();
        }
      }, 150);
    });

    // Initial render
    renderDashboard();
  }

  document.addEventListener('DOMContentLoaded', init);
})();

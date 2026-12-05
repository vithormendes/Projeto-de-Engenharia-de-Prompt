/**
 * FinControlCharts — Gráficos interativos em Canvas HTML5 (Alta resolução + Tooltip).
 * Sem dependências externas, funcionando 100% offline.
 */
(function (global) {
  'use strict';

  const PALETTE = [
    '#1d4ed8', '#10b981', '#0ea5e9', '#6366f1',
    '#f59e0b', '#ef4444', '#14b8a6', '#8b5cf6',
    '#ec4899', '#64748b'
  ];

  function formatBRL(value) {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value || 0);
  }

  function formatShortBRL(value) {
    const abs = Math.abs(value);
    if (abs >= 1000000) return (value / 1000000).toFixed(1).replace('.', ',') + 'M';
    if (abs >= 1000) return (value / 1000).toFixed(1).replace('.', ',') + 'k';
    return value.toFixed(0);
  }

  function getOrCreateTooltip() {
    let tip = document.getElementById('fincontrol-chart-tooltip');
    if (!tip) {
      tip = document.createElement('div');
      tip.id = 'fincontrol-chart-tooltip';
      tip.style.position = 'fixed';
      tip.style.pointerEvents = 'none';
      tip.style.background = 'rgba(15, 23, 42, 0.94)';
      tip.style.color = '#ffffff';
      tip.style.padding = '8px 11px';
      tip.style.borderRadius = '7px';
      tip.style.fontSize = '12px';
      tip.style.lineHeight = '1.45';
      tip.style.boxShadow = '0 8px 20px rgba(0,0,0,0.22)';
      tip.style.zIndex = '100';
      tip.style.display = 'none';
      document.body.appendChild(tip);
    }
    return tip;
  }

  function setupCanvas(canvas) {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(rect.width || canvas.parentElement.clientWidth || 300, 180);
    const height = Math.max(rect.height || canvas.parentElement.clientHeight || 240, 160);
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, width, height };
  }

  function drawGroupedBarChart(canvas, labels, incomeData, expenseData) {
    if (!canvas) return;
    const { ctx, width, height } = setupCanvas(canvas);
    ctx.clearRect(0, 0, width, height);

    const pad = { top: 24, right: 16, bottom: 38, left: 58 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const maxVal = Math.max(10, ...incomeData, ...expenseData);
    const niceMax = Math.ceil(maxVal / Math.pow(10, Math.floor(Math.log10(maxVal)) || 1)) *
      Math.pow(10, Math.floor(Math.log10(maxVal)) || 1);
    const yMax = niceMax > 0 ? niceMax : 100;

    // Gridlines & Y labels
    const steps = 4;
    ctx.font = '11px Inter, Segoe UI, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (let i = 0; i <= steps; i++) {
      const val = (yMax / steps) * i;
      const y = pad.top + plotH - (plotH * (val / yMax));
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();

      ctx.fillStyle = '#64748b';
      ctx.fillText('R$ ' + formatShortBRL(val), pad.left - 8, y);
    }

    const groupCount = labels.length || 1;
    const groupW = plotW / groupCount;
    const barW = Math.min(24, Math.max(8, (groupW - 16) / 2.4));
    const gap = Math.min(6, barW * 0.3);

    const hitBoxes = [];

    labels.forEach((label, i) => {
      const centerX = pad.left + groupW * i + groupW / 2;
      const inc = incomeData[i] || 0;
      const exp = expenseData[i] || 0;

      const incH = (inc / yMax) * plotH;
      const expH = (exp / yMax) * plotH;

      const incX = centerX - barW - gap / 2;
      const expX = centerX + gap / 2;
      const incY = pad.top + plotH - incH;
      const expY = pad.top + plotH - expH;

      // Income bar (green)
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.roundRect(incX, incY, barW, incH, [4, 4, 0, 0]);
      ctx.fill();

      // Expense bar (blue/reddish or blue-slate? Use red/coral or blue? Let's use #2563eb for expense? No, green=receita, red=#ef4444 or #1d4ed8? Wait: green=receita, #ef4444=despesa is super intuitive, and blue is used for balance/axis/theme)
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.roundRect(expX, expY, barW, expH, [4, 4, 0, 0]);
      ctx.fill();

      // X label
      ctx.fillStyle = '#475569';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(label, centerX, pad.top + plotH + 10);

      hitBoxes.push({
        x: pad.left + groupW * i,
        w: groupW,
        label,
        inc,
        exp
      });
    });

    // Legend top-right
    ctx.font = '11px Inter, Segoe UI, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const legY = 10;
    ctx.fillStyle = '#10b981';
    ctx.fillRect(width - 155, legY - 4, 10, 10);
    ctx.fillStyle = '#334155';
    ctx.fillText('Receitas', width - 140, legY + 1);

    ctx.fillStyle = '#ef4444';
    ctx.fillRect(width - 80, legY - 4, 10, 10);
    ctx.fillStyle = '#334155';
    ctx.fillText('Despesas', width - 65, legY + 1);

    // Interactive tooltip
    const tip = getOrCreateTooltip();
    canvas.onmousemove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      if (my < pad.top || my > pad.top + plotH) {
        tip.style.display = 'none';
        return;
      }
      const hit = hitBoxes.find(b => mx >= b.x && mx <= b.x + b.w);
      if (!hit) {
        tip.style.display = 'none';
        return;
      }
      tip.innerHTML = `<strong>${hit.label}</strong><br>` +
        `<span style="color:#6ee7b7">Receitas:</span> ${formatBRL(hit.inc)}<br>` +
        `<span style="color:#fca5a5">Despesas:</span> ${formatBRL(hit.exp)}<br>` +
        `Saldo: ${formatBRL(hit.inc - hit.exp)}`;
      tip.style.left = (e.clientX + 12) + 'px';
      tip.style.top = (e.clientY - 12) + 'px';
      tip.style.display = 'block';
    };
    canvas.onmouseleave = () => { tip.style.display = 'none'; };
  }

  function drawDonutChart(canvas, legendEl, items) {
    if (!canvas) return;
    const { ctx, width, height } = setupCanvas(canvas);
    ctx.clearRect(0, 0, width, height);

    const total = items.reduce((s, it) => s + it.value, 0);
    if (legendEl) legendEl.innerHTML = '';
    if (!items.length || total <= 0) return;

    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.max(40, Math.min(width, height) / 2 - 14);
    const innerRadius = radius * 0.58;

    let startAngle = -Math.PI / 2;
    const slices = [];

    items.forEach((item, idx) => {
      const color = PALETTE[idx % PALETTE.length];
      const angle = (item.value / total) * Math.PI * 2;
      const endAngle = startAngle + angle;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();

      // White separator
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      slices.push({
        startAngle,
        endAngle,
        label: item.label,
        value: item.value,
        pct: ((item.value / total) * 100).toFixed(1),
        color
      });

      if (legendEl) {
        const row = document.createElement('div');
        row.className = 'legend-item';
        row.innerHTML = `
          <div class="legend-left">
            <span class="legend-dot" style="background:${color}"></span>
            <span class="legend-name" title="${item.label}">${item.label}</span>
          </div>
          <span class="legend-val">${((item.value / total) * 100).toFixed(0)}%</span>
        `;
        legendEl.appendChild(row);
      }

      startAngle = endAngle;
    });

    // Cut inner circle
    ctx.beginPath();
    ctx.arc(cx, cy, innerRadius, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Center total text
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#64748b';
    ctx.font = '11px Inter, Segoe UI, sans-serif';
    ctx.fillText('Total', cx, cy - 10);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 13px Inter, Segoe UI, sans-serif';
    ctx.fillText(formatBRL(total), cx, cy + 8);

    const tip = getOrCreateTooltip();
    canvas.onmousemove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const dx = (e.clientX - rect.left) - cx;
      const dy = (e.clientY - rect.top) - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < innerRadius || dist > radius) {
        tip.style.display = 'none';
        return;
      }
      let ang = Math.atan2(dy, dx);
      if (ang < -Math.PI / 2) ang += Math.PI * 2;
      const hit = slices.find(s => ang >= s.startAngle && ang <= s.endAngle);
      if (!hit) {
        tip.style.display = 'none';
        return;
      }
      tip.innerHTML = `<strong>${hit.label}</strong><br>${formatBRL(hit.value)} (${hit.pct}%)`;
      tip.style.left = (e.clientX + 12) + 'px';
      tip.style.top = (e.clientY - 12) + 'px';
      tip.style.display = 'block';
    };
    canvas.onmouseleave = () => { tip.style.display = 'none'; };
  }

  function drawLineChart(canvas, labels, values) {
    if (!canvas) return;
    const { ctx, width, height } = setupCanvas(canvas);
    ctx.clearRect(0, 0, width, height);

    if (!labels.length) return;

    const pad = { top: 24, right: 22, bottom: 38, left: 64 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    let minVal = Math.min(0, ...values);
    let maxVal = Math.max(0, ...values);
    if (minVal === maxVal) {
      maxVal = minVal + 100;
    }
    const range = maxVal - minVal;
    minVal -= range * 0.1;
    maxVal += range * 0.1;
    const totalRange = maxVal - minVal;

    // Gridlines
    const steps = 4;
    ctx.font = '11px Inter, Segoe UI, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (let i = 0; i <= steps; i++) {
      const val = minVal + (totalRange / steps) * i;
      const y = pad.top + plotH - ((val - minVal) / totalRange) * plotH;
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();

      ctx.fillStyle = '#64748b';
      ctx.fillText('R$ ' + formatShortBRL(val), pad.left - 8, y);
    }

    // Zero line if inside range
    if (minVal < 0 && maxVal > 0) {
      const zeroY = pad.top + plotH - ((0 - minVal) / totalRange) * plotH;
      ctx.strokeStyle = '#94a3b8';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(pad.left, zeroY);
      ctx.lineTo(pad.left + plotW, zeroY);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const points = values.map((v, i) => {
      const x = labels.length === 1
        ? pad.left + plotW / 2
        : pad.left + (plotW / (labels.length - 1)) * i;
      const y = pad.top + plotH - ((v - minVal) / totalRange) * plotH;
      return { x, y, label: labels[i], value: v };
    });

    // Area fill
    if (points.length > 1) {
      const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
      grad.addColorStop(0, 'rgba(29, 78, 216, 0.22)');
      grad.addColorStop(1, 'rgba(29, 78, 216, 0.01)');

      ctx.beginPath();
      ctx.moveTo(points[0].x, pad.top + plotH);
      points.forEach(p => ctx.lineTo(p.x, p.y));
      ctx.lineTo(points[points.length - 1].x, pad.top + plotH);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    }

    // Line stroke
    ctx.beginPath();
    points.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Points & X labels (skip some labels if crowded)
    const maxLabels = Math.max(2, Math.floor(plotW / 70));
    const step = Math.ceil(points.length / maxLabels);

    points.forEach((p, idx) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = p.value >= 0 ? '#10b981' : '#ef4444';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (idx % step === 0 || idx === points.length - 1) {
        ctx.fillStyle = '#475569';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(p.label, p.x, pad.top + plotH + 10);
      }
    });

    const tip = getOrCreateTooltip();
    canvas.onmousemove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      let nearest = null;
      let minDist = 28;
      points.forEach(p => {
        const d = Math.abs(mx - p.x);
        if (d < minDist) {
          minDist = d;
          nearest = p;
        }
      });
      if (!nearest) {
        tip.style.display = 'none';
        return;
      }
      tip.innerHTML = `<strong>${nearest.label}</strong><br>Saldo: ${formatBRL(nearest.value)}`;
      tip.style.left = (e.clientX + 12) + 'px';
      tip.style.top = (e.clientY - 12) + 'px';
      tip.style.display = 'block';
    };
    canvas.onmouseleave = () => { tip.style.display = 'none'; };
  }

  global.FinControlCharts = {
    drawGroupedBarChart,
    drawDonutChart,
    drawLineChart
  };
})(window);

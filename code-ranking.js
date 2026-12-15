/* =========================================================================
   DATA-RANKING.JS: TRUNG TÂM DỮ LIỆU - TAB 1 (RANKING SX SUB, BIỂU ĐỒ & PO)
   ========================================================================= */
function parseHorizontalSheet(sheet) {
  const rawRows = XLSX.utils.sheet_to_json(sheet, { header: 1 });
  if (rawRows.length < 6) return [];

  let years = [], months = [], weeks = [], dates = [], dows = [], plans = [], oks = [], ngs = [], statuses = [];
  
  for (let r = 0; r < rawRows.length; r++) {
    const row = rawRows[r];
    const rowTitle = String(row[0] || "").trim().toLowerCase();
    if (rowTitle.includes("year")) years = row;
    else if (rowTitle.includes("month")) months = row;
    else if (rowTitle.includes("week")) weeks = row;
    else if (rowTitle.includes("date")) dates = row;
    else if (rowTitle === "plan") plans = row;
    else if (rowTitle === "ok") oks = row;
    else if (rowTitle.includes("qty ml") || rowTitle.includes("ng")) ngs = row;
    else if (rowTitle.includes("status")) statuses = row;
  }

  const resultRecords = [];
  const maxCols = Math.max(...rawRows.map(row => row.length));

  for (let c = 1; c < maxCols; c++) {
    const planVal = Number(plans[c] || 0);
    const dateValRaw = dates[c];
    
    if (planVal > 0 && dateValRaw !== undefined && dateValRaw !== null && dateValRaw !== "") {
      let formattedDate = "";
      let y = Number(years[c] || 2026);
      let m = Number(months[c] || 11);
      let d = 1;

      if (typeof dateValRaw === "number") {
        const utcDays = Math.floor(dateValRaw - 25569);
        const dateInfo = new Date(utcDays * 86400 * 1000);
        y = dateInfo.getUTCFullYear();
        m = dateInfo.getUTCMonth() + 1;
        d = dateInfo.getUTCDate();
        formattedDate = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      } else if (dateValRaw instanceof Date) {
        y = dateValRaw.getFullYear();
        m = dateValRaw.getMonth() + 1;
        d = dateValRaw.getDate();
        formattedDate = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      } else {
        const dateStr = String(dateValRaw).trim();
        const parsedD = new Date(dateStr);
        if (!isNaN(parsedD)) {
          y = parsedD.getFullYear();
          m = parsedD.getMonth() + 1;
          d = parsedD.getDate();
          formattedDate = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        } else {
          const dayMatch = dateStr.match(/\b([1-9]|[12][0-9]|3[01])\b/);
          if (dayMatch) d = parseInt(dayMatch[1]);
          formattedDate = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        }
      }

      const okVal = Number(oks[c] || 0);
      const ngVal = Number(ngs[c] || (planVal - okVal));

      resultRecords.push({
        year: y,
        month: m,
        week: Number(weeks[c] || 47),
        date: formattedDate,
        dow: "Mon",
        plan: planVal,
        ok: okVal,
        ng: ngVal,
        rate: planVal > 0 ? okVal / planVal : 1,
        status: String(statuses[c] || "ON")
      });
    }
  }

  return resultRecords.length > 0 ? resultRecords : XLSX.utils.sheet_to_json(sheet);
}

/* =========================================================================
   TAB 1 - RANKING SX SUB
   ========================================================================= */
function renderTab1Ranking() {
  const categories = [
    { key: "ontime", label: "Ontime" },
    { key: "ckd_pcell", label: "ML CKD, Pcell" },
    { key: "ml_svc", label: "ML SVC" }
  ];

  let maxDateStr = "";
  categories.forEach(c => {
    const valid = getValidRecords(c.key);
    valid.forEach(r => {
      if (r.date && (!maxDateStr || r.date > maxDateStr)) {
        maxDateStr = r.date;
      }
    });
  });

  let latestWeek = 47;
  let latestYear = 2026;
  if (maxDateStr) {
    const dt = new Date(maxDateStr);
    latestYear = dt.getFullYear();
    latestWeek = Math.ceil((((dt - new Date(dt.getFullYear(), 0, 1)) / 86400000) + new Date(dt.getFullYear(), 0, 1).getDay() + 1) / 7);
  }

  const rowsHtml = categories.map(cat => {
    const valid = getValidRecords(cat.key);
    const weekRows = valid.filter(r => r.year === latestYear && r.week === latestWeek);
    const yearRows = valid.filter(r => r.year === latestYear);

    const wPlan = weekRows.reduce((s, r) => s + (r.plan || 0), 0);
    const wOk = weekRows.reduce((s, r) => s + (r.ok || 0), 0);
    const wRate = wPlan > 0 ? wOk / wPlan : 0;

    const yPlan = yearRows.reduce((s, r) => s + (r.plan || 0), 0);
    const yOk = yearRows.reduce((s, r) => s + (r.ok || 0), 0);
    const yRate = yPlan > 0 ? yOk / yPlan : 0;

    const wColorClass = getRateClass(wRate);
    const yColorClass = getRateClass(yRate);

    return `
      <tr>
        <td class="fw-bold text-left">${cat.label}</td>
        <td class="fw-bold">100%</td>
        <td class="cell-link ${wColorClass}" onclick="openCategoryChart('${cat.key}', '${cat.label}', 'overview')">
          ${formatPct(wRate)}
        </td>
        <td class="fw-bold ${wColorClass}">${formatPct(wRate)}</td>
        <td class="cell-link ${yColorClass}" onclick="openCategoryChart('${cat.key}', '${cat.label}', 'overview')">
          ${formatPct(yRate)}
        </td>
        <td class="fw-bold ${yColorClass}">${formatPct(yRate)}</td>
      </tr>
    `;
  }).join("");

  document.getElementById("appMain").innerHTML = `
    <div class="view-container">
      <div class="view-header">
        <div class="view-title">RANKING SX SUB</div>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Hạng mục</th>
              <th>Mục tiêu</th>
              <th>Kết quả W${latestWeek}</th>
              <th>Tỷ lệ Đạt (Tuần)</th>
              <th>Kết quả năm ${latestYear}</th>
              <th>Tỷ lệ Đạt (Năm)</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

/* =========================================================================
   BIỂU ĐỒ CỘT (RANKING & 3 MỤC ĐẦU KPI)
   ========================================================================= */
function openCategoryChart(catKey, catLabel, defaultMode = "overview") {
  pushView(renderCategoryChart, {
    catKey,
    catLabel,
    mode: defaultMode || "overview",
    fromDate: "",
    toDate: ""
  });
}

function aggregateByMode(records, mode, fromDate, toDate) {
  let filtered = records.filter(r => (r.plan || 0) > 0);
  if (fromDate) filtered = filtered.filter(r => r.date >= fromDate);
  if (toDate) filtered = filtered.filter(r => r.date <= toDate);

  const groups = new Map();
  filtered.forEach(r => {
    let groupKey = "";
    let groupLabel = "";
    if (mode === "year") {
      groupKey = `${r.year}`;
      groupLabel = `Năm ${r.year}`;
    } else if (mode === "month") {
      groupKey = `${r.year}-${String(r.month).padStart(2, "0")}`;
      groupLabel = `T${r.month}/${r.year}`;
    } else if (mode === "week") {
      groupKey = `${r.year}-W${String(r.week).padStart(2, "0")}`;
      groupLabel = `W${r.week}`;
    } else {
      groupKey = r.date;
      groupLabel = r.date ? r.date.slice(5) : "";
    }

    if (!groups.has(groupKey)) {
      groups.set(groupKey, { key: groupKey, label: groupLabel, plan: 0, ok: 0, ng: 0, dates: [] });
    }
    const g = groups.get(groupKey);
    g.plan += Number(r.plan || 0);
    g.ok += Number(r.ok || 0);
    g.ng += (r.ng !== undefined ? Number(r.ng || 0) : (Number(r.plan || 0) - Number(r.ok || 0)));
    if (r.date) g.dates.push(r.date);
  });

  let arr = Array.from(groups.values()).sort((a, b) => a.key.localeCompare(b.key));

  if (!fromDate && !toDate) {
    if (arr.length > 7) arr = arr.slice(-7);
  }

  arr.forEach(item => {
    item.rate = item.plan > 0 ? item.ok / item.plan : 1;
  });
  return arr;
}

function groupRecordsByPeriod(records, periodType) {
  const groups = new Map();
  records.forEach(r => {
    let key = "", label = "";
    if (periodType === "year") {
      key = `${r.year}`;
      label = `Năm ${r.year}`;
    } else if (periodType === "month") {
      key = `${r.year}-${String(r.month).padStart(2, "0")}`;
      label = `T${r.month}/${r.year}`;
    } else if (periodType === "week") {
      key = `${r.year}-W${String(r.week).padStart(2, "0")}`;
      label = `W${r.week}`;
    }

    if (!groups.has(key)) {
      groups.set(key, { key, label, plan: 0, ok: 0, ng: 0, dates: [] });
    }
    const g = groups.get(key);
    g.plan += Number(r.plan || 0);
    g.ok += Number(r.ok || 0);
    g.ng += (r.ng !== undefined ? Number(r.ng || 0) : (Number(r.plan || 0) - Number(r.ok || 0)));
    if (r.date) g.dates.push(r.date);
  });

  return Array.from(groups.values())
    .sort((a, b) => a.key.localeCompare(b.key))
    .map(item => ({ ...item, rate: item.plan > 0 ? item.ok / item.plan : 1 }));
}

function buildOverviewSeries(records) {
  const valid = records.filter(r => (r.plan || 0) > 0);
  return [
    ...groupRecordsByPeriod(valid, "year").slice(-1),
    ...groupRecordsByPeriod(valid, "month").slice(-3),
    ...groupRecordsByPeriod(valid, "week").slice(-3)
  ];
}

function renderCategoryChart(state) {
  const { catKey, catLabel, mode, fromDate, toDate } = state;

  const valid = getValidRecords(catKey);
  const series = mode === "overview"
    ? buildOverviewSeries(valid)
    : aggregateByMode(valid, mode, fromDate, toDate);
  state.currentSeries = series;

  const barsHtml = series.map((item, idx) => {
    const heightPct = Math.max(12, Math.round(item.rate * 100));
    const rateColor = getRateHex(item.rate);
    return `
      <div class="bar-col-wrap" onclick="openTimeDetailTable(${idx})" title="Click để xem bảng tổng hợp chi tiết">
        <div class="bar-label-top" style="color:${rateColor}">${formatPct(item.rate)}</div>
        <div class="bar-rect" style="height:${heightPct}%; background:${rateColor};"></div>
      </div>
    `;
  }).join("");

  const xLabelsHtml = series.map(item => `<div class="bar-x-item">${item.label}</div>`).join("");

  document.getElementById("appMain").innerHTML = `
    <div class="view-container">
      <div class="view-header">
        <div></div>
        <button class="btn btn-ok" onclick="popView()">OK</button>
      </div>

      <div class="filter-bar">
        <span class="fw-bold" style="font-size:13px;">Chế độ xem:</span>
        <button class="mode-btn ${mode === 'overview' ? 'active' : ''}" onclick="updateChartFilter('overview')">TỔNG QUAN</button>
        <button class="mode-btn ${mode === 'year' ? 'active' : ''}" onclick="updateChartFilter('year')">NĂM</button>
        <button class="mode-btn ${mode === 'month' ? 'active' : ''}" onclick="updateChartFilter('month')">THÁNG</button>
        <button class="mode-btn ${mode === 'week' ? 'active' : ''}" onclick="updateChartFilter('week')">TUẦN</button>
        <button class="mode-btn ${mode === 'date' ? 'active' : ''}" onclick="updateChartFilter('date')">NGÀY</button>
        <span style="margin-left:12px;font-size:13px;font-weight:700;">Từ ngày:</span>
        <input type="date" id="inpFromDate" class="date-input" value="${fromDate}" onchange="applyCustomDateRange()" />
        <span style="font-size:13px;font-weight:700;">Đến ngày:</span>
        <input type="date" id="inpToDate" class="date-input" value="${toDate}" onchange="applyCustomDateRange()" />
      </div>

      <div class="chart-canvas-box">
        <div class="bars-area">${barsHtml}</div>
        <div class="bar-x-labels">${xLabelsHtml}</div>
      </div>
    </div>
  `;
}

function updateChartFilter(newMode) {
  const current = viewStack[viewStack.length - 1];
  current.state.mode = newMode;
  renderCategoryChart(current.state);
}

function applyCustomDateRange() {
  const current = viewStack[viewStack.length - 1];
  current.state.fromDate = document.getElementById("inpFromDate").value;
  current.state.toDate = document.getElementById("inpToDate").value;
  if ((current.state.fromDate || current.state.toDate) && current.state.mode === "overview") {
    current.state.mode = "date";
  }
  renderCategoryChart(current.state);
}

/* =========================================================================
   BẢNG CHI TIẾT & PO SVC
   ========================================================================= */
function openTimeDetailTable(clickedIdx) {
  const currentChart = viewStack[viewStack.length - 1];
  const { catKey, catLabel, currentSeries } = currentChart.state;
  pushView(renderTimeDetailTable, {
    catKey,
    catLabel,
    series: currentSeries,
    selectedIdx: clickedIdx
  });
}

function renderTimeDetailTable(state) {
  const { catKey, catLabel, series, selectedIdx } = state;

  const headerCols = series.map((s, i) =>
    `<th style="${i === selectedIdx ? 'background:#0284c7;' : ''}">${s.label}</th>`
  ).join("");

  const planCols = series.map(s => `<td>${formatNum(s.plan)}</td>`).join("");
  const okCols = series.map(s => `<td>${formatNum(s.ok)}</td>`).join("");

  const ngCols = series.map((s, idx) => {
    const isZero = Math.round(s.ng) === 0;
    const cls = isZero ? "val-green" : "val-red";
    return `<td class="cell-link ${cls}" onclick="handleQtyNgClick(${idx})">${formatNum(s.ng)}</td>`;
  }).join("");

  const rateCols = series.map(s => {
    const cls = getRateClass(s.rate);
    return `<td class="fw-bold ${cls}">${formatPct(s.rate)}</td>`;
  }).join("");

  document.getElementById("appMain").innerHTML = `
    <div class="view-container">
      <div class="view-header">
        <div class="view-title">CHI TIẾT TỔNG HỢP - ${catLabel.toUpperCase()}</div>
        <button class="btn btn-ok" onclick="popView()">OK</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Mốc thời gian</th>
              ${headerCols}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="fw-bold text-left">Total Qty Plan</td>
              ${planCols}
            </tr>
            <tr>
              <td class="fw-bold text-left">Total Qty OK</td>
              ${okCols}
            </tr>
            <tr>
              <td class="fw-bold text-left">Total Qty NG</td>
              ${ngCols}
            </tr>
            <tr>
              <td class="fw-bold text-left">Rate OK</td>
              ${rateCols}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function handleQtyNgClick(idx) {
  const current = viewStack[viewStack.length - 1];
  const { catKey, series } = current.state;
  const item = series[idx];
  const isZero = Math.round(item.ng) === 0;

  if (isZero) {
    pushView(renderFullBannerView, {
      title: `TRẠNG THÁI CHỈ SỐ (${item.label})`,
      message: "CHỈ SỐ OK",
      color: "#16a34a"
    });
  } else {
    pushView(renderPoDetailView, { catKey, item });
  }
}

function renderFullBannerView(state) {
  document.getElementById("appMain").innerHTML = `
    <div class="view-container">
      <div class="view-header">
        <div class="view-title">${state.title}</div>
        ${viewStack.length > 1 ? `<button class="btn btn-ok" onclick="popView()">OK</button>` : ``}
      </div>
      <div class="fullscreen-banner">
        <div class="banner-text" style="color:${state.color};">${state.message}</div>
      </div>
    </div>
  `;
}

function renderPoDetailView(state) {
  const { catKey, item } = state;
  const poConfigMap = {
    ontime: { dbKey: "po_ontime", rankingKey: "ontime", title: "CHI TIẾT PO ONTIME" },
    ckd_pcell: { dbKey: "po_ckd_pcell", rankingKey: "ckd_pcell", title: "CHI TIẾT PO CKD, PCELL" },
    ml_svc: { dbKey: "po_svc", rankingKey: "ml_svc", title: "CHI TIẾT PO SVC" }
  };

  const cfg = poConfigMap[catKey] || poConfigMap.ml_svc;
  const sourceList = DB[cfg.dbKey] || [];
  const rankingList = getValidRecords(cfg.rankingKey);

  const dateSet = new Set(item.dates || []);
  let targetWeek = null;
  let targetYear = null;
  let targetMonth = null;

  if (item.key && /^\d{4}-W\d{2}$/.test(item.key)) {
    const [yStr, wStr] = item.key.split("-W");
    targetYear = parseInt(yStr, 10);
    targetWeek = parseInt(wStr, 10);
  } else if (item.label && /^W\d+$/i.test(item.label.trim())) {
    targetWeek = parseInt(item.label.trim().replace(/\D/g, ""), 10);
    const sampleDate = (item.dates && item.dates[0]) || (rankingList[rankingList.length - 1]?.date);
    if (sampleDate) targetYear = new Date(sampleDate).getFullYear();
  } else if (item.key && /^\d{4}-\d{2}$/.test(item.key)) {
    const [yStr, mStr] = item.key.split("-");
    targetYear = parseInt(yStr, 10);
    targetMonth = parseInt(mStr, 10);
  } else if (item.key && /^\d{4}$/.test(item.key)) {
    targetYear = parseInt(item.key, 10);
  }

  rankingList.forEach(r => {
    if (!r.date) return;
    if (targetWeek !== null && r.week === targetWeek && (!targetYear || r.year === targetYear)) {
      dateSet.add(r.date);
    } else if (targetMonth !== null && r.month === targetMonth && r.year === targetYear) {
      dateSet.add(r.date);
    } else if (targetWeek === null && targetMonth === null && targetYear !== null && r.year === targetYear) {
      dateSet.add(r.date);
    }
  });

  const calcWeek = (isoDate) => {
    const d = new Date(isoDate + "T00:00:00");
    if (isNaN(d)) return null;
    const utc = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dayNum = utc.getUTCDay() || 7;
    utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
    return Math.ceil((((utc - yearStart) / 86400000) + 1) / 7);
  };

  let matchedPOs = sourceList.filter(row => {
    const planDate = row._normPlanDate || "";
    if (!planDate) return false;
    if (dateSet.has(planDate)) return true;

    const d = new Date(planDate + "T00:00:00");
    if (isNaN(d)) return false;
    const yr = d.getFullYear();
    const mo = d.getMonth() + 1;
    const wk = calcWeek(planDate);

    if (targetWeek !== null) {
      return wk === targetWeek && (!targetYear || yr === targetYear);
    }
    if (targetMonth !== null) {
      return yr === targetYear && mo === targetMonth;
    }
    if (targetYear !== null) {
      return yr === targetYear;
    }
    return false;
  });

  const ngOnly = matchedPOs.filter(r => {
    const rem = safeNum(r["Remain Q'ty"] ?? r["Remain Q.ty"] ?? r["remain q.ty"] ?? r["Remain Qty"] ?? 0);
    const rk = String(r["Ranking"] || r["ranking"] || "").trim().toUpperCase();
    return rem > 0 || (rk !== "" && rk !== "OK");
  });
  if (ngOnly.length > 0) matchedPOs = ngOnly;

  const isSvc = catKey === "ml_svc";

  function getRankingClass(rankVal) {
    const val = String(rankVal || "").trim().toLowerCase();
    if (val === "ok") return "rank-ok";
    if (val.includes("pending")) return "rank-pending";
    if (val === "ng") return "rank-ng";
    return "";
  }

  const tableHeadHtml = isSvc
    ? `<tr>
        <th>Plan date</th>
        <th>Model Desc</th>
        <th>Basic Model</th>
        <th>Model code</th>
        <th>PO Type</th>
        <th>PO</th>
        <th>Plan Qty</th>
        <th>Pro. Qty</th>
        <th>Remain Q.ty (Qty NG)</th>
        <th>Nguyên nhân</th>
        <th>Note</th>
        <th>Ranking</th>
      </tr>`
    : `<tr>
        <th>Plan Date</th>
        <th>Model Desc.</th>
        <th>Basic Model</th>
        <th>Model Code</th>
        <th>PO Type</th>
        <th>PO</th>
        <th>Plan Q'ty</th>
        <th>Production Q'ty</th>
        <th>Remain Q'ty (Qty NG)</th>
        <th>Plan Status</th>
        <th>TO Plan Start Date</th>
        <th>Ranking</th>
      </tr>`;

  const rowsHtml = matchedPOs.length === 0
    ? `<tr><td colspan="12" style="padding:20px; color:#64748b; font-weight:600;">Không có dữ liệu PO phát sinh trong mốc thời gian ${item.label}</td></tr>`
    : matchedPOs.map(r => {
        const pDate = r._normPlanDate || r["Plan Date"] || r["Plan date"] || "";
        const mDesc = r["Model Desc."] || r["Model Desc"] || r["model desc"] || "";
        const bModel = r["Basic Model"] || r["basic model"] || "";
        const mCode = r["Model Code"] || r["Model code"] || r["model code"] || "";
        const poType = r["PO Type"] || r["po type"] || "";
        const poNum = r["PO"] || r["po"] || "";
        const planQty = safeNum(r["Plan Q'ty"] ?? r["Plan Qty"] ?? r["plan qty"] ?? 0);
        const proQty = safeNum(r["Production Q'ty"] ?? r["Pro. Qty"] ?? r["pro. qty"] ?? 0);
        const remQty = safeNum(r["Remain Q'ty"] ?? r["Remain Q.ty"] ?? r["remain q.ty"] ?? r["Remain Qty"] ?? 0);
        const rankVal = r["Ranking"] || r["ranking"] || "";
        const rankCls = getRankingClass(rankVal);

        if (isSvc) {
          return `
            <tr>
              <td class="fw-bold">${pDate}</td>
              <td class="text-left">${mDesc}</td>
              <td>${bModel}</td>
              <td>${mCode}</td>
              <td>${poType}</td>
              <td>${poNum}</td>
              <td>${formatNum(planQty)}</td>
              <td>${formatNum(proQty)}</td>
              <td class="fw-bold val-red">${formatNum(remQty)}</td>
              <td class="text-left">${r["Nguyên nhân"] || r["nguyên nhân"] || ""}</td>
              <td class="text-left">${r["Note"] || r["note"] || ""}</td>
              <td class="fw-bold ${rankCls}">${rankVal}</td>
            </tr>`;
        }
        return `
          <tr>
            <td class="fw-bold">${pDate}</td>
            <td class="text-left">${mDesc}</td>
            <td>${bModel}</td>
            <td>${mCode}</td>
            <td>${poType}</td>
            <td>${poNum}</td>
            <td>${formatNum(planQty)}</td>
            <td>${formatNum(proQty)}</td>
            <td class="fw-bold val-red">${formatNum(remQty)}</td>
            <td>${r["Plan Status"] || ""}</td>
            <td>${r["TO Plan Start Date"] || ""}</td>
            <td class="fw-bold ${rankCls}">${rankVal}</td>
          </tr>`;
      }).join("");

  document.getElementById("appMain").innerHTML = `
    <div class="view-container">
      <div class="view-header">
        <div class="view-title">${cfg.title} - MỐC THỜI GIAN ${item.label} (THEO PLAN DATE)</div>
        <button class="btn btn-ok" onclick="popView()">OK</button>
      </div>
      <div class="table-wrap">
        <table class="po-detail-table">
          <thead>${tableHeadHtml}</thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </div>
  `;
}

if (window.SR_APP) {
  window.SR_APP.registerModule("dataRanking", { render: renderTab1Ranking });
}

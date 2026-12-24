/* =========================================================================
   DATA-KPI.JS: TRUNG TÂM DỮ LIỆU - TAB 2 (KPI SX SUB & SALE PERSON)
   - Đã đồng bộ Week theo tab LỊCH LÀM VIỆC (SR_SUB_LICHLAMVIEC_SAVE)
   - Đã thêm ô nhận xét thông minh (tăng/giảm, cao nhất/thấp nhất, TB) dưới biểu đồ
   - Đã hỗ trợ chạy/xem/sửa offline không chặn đăng nhập
   ========================================================================= */

/* --- 0. ÁNH XẠ TUẦN TỪ TAB LỊCH LÀM VIỆC --- */
function getWorkCalendarWeekMap() {
  const map = {};
  try {
    const raw =
      (typeof SR_SUB_LICHLAMVIEC_SAVE !== "undefined" && SR_SUB_LICHLAMVIEC_SAVE) ||
      (typeof localStorage !== "undefined" && localStorage.getItem("SR_SUB_LICHLAMVIEC_SAVE"));
    const cal = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!cal) return map;

    const visit = (node) => {
      if (!node || typeof node !== "object") return;
      if (Array.isArray(node)) {
        node.forEach(visit);
        return;
      }
      const dateStr = node.date || node.isoDate || node.ngay;
      const wkRaw = node.week || node.w || node.tuan || node.weekCode;
      if (typeof dateStr === "string" && /^\d{4}-\d{2}-\d{2}/.test(dateStr.trim()) && wkRaw !== undefined && wkRaw !== null && wkRaw !== "") {
        const iso = dateStr.trim().slice(0, 10);
        const wNum = parseInt(String(wkRaw).replace(/\D+/g, ""), 10);
        const yNum = node.year ? parseInt(node.year, 10) : parseInt(iso.slice(0, 4), 10);
        if (wNum >= 1 && wNum <= 53) {
          map[iso] = { week: wNum, year: yNum };
        }
      }
      Object.values(node).forEach(visit);
    };
    visit(cal);
  } catch (e) {
    console.warn("Không đọc được LỊCH LÀM VIỆC:", e);
  }
  return map;
}

function getIsoWeekFallback(isoDate) {
  const parts = String(isoDate || "").split("-").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return { week: 47, year: 2026 };
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return { week: weekNo, year: d.getUTCFullYear() };
}

function resolveWeekFromCalendar(isoDate, fallbackYear, fallbackWeek) {
  if (!isoDate) return { year: fallbackYear, week: fallbackWeek };
  const calMap = getWorkCalendarWeekMap();
  if (calMap[isoDate]) return calMap[isoDate];
  const iso = getIsoWeekFallback(isoDate);
  return { year: iso.year || fallbackYear, week: iso.week || fallbackWeek };
}

function getEffectiveKpiRecords(records) {
  const calMap = getWorkCalendarWeekMap();
  const hasCal = calMap && Object.keys(calMap).length > 0;

  return (records || []).map((r) => {
    if (!r || typeof r !== "object") return r;
    if (r.colType === "day" && r.date && hasCal) {
      const iso = String(r.date).slice(0, 10);
      const mapped = calMap[iso];
      if (mapped) {
        return { ...r, year: mapped.year, week: mapped.week };
      }
    }
    return r;
  });
}

/* --- 1. ĐẢM BẢO DỮ LIỆU CHẠY OFFLINE (KHÔNG CHẶN ĐĂNG NHẬP) --- */
function ensureKpiOfflineReady() {
  if (typeof window !== "undefined") {
    window.__ALLOW_OFFLINE_VIEW__ = true;
  }
  if (typeof KPI_DB === "undefined" || !KPI_DB) {
    if (typeof loadKpiFromStorageOrFallback === "function") {
      KPI_DB = loadKpiFromStorageOrFallback();
    } else {
      KPI_DB = { sections: {}, targets: {} };
    }
  }
  return KPI_DB;
}

/* --- 2. PARSE FILE EXCEL KPI --- */
function parseKpiSheet(sheet) {
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null });
  const sections = {
    FRONT: [],
    PRE_FRONT: [],
    BGL_SUB_UB: [],
    OTHER: [],
    SUB: [],
    MOLDING: [],
    G_TOTAL: []
  };

  if (!rows || rows.length < 15) return sections;

  let currentSecKey = null;
  let actualAttendanceRow = -1;
  const secRowMap = {};

  for (let r = 0; r < rows.length; r++) {
    const c1 = String(rows[r][1] || "").trim().toUpperCase();
    const c2 = String(rows[r][2] || "").trim().toLowerCase();
    const c3 = String(rows[r][3] || "").trim().toLowerCase();

    if (c2.includes("số thực tế")) {
      actualAttendanceRow = r;
    }

    if (c1) {
      if (c1.includes("PRE FRONT") || c1.includes("PRE_FRONT")) currentSecKey = "PRE_FRONT";
      else if (c1.includes("BGL") || c1.includes("SUB UB")) currentSecKey = "BGL_SUB_UB";
      else if (c1 === "FRONT") currentSecKey = "FRONT";
      else if (c1 === "OTHER") currentSecKey = "OTHER";
      else if (c1 === "SUB" && r > 10) currentSecKey = "SUB";
      else if (c1.includes("MOLDING")) currentSecKey = "MOLDING";
      else if (c1.includes("G.TOTAL") || c1.includes("G_TOTAL")) currentSecKey = "G_TOTAL";
    }

    if (currentSecKey) {
      if (!secRowMap[currentSecKey]) secRowMap[currentSecKey] = {};
      if (c3.includes("tổng nhân lực")) secRowMap[currentSecKey].labor = r;
      else if (c3.includes("sum 수량")) secRowMap[currentSecKey].qty = r;
      else if (c3.includes("sum st")) secRowMap[currentSecKey].st = r;
      else if (c3.includes("sum sales")) secRowMap[currentSecKey].sales = r;
      else if (c3 === "sales person") secRowMap[currentSecKey].sp = r;
    }
  }

  if (secRowMap.G_TOTAL && actualAttendanceRow >= 0 && secRowMap.G_TOTAL.labor === undefined) {
    secRowMap.G_TOTAL.labor = actualAttendanceRow;
  }

  const maxCols = Math.max(...rows.map(r => r.length));
  const row5 = rows[4] || [];
  const row6 = rows[5] || [];
  const row7 = rows[6] || [];

  let curYear = 2026;
  let curMonth = 11;
  let curWeek = 47;

  for (let c = 4; c < maxCols; c++) {
    const v5 = row5[c];
    const v6 = row6[c];
    const v7 = row7[c];

    let colType = "";
    let isoDate = "";
    let colLabel = "";
    let resolvedYear = curYear;
    let resolvedWeek = curWeek;

    if (typeof v5 === "number" && v5 >= 2020 && v5 <= 2035) {
      curYear = v5;
      resolvedYear = curYear;
      colType = "year";
      colLabel = `Năm ${curYear}`;
    } else if (typeof v5 === "string" && /tháng\s*\d+/i.test(v5)) {
      const mMatch = v5.match(/tháng\s*(\d{1,2})\.(\d{4})/i);
      if (mMatch) {
        curMonth = parseInt(mMatch[1], 10);
        curYear = parseInt(mMatch[2], 10);
      }
      resolvedYear = curYear;
      colType = "month";
      colLabel = `T${curMonth}/${curYear}`;
    } else if (typeof v6 === "string" && /^w\d+/i.test(v6.trim())) {
      const wMatch = v6.trim().match(/^w(\d{1,2})(?:\.(\d{4}))?/i);
      if (wMatch) {
        curWeek = parseInt(wMatch[1], 10);
        if (wMatch[2]) curYear = parseInt(wMatch[2], 10);
      }
      resolvedYear = curYear;
      resolvedWeek = curWeek;
      colType = "week";
      colLabel = `W${curWeek}`;
    } else {
      const dateCand = v7 !== null && v7 !== undefined ? v7 : v6;
      if (typeof dateCand === "number" && dateCand > 20000) {
        const d = new Date(Math.floor(dateCand - 25569) * 86400 * 1000);
        curYear = d.getUTCFullYear();
        curMonth = d.getUTCMonth() + 1;
        const day = d.getUTCDate();
        isoDate = `${curYear}-${String(curMonth).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        colType = "day";
        colLabel = `${String(curMonth).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      } else if (dateCand instanceof Date && !isNaN(dateCand)) {
        curYear = dateCand.getFullYear();
        curMonth = dateCand.getMonth() + 1;
        const day = dateCand.getDate();
        isoDate = `${curYear}-${String(curMonth).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        colType = "day";
        colLabel = `${String(curMonth).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      } else if (typeof dateCand === "string" && /^\d{4}-\d{2}-\d{2}/.test(dateCand.trim())) {
        isoDate = dateCand.trim().slice(0, 10);
        const parts = isoDate.split("-");
        curYear = parseInt(parts[0], 10);
        curMonth = parseInt(parts[1], 10);
        colType = "day";
        colLabel = isoDate.slice(5);
      } else {
        continue;
      }

      // Lấy Week & Year tương ứng ngày từ tab LỊCH LÀM VIỆC
      const mapped = resolveWeekFromCalendar(isoDate, curYear, curWeek);
      resolvedYear = mapped.year;
      resolvedWeek = mapped.week;
      curWeek = resolvedWeek;
    }

    Object.keys(sections).forEach(secKey => {
      const rmap = secRowMap[secKey];
      if (!rmap || rmap.sp === undefined) return;

      const spVal = safeNum(rows[rmap.sp]?.[c]);
      const qtyVal = rmap.qty !== undefined ? safeNum(rows[rmap.qty]?.[c]) : 0;

      if (spVal > 0 || qtyVal > 0) {
        sections[secKey].push({
          colType,
          year: resolvedYear,
          month: curMonth,
          week: resolvedWeek,
          date: isoDate,
          label: colLabel,
          salesPerson: spVal,
          labor: rmap.labor !== undefined ? safeNum(rows[rmap.labor]?.[c]) : 0,
          qty: qtyVal,
          st: rmap.st !== undefined ? safeNum(rows[rmap.st]?.[c]) : 0,
          sales: rmap.sales !== undefined ? safeNum(rows[rmap.sales]?.[c]) : 0
        });
      }
    });
  }

  return sections;
}

function getKpiPeriodStats(records, year, week) {
  const valid = getEffectiveKpiRecords(records).filter(r => safeNum(r.salesPerson) > 0);

  const weekSummary = valid.filter(r => r.colType === "week" && r.year === year && r.week === week);
  let wVal = 0;
  if (weekSummary.length > 0) {
    wVal = safeNum(weekSummary[weekSummary.length - 1].salesPerson);
  } else {
    const weekDays = valid.filter(r => r.colType === "day" && r.year === year && r.week === week);
    if (weekDays.length > 0) {
      wVal = weekDays.reduce((s, r) => s + safeNum(r.salesPerson), 0) / weekDays.length;
    }
  }

  const yearSummary = valid.filter(r => r.colType === "year" && r.year === year);
  let yVal = 0;
  if (yearSummary.length > 0) {
    yVal = safeNum(yearSummary[yearSummary.length - 1].salesPerson);
  } else {
    const yearDays = valid.filter(r => r.colType === "day" && r.year === year);
    if (yearDays.length > 0) {
      yVal = yearDays.reduce((s, r) => s + safeNum(r.salesPerson), 0) / yearDays.length;
    }
  }

  return { wAvg: wVal, yAvg: yVal };
}

function getKpiColorClass(val, target) {
  if (!val || isNaN(val)) return "";
  if (!target || isNaN(target)) return "val-blue";
  if (val >= target) return "val-blue";
  if (val >= target * 0.99) return "val-orange";
  return "val-red";
}

/* =========================================================================
   TAB 2: KPI SX SUB
   ========================================================================= */
function formatDeltaPct(diffRatio) {
  if (diffRatio === null || diffRatio === undefined || Number.isNaN(diffRatio)) {
    return { text: "-", color: "#64748b" };
  }
  const pctStr = formatPct(Math.abs(diffRatio));
  if (diffRatio > 0) {
    return { text: `+${pctStr}`, color: "#16a34a" };
  }
  if (diffRatio < 0) {
    return { text: `-${pctStr}`, color: "#dc2626" };
  }
  return { text: pctStr, color: "#0f172a" };
}

function getKpiWeeklyTarget(sectionKey, weekCode, fallbackValue) {
  const targets = KPI_DB?.targets || {};
  const weeklyMap = targets.weekly_targets?.[sectionKey];
  if (weeklyMap && weeklyMap[weekCode] !== undefined && weeklyMap[weekCode] !== "") {
    const n = Number(weeklyMap[weekCode]);
    if (!Number.isNaN(n)) return n;
  }
  if (sectionKey === "SUB" && targets.sub_week !== undefined && targets.sub_week !== "") {
    const n = Number(targets.sub_week);
    if (!Number.isNaN(n)) return n;
  }
  if (sectionKey === "G_TOTAL" && targets.total_week !== undefined && targets.total_week !== "") {
    const n = Number(targets.total_week);
    if (!Number.isNaN(n)) return n;
  }
  return fallbackValue;
}

function renderTab2KPI() {
  ensureKpiOfflineReady();

  let maxDateStr = "";
  ["ontime", "ckd_pcell", "ml_svc"].forEach(k => {
    getValidRecords(k).forEach(r => {
      if (r.date && (!maxDateStr || r.date > maxDateStr)) maxDateStr = r.date;
    });
  });

  const subEffective = getEffectiveKpiRecords(KPI_DB.sections?.SUB || [])
    .filter(r => safeNum(r.salesPerson) > 0);
  const subWeeks = subEffective.filter(r => r.colType === "week");
  const subDays = subEffective.filter(r => r.colType === "day" && r.week);

  let latestYear = 2026;
  let latestWeek = 47;

  const candidates = [
    ...subWeeks.map(r => ({ year: r.year || 2026, week: r.week || 0 })),
    ...subDays.map(r => ({ year: r.year || 2026, week: r.week || 0 }))
  ].filter(x => x.week > 0);

  if (candidates.length > 0) {
    candidates.sort((a, b) => (a.year - b.year) || (a.week - b.week));
    const last = candidates[candidates.length - 1];
    latestYear = last.year;
    latestWeek = last.week;
  } else if (maxDateStr) {
    const mapped = resolveWeekFromCalendar(maxDateStr, 2026, 47);
    latestYear = mapped.year;
    latestWeek = mapped.week;
  }

  const nextWeek = latestWeek + 1;
  const latestWeekKey = `W${latestWeek}`;
  const nextWeekKey = `W${nextWeek}`;

  const topCategories = [
    { key: "ontime", label: "Ontime", targetText: "100%" },
    { key: "ckd_pcell", label: "ML CKD, Pcell", targetText: "100%" },
    { key: "ml_svc", label: "ML SVC", targetText: "100%" }
  ];

  const topRowsHtml = topCategories.map(cat => {
    const valid = getValidRecords(cat.key);
    const weekRows = valid.filter(r => r.year === latestYear && r.week === latestWeek);
    const yearRows = valid.filter(r => r.year === latestYear);

    const wPlan = weekRows.reduce((s, r) => s + (r.plan || 0), 0);
    const wOk = weekRows.reduce((s, r) => s + (r.ok || 0), 0);
    const wRate = wPlan > 0 ? wOk / wPlan : 0;

    const yPlan = yearRows.reduce((s, r) => s + (r.plan || 0), 0);
    const yOk = yearRows.reduce((s, r) => s + (r.ok || 0), 0);
    const yRate = yPlan > 0 ? yOk / yPlan : 0;

    const targetVal = parseFloat(cat.targetText) / 100 || 1;
    const nextTargetVal = parseFloat(cat.targetText) / 100 || 1;

    const wDelta = targetVal > 0 ? (wRate - targetVal) / targetVal : null;
    const nextDelta = wRate > 0 ? (nextTargetVal - wRate) / wRate : null;

    const wDeltaInfo = formatDeltaPct(wDelta);
    const nextDeltaInfo = formatDeltaPct(nextDelta);

    const wCls = getRateClass(wRate);
    const yCls = getRateClass(yRate);

    return `
      <tr>
        <td class="fw-bold text-left">${cat.label}</td>
        <td class="fw-bold">${cat.targetText}</td>
        <td class="cell-link ${wCls}" onclick="openCategoryChart('${cat.key}', '${cat.label}', 'overview')">
          ${formatPct(wRate)}
        </td>
        <td class="fw-bold" style="color:${wDeltaInfo.color};">${wDeltaInfo.text}</td>
        <td class="fw-bold">${cat.targetText}</td>
        <td class="fw-bold" style="color:${nextDeltaInfo.color};">${nextDeltaInfo.text}</td>
        <td class="cell-link ${yCls}" onclick="openCategoryChart('${cat.key}', '${cat.label}', 'overview')">
          ${formatPct(yRate)}
        </td>
      </tr>
    `;
  }).join("");

  const subStats = getKpiPeriodStats(KPI_DB.sections?.SUB || [], latestYear, latestWeek);
  const totalStats = getKpiPeriodStats(KPI_DB.sections?.G_TOTAL || [], latestYear, latestWeek);

  const fallbackNextTarget = Number(KPI_DB?.targets?.next_week_target) || 30;
  const subTarget = getKpiWeeklyTarget("SUB", latestWeekKey, 28);
  const totalTarget = getKpiWeeklyTarget("G_TOTAL", latestWeekKey, 30);
  const subNextTarget = getKpiWeeklyTarget("SUB", nextWeekKey, fallbackNextTarget);
  const totalNextTarget = getKpiWeeklyTarget("G_TOTAL", nextWeekKey, fallbackNextTarget);

  const subWDelta = (subStats.wAvg > 0 && subTarget > 0) ? ((subStats.wAvg - subTarget) / subTarget) : null;
  const subNextDelta = (subStats.wAvg > 0 && subNextTarget > 0) ? ((subNextTarget - subStats.wAvg) / subStats.wAvg) : null;

  const totWDelta = (totalStats.wAvg > 0 && totalTarget > 0) ? ((totalStats.wAvg - totalTarget) / totalTarget) : null;
  const totNextDelta = (totalStats.wAvg > 0 && totalNextTarget > 0) ? ((totalNextTarget - totalStats.wAvg) / totalStats.wAvg) : null;

  const subWDeltaInfo = formatDeltaPct(subWDelta);
  const subNextDeltaInfo = formatDeltaPct(subNextDelta);
  const totWDeltaInfo = formatDeltaPct(totWDelta);
  const totNextDeltaInfo = formatDeltaPct(totNextDelta);

  const subWCls = getKpiColorClass(subStats.wAvg, subTarget);
  const subYCls = getKpiColorClass(subStats.yAvg, subTarget);
  const totWCls = getKpiColorClass(totalStats.wAvg, totalTarget);
  const totYCls = getKpiColorClass(totalStats.yAvg, totalTarget);

  const kpiRowsHtml = `
    <tr>
      <td class="fw-bold text-left">Sale Per Son SUB</td>
      <td class="fw-bold">${formatDec(subTarget, 0)}</td>
      <td class="cell-link ${subWCls}" onclick="openKpiLineChart('sub_person', 'Sale Per Son SUB', 'overview')">
        ${subStats.wAvg > 0 ? formatDec(subStats.wAvg, 2) : "-"}
      </td>
      <td class="fw-bold" style="color:${subWDeltaInfo.color};">${subWDeltaInfo.text}</td>
      <td class="fw-bold">${formatDec(subNextTarget, 0)}</td>
      <td class="fw-bold" style="color:${subNextDeltaInfo.color};">${subNextDeltaInfo.text}</td>
      <td class="cell-link ${subYCls}" onclick="openKpiLineChart('sub_person', 'Sale Per Son SUB', 'overview')">
        ${subStats.yAvg > 0 ? formatDec(subStats.yAvg, 2) : "-"}
      </td>
    </tr>
    <tr>
      <td class="fw-bold text-left">Sale Per Son SUB Total</td>
      <td class="fw-bold">${formatDec(totalTarget, 0)}</td>
      <td class="cell-link ${totWCls}" onclick="openKpiLineChart('sub_total', 'Sale Per Son SUB Total', 'overview')">
        ${totalStats.wAvg > 0 ? formatDec(totalStats.wAvg, 2) : "-"}
      </td>
      <td class="fw-bold" style="color:${totWDeltaInfo.color};">${totWDeltaInfo.text}</td>
      <td class="fw-bold">${formatDec(totalNextTarget, 0)}</td>
      <td class="fw-bold" style="color:${totNextDeltaInfo.color};">${totNextDeltaInfo.text}</td>
      <td class="cell-link ${totYCls}" onclick="openKpiLineChart('sub_total', 'Sale Per Son SUB Total', 'overview')">
        ${totalStats.yAvg > 0 ? formatDec(totalStats.yAvg, 2) : "-"}
      </td>
    </tr>
    <tr>
      <td class="fw-bold text-left">Hiệu suất Model</td>
      <td colspan="6" class="cell-link val-blue" onclick="openHieuSuatModelView()">
        ${(typeof HIEU_SUAT_DB !== "undefined" && HIEU_SUAT_DB && HIEU_SUAT_DB.latestWeek)
          ? `Xem bảng hiệu suất (${HIEU_SUAT_DB.latestWeek})`
          : "Chưa có dữ liệu Excel - Nhấn để xem / nạp"}
      </td>
    </tr>
  `;

  document.getElementById("appMain").innerHTML = `
    <div class="view-container">
      <div class="view-header">
        <div class="view-title">KPI SX SUB</div>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Hạng mục</th>
              <th>Mục tiêu (${latestWeekKey})</th>
              <th>Kết quả W${latestWeek}</th>
              <th>Tỷ lệ Đạt W${latestWeek}</th>
              <th>MỤC TIÊU W${nextWeek}</th>
              <th>Tỷ lệ Mục tiêu W${nextWeek}</th>
              <th>Kết quả năm ${latestYear}</th>
            </tr>
          </thead>
          <tbody>
            ${topRowsHtml}
            ${kpiRowsHtml}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

/* =========================================================================
   Ô PHÂN TÍCH NHANH DƯỚI BIỂU ĐỒ (INSIGHT BOX)
   ========================================================================= */
function buildKpiInsightBoxHtml(linesData, labels, primaryKey, modeLabel, kpiType = "") {
  if (!labels || labels.length === 0 || !linesData || linesData.length === 0) {
    return `
      <div class="kpi-insight-box">
        <div class="kpi-insight-head">📊 Phân tích nhanh</div>
        <div class="kpi-insight-empty">Chưa có dữ liệu để phân tích ở chế độ hiện tại.</div>
      </div>
    `;
  }

  const forcedKey =
    kpiType === "sub_total" ? "G_TOTAL" :
    kpiType === "sub_person" ? "SUB" :
    primaryKey;

  const mainLine = linesData.find(l => l.key === forcedKey);
  if (!mainLine) {
    return `
      <div class="kpi-insight-box">
        <div class="kpi-insight-head">📊 Phân tích nhanh</div>
        <div class="kpi-insight-empty">Không tìm thấy chuỗi ${forcedKey} để tính tỷ lệ tăng/giảm.</div>
      </div>
    `;
  }

  const validPts = (mainLine.points || []).filter(p => p.val > 0);
  if (validPts.length === 0) return "";

  const last = validPts[validPts.length - 1];
  const prev = validPts.length >= 2 ? validPts[validPts.length - 2] : null;
  const diff = prev ? last.val - prev.val : 0;
  const diffPct = prev && prev.val > 0 ? (diff / prev.val) * 100 : 0;

  const avg = validPts.reduce((s, p) => s + p.val, 0) / validPts.length;
  const maxPt = validPts.reduce((a, b) => (b.val > a.val ? b : a), validPts[0]);
  const minPt = validPts.reduce((a, b) => (b.val < a.val ? b : a), validPts[0]);

  const trendIcon = !prev ? "●" : diff > 0 ? "▲" : diff < 0 ? "▼" : "▬";
  const trendColor = !prev ? "#475569" : diff > 0 ? "#16a34a" : diff < 0 ? "#dc2626" : "#0284c7";
  const trendText = !prev
    ? `Chưa có kỳ trước để so sánh`
    : `${diff > 0 ? "+" : ""}${diff.toFixed(2)} (${diffPct > 0 ? "+" : ""}${diffPct.toFixed(1)}%) so với ${prev.label}`;

  const lastIdx = labels.length - 1;
  const leader = linesData
    .map(l => ({ label: l.label, color: l.color, val: l.points[lastIdx]?.val || 0 }))
    .filter(x => x.val > 0)
    .sort((a, b) => b.val - a.val)[0];

  return `
    <div class="kpi-insight-box">
      <div class="kpi-insight-head">
        <span>✨ Phân tích nhanh <b>${mainLine.label}</b> (${modeLabel})</span>
        <span class="kpi-insight-badge" style="color:${trendColor}; border-color:${trendColor}33; background:${trendColor}12;">
          ${trendIcon} ${trendText}
        </span>
      </div>
      <div class="kpi-insight-grid">
        <div class="kpi-insight-item">
          <span class="ki-lbl">📍 Kỳ gần nhất (${last.label})</span>
          <strong class="ki-val" style="color:#0f172a;">${last.val.toFixed(2)}</strong>
        </div>
        <div class="kpi-insight-item">
          <span class="ki-lbl">⚖️ Trung bình chuỗi</span>
          <strong class="ki-val" style="color:#0284c7;">${avg.toFixed(2)}</strong>
        </div>
        <div class="kpi-insight-item">
          <span class="ki-lbl">🏆 Cao nhất (${maxPt.label})</span>
          <strong class="ki-val" style="color:#16a34a;">${maxPt.val.toFixed(2)}</strong>
        </div>
        <div class="kpi-insight-item">
          <span class="ki-lbl">⚠️ Thấp nhất (${minPt.label})</span>
          <strong class="ki-val" style="color:#ea580c;">${minPt.val.toFixed(2)}</strong>
        </div>
        ${leader ? `
        <div class="kpi-insight-item">
          <span class="ki-lbl">🔥 Dẫn đầu (${labels[lastIdx]})</span>
          <strong class="ki-val" style="color:${leader.color};">${leader.label}: ${leader.val.toFixed(2)}</strong>
        </div>` : ""}
      </div>
    </div>
  `;
}

/* =========================================================================
   BIỂU ĐỒ ĐƯỜNG & BẢNG THỐNG KÊ KPI (SALE PERSON)
   ========================================================================= */
const KPI_SERIES_CONFIG = {
  sub_person: {
    title: "SALE PER SON SUB",
    items: [
      { key: "FRONT", label: "FRONT", color: "#0284c7" },
      { key: "PRE_FRONT", label: "PRE FRONT", color: "#16a34a" },
      { key: "BGL_SUB_UB", label: "BGL/SUB UB", color: "#ea580c" },
      { key: "OTHER", label: "OTHER", color: "#9333ea" },
      { key: "SUB", label: "SUB", color: "#dc2626" }
    ]
  },
  sub_total: {
    title: "SALE PER SON SUB TOTAL",
    items: [
      { key: "SUB", label: "SUB", color: "#0284c7" },
      { key: "MOLDING", label: "MOLDING", color: "#ea580c" },
      { key: "G_TOTAL", label: "G.TOTAL", color: "#16a34a" }
    ]
  }
};

function openKpiLineChart(kpiType, kpiLabel, defaultMode = "overview") {
  pushView(renderKpiLineChart, {
    kpiType,
    kpiLabel,
    mode: defaultMode || "overview",
    fromDate: "",
    toDate: ""
  });
}

function getKpiSeriesByMode(records, mode, fromDate, toDate) {
  const normalized = getEffectiveKpiRecords(records);
  const all = normalized.filter(r => safeNum(r.salesPerson) > 0);

  if (mode === "year") {
    return all.filter(r => r.colType === "year").slice(-7);
  }
  if (mode === "month") {
    const months = all.filter(r => r.colType === "month");
    const days = all.filter(r => r.colType === "day" && r.date);
    const lastMonthKey = months.length
      ? `${months[months.length - 1].year}-${String(months[months.length - 1].month).padStart(2, "0")}`
      : "";
    const extraMonthsMap = new Map();
    days.forEach((d) => {
      const ym = d.date.slice(0, 7);
      if (!lastMonthKey || ym > lastMonthKey) {
        const cur = extraMonthsMap.get(ym) || { sum: 0, cnt: 0, y: d.year, m: d.month };
        cur.sum += safeNum(d.salesPerson);
        cur.cnt += 1;
        extraMonthsMap.set(ym, cur);
      }
    });
    const extraMonths = Array.from(extraMonthsMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([, v]) => ({
        colType: "month",
        year: v.y,
        month: v.m,
        label: `T${v.m}/${v.y}`,
        salesPerson: v.cnt ? v.sum / v.cnt : 0
      }));
    return [...months, ...extraMonths].slice(-7);
  }
  if (mode === "week") {
    const weeks = all.filter(r => r.colType === "week");
    const days = all.filter(r => r.colType === "day" && r.week);
    const byWeek = new Map();
    weeks.forEach(w => byWeek.set(`${w.year}-W${w.week}`, w));
    days.forEach((d) => {
      const key = `${d.year}-W${d.week}`;
      if (!byWeek.has(key)) {
        byWeek.set(key, {
          colType: "week",
          year: d.year,
          week: d.week,
          label: `W${d.week}`,
          salesPerson: safeNum(d.salesPerson)
        });
      }
    });
    return Array.from(byWeek.values())
      .sort((a, b) => (a.year - b.year) || (a.week - b.week))
      .slice(-7);
  }
  let days = all.filter(r => r.colType === "day");
  if (fromDate) days = days.filter(r => r.date && r.date >= fromDate);
  if (toDate) days = days.filter(r => r.date && r.date <= toDate);
  if (!fromDate && !toDate && days.length > 7) {
    days = days.slice(-7);
  }
  return days;
}

function buildKpiOverview(records) {
  const normalized = getEffectiveKpiRecords(records);
  const all = normalized.filter(r => safeNum(r.salesPerson) > 0);

  const yrs = all.filter(r => r.colType === "year").slice(-1);

  const months = all.filter(r => r.colType === "month");
  const days = all.filter(r => r.colType === "day" && r.date);
  const lastMonthKey = months.length
    ? `${months[months.length - 1].year}-${String(months[months.length - 1].month).padStart(2, "0")}`
    : "";
  const extraMonthsMap = new Map();
  days.forEach((d) => {
    const ym = d.date.slice(0, 7);
    if (!lastMonthKey || ym > lastMonthKey) {
      const cur = extraMonthsMap.get(ym) || { sum: 0, cnt: 0, y: d.year, m: d.month };
      cur.sum += safeNum(d.salesPerson);
      cur.cnt += 1;
      extraMonthsMap.set(ym, cur);
    }
  });
  const extraMonths = Array.from(extraMonthsMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([, v]) => ({
      colType: "month",
      year: v.y,
      month: v.m,
      label: `T${v.m}/${v.y}`,
      salesPerson: v.cnt ? v.sum / v.cnt : 0
    }));
  const mths = [...months, ...extraMonths].slice(-3);

  const weeks = all.filter(r => r.colType === "week");
  const byWeek = new Map();
  weeks.forEach(w => byWeek.set(`${w.year}-W${w.week}`, w));
  days.forEach((d) => {
    if (!d.week) return;
    const key = `${d.year}-W${d.week}`;
    if (!byWeek.has(key)) {
      byWeek.set(key, {
        colType: "week",
        year: d.year,
        week: d.week,
        label: `W${d.week}`,
        salesPerson: safeNum(d.salesPerson)
      });
    }
  });
  const wks = Array.from(byWeek.values())
    .sort((a, b) => (a.year - b.year) || (a.week - b.week))
    .slice(-3);

  return [...yrs, ...mths, ...wks];
}
function renderKpiLineChart(state) {
  const { kpiType, kpiLabel, mode, fromDate, toDate } = state;
  const cfg = KPI_SERIES_CONFIG[kpiType] || KPI_SERIES_CONFIG.sub_person;
  const sections = KPI_DB?.sections || {};

  const modeTitleMap = {
    overview: "TỔNG QUAN",
    year: "THEO NĂM",
    month: "THEO THÁNG",
    week: "THEO TUẦN",
    date: "THEO NGÀY"
  };

  const primarySecKey = kpiType === "sub_total" ? "G_TOTAL" : "SUB";
  const baseSeries = mode === "overview"
    ? buildKpiOverview(sections[primarySecKey] || [])
    : getKpiSeriesByMode(sections[primarySecKey] || [], mode, fromDate, toDate);

  const labels = baseSeries.map(d => d.label);

  const linesData = cfg.items.map(item => {
    const rawSec = sections[item.key] || [];
    const secSeries = mode === "overview"
      ? buildKpiOverview(rawSec)
      : getKpiSeriesByMode(rawSec, mode, fromDate, toDate);

    const mapByLabel = new Map(secSeries.map(x => [x.label, x]));
    const points = labels.map(lbl => {
      const found = mapByLabel.get(lbl);
      return found ? {
        label: lbl,
        val: safeNum(found.salesPerson),
        labor: safeNum(found.labor),
        qty: safeNum(found.qty),
        st: safeNum(found.st),
        sales: safeNum(found.sales)
      } : {
        label: lbl,
        val: 0,
        labor: 0,
        qty: 0,
        st: 0,
        sales: 0
      };
    });
    return { ...item, points };
  });

  state.currentLabels = labels;
  state.currentLinesData = linesData;

  const allVals = linesData.flatMap(l => l.points.map(p => p.val)).filter(v => v > 0);
  const maxVal = allVals.length > 0 ? Math.max(...allVals) * 1.15 : 40;
  const minVal = 0;

  const svgW = 900;
  const svgH = 340;
  const padL = 55;
  const padR = 30;
  const padT = 22;
  const padB = 38;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const getX = (i) => {
    if (labels.length <= 1) return padL + plotW / 2;
    return padL + (i / (labels.length - 1)) * plotW;
  };
  const getY = (val) => {
    const ratio = (val - minVal) / (maxVal - minVal || 1);
    return padT + plotH - ratio * plotH;
  };

  let gridSvg = "";
  for (let g = 0; g <= 4; g++) {
    const yPos = padT + (g / 4) * plotH;
    const tickVal = (maxVal - (g / 4) * (maxVal - minVal)).toFixed(0);
    gridSvg += `<line x1="${padL}" y1="${yPos}" x2="${svgW - padR}" y2="${yPos}" stroke="#e2e8f0" stroke-dasharray="4,4" />`;
    gridSvg += `<text x="${padL - 8}" y="${yPos + 4}" text-anchor="end" font-size="11" fill="#64748b">${tickVal}</text>`;
  }

  let pathsSvg = "";
  linesData.forEach(line => {
    const validPts = line.points.map((p, i) => ({ ...p, idx: i })).filter(p => p.val > 0);
    if (validPts.length > 0) {
      const coords = validPts.map(p => `${getX(p.idx)},${getY(p.val)}`);
      pathsSvg += `<polyline fill="none" stroke="${line.color}" stroke-width="3" points="${coords.join(" ")}" />`;
      validPts.forEach(p => {
        const cx = getX(p.idx);
        const cy = getY(p.val);
        pathsSvg += `
          <g style="cursor:pointer;" onclick="event.stopPropagation(); openKpiStatsTable(${p.idx}, '${line.key}', '${line.label}')">
            <circle cx="${cx}" cy="${cy}" r="6" fill="${line.color}" stroke="#ffffff" stroke-width="1.5" />
            <text x="${cx}" y="${cy - 9}" text-anchor="middle" font-size="11" font-weight="700" fill="${line.color}">${p.val.toFixed(1)}</text>
          </g>
        `;
      });
    }
  });

  const xAxisSvg = labels.map((lbl, i) => {
    const xPos = getX(i);
    return `<text x="${xPos}" y="${svgH - 10}" text-anchor="middle" font-size="12" font-weight="700" fill="#334155" style="cursor:pointer;" onclick="event.stopPropagation(); openKpiStatsTable(${i})">${lbl}</text>`;
  }).join("");

  const legendHtml = linesData.map(l => `
    <span class="line-legend-item">
      <span class="line-swatch" style="background:${l.color};"></span>
      <span>${l.label}</span>
    </span>
  `).join("");

  const insightHtml = buildKpiInsightBoxHtml(
    linesData,
    labels,
    primarySecKey,
    modeTitleMap[mode],
    kpiType
  );

  document.getElementById("appMain").innerHTML = `
    <style>
      .kpi-insight-box {
        margin-top: 8px;
        background: linear-gradient(135deg, #f8fafc 0%, #eff6ff 100%);
        border: 1px solid #cbd5e1;
        border-radius: 10px;
        padding: 10px 12px;
      }
      .kpi-insight-head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 8px;
        font-size: 13px;
        color: #1e293b;
      }
      .kpi-insight-badge {
        font-size: 12px;
        font-weight: 700;
        padding: 3px 10px;
        border-radius: 999px;
        border: 1px solid #cbd5e1;
      }
      .kpi-insight-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 8px;
      }
      .kpi-insight-item {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 6px 10px;
      }
      .kpi-insight-item .ki-lbl {
        display: block;
        font-size: 11px;
        color: #64748b;
        font-weight: 600;
        margin-bottom: 2px;
      }
      .kpi-insight-item .ki-val {
        font-size: 14px;
        font-weight: 800;
      }
      .kpi-insight-empty {
        font-size: 12px;
        color: #64748b;
      }
    </style>

    <div class="view-container">
      <div class="view-header">
        <div class="view-title">BIỂU ĐỒ ĐƯỜNG ${kpiLabel.toUpperCase()} - ${modeTitleMap[mode]}</div>
        <button class="btn btn-ok" onclick="popView()">OK</button>
      </div>

      <div class="filter-bar">
        <span class="fw-bold" style="font-size:13px;">Chế độ xem:</span>
        <button class="mode-btn ${mode === 'overview' ? 'active' : ''}" onclick="updateKpiLineFilter('overview')">TỔNG QUAN</button>
        <button class="mode-btn ${mode === 'year' ? 'active' : ''}" onclick="updateKpiLineFilter('year')">NĂM</button>
        <button class="mode-btn ${mode === 'month' ? 'active' : ''}" onclick="updateKpiLineFilter('month')">THÁNG</button>
        <button class="mode-btn ${mode === 'week' ? 'active' : ''}" onclick="updateKpiLineFilter('week')">TUẦN</button>
        <button class="mode-btn ${mode === 'date' ? 'active' : ''}" onclick="updateKpiLineFilter('date')">NGÀY</button>
        <span style="margin-left:12px;font-size:13px;font-weight:700;">Từ ngày:</span>
        <input type="date" id="kpiFromDate" class="date-input" value="${fromDate}" onchange="applyKpiCustomDateRange()" />
        <span style="font-size:13px;font-weight:700;">Đến ngày:</span>
        <input type="date" id="kpiToDate" class="date-input" value="${toDate}" onchange="applyKpiCustomDateRange()" />
      </div>

      <div class="chart-canvas-box" style="justify-content:flex-start; padding-bottom:10px;">
        <div class="line-legend">${legendHtml} <span style="margin-left:auto;color:#64748b;font-weight:600;">(Click vào biểu đồ để xem bảng thống kê chi tiết)</span></div>
        <svg viewBox="0 0 ${svgW} ${svgH}" style="width:100%; height:360px; cursor:pointer;" onclick="openKpiStatsTable(0)">
          ${gridSvg}
          <line x1="${padL}" y1="${padT + plotH}" x2="${svgW - padR}" y2="${padT + plotH}" stroke="#94a3b8" stroke-width="2" />
          <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#94a3b8" stroke-width="2" />
          ${pathsSvg}
          ${xAxisSvg}
        </svg>
        ${insightHtml}
      </div>
    </div>
  `;
}

function updateKpiLineFilter(newMode) {
  const current = viewStack[viewStack.length - 1];
  current.state.mode = newMode;
  renderKpiLineChart(current.state);
}

function applyKpiCustomDateRange() {
  const current = viewStack[viewStack.length - 1];
  current.state.fromDate = document.getElementById("kpiFromDate").value;
  current.state.toDate = document.getElementById("kpiToDate").value;
  if ((current.state.fromDate || current.state.toDate) && current.state.mode === "overview") {
    current.state.mode = "date";
  }
  renderKpiLineChart(current.state);
}

function openKpiStatsTable(selectedIdx, selectedKey = "", selectedLabel = "") {
  const current = viewStack[viewStack.length - 1];
  const { kpiType, kpiLabel, currentLabels, currentLinesData } = current.state;
  const lines = currentLinesData || [];
  const defaultLine = lines[lines.length - 1] || null;

  pushView(renderKpiStatsTable, {
    kpiType,
    kpiLabel,
    labels: currentLabels || [],
    linesData: lines,
    selectedIdx: selectedIdx || 0,
    selectedKey: selectedKey || (defaultLine ? defaultLine.key : ""),
    selectedLabel: selectedLabel || (defaultLine ? defaultLine.label : "TỔNG")
  });
}

function selectKpiStatsSeries(seriesKey) {
  const current = viewStack[viewStack.length - 1];
  const foundLine = (current.state.linesData || []).find(l => l.key === seriesKey);
  if (foundLine) {
    current.state.selectedKey = foundLine.key;
    current.state.selectedLabel = foundLine.label;
    renderKpiStatsTable(current.state);
  }
}

function renderKpiStatsTable(state) {
  const { kpiLabel, labels, linesData, selectedIdx, selectedKey, selectedLabel } = state;
  const activeLine =
    linesData.find(l => l.key === selectedKey) ||
    linesData.find(l => l.label === selectedLabel) ||
    linesData[linesData.length - 1] ||
    { key: "", label: "TỔNG", points: [] };

  const activePt = activeLine.points[selectedIdx] || {
    label: labels[selectedIdx] || "",
    val: 0,
    labor: 0,
    qty: 0,
    st: 0,
    sales: 0
  };

  const switcherHtml = linesData.map(line => {
    const isActive = line.key === activeLine.key;
    return `
      <button
        type="button"
        class="btn ${isActive ? "btn-ok" : ""}"
        style="border:1px solid ${line.color}; background:${isActive ? line.color : "#ffffff"}; color:${isActive ? "#ffffff" : line.color}; font-weight:700;"
        onclick="selectKpiStatsSeries('${line.key}')"
      >
        ${line.label}
      </button>
    `;
  }).join("");

  const breakdownRowsHtml = linesData.map(line => {
    const pt = line.points[selectedIdx] || { val: 0, labor: 0, qty: 0, st: 0, sales: 0 };
    const isRowSelected = line.key === activeLine.key;
    return `
      <tr style="${isRowSelected ? "background:#eff6ff; font-weight:700;" : "cursor:pointer;"}" onclick="selectKpiStatsSeries('${line.key}')">
        <td class="text-left" style="color:${line.color}; font-weight:700;">
          ${isRowSelected ? "▶ " : ""}${line.label}
        </td>
        <td>${formatNum(pt.labor)}</td>
        <td>${formatNum(pt.qty)}</td>
        <td>${formatDec(pt.st, 2)}</td>
        <td>${formatDec(pt.sales, 2)}</td>
        <td class="fw-bold val-blue">${formatDec(pt.val, 2)}</td>
      </tr>
    `;
  }).join("");

  const headerCols = labels.map((lbl, i) =>
    `<th style="${i === selectedIdx ? "background:#0284c7; color:#fff;" : ""}">${lbl}</th>`
  ).join("");

  const laborCols = activeLine.points.map((p, i) =>
    `<td style="${i === selectedIdx ? "background:#eff6ff; font-weight:700;" : ""}">${formatNum(p.labor)}</td>`
  ).join("");
  const qtyCols = activeLine.points.map((p, i) =>
    `<td style="${i === selectedIdx ? "background:#eff6ff; font-weight:700;" : ""}">${formatNum(p.qty)}</td>`
  ).join("");
  const stCols = activeLine.points.map((p, i) =>
    `<td style="${i === selectedIdx ? "background:#eff6ff; font-weight:700;" : ""}">${formatDec(p.st, 2)}</td>`
  ).join("");
  const salesCols = activeLine.points.map((p, i) =>
    `<td style="${i === selectedIdx ? "background:#eff6ff; font-weight:700;" : ""}">${formatDec(p.sales, 2)}</td>`
  ).join("");
  const spCols = activeLine.points.map((p, i) =>
    `<td class="fw-bold val-blue" style="${i === selectedIdx ? "background:#dbeafe;" : ""}">${formatDec(p.val, 2)}</td>`
  ).join("");

  document.getElementById("appMain").innerHTML = `
    <div class="view-container">
      <div class="view-header">
        <div class="view-title">
          CHI TIẾT ${activeLine.label} (${activePt.label || labels[selectedIdx] || ""}) - ${kpiLabel.toUpperCase()}
        </div>
        <button class="btn btn-ok" onclick="popView()">OK</button>
      </div>

      <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:12px; align-items:center;">
        <span style="font-weight:700; color:#334155;">Chọn hạng mục:</span>
        ${switcherHtml}
      </div>

      <div class="table-wrap" style="margin-bottom:12px;">
        <table class="po-detail-table">
          <thead>
            <tr>
              <th>Hạng mục tại mốc ${activePt.label || labels[selectedIdx] || ""}</th>
              <th>Tổng nhân lực</th>
              <th>SUM 수량</th>
              <th>SUM ST</th>
              <th>SUM SALES ($)</th>
              <th>SALES PERSON</th>
            </tr>
          </thead>
          <tbody>
            ${breakdownRowsHtml}
          </tbody>
        </table>
      </div>

      <div class="table-wrap">
        <table class="po-detail-table">
          <thead>
            <tr>
              <th>Chuỗi dữ liệu (${activeLine.label})</th>
              ${headerCols}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="fw-bold text-left">Tổng nhân lực</td>
              ${laborCols}
            </tr>
            <tr>
              <td class="fw-bold text-left">SUM 수량</td>
              ${qtyCols}
            </tr>
            <tr>
              <td class="fw-bold text-left">SUM ST</td>
              ${stCols}
            </tr>
            <tr>
              <td class="fw-bold text-left">SUM SALES ($)</td>
              ${salesCols}
            </tr>
            <tr>
              <td class="fw-bold text-left">SALES PERSON</td>
              ${spCols}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function getHieuSuatDbSafe() {
  if (typeof HIEU_SUAT_DB !== "undefined" && HIEU_SUAT_DB && typeof HIEU_SUAT_DB === "object") {
    return HIEU_SUAT_DB;
  }
  if (
    typeof HIEU_SUAT_STORAGE_KEY !== "undefined" &&
    typeof loadJsonFromLocalStorage === "function"
  ) {
    return loadJsonFromLocalStorage(HIEU_SUAT_STORAGE_KEY, { latestWeek: "", weeks: {} });
  }
  return { latestWeek: "", weeks: {} };
}

function fmtHsVal(v, digits = 2) {
  if (v === null || v === undefined || v === "" || v === "-") return "-";
  const n = Number(v);
  return Number.isFinite(n) ? n.toFixed(digits).replace(/\.?0+$/, "") : String(v);
}

function fmtHsPct(v) {
  if (v === null || v === undefined || v === "" || v === "-") return "-";
  const n = Number(v);
  if (!Number.isFinite(n)) return String(v);
  const pct = n <= 1.5 && n >= 0 ? n * 100 : n;
  return `${Math.round(pct)}%`;
}

function openHieuSuatModelView(weekCode = "") {
  const db = getHieuSuatDbSafe();
  const weeks = db.weeks || {};
  const keys = Object.keys(weeks).sort(
    (a, b) => (parseInt(a.replace(/\D+/g, ""), 10) || 0) - (parseInt(b.replace(/\D+/g, ""), 10) || 0)
  );
  const activeWeek =
    weekCode && weeks[weekCode]
      ? weekCode
      : (db.latestWeek && weeks[db.latestWeek] ? db.latestWeek : (keys[keys.length - 1] || ""));

  pushView(renderHieuSuatModelView, { weekCode: activeWeek, selectedIdx: null, showSummaryModal: false });
}

function openHieuSuatDetailModal(weekCode, itemIdx = null, isSummary = false) {
  const current = viewStack[viewStack.length - 1];
  if (!current || current.renderFn !== renderHieuSuatModelView) {
    openHieuSuatModelView(weekCode);
  }
  const top = viewStack[viewStack.length - 1];
  top.state.weekCode = weekCode;
  top.state.selectedIdx = isSummary ? null : itemIdx;
  top.state.showSummaryModal = Boolean(isSummary);
  renderHieuSuatModelView(top.state);
}

function closeHieuSuatDetailModal() {
  const current = viewStack[viewStack.length - 1];
  if (!current) return;
  current.state.selectedIdx = null;
  current.state.showSummaryModal = false;
  renderHieuSuatModelView(current.state);
}

function buildHieuSuatDetailModalHtml(activeWeek, weekData, item, isSummary) {
  if (isSummary && weekData?.summaryRow) {
    const s = weekData.summaryRow;
    return `
      <div class="hs-modal-backdrop" onclick="closeHieuSuatDetailModal()">
        <div class="hs-modal-card" onclick="event.stopPropagation()">
          <div class="hs-modal-head">
            <div>
              <div class="hs-modal-title">${s.label || `Hiệu suất SUB ${activeWeek}`}</div>
              <div class="hs-modal-sub">Tổng hợp tuần ${activeWeek} • Sheet: ${weekData.sheetName || ""}</div>
            </div>
            <button type="button" class="btn btn-ok" onclick="closeHieuSuatDetailModal()">Đóng</button>
          </div>
          <div class="hs-kpi-strip">
            <div class="hs-kpi-box accent"><span>Hiệu suất</span><strong>${fmtHsPct(s.efficiency)}</strong></div>
            <div class="hs-kpi-box"><span>Total OP</span><strong>${fmtHsVal(s.totalOP, 2)}</strong></div>
            <div class="hs-kpi-box"><span>UPH ST</span><strong>${fmtHsVal(s.uphST, 1)}</strong></div>
            <div class="hs-kpi-box"><span>UPH OK</span><strong>${fmtHsVal(s.uphOK, 1)}</strong></div>
          </div>
        </div>
      </div>
    `;
  }

  if (!item) return "";

  const front1 = item.detail?.front1 || [];
  const f2 = item.detail?.front2 || {};
  const qc = item.detail?.qc || {};

  const front1Html = front1.length
    ? front1.map(st => `
        <div class="hs-block">
          <div class="hs-block-title">${st.stage}</div>
          <div class="hs-mini-grid">
            <div><span>OP</span><b>${fmtHsVal(st.OP, 2)}</b></div>
            <div><span>UPH</span><b>${fmtHsVal(st.UPH, 0)}</b></div>
            <div><span>Need</span><b>${fmtHsVal(st.NEED, 2)}</b></div>
          </div>
        </div>
      `).join("")
    : Object.entries(item.stages || {}).map(([st, v]) => `
        <div class="hs-block">
          <div class="hs-block-title">${st}</div>
          <div class="hs-mini-grid">
            <div><span>OP</span><b>${fmtHsVal(v.OP, 2)}</b></div>
            <div><span>UPH</span><b>${fmtHsVal(v.UPH, 0)}</b></div>
            <div><span>Need</span><b>${fmtHsVal(v.NEED, 2)}</b></div>
          </div>
        </div>
      `).join("");

  return `
    <div class="hs-modal-backdrop" onclick="closeHieuSuatDetailModal()">
      <div class="hs-modal-card" onclick="event.stopPropagation()">
        <div class="hs-modal-head">
          <div>
            <div class="hs-modal-title">${item.model} <span class="hs-badge">${item.type || "-"}</span></div>
            <div class="hs-modal-sub">STT: ${item.stt || "-"} • Tuần ${activeWeek} • Sheet: ${weekData?.sheetName || ""}</div>
          </div>
          <button type="button" class="btn btn-ok" onclick="closeHieuSuatDetailModal()">Đóng</button>
        </div>

        <div class="hs-kpi-strip">
          <div class="hs-kpi-box"><span>ST</span><strong>${fmtHsVal(item.st, 2)}</strong></div>
          <div class="hs-kpi-box"><span>Total OP</span><strong>${fmtHsVal(item.totalOP, 2)}</strong></div>
          <div class="hs-kpi-box"><span>UPH ST</span><strong>${fmtHsVal(item.uphST, 1)}</strong></div>
          <div class="hs-kpi-box"><span>UPH OK</span><strong>${fmtHsVal(item.uphOK, 1)}</strong></div>
          <div class="hs-kpi-box accent"><span>Hiệu suất</span><strong>${fmtHsPct(item.efficiency)}</strong></div>
        </div>

        <div class="hs-section-label">Front 1 (Chi tiết công đoạn)</div>
        <div class="hs-blocks-grid">${front1Html || '<div class="hs-empty">Không có dữ liệu Front 1</div>'}</div>

        <div class="hs-bottom-grid">
          <div class="hs-panel">
            <div class="hs-section-label">Front 2 (In Line)</div>
            <div class="hs-kv-row">
              <span>TT+TF: <b>${fmtHsVal(f2.TT_TF, 2)}</b></span>
              <span>OP: <b>${fmtHsVal(f2.OP, 2)}</b></span>
              <span>UPH: <b>${fmtHsVal(f2.UPH, 0)}</b></span>
              <span>Need: <b>${fmtHsVal(f2.NEED, 2)}</b></span>
            </div>
          </div>
          <div class="hs-panel">
            <div class="hs-section-label">QC</div>
            <div class="hs-kv-row">
              <span>TT+TF: <b>${fmtHsVal(qc.TT_TF, 2)}</b></span>
              <span>IQC: <b>${fmtHsVal(qc.IQC, 2)}</b></span>
              <span>RW: <b>${fmtHsVal(qc.RW, 2)}</b></span>
              <span>OQC: <b>${fmtHsVal(qc.OQC, 2)}</b></span>
              <span>Out: <b>${fmtHsVal(qc.OUTPUT, 2)}</b></span>
            </div>
          </div>
        </div>

        ${item.note ? `<div class="hs-note"><b>Note:</b> ${item.note}</div>` : ""}
      </div>
    </div>
  `;
}

function renderHieuSuatModelView(state = {}) {
  const db = getHieuSuatDbSafe();
  const weeks = db.weeks || {};
  const weekKeys = Object.keys(weeks).sort(
    (a, b) => (parseInt(a.replace(/\D+/g, ""), 10) || 0) - (parseInt(b.replace(/\D+/g, ""), 10) || 0)
  );

  const activeWeek =
    state.weekCode && weeks[state.weekCode]
      ? state.weekCode
      : (db.latestWeek && weeks[db.latestWeek] ? db.latestWeek : (weekKeys[weekKeys.length - 1] || ""));

  const weekData = weeks[activeWeek];
  const rawSummary = weekData?.summaryRow || null;
  const summaryRow = rawSummary && !rawSummary.hidden ? rawSummary : null;
  const items = (Array.isArray(weekData?.items) ? weekData.items : []).filter(it => !it.hidden);

  const tabsHtml = weekKeys.length
    ? weekKeys.map(wk => {
        const active = wk === activeWeek;
        return `<button type="button" class="btn ${active ? "btn-ok" : ""}" onclick="openHieuSuatModelView('${wk}')">${wk}</button>`;
      }).join("")
    : `<span style="color:#64748b; font-size:13px;">Chưa có tuần dữ liệu nào.</span>`;

  const summaryHtml = summaryRow
    ? `
      <tr class="hs-summary-row">
        <td>-</td>
        <td class="fw-bold text-left">${summaryRow.label || `Hiệu suất SUB ${activeWeek}`}</td>
        <td>-</td>
        <td>${fmtHsVal(summaryRow.totalOP, 2)}</td>
        <td>${fmtHsVal(summaryRow.uphST, 1)}</td>
        <td>${fmtHsVal(summaryRow.uphOK, 1)}</td>
        <td class="hs-eff-cell" onclick="openHieuSuatDetailModal('${activeWeek}', null, true)" title="Click xem chi tiết nhân lực">
          ${fmtHsPct(summaryRow.efficiency)}
        </td>
      </tr>
    `
    : "";

  const tbodyHtml = items.length
    ? items.map((it, idx) => {
        const isSel = state.selectedIdx === idx;
        return `
          <tr class="${isSel ? "hs-row-active" : ""}">
            <td>${it.stt || idx + 1}</td>
            <td class="fw-bold text-left">${it.model || ""}</td>
            <td>${it.type || "-"}</td>
            <td>${fmtHsVal(it.totalOP, 2)}</td>
            <td>${fmtHsVal(it.uphST, 1)}</td>
            <td>${fmtHsVal(it.uphOK, 1)}</td>
            <td class="hs-eff-cell" onclick="openHieuSuatDetailModal('${activeWeek}', ${idx}, false)" title="Click xem chi tiết nhân lực">
              ${fmtHsPct(it.efficiency)}
            </td>
          </tr>
        `;
      }).join("")
    : `<tr><td colspan="7" style="padding:16px; color:#64748b;">Chưa có dữ liệu Hiệu suất Model. Hãy import file Excel ở tab Nhập dữ liệu.</td></tr>`;

  const selectedItem = typeof state.selectedIdx === "number" ? items[state.selectedIdx] : null;
  const modalHtml = (state.showSummaryModal || selectedItem)
    ? buildHieuSuatDetailModalHtml(activeWeek, weekData, selectedItem, Boolean(state.showSummaryModal))
    : "";

  document.getElementById("appMain").innerHTML = `
    <style>
      .hs-eff-cell {
        font-weight: 800;
        color: #0f4c81;
        background: #eff6ff;
        cursor: pointer;
        text-decoration: underline;
        text-underline-offset: 2px;
      }
      .hs-eff-cell:hover { background: #dbeafe; color: #1d3587; }
      .hs-summary-row td { background: #f1f5f9; font-weight: 700; }
      .hs-row-active td { background: #e0f2fe; }
      .hs-modal-backdrop {
        position: fixed; inset: 0; background: rgba(15, 23, 42, 0.55);
        display: flex; align-items: center; justify-content: center; z-index: 9999; padding: 12px;
      }
      .hs-modal-card {
        width: min(1040px, 98vw); max-height: 90vh; overflow: auto;
        background: #ffffff; border-radius: 12px; padding: 16px 18px;
        box-shadow: 0 20px 50px rgba(15, 23, 42, 0.35); border: 1px solid #cbd5e1;
      }
      .hs-modal-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 12px; }
      .hs-modal-title { font-size: 18px; font-weight: 800; color: #1d3587; }
      .hs-modal-sub { font-size: 12px; color: #64748b; margin-top: 2px; }
      .hs-badge { font-size: 12px; background: #e2e8f0; color: #334155; padding: 2px 8px; border-radius: 999px; margin-left: 6px; }
      .hs-kpi-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; margin-bottom: 14px; }
      .hs-kpi-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 10px; text-align: center; }
      .hs-kpi-box span { display: block; font-size: 11px; color: #64748b; font-weight: 700; }
      .hs-kpi-box strong { font-size: 16px; color: #0f172a; }
      .hs-kpi-box.accent { background: #eff6ff; border-color: #93c5fd; }
      .hs-kpi-box.accent strong { color: #1d4ed8; }
      .hs-section-label { font-size: 12px; font-weight: 800; color: #334155; margin-bottom: 6px; text-transform: uppercase; }
      .hs-blocks-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 8px; margin-bottom: 12px; }
      .hs-block { border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px; background: #fcfcfd; }
      .hs-block-title { font-size: 12px; font-weight: 700; color: #1e3a8a; margin-bottom: 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .hs-mini-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; text-align: center; font-size: 11px; }
      .hs-mini-grid span { display: block; color: #64748b; }
      .hs-mini-grid b { color: #0f172a; font-size: 12px; }
      .hs-bottom-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 8px; }
      .hs-panel { border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 10px; background: #f8fafc; }
      .hs-kv-row { display: flex; flex-wrap: wrap; gap: 10px; font-size: 12px; color: #334155; }
      .hs-note { margin-top: 10px; padding: 8px 10px; background: #fef9c3; border-radius: 8px; font-size: 12px; color: #854d0e; }
    </style>

    <div class="view-container">
      <div class="view-header">
        <div class="view-title">HIỆU SUẤT MODEL ${activeWeek ? `(${activeWeek})` : ""}</div>
        <button class="btn btn-ok" onclick="popView()">OK</button>
      </div>

      <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:12px; align-items:center;">
        <span style="font-weight:700; color:#334155;">Chọn tuần:</span>
        ${tabsHtml}
        <span style="margin-left:auto; font-size:12px; color:#64748b;">Click vào ô <b>Hiệu suất</b> để xem chi tiết Excel</span>
      </div>

      <div class="table-wrap">
        <table class="po-detail-table">
          <thead>
            <tr>
              <th>STT</th>
              <th>Model</th>
              <th>Type</th>
              <th>Total OP</th>
              <th>UPH ST</th>
              <th>UPH OK</th>
              <th>Hiệu suất</th>
            </tr>
          </thead>
          <tbody>
            ${summaryHtml}
            ${tbodyHtml}
          </tbody>
        </table>
      </div>
    </div>
    ${modalHtml}
  `;
}

window.renderTab2KPI = renderTab2KPI;
if (window.SR_APP) {
  window.SR_APP.registerModule("dataKpi", { render: renderTab2KPI });
}

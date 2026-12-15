/* =========================================================================
   TAB NHÂN LỰC/KẾ HOẠCH (THEO SHEET HƯỚNG DẪN & SHEET DỮ LIỆU)
   ========================================================================= */
function parseNhanLucKeHoachWorkbook(workbook) {
  const sheetName = workbook.SheetNames.find(n =>
    n.toLowerCase().includes("dữ liệu") || n.toLowerCase().includes("du lieu")
  ) || workbook.SheetNames[0];

  const ws = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null });
  const merges = Array.isArray(ws["!merges"]) ? ws["!merges"] : [];

  // Bung dữ liệu các ô gộp theo cột/hàng
  for (const m of merges) {
    const startVal = rows[m.s.r]?.[m.s.c];
    if (startVal === null || startVal === undefined || startVal === "") continue;
    for (let rr = m.s.r; rr <= m.e.r; rr++) {
      if (!rows[rr]) rows[rr] = [];
      for (let cc = m.s.c; cc <= m.e.c; cc++) {
        if (rows[rr][cc] === null || rows[rr][cc] === undefined || rows[rr][cc] === "") {
          rows[rr][cc] = startVal;
        }
      }
    }
  }

  const findRowByLabel = (keywords, startRow = 0) => {
    const kws = keywords.map(k => k.toLowerCase());
    for (let r = startRow; r < rows.length; r++) {
      const a = String(rows[r]?.[0] || "").trim().toLowerCase();
      const b = String(rows[r]?.[1] || "").trim().toLowerCase();
      if (kws.some(k => a.includes(k) || b === k)) return r;
    }
    return -1;
  };

  const rTime = findRowByLabel(["time"], 0);
  const rTotalSub = findRowByLabel(["tổng nhân lực sub"], 0);
  const rBpSx = findRowByLabel(["nhân lực bp sx"], 0);
  const rRateBpSx = findRowByLabel(["rate bp sx"], 0);
  const rSalePerSon = findRowByLabel(["sale per son"], 0);
  const rSumSt = findRowByLabel(["sum st đạt"], 0);

  const rDeptHeader = findRowByLabel(["bộ phận"], 5);
  let rSxOp = -1, rSxRate = -1, rEqmOp = -1, rEqmRate = -1, rQcOp = -1, rQcRate = -1, rMmOp = -1, rMmRate = -1, rSmOp = -1, rSmRate = -1;
  const startDept = rDeptHeader >= 0 ? Math.max(5, rDeptHeader - 2) : 8;
  for (let r = startDept; r < Math.min(rows.length, startDept + 35); r++) {
    const aRaw = String(rows[r]?.[0] || "").trim().toUpperCase();
    const bRaw = String(rows[r]?.[1] || "").trim().toUpperCase();
    const keyTag = (aRaw || bRaw).replace(/\s+/g, "");
    const bLower = String(rows[r]?.[1] || "").trim().toLowerCase();
    const nextBLower = String(rows[r + 1]?.[1] || "").trim().toLowerCase();

    if (keyTag === "SX" || keyTag.startsWith("SX") || keyTag.includes("BPSX")) {
      if (rSxOp < 0) rSxOp = r;
      if (nextBLower.includes("rate") && rSxRate < 0) rSxRate = r + 1;
    } else if (keyTag === "EQM" || keyTag.startsWith("EQM")) {
      if (rEqmOp < 0) rEqmOp = r;
      if (nextBLower.includes("rate") && rEqmRate < 0) rEqmRate = r + 1;
    } else if (keyTag === "QC" || keyTag.startsWith("QC")) {
      if (rQcOp < 0) rQcOp = r;
      if (nextBLower.includes("rate") && rQcRate < 0) rQcRate = r + 1;
    } else if (keyTag === "MM" || keyTag.startsWith("MM")) {
      if (rMmOp < 0) rMmOp = r;
      if (nextBLower.includes("rate") && rMmRate < 0) rMmRate = r + 1;
    } else if (keyTag === "SM" || keyTag.startsWith("SM")) {
      if (rSmOp < 0) rSmOp = r;
      if (nextBLower.includes("rate") && rSmRate < 0) rSmRate = r + 1;
    } else if (bLower.includes("rate")) {
      if (rSxOp >= 0 && rSxRate < 0 && r === rSxOp + 1) rSxRate = r;
      if (rEqmOp >= 0 && rEqmRate < 0 && r === rEqmOp + 1) rEqmRate = r;
      if (rQcOp >= 0 && rQcRate < 0 && r === rQcOp + 1) rQcRate = r;
      if (rMmOp >= 0 && rMmRate < 0 && r === rMmOp + 1) rMmRate = r;
      if (rSmOp >= 0 && rSmRate < 0 && r === rSmOp + 1) rSmRate = r;
    }
  }

  // Phần Hoàn thành Kế hoạch (hàng 39..48)
  const rPlanHeader = findRowByLabel(["hoàn thành kế hoạch"], 30);
  let rCaAPlan = -1, rCaAAct = -1, rCaARate = -1;
  let rCaBPlan = -1, rCaBAct = -1, rCaBRate = -1;
  let rTotPlan = -1, rTotAct = -1, rTotRate = -1;
  let curPlanGroup = "";

  for (let r = Math.max(0, rPlanHeader); r < rows.length; r++) {
    const a = String(rows[r]?.[0] || "").trim().toUpperCase();
    const b = String(rows[r]?.[1] || "").trim().toLowerCase();
    if (a === "CA A") curPlanGroup = "A";
    else if (a === "CA B") curPlanGroup = "B";
    else if (a === "TOTAL") curPlanGroup = "TOTAL";

    if (curPlanGroup === "A") {
      if (b.includes("kế hoạch")) rCaAPlan = r;
      else if (b.includes("thực tế")) rCaAAct = r;
      else if (b === "rate") rCaARate = r;
    } else if (curPlanGroup === "B") {
      if (b.includes("kế hoạch")) rCaBPlan = r;
      else if (b.includes("thực tế")) rCaBAct = r;
      else if (b === "rate") rCaBRate = r;
    } else if (curPlanGroup === "TOTAL") {
      if (b.includes("kế hoạch")) rTotPlan = r;
      else if (b.includes("thực tế")) rTotAct = r;
      else if (b === "rate") rTotRate = r;
    }
  }

  const maxCols = Math.max(...rows.map(r => r.length));
  const records = [];

  for (let c = 2; c < maxCols; c++) {
    const rawTime = rTime >= 0 ? rows[rTime]?.[c] : null;
    const rawPlanTime = rPlanHeader >= 0 ? rows[rPlanHeader]?.[c] : null;
    const timeCand = rawTime !== null && rawTime !== undefined && String(rawTime).trim() !== ""
      ? rawTime
      : rawPlanTime;

    if (timeCand === null || timeCand === undefined || String(timeCand).trim() === "") continue;

    let label = "";
    let colType = "day";
    let isoDate = "";
    let year = 2026, month = 1, week = 1;

    const parseDateObj = (dObj) => {
      year = dObj.getFullYear();
      month = dObj.getMonth() + 1;
      const day = dObj.getDate();
      isoDate = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const utc = new Date(Date.UTC(year, month - 1, day));
      const dayNum = utc.getUTCDay() || 7;
      utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
      const yStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
      week = Math.ceil((((utc - yStart) / 86400000) + 1) / 7);
      label = `${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      colType = "day";
    };

    if (typeof timeCand === "number" && timeCand > 20000) {
      const utcDays = Math.floor(timeCand - 25569);
      parseDateObj(new Date(utcDays * 86400 * 1000));
    } else if (timeCand instanceof Date && !isNaN(timeCand)) {
      parseDateObj(timeCand);
    } else {
      const s = String(timeCand).trim();
      if (/^t(\d{1,2})$/i.test(s)) {
        month = parseInt(s.replace(/\D/g, ""), 10);
        label = s.toUpperCase();
        colType = "month";
      } else if (/^w(\d{1,2})$/i.test(s)) {
        week = parseInt(s.replace(/\D/g, ""), 10);
        label = s.toUpperCase();
        colType = "week";
      } else if (/^\d{4}$/.test(s)) {
        year = parseInt(s, 10);
        label = `Năm ${year}`;
        colType = "year";
      } else if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
        const parts = s.slice(0, 10).split("-");
        parseDateObj(new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
      } else {
        label = s;
        colType = "other";
      }
    }

    const totalSub = rTotalSub >= 0 ? safeNum(rows[rTotalSub]?.[c]) : 0;
    const bpSx = rBpSx >= 0 ? safeNum(rows[rBpSx]?.[c]) : 0;
    let rateBpSx = rRateBpSx >= 0 ? safeNum(rows[rRateBpSx]?.[c]) : 0;
    if (rateBpSx > 1.5) rateBpSx = rateBpSx / 100;
    if (!rateBpSx && totalSub > 0 && bpSx > 0) rateBpSx = bpSx / totalSub;

    const salePerSon = rSalePerSon >= 0 ? safeNum(rows[rSalePerSon]?.[c]) : 0;
    const sumSt = rSumSt >= 0 ? safeNum(rows[rSumSt]?.[c]) : 0;

    let sxOp = rSxOp >= 0 ? safeNum(rows[rSxOp]?.[c]) : 0;
    let eqmOp = rEqmOp >= 0 ? safeNum(rows[rEqmOp]?.[c]) : 0;
    let qcOp = rQcOp >= 0 ? safeNum(rows[rQcOp]?.[c]) : 0;
    let mmOp = rMmOp >= 0 ? safeNum(rows[rMmOp]?.[c]) : 0;
    let smOp = rSmOp >= 0 ? safeNum(rows[rSmOp]?.[c]) : 0;

    let sxRate = rSxRate >= 0 ? safeNum(rows[rSxRate]?.[c]) : 0;
    let eqmRate = rEqmRate >= 0 ? safeNum(rows[rEqmRate]?.[c]) : 0;
    let qcRate = rQcRate >= 0 ? safeNum(rows[rQcRate]?.[c]) : 0;
    let mmRate = rMmRate >= 0 ? safeNum(rows[rMmRate]?.[c]) : 0;
    let smRate = rSmRate >= 0 ? safeNum(rows[rSmRate]?.[c]) : 0;
    if (sxRate > 1.5) sxRate /= 100;
    if (eqmRate > 1.5) eqmRate /= 100;
    if (qcRate > 1.5) qcRate /= 100;
    if (mmRate > 1.5) mmRate /= 100;
    if (smRate > 1.5) smRate /= 100;

    const baseOpForCalc = totalSub > 0 ? totalSub : (bpSx > 0 && rateBpSx > 0 ? bpSx / rateBpSx : 0);
    if (sxOp === 0 && sxRate > 0 && baseOpForCalc > 0) sxOp = Math.round(sxRate * baseOpForCalc);
    if (qcOp === 0 && qcRate > 0 && baseOpForCalc > 0) qcOp = Math.round(qcRate * baseOpForCalc);
    if (eqmOp === 0 && eqmRate > 0 && baseOpForCalc > 0) eqmOp = Math.round(eqmRate * baseOpForCalc);
    if (mmOp === 0 && mmRate > 0 && baseOpForCalc > 0) mmOp = Math.round(mmRate * baseOpForCalc);
    if (smOp === 0 && smRate > 0 && baseOpForCalc > 0) smOp = Math.round(smRate * baseOpForCalc);

    const deptSumOp = sxOp + eqmOp + qcOp + mmOp + smOp;
    // Tính tỷ lệ % dựa trên tổng nhân lực 5 bộ phận (SX + QC + EQM + SM + MM) khi có số liệu 5 bộ phận
    const pctBase = deptSumOp > 0 ? deptSumOp : totalSub;

    if (pctBase > 0 && deptSumOp > 0) {
      sxRate = sxOp / pctBase;
      qcRate = qcOp / pctBase;
      eqmRate = eqmOp / pctBase;
      mmRate = mmOp / pctBase;
      smRate = smOp / pctBase;
    } else {
      if (!sxRate && pctBase > 0) sxRate = sxOp / pctBase;
      if (!qcRate && pctBase > 0) qcRate = qcOp / pctBase;
      if (!eqmRate && pctBase > 0) eqmRate = eqmOp / pctBase;
      if (!mmRate && pctBase > 0) mmRate = mmOp / pctBase;
      if (!smRate && pctBase > 0) smRate = smOp / pctBase;
    }

    const supportGroupOp = eqmOp + smOp + mmOp;
    const supportGroupRate = Math.min(1, Math.max(0, eqmRate + smRate + mmRate));

    const normPlanRate = (rawRate, pVal, aVal) => {
      let rt = safeNum(rawRate);
      if (rt > 2) rt = rt / 100;
      if (!rt && safeNum(pVal) > 0 && safeNum(aVal) >= 0) {
        rt = safeNum(aVal) / safeNum(pVal);
      }
      return rt;
    };

    const caAPlan = rCaAPlan >= 0 ? safeNum(rows[rCaAPlan]?.[c]) : 0;
    const caAAct = rCaAAct >= 0 ? safeNum(rows[rCaAAct]?.[c]) : 0;
    const caARate = normPlanRate(rCaARate >= 0 ? rows[rCaARate]?.[c] : 0, caAPlan, caAAct);

    const caBPlan = rCaBPlan >= 0 ? safeNum(rows[rCaBPlan]?.[c]) : 0;
    const caBAct = rCaBAct >= 0 ? safeNum(rows[rCaBAct]?.[c]) : 0;
    const caBRate = normPlanRate(rCaBRate >= 0 ? rows[rCaBRate]?.[c] : 0, caBPlan, caBAct);

    const totPlan = rTotPlan >= 0 ? safeNum(rows[rTotPlan]?.[c]) : (caAPlan + caBPlan);
    const totAct = rTotAct >= 0 ? safeNum(rows[rTotAct]?.[c]) : (caAAct + caBAct);
    const totRate = normPlanRate(rTotRate >= 0 ? rows[rTotRate]?.[c] : 0, totPlan, totAct);

    const hasAnyData =
      totalSub > 0 || bpSx > 0 || salePerSon > 0 || sumSt > 0 ||
      deptSumOp > 0 || caAPlan > 0 || caAAct > 0 || caBPlan > 0 || caBAct > 0 || totPlan > 0 || totAct > 0;

    if (hasAnyData) {
      records.push({
        colIndex: c,
        colType,
        year,
        month,
        week,
        date: isoDate,
        label,
        totalSub,
        bpSx,
        rateBpSx,
        salePerSon,
        sumSt,
        sxOp,
        qcOp,
        eqmOp,
        mmOp,
        smOp,
        supportGroupOp,
        sxRate,
        qcRate,
        eqmRate,
        mmRate,
        smRate,
        supportGroupRate,
        caAPlan,
        caAAct,
        caARate,
        caBPlan,
        caBAct,
        caBRate,
        totPlan,
        totAct,
        totRate
      });
    }
  }

  return {
    version: 1,
    sheetName,
    records
  };
}

function getHrOverview7(records, filterFn = null) {
  const list = Array.isArray(records) ? records : [];
  const valid = filterFn ? list.filter(filterFn) : list;
  const yrs = valid.filter(r => r.colType === "year");
  const mths = valid.filter(r => r.colType === "month");
  const wks = valid.filter(r => r.colType === "week");

  // Chỉ lấy đúng các mốc tổng hợp (Năm / Tháng / Tuần), không trộn ngày lẻ (day) vào chế độ TỔNG QUAN
  const combined = [
    ...yrs.slice(-1),
    ...mths.slice(-3),
    ...wks.slice(-3)
  ];

  if (combined.length > 0) return combined.slice(-7);
  return valid.slice(-7);
}

function getHrSeriesByMode(records, mode, fromDate, toDate, filterFn = null) {
  const list = Array.isArray(records) ? records : [];
  const valid = filterFn ? list.filter(filterFn) : list;

  if (mode === "overview") {
    return getHrOverview7(valid);
  }
  if (mode === "year") {
    return valid.filter(r => r.colType === "year").slice(-7);
  }
  if (mode === "month") {
    return valid.filter(r => r.colType === "month").slice(-7);
  }
  if (mode === "week") {
    return valid.filter(r => r.colType === "week").slice(-7);
  }
  let days = valid.filter(r => r.colType === "day");
  if (fromDate) days = days.filter(r => r.date && r.date >= fromDate);
  if (toDate) days = days.filter(r => r.date && r.date <= toDate);
  if (!fromDate && !toDate && days.length > 7) {
    days = days.slice(-7);
  }
  return days;
}

function renderTabNhanLucKeHoach(state = {}) {
  const subTab = state.subTab || "tong_quan";
  const mode = state.mode || "overview";
  const fromDate = state.fromDate || "";
  const toDate = state.toDate || "";
  const drillView = state.drillView || "default"; // "default" | "qty" | "table"
  const drillFocus = state.drillFocus || "all";   // "all" | "labor" | "st" | "sales" | "group" | "prod" | "plan"
  const selectedIdx = state.selectedIdx ?? null;

  const subTabsHtml = `
    <div class="sub-tabs-bar">
      <button type="button" class="sub-tab-btn ${subTab === 'tong_quan' ? 'active' : ''}" onclick="updateHrView({ subTab: 'tong_quan', drillView: 'default', drillFocus: 'all', selectedIdx: null })">
        TỔNG QUAN
      </button>
      <button type="button" class="sub-tab-btn ${subTab === 'phan_bo' ? 'active' : ''}" onclick="updateHrView({ subTab: 'phan_bo', drillView: 'default', drillFocus: 'all', selectedIdx: null })">
        PHÂN BỔ NHÓM NHÂN LỰC
      </button>
      <button type="button" class="sub-tab-btn ${subTab === 'nhan_luc_sx' ? 'active' : ''}" onclick="updateHrView({ subTab: 'nhan_luc_sx', drillView: 'default', drillFocus: 'all', selectedIdx: null })">
        NHÂN LỰC SẢN XUẤT
      </button>
      <button type="button" class="sub-tab-btn ${subTab === 'ke_hoach' ? 'active' : ''}" onclick="updateHrView({ subTab: 'ke_hoach', drillView: 'default', drillFocus: 'all', selectedIdx: null })">
        KẾ HOẠCH
      </button>
    </div>
  `;

  if (!NHAN_LUC_DB || !Array.isArray(NHAN_LUC_DB.records) || NHAN_LUC_DB.records.length === 0) {
    document.getElementById("appMain").innerHTML = `
      <div class="view-container">
        <div class="view-header">
        <div class="view-title">NHÂN LỰC/KẾ HOẠCH</div>
        <button class="btn btn-ok" onclick="${viewStack.length > 1 ? 'popView()' : 'switchTab(\'tab1\')'}">OK</button>
      </div>
        ${subTabsHtml}
        <div class="fullscreen-banner" style="min-height:280px; flex-direction:column; gap:12px; padding:24px; text-align:center;">
          <div style="font-size:20px; font-weight:800; color:#1e3a8a;">CHƯA CÓ DỮ LIỆU TỶ LỆ NHÂN LỰC BPSX VÀ SALE PER SON</div>
          <div style="font-size:14px; color:#475569;">
            Vui lòng vào tab <b>NHẬP DỮ LIỆU</b> và tải file Excel <b>Tỷ lệ nhân lực BPSX và sale per son</b> lên hệ thống để hiển thị biểu đồ và bảng dữ liệu từ sheet <b>Dữ liệu</b>.
          </div>
        </div>
      </div>
    `;
    return;
  }

  let series = [];
  if (subTab === "ke_hoach") {
    series = getHrSeriesByMode(
      NHAN_LUC_DB.records,
      mode,
      fromDate,
      toDate,
      r => safeNum(r.totRate) > 0 || safeNum(r.caARate) > 0 || safeNum(r.caBRate) > 0 || safeNum(r.totPlan) > 0 || safeNum(r.totAct) > 0
    );
  } else {
    series = getHrSeriesByMode(
      NHAN_LUC_DB.records,
      mode,
      fromDate,
      toDate,
      r => safeNum(r.totalSub) > 0 || safeNum(r.salePerSon) > 0 || safeNum(r.sumSt) > 0 || safeNum(r.sxOp) > 0
    );
  }

  const filterBarHtml = `
    <div class="filter-bar">
      <span class="fw-bold" style="font-size:13px;">Chế độ xem:</span>
      <button class="mode-btn ${mode === 'overview' ? 'active' : ''}" onclick="updateHrView({ mode: 'overview', selectedIdx: null })">TỔNG QUAN</button>
      <button class="mode-btn ${mode === 'year' ? 'active' : ''}" onclick="updateHrView({ mode: 'year', selectedIdx: null })">NĂM</button>
      <button class="mode-btn ${mode === 'month' ? 'active' : ''}" onclick="updateHrView({ mode: 'month', selectedIdx: null })">THÁNG</button>
      <button class="mode-btn ${mode === 'week' ? 'active' : ''}" onclick="updateHrView({ mode: 'week', selectedIdx: null })">TUẦN</button>
      <button class="mode-btn ${mode === 'date' ? 'active' : ''}" onclick="updateHrView({ mode: 'date', selectedIdx: null })">NGÀY</button>
      <span style="margin-left:12px;font-size:13px;font-weight:700;">Từ ngày:</span>
      <input type="date" id="hrFromDate" class="date-input" value="${fromDate}" onchange="applyHrCustomDateRange()" />
      <span style="font-size:13px;font-weight:700;">Đến ngày:</span>
      <input type="date" id="hrToDate" class="date-input" value="${toDate}" onchange="applyHrCustomDateRange()" />
    </div>
  `;

  let bodyContentHtml = "";
  if (drillView === "table") {
    bodyContentHtml = renderHrDetailTableHtml(subTab, drillFocus, series, selectedIdx);
  } else if (subTab === "tong_quan") {
    bodyContentHtml = renderHrTongQuanChartHtml(series, drillView, drillFocus, selectedIdx);
  } else if (subTab === "phan_bo") {
    bodyContentHtml = renderHrPhanBoChartHtml(series, drillView, selectedIdx);
  } else if (subTab === "nhan_luc_sx") {
    bodyContentHtml = renderHrNhanLucSxChartHtml(series, selectedIdx);
  } else if (subTab === "ke_hoach") {
    bodyContentHtml = renderHrKeHoachChartHtml(series, selectedIdx);
  }

  document.getElementById("appMain").innerHTML = `
    <div class="view-container">
      <div class="view-header">
        <div class="view-title">NHÂN LỰC/KẾ HOẠCH</div>
        <button class="btn btn-ok" onclick="handleHrOkClick()">OK</button>
      </div>
      ${subTabsHtml}
      ${filterBarHtml}
      ${bodyContentHtml}
    </div>
  `;
}

function handleHrOkClick() {
  const current = viewStack[viewStack.length - 1];
  const st = current?.state;
  if (st) {
    if (st.drillView === "table") {
      updateHrView({ drillView: st.drillFocus === "labor" ? "qty" : "default", selectedIdx: null });
      return;
    }
    if (st.drillView === "qty") {
      updateHrView({ drillView: "default", selectedIdx: null });
      return;
    }
    if (st.drillFocus && st.drillFocus !== "all") {
      updateHrView({ drillView: "default", drillFocus: "all", selectedIdx: null });
      return;
    }
  }
  if (viewStack.length > 1) {
    popView();
  } else {
    switchTab("tab1");
  }
}
window.handleHrOkClick = handleHrOkClick;
function updateHrView(patch) {
  const current = viewStack[viewStack.length - 1];
  Object.assign(current.state, patch);
  renderTabNhanLucKeHoach(current.state);
}

function applyHrCustomDateRange() {
  const current = viewStack[viewStack.length - 1];
  current.state.fromDate = document.getElementById("hrFromDate").value;
  current.state.toDate = document.getElementById("hrToDate").value;
  if ((current.state.fromDate || current.state.toDate) && current.state.mode === "overview") {
    current.state.mode = "date";
  }
  renderTabNhanLucKeHoach(current.state);
}

/* Helper vẽ biểu đồ Vùng xếp chồng (Stacked Area) + Đường (Line) kiểu ảnh mẫu */
function renderStackedAreaWithLineSvg({
  labels,
  layers,
  maxLeft,
  formatLeftTick,
  formatPointLabel,
  lineSeries = null,
  svgId = "",
  onSvgClick = ""
}) {
  const svgW = 940;
  const svgH = 405;
  const padL = 68;
  const padR = lineSeries ? 68 : 32;
  const padT = 28;
  const padB = 46;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const baseY = padT + plotH;

  const n = labels.length;
  const getX = (i) => (n <= 1 ? padL + plotW / 2 : padL + (i / (n - 1)) * plotW);
  const safeMaxL = maxLeft > 0 ? maxLeft : 100;
  const getYLeft = (v) => baseY - (Math.max(0, Number(v) || 0) / safeMaxL) * plotH;

  const lineVals = lineSeries ? lineSeries.values.map(v => Number(v) || 0) : [];
  const maxRight = lineSeries ? Math.max(10, ...lineVals) * 1.15 : 1;
  const getYRight = (v) => baseY - (Math.max(0, Number(v) || 0) / maxRight) * plotH;

  let gridSvg = "";
  for (let g = 0; g <= 4; g++) {
    const ratio = 1 - g / 4;
    const py = padT + (g / 4) * plotH;
    const leftVal = safeMaxL * ratio;
    gridSvg += `<line x1="${padL}" y1="${py}" x2="${svgW - padR}" y2="${py}" stroke="#e2e8f0" stroke-dasharray="4,4" />`;
    gridSvg += `<text x="${padL - 8}" y="${py + 4}" text-anchor="end" font-size="11" font-weight="700" fill="#334155">${formatLeftTick(leftVal)}</text>`;
    if (lineSeries) {
      const rightVal = maxRight * ratio;
      gridSvg += `<text x="${svgW - padR + 8}" y="${py + 4}" text-anchor="start" font-size="11" font-weight="700" fill="${lineSeries.color}">${rightVal.toFixed(1)}</text>`;
    }
  }

  let areasSvg = "";
  let prevTopYs = Array.from({ length: n }, () => baseY);

  layers.forEach((layer) => {
    const currTopYs = labels.map((_, i) => {
      const val = Math.max(0, Number(layer.values[i]) || 0);
      const h = (val / safeMaxL) * plotH;
      return Math.max(padT, prevTopYs[i] - h);
    });

    if (n > 0) {
      const topPts = labels.map((_, i) => `${getX(i)},${currTopYs[i]}`);
      const bottomPtsRev = labels.map((_, i) => `${getX(i)},${prevTopYs[i]}`).reverse();
      const polyPts = [...topPts, ...bottomPtsRev].join(" ");

      areasSvg += `<polygon points="${polyPts}" fill="${layer.color}" fill-opacity="0.72" />`;
      if (n > 1) {
        areasSvg += `<polyline fill="none" stroke="${layer.color}" stroke-width="2" points="${topPts.join(" ")}" />`;
      }

      labels.forEach((_, i) => {
        const cx = getX(i);
        const cy = currTopYs[i];
        const rawVal = Number(layer.values[i]) || 0;
        const bandHeight = prevTopYs[i] - cy;
        areasSvg += `<circle cx="${cx}" cy="${cy}" r="3.5" fill="${layer.color}" stroke="#ffffff" stroke-width="1" />`;
        if (rawVal > 0 && bandHeight >= 14) {
          areasSvg += `<text x="${cx}" y="${cy + Math.min(13, bandHeight / 2 + 4)}" text-anchor="middle" font-size="10" font-weight="800" fill="#0f172a" paint-order="stroke" stroke="#ffffff" stroke-width="2.5">${formatPointLabel(rawVal)}</text>`;
        }
      });
    }

    prevTopYs = currTopYs;
  });

  let lineSvg = "";
  if (lineSeries && n > 0) {
    const pts = labels.map((_, i) => {
      const v = Math.max(0, Number(lineSeries.values[i]) || 0);
      return { x: getX(i), y: getYRight(v), v };
    });
    if (n > 1) {
      lineSvg += `<polyline fill="none" stroke="${lineSeries.color}" stroke-width="2.5" points="${pts.map(p => `${p.x},${p.y}`).join(" ")}" />`;
    }
    pts.forEach(p => {
      lineSvg += `
        <circle cx="${p.x}" cy="${p.y}" r="4" fill="${lineSeries.color}" stroke="#ffffff" stroke-width="1.2" />
        <text x="${p.x}" y="${p.y - 7}" text-anchor="middle" font-size="10" font-weight="800" fill="${lineSeries.color}" paint-order="stroke" stroke="#ffffff" stroke-width="2.5">${p.v.toFixed(1)}</text>
      `;
    });
  }

  const xAxisSvg = labels.map((lbl, i) =>
    `<text x="${getX(i)}" y="${svgH - 12}" text-anchor="middle" font-size="12" font-weight="700" fill="#334155">${lbl}</text>`
  ).join("");

  return `
    <svg ${svgId ? `id="${svgId}"` : ""} viewBox="0 0 ${svgW} ${svgH}"
         style="width:100%; height:415px; ${onSvgClick ? "cursor:pointer;" : ""}"
         ${onSvgClick ? `onclick="${onSvgClick}"` : ""}>
      ${gridSvg}
      ${areasSvg}
      ${lineSvg}
      <line x1="${padL}" y1="${baseY}" x2="${svgW - padR}" y2="${baseY}" stroke="#64748b" stroke-width="2" />
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${baseY}" stroke="#64748b" stroke-width="2" />
      ${lineSeries ? `<line x1="${svgW - padR}" y1="${padT}" x2="${svgW - padR}" y2="${baseY}" stroke="${lineSeries.color}" stroke-width="2" />` : ""}
      ${xAxisSvg}
    </svg>
  `;
}

/* --- 1. TỔNG QUAN (3 trục tung cho Tổng nhân lực Sub, SUM ST đạt, Sale per son) --- */
function renderHrTongQuanChartHtml(series, drillView, drillFocus, selectedIdx) {
  const labels = series.map(d => d.label);
  const depts = [
    { key: "eqm", label: "EQM", rateField: "eqmRate", opField: "eqmOp", color: "#0284c7" },
    { key: "sm", label: "SM", rateField: "smRate", opField: "smOp", color: "#8b5cf6" },
    { key: "mm", label: "MM", rateField: "mmRate", opField: "mmOp", color: "#ec4899" },
    { key: "qc", label: "QC", rateField: "qcRate", opField: "qcOp", color: "#f59e0b" },
    { key: "sx", label: "SX", rateField: "sxRate", opField: "sxOp", color: "#84cc16" }
  ];

  // Khi click vào Nhân lực -> Biểu đồ vùng 5 bộ phận theo %; click tiếp -> Biểu đồ vùng số lượng; click tiếp -> Bảng chi tiết
  if (drillFocus === "labor") {
    const isQty = drillView === "qty";
    const layers = depts.map(dp => ({
      label: dp.label,
      color: dp.color,
      values: series.map(r => isQty ? safeNum(r[dp.opField]) : safeNum(r[dp.rateField]) * 100)
    }));

    const maxQty = Math.max(
      100,
      ...series.map(r => safeNum(r.sxOp) + safeNum(r.qcOp) + safeNum(r.eqmOp) + safeNum(r.smOp) + safeNum(r.mmOp))
    ) * 1.12;

    const maxPct = Math.max(
      100,
      ...series.map(r => (safeNum(r.sxRate) + safeNum(r.qcRate) + safeNum(r.eqmRate) + safeNum(r.smRate) + safeNum(r.mmRate)) * 100)
    );

    const chartSvgHtml = renderStackedAreaWithLineSvg({
      labels,
      layers,
      maxLeft: isQty ? maxQty : maxPct,
      formatLeftTick: v => isQty ? Math.round(v).toLocaleString("en-US") : `${Math.round(v)}%`,
      formatPointLabel: v => isQty ? Math.round(v).toLocaleString("en-US") : `${v.toFixed(1)}%`,
      lineSeries: null,
      onSvgClick: `updateHrView({ drillView: '${isQty ? "table" : "qty"}', drillFocus: 'labor' })`
    });

    const legendHtml = depts.slice().reverse().map(d => `
      <span class="line-legend-item">
        <span class="line-swatch" style="background:${d.color};"></span>
        <span>${d.label}</span>
      </span>
    `).join("");

    return `
      <div class="drill-action-bar">
        <button type="button" class="drill-chip-btn" onclick="updateHrView({ drillView: 'default', drillFocus: 'all', selectedIdx: null })">← Về biểu đồ 3 trục tung</button>
        <button type="button" class="drill-chip-btn ${!isQty ? 'active' : ''}" onclick="updateHrView({ drillView: 'default', drillFocus: 'labor' })">Biểu đồ vùng % (5 bộ phận)</button>
        <button type="button" class="drill-chip-btn ${isQty ? 'active' : ''}" onclick="updateHrView({ drillView: 'qty', drillFocus: 'labor' })">Biểu đồ vùng Số lượng (OP)</button>
        <button type="button" class="drill-chip-btn" onclick="updateHrView({ drillView: 'table', drillFocus: 'labor' })">Xem bảng dữ liệu chi tiết →</button>
      </div>
      <div class="chart-canvas-box" style="justify-content:flex-start;">
        <div class="line-legend">
          ${legendHtml}
          <span style="margin-left:auto; color:#1d3587; font-size:12px;">
            ${isQty ? "Chế độ: Vùng số lượng nhân lực (Click biểu đồ để mở bảng chi tiết)" : "Chế độ: Vùng tỷ lệ % 5 bộ phận (Click biểu đồ để chuyển sang Vùng số lượng)"}
          </span>
        </div>
        ${chartSvgHtml}
      </div>
    `;
  }

  // Biểu đồ mặc định TỔNG QUAN: 3 trục tung độc lập (Y1: Tổng nhân lực Sub, Y2: SUM ST đạt, Y3: Sale per son)
  const laborArr = series.map(r => safeNum(r.totalSub));
  const stArr = series.map(r => safeNum(r.sumSt));
  const spArr = series.map(r => safeNum(r.salePerSon));

  const maxY1 = Math.max(100, ...laborArr) * 1.15;
  const maxY2 = Math.max(100, ...stArr) * 1.15;
  const maxY3 = Math.max(10, ...spArr) * 1.2;

  const svgW = 1020, svgH = 405, padL = 78, padR = 175, padT = 32, padB = 45;
  const y3AxisX = svgW - padR + 88;
  const plotW = svgW - padL - padR, plotH = svgH - padT - padB;
  const colW = labels.length > 0 ? Math.min(42, (plotW / labels.length) * 0.28) : 24;

  const getGroupX = (i) => padL + ((i + 0.5) / Math.max(1, labels.length)) * plotW;
  const y1Pos = (v) => padT + plotH - (v / maxY1) * plotH;
  const y2Pos = (v) => padT + plotH - (v / maxY2) * plotH;
  const y3Pos = (v) => padT + plotH - (v / maxY3) * plotH;

  let gridAndAxesSvg = "";
  for (let g = 0; g <= 4; g++) {
    const ratio = 1 - g / 4;
    const py = padT + (g / 4) * plotH;
    const v1 = Math.round(maxY1 * ratio).toLocaleString("en-US");
    const v2 = Math.round(maxY2 * ratio).toLocaleString("en-US");
    const v3 = (maxY3 * ratio).toFixed(1);

    gridAndAxesSvg += `<line x1="${padL}" y1="${py}" x2="${svgW - padR}" y2="${py}" stroke="#e2e8f0" stroke-dasharray="4,4" />`;
    gridAndAxesSvg += `<text x="${padL - 8}" y="${py + 4}" text-anchor="end" font-size="11" font-weight="700" fill="#1d4ed8">${v1}</text>`;
    gridAndAxesSvg += `<text x="${svgW - padR + 8}" y="${py + 4}" text-anchor="start" font-size="11" font-weight="700" fill="#15803d">${v2}</text>`;
    gridAndAxesSvg += `<text x="${y3AxisX + 8}" y="${py + 4}" text-anchor="start" font-size="11" font-weight="700" fill="#dc2626">${v3}</text>`;
  }

  // Đường phân cách 3 trục tung
  gridAndAxesSvg += `<line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#1d4ed8" stroke-width="2" />`;
  gridAndAxesSvg += `<line x1="${svgW - padR}" y1="${padT}" x2="${svgW - padR}" y2="${padT + plotH}" stroke="#15803d" stroke-width="2" />`;
  gridAndAxesSvg += `<line x1="${y3AxisX}" y1="${padT}" x2="${y3AxisX}" y2="${padT + plotH}" stroke="#dc2626" stroke-width="2" />`;
  gridAndAxesSvg += `<line x1="${padL}" y1="${padT + plotH}" x2="${svgW - padR}" y2="${padT + plotH}" stroke="#64748b" stroke-width="2" />`;

  gridAndAxesSvg += `<text x="${padL}" y="${padT - 12}" text-anchor="middle" font-size="11" font-weight="800" fill="#1d4ed8">Y1: Nhân lực</text>`;
  gridAndAxesSvg += `<text x="${svgW - padR}" y="${padT - 12}" text-anchor="middle" font-size="11" font-weight="800" fill="#15803d">Y2: SUM ST</text>`;
  gridAndAxesSvg += `<text x="${y3AxisX}" y="${padT - 12}" text-anchor="middle" font-size="11" font-weight="800" fill="#dc2626">Y3: Sale/person</text>`;

  let barsSvg = "";
  const spCoords = [];

  series.forEach((r, i) => {
    const gx = getGroupX(i);
    const lVal = safeNum(r.totalSub);
    const sVal = safeNum(r.sumSt);
    const pVal = safeNum(r.salePerSon);

    if (lVal > 0) {
      const bh1 = Math.max(4, (lVal / maxY1) * plotH);
      const bx1 = gx - colW - 2;
      const by1 = padT + plotH - bh1;
      barsSvg += `
        <g style="cursor:pointer;" onclick="updateHrView({ drillView: 'default', drillFocus: 'labor', selectedIdx: ${i} })">
          <rect x="${bx1}" y="${by1}" width="${colW}" height="${bh1}" fill="#2563eb" rx="3" />
          <text x="${bx1 + colW / 2}" y="${by1 - 5}" text-anchor="middle" font-size="10" font-weight="700" fill="#1d4ed8">${Math.round(lVal).toLocaleString("en-US")}</text>
        </g>
      `;
    }

    if (sVal > 0) {
      const bh2 = Math.max(4, (sVal / maxY2) * plotH);
      const bx2 = gx + 2;
      const by2 = padT + plotH - bh2;
      barsSvg += `
        <g style="cursor:pointer;" onclick="updateHrView({ drillView: 'table', drillFocus: 'st', selectedIdx: ${i} })">
          <rect x="${bx2}" y="${by2}" width="${colW}" height="${bh2}" fill="#16a34a" rx="3" />
          <text x="${bx2 + colW / 2}" y="${by2 - 5}" text-anchor="middle" font-size="10" font-weight="700" fill="#15803d">${Math.round(sVal).toLocaleString("en-US")}</text>
        </g>
      `;
    }

    if (pVal > 0) {
      const py3 = y3Pos(pVal);
      spCoords.push(`${gx},${py3}`);
      barsSvg += `
        <g style="cursor:pointer;" onclick="updateHrView({ drillView: 'table', drillFocus: 'sales', selectedIdx: ${i} })">
          <circle cx="${gx}" cy="${py3}" r="5.5" fill="#dc2626" stroke="#ffffff" stroke-width="1.5" />
          <text x="${gx}" y="${py3 - 9}" text-anchor="middle" font-size="11" font-weight="800" fill="#dc2626">${pVal.toFixed(1)}</text>
        </g>
      `;
    }
  });

  const spLineSvg = spCoords.length > 1
    ? `<polyline fill="none" stroke="#dc2626" stroke-width="2.5" points="${spCoords.join(" ")}" />`
    : "";

  const xAxisSvg = labels.map((lbl, i) =>
    `<text x="${getGroupX(i)}" y="${svgH - 12}" text-anchor="middle" font-size="12" font-weight="700" fill="#334155">${lbl}</text>`
  ).join("");

  return `
    <div class="drill-action-bar">
      <span style="font-size:11px; font-weight:600; color:#475569;">Click nhanh:</span>
      <button type="button" class="drill-chip-btn" onclick="updateHrView({ drillView: 'default', drillFocus: 'labor' })">Nhân lực (5 bộ phận % → SL → Bảng)</button>
      <button type="button" class="drill-chip-btn" onclick="updateHrView({ drillView: 'table', drillFocus: 'st' })">Bảng SUM ST đạt</button>
      <button type="button" class="drill-chip-btn" onclick="updateHrView({ drillView: 'table', drillFocus: 'sales' })">Bảng Sale per son ($)</button>
    </div>
    <div class="chart-canvas-box" style="justify-content:flex-start;">
      <div class="line-legend">
        <span class="line-legend-item"><span class="line-swatch" style="background:#2563eb;"></span><span>Tổng nhân lực Sub (Trục Y1)</span></span>
        <span class="line-legend-item"><span class="line-swatch" style="background:#16a34a;"></span><span>SUM ST đạt (Trục Y2)</span></span>
        <span class="line-legend-item"><span class="line-swatch" style="background:#dc2626;"></span><span>Sale per son ($) (Trục Y3)</span></span>
      </div>
      <svg viewBox="0 0 ${svgW} ${svgH}" style="width:100%; height:420px;">
        ${gridAndAxesSvg}
        ${barsSvg}
        ${spLineSvg}
        ${xAxisSvg}
      </svg>
    </div>
  `;
}

function renderHrPhanBoChartHtml(series, drillView, selectedIdx) {
  const isQty = drillView === "qty";
  const labels = series.map(d => d.label);

  const sxVals = [];
  const qcVals = [];
  const supVals = [];
  const spVals = series.map(r => safeNum(r.salePerSon));

  series.forEach(r => {
    const sum5Op = safeNum(r.sxOp) + safeNum(r.qcOp) + safeNum(r.eqmOp) + safeNum(r.smOp) + safeNum(r.mmOp);
    const supOp = safeNum(r.eqmOp) + safeNum(r.smOp) + safeNum(r.mmOp);
    const fallbackTotal = safeNum(r.totalSub) || safeNum(r.bpSx);

    const sxPct100 = sum5Op > 0 ? (safeNum(r.sxOp) / sum5Op) * 100 : safeNum(r.sxRate) * 100;
    const qcPct100 = sum5Op > 0 ? (safeNum(r.qcOp) / sum5Op) * 100 : safeNum(r.qcRate) * 100;
    const supPct100 = sum5Op > 0 ? (supOp / sum5Op) * 100 : safeNum(r.supportGroupRate) * 100;

    if (sum5Op === 0 && fallbackTotal > 0) {
      sxVals.push(isQty ? 0 : 0);
      qcVals.push(isQty ? 0 : 0);
      supVals.push(isQty ? fallbackTotal : 100);
    } else {
      sxVals.push(isQty ? safeNum(r.sxOp) : sxPct100);
      qcVals.push(isQty ? safeNum(r.qcOp) : qcPct100);
      supVals.push(isQty ? supOp : supPct100);
    }
  });

  const layers = [
    { label: "MM, SM, EQM", color: "#0ea5e9", values: supVals },
    { label: "QC",          color: "#f59e0b", values: qcVals },
    { label: "SX",          color: "#84cc16", values: sxVals }
  ];

  const maxQty = Math.max(
    100,
    ...labels.map((_, i) => sxVals[i] + qcVals[i] + supVals[i])
  ) * 1.12;

  const maxPct = Math.max(
    100,
    ...labels.map((_, i) => sxVals[i] + qcVals[i] + supVals[i])
  );

  const chartSvgHtml = renderStackedAreaWithLineSvg({
    labels,
    layers,
    maxLeft: isQty ? maxQty : maxPct,
    formatLeftTick: v => isQty ? Math.round(v).toLocaleString("en-US") : `${Math.round(v)}%`,
    formatPointLabel: v => isQty ? Math.round(v).toLocaleString("en-US") : `${v.toFixed(1)}%`,
    lineSeries: {
      label: "Sale per son ($)",
      color: "#7e22ce",
      values: spVals
    },
    onSvgClick: `updateHrView({ drillView: '${isQty ? "table" : "qty"}', drillFocus: 'group' })`
  });

  return `
    <div class="drill-action-bar">
      <button type="button" class="drill-chip-btn ${!isQty ? 'active' : ''}" onclick="updateHrView({ drillView: 'default', drillFocus: 'group' })">Biểu đồ vùng % + Sale per son</button>
      <button type="button" class="drill-chip-btn ${isQty ? 'active' : ''}" onclick="updateHrView({ drillView: 'qty', drillFocus: 'group' })">Biểu đồ vùng Số lượng (OP)</button>
      <button type="button" class="drill-chip-btn" onclick="updateHrView({ drillView: 'table', drillFocus: 'group' })">Xem bảng tổng hợp chi tiết →</button>
    </div>
    <div class="chart-canvas-box" style="justify-content:flex-start;">
      <div class="line-legend">
        <span class="line-legend-item"><span class="line-swatch" style="background:#84cc16;"></span><span>SX</span></span>
        <span class="line-legend-item"><span class="line-swatch" style="background:#f59e0b;"></span><span>QC</span></span>
        <span class="line-legend-item"><span class="line-swatch" style="background:#0ea5e9;"></span><span>EQM, SM, MM</span></span>
        <span class="line-legend-item"><span class="line-swatch" style="background:#7e22ce;"></span><span>Sale per son ($)</span></span>
        <span style="margin-left:auto; color:#64748b; font-size:12px;">
          (Click vào biểu đồ để chuyển: Vùng % → Vùng số lượng → Bảng tổng hợp)
        </span>
      </div>
      ${chartSvgHtml}
    </div>
  `;
}

/* --- 3. NHÂN LỰC SẢN XUẤT (Sale per son, Rate BP SX đường, SUM ST cột, đường chuẩn 57%) --- */
function renderHrNhanLucSxChartHtml(series, selectedIdx) {
  const labels = series.map(d => d.label);
  const svgW = 940, svgH = 395, padL = 72, padR = 72, padT = 30, padB = 45;
  const plotW = svgW - padL - padR, plotH = svgH - padT - padB;
  const barW = labels.length > 0 ? Math.min(44, (plotW / labels.length) * 0.34) : 28;

  const getX = (i) => padL + ((i + 0.5) / Math.max(1, labels.length)) * plotW;

  const maxSt = Math.max(100, ...series.map(r => safeNum(r.sumSt))) * 1.15;
  const maxRatePct = Math.max(70, ...series.map(r => safeNum(r.rateBpSx) * 100)) * 1.12;
  const maxSp = Math.max(10, ...series.map(r => safeNum(r.salePerSon))) * 1.2;

  let gridSvg = "";
  for (let g = 0; g <= 4; g++) {
    const ratio = 1 - g / 4;
    const py = padT + (g / 4) * plotH;
    const vSt = Math.round(maxSt * ratio).toLocaleString("en-US");
    const vRate = `${Math.round(maxRatePct * ratio)}%`;
    gridSvg += `<line x1="${padL}" y1="${py}" x2="${svgW - padR}" y2="${py}" stroke="#e2e8f0" stroke-dasharray="4,4" />`;
    gridSvg += `<text x="${padL - 8}" y="${py + 4}" text-anchor="end" font-size="11" fill="#0284c7">${vSt}</text>`;
    gridSvg += `<text x="${svgW - padR + 8}" y="${py + 4}" text-anchor="start" font-size="11" fill="#ea580c">${vRate}</text>`;
  }

  // Đường mặc định 57% tiêu chuẩn tỷ lệ bộ phận SX
  const y57 = padT + plotH - (57 / maxRatePct) * plotH;
  const std57Svg = `
    <line x1="${padL}" y1="${y57}" x2="${svgW - padR}" y2="${y57}" stroke="#dc2626" stroke-width="2" stroke-dasharray="6,4" />
    <text x="${padL + 6}" y="${y57 - 6}" font-size="11" font-weight="800" fill="#dc2626">Tiêu chuẩn BP SX: 57%</text>
  `;

  let barsSvg = "";
  const ratePts = [];
  const spPts = [];

  series.forEach((r, i) => {
    const cx = getX(i);
    const stVal = safeNum(r.sumSt);
    if (stVal > 0) {
      const bh = Math.max(4, (stVal / maxSt) * plotH);
      const bx = cx - barW / 2;
      const by = padT + plotH - bh;
      barsSvg += `<rect x="${bx}" y="${by}" width="${barW}" height="${bh}" fill="rgba(2, 132, 199, 0.35)" stroke="#0284c7" stroke-width="1.5" rx="3" />`;
    }

    const rtPct = safeNum(r.rateBpSx) * 100;
    if (rtPct > 0) {
      const ry = padT + plotH - (rtPct / maxRatePct) * plotH;
      ratePts.push(`${cx},${ry}`);
      barsSvg += `
        <circle cx="${cx}" cy="${ry}" r="5" fill="#ea580c" stroke="#ffffff" stroke-width="1.5" />
        <text x="${cx}" y="${ry - 8}" text-anchor="middle" font-size="10" font-weight="800" fill="#ea580c">${rtPct.toFixed(1)}%</text>
      `;
    }

    const spVal = safeNum(r.salePerSon);
    if (spVal > 0) {
      const sy = padT + plotH - (spVal / maxSp) * plotH;
      spPts.push(`${cx},${sy}`);
      barsSvg += `
        <circle cx="${cx}" cy="${sy}" r="5" fill="#16a34a" stroke="#ffffff" stroke-width="1.5" />
        <text x="${cx}" y="${sy + 15}" text-anchor="middle" font-size="10" font-weight="800" fill="#15803d">${spVal.toFixed(1)}</text>
      `;
    }
  });

  const rateLineSvg = ratePts.length > 1
    ? `<polyline fill="none" stroke="#ea580c" stroke-width="2.8" points="${ratePts.join(" ")}" />`
    : "";
  const spLineSvg = spPts.length > 1
    ? `<polyline fill="none" stroke="#16a34a" stroke-width="2.8" points="${spPts.join(" ")}" />`
    : "";

  const xAxisSvg = labels.map((lbl, i) =>
    `<text x="${getX(i)}" y="${svgH - 12}" text-anchor="middle" font-size="12" font-weight="700" fill="#334155">${lbl}</text>`
  ).join("");

  return `
    <div class="drill-action-bar">
      <button type="button" class="drill-chip-btn" onclick="updateHrView({ drillView: 'table', drillFocus: 'prod' })">Click biểu đồ để mở bảng tổng hợp chi tiết →</button>
    </div>
    <div class="chart-canvas-box" style="justify-content:flex-start;">
      <div class="line-legend">
        <span class="line-legend-item"><span class="line-swatch" style="background:#0284c7;"></span><span>SUM ST đạt (Cột)</span></span>
        <span class="line-legend-item"><span class="line-swatch" style="background:#ea580c;"></span><span>Tỷ lệ nhân lực BP SX (Đường)</span></span>
        <span class="line-legend-item"><span class="line-swatch" style="background:#16a34a;"></span><span>Sale per son ($) (Đường)</span></span>
        <span class="line-legend-item"><span class="line-swatch" style="background:#dc2626;"></span><span>Chuẩn BP SX 57%</span></span>
      </div>
      <svg viewBox="0 0 ${svgW} ${svgH}" style="width:100%; height:410px; cursor:pointer;"
           onclick="updateHrView({ drillView: 'table', drillFocus: 'prod' })">
        ${gridSvg}
        ${std57Svg}
        <line x1="${padL}" y1="${padT + plotH}" x2="${svgW - padR}" y2="${padT + plotH}" stroke="#94a3b8" stroke-width="2" />
        <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#0284c7" stroke-width="2" />
        <line x1="${svgW - padR}" y1="${padT}" x2="${svgW - padR}" y2="${padT + plotH}" stroke="#ea580c" stroke-width="2" />
        ${barsSvg}
        ${rateLineSvg}
        ${spLineSvg}
        ${xAxisSvg}
      </svg>
    </div>
  `;
}

/* --- 4. KẾ HOẠCH (Đường CA A, CA B; Cột TOTAL rate hoàn thành kế hoạch) --- */
function renderHrKeHoachChartHtml(series, selectedIdx) {
  const labels = series.map(d => d.label);
  const svgW = 920, svgH = 395, padL = 65, padR = 35, padT = 30, padB = 45;
  const plotW = svgW - padL - padR, plotH = svgH - padT - padB;
  const barW = labels.length > 0 ? Math.min(54, (plotW / labels.length) * 0.42) : 34;

  const getX = (i) => padL + ((i + 0.5) / Math.max(1, labels.length)) * plotW;

  const maxPct = Math.max(115, ...series.map(r =>
    Math.max(safeNum(r.totRate) * 100, safeNum(r.caARate) * 100, safeNum(r.caBRate) * 100)
  )) * 1.08;

  let gridSvg = "";
  for (let g = 0; g <= 4; g++) {
    const ratio = 1 - g / 4;
    const py = padT + (g / 4) * plotH;
    const vPct = `${Math.round(maxPct * ratio)}%`;
    gridSvg += `<line x1="${padL}" y1="${py}" x2="${svgW - padR}" y2="${py}" stroke="#e2e8f0" stroke-dasharray="4,4" />`;
    gridSvg += `<text x="${padL - 8}" y="${py + 4}" text-anchor="end" font-size="11" fill="#334155">${vPct}</text>`;
  }

  let barsSvg = "";
  const caAPts = [];
  const caBPts = [];

  series.forEach((r, i) => {
    const cx = getX(i);
    const totPct = safeNum(r.totRate) * 100;
    const aPct = safeNum(r.caARate) * 100;
    const bPct = safeNum(r.caBRate) * 100;

    if (totPct > 0) {
      const bh = Math.max(4, (totPct / maxPct) * plotH);
      const bx = cx - barW / 2;
      const by = padT + plotH - bh;
      const barMidY = by + bh / 2 + 4;
      barsSvg += `
        <rect x="${bx}" y="${by}" width="${barW}" height="${bh}" fill="rgba(37, 99, 235, 0.35)" stroke="#1d4ed8" stroke-width="1.5" rx="4" />
        <text x="${cx}" y="${barMidY}" text-anchor="middle" font-size="10.5" font-weight="800" fill="#1e3a8a">${totPct.toFixed(1)}%</text>
      `;
    }

    if (aPct > 0) {
      const ay = padT + plotH - (aPct / maxPct) * plotH;
      caAPts.push(`${cx},${ay}`);
      barsSvg += `
        <circle cx="${cx}" cy="${ay}" r="5" fill="#16a34a" stroke="#ffffff" stroke-width="1.5" />
        <text x="${cx}" y="${ay - 12}" text-anchor="middle" font-size="10" font-weight="800" fill="#15803d" paint-order="stroke" stroke="#ffffff" stroke-width="3">${aPct.toFixed(1)}%</text>
      `;
    }

    if (bPct > 0) {
      const byLine = padT + plotH - (bPct / maxPct) * plotH;
      caBPts.push(`${cx},${byLine}`);
      barsSvg += `
        <circle cx="${cx}" cy="${byLine}" r="5" fill="#dc2626" stroke="#ffffff" stroke-width="1.5" />
        <text x="${cx}" y="${byLine + 18}" text-anchor="middle" font-size="10" font-weight="800" fill="#dc2626" paint-order="stroke" stroke="#ffffff" stroke-width="3">${bPct.toFixed(1)}%</text>
      `;
    }
  });

  const lineASvg = caAPts.length > 1
    ? `<polyline fill="none" stroke="#16a34a" stroke-width="2.8" points="${caAPts.join(" ")}" />`
    : "";
  const lineBSvg = caBPts.length > 1
    ? `<polyline fill="none" stroke="#dc2626" stroke-width="2.8" points="${caBPts.join(" ")}" />`
    : "";

  const xAxisSvg = labels.map((lbl, i) =>
    `<text x="${getX(i)}" y="${svgH - 12}" text-anchor="middle" font-size="12" font-weight="700" fill="#334155">${lbl}</text>`
  ).join("");

  return `
    <div class="drill-action-bar">
      <button type="button" class="drill-chip-btn" onclick="updateHrView({ drillView: 'table', drillFocus: 'plan' })">Click biểu đồ để xem bảng tổng hợp Kế hoạch →</button>
    </div>
    <div class="chart-canvas-box" style="justify-content:flex-start;">
      <div class="line-legend">
        <span class="line-legend-item"><span class="line-swatch" style="background:#2563eb;"></span><span>TOTAL Rate hoàn thành kế hoạch (Cột)</span></span>
        <span class="line-legend-item"><span class="line-swatch" style="background:#16a34a;"></span><span>CA A Rate (Đường)</span></span>
        <span class="line-legend-item"><span class="line-swatch" style="background:#dc2626;"></span><span>CA B Rate (Đường)</span></span>
      </div>
      <svg viewBox="0 0 ${svgW} ${svgH}" style="width:100%; height:410px; cursor:pointer;"
           onclick="updateHrView({ drillView: 'table', drillFocus: 'plan' })">
        ${gridSvg}
        <line x1="${padL}" y1="${padT + plotH}" x2="${svgW - padR}" y2="${padT + plotH}" stroke="#94a3b8" stroke-width="2" />
        <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#94a3b8" stroke-width="2" />
        ${barsSvg}
        ${lineASvg}
        ${lineBSvg}
        ${xAxisSvg}
      </svg>
    </div>
  `;
}

/* --- BẢNG CHI TIẾT TỪ SHEET DỮ LIỆU --- */
function renderHrDetailTableHtml(subTab, drillFocus, series, selectedIdx) {
  const headerCols = series.map((r, i) =>
    `<th style="${i === selectedIdx ? "background:#0284c7;" : ""}">${r.label}</th>`
  ).join("");

  const mkRow = (title, fn) => {
    const cells = series.map((r, i) =>
      `<td style="${i === selectedIdx ? "background:#eff6ff; font-weight:700;" : ""}">${fn(r)}</td>`
    ).join("");
    return `<tr><td class="fw-bold text-left">${title}</td>${cells}</tr>`;
  };

  let rowsHtml = "";
  let titleText = "BẢNG TỔNG HỢP DỮ LIỆU - SHEET DỮ LIỆU";

  if (subTab === "ke_hoach") {
    titleText = "BẢNG TỔNG HỢP HOÀN THÀNH KẾ HOẠCH (CA A / CA B / TOTAL)";
    rowsHtml = [
      mkRow("CA A - Kế hoạch", r => formatDec(r.caAPlan, 0)),
      mkRow("CA A - Thực tế", r => formatDec(r.caAAct, 0)),
      mkRow("CA A - RATE", r => formatPct(r.caARate)),
      mkRow("CA B - Kế hoạch", r => formatDec(r.caBPlan, 0)),
      mkRow("CA B - Thực tế", r => formatDec(r.caBAct, 0)),
      mkRow("CA B - RATE", r => formatPct(r.caBRate)),
      mkRow("TOTAL - Kế hoạch", r => formatDec(r.totPlan, 0)),
      mkRow("TOTAL - Thực tế", r => formatDec(r.totAct, 0)),
      mkRow("TOTAL - RATE", r => formatPct(r.totRate))
    ].join("");
  } else {
    if (drillFocus === "st") titleText = "BẢNG TỔNG HỢP SUM ST ĐẠT - SHEET DỮ LIỆU";
    else if (drillFocus === "sales") titleText = "BẢNG TỔNG HỢP SALE PER SON ($) - SHEET DỮ LIỆU";
    else if (drillFocus === "labor") titleText = "BẢNG CHI TIẾT NHÂN LỰC 5 BỘ PHẬN - SHEET DỮ LIỆU";
    else if (drillFocus === "group") titleText = "BẢNG PHÂN BỔ NHÓM NHÂN LỰC & SALE PER SON - SHEET DỮ LIỆU";
    else if (drillFocus === "prod") titleText = "BẢNG NHÂN LỰC SẢN XUẤT, RATE BP SX & SUM ST - SHEET DỮ LIỆU";

    rowsHtml = [
      mkRow("Tổng nhân lực Sub", r => formatDec(r.totalSub, 1)),
      mkRow("Nhân lực BP SX", r => formatDec(r.bpSx, 1)),
      mkRow("Rate BP SX", r => formatPct(r.rateBpSx)),
      mkRow("Sale per son ($)", r => formatDec(r.salePerSon, 2)),
      mkRow("SUM ST đạt", r => formatDec(r.sumSt, 0)),
      mkRow("SX (OP)", r => formatDec(r.sxOp, 1)),
      mkRow("SX (Rate)", r => formatPct(r.sxRate)),
      mkRow("QC (OP)", r => formatDec(r.qcOp, 1)),
      mkRow("QC (Rate)", r => formatPct(r.qcRate)),
      mkRow("EQM (OP)", r => formatDec(r.eqmOp, 1)),
      mkRow("MM (OP)", r => formatDec(r.mmOp, 1)),
      mkRow("SM (OP)", r => formatDec(r.smOp, 1)),
      mkRow("Nhóm EQM + SM + MM (OP)", r => formatDec(r.supportGroupOp, 1))
    ].join("");
  }

  return `
    <div class="drill-action-bar">
      <button type="button" class="drill-chip-btn" onclick="updateHrView({ drillView: 'default', drillFocus: 'all' })">← Quay lại biểu đồ</button>
    </div>
    <div style="font-weight:800; font-size:15px; color:#1e3a8a; margin-bottom:8px;">${titleText}</div>
    <div class="table-wrap">
      <table class="po-detail-table">
        <thead>
          <tr>
            <th>Chỉ tiêu</th>
            ${headerCols}
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    </div>
  `;
}


if (window.SR_APP) { window.SR_APP.registerModule("dataHrPlan", { render: renderTabNhanLucKeHoach }); }

/* =========================================================================
   MEETING.JS v22 (COMPLETE):
   - Giữ nguyên KPI, mô phỏng, lưu tuần, VI/KO, nút Home vàng 34x34px
   - Slide 1..8 động (luôn có Hiện trạng khác & Cải tiến 1/2/3 "Update sau")
   - Thêm slide 2a (Biểu đồ Sale SUB) & 2b (Biểu đồ Sale SUB Total) ngay sau Mô phỏng
   - Thanh tiêu đề/điều hướng slide nổi khi chuyển sang các hiện trạng
   - Điều hướng sâu vào bảng chi tiết / Xem bảng hiệu suất trong tab KPI SX SUB
   ========================================================================= */
(function (APP) {
  "use strict";

  if (!APP || typeof APP.registerModule !== "function") {
    return;
  }

  const STORAGE_KEY = "SR_SUB_MEETING_SAVE_V2";
  const LANG_KEY = "SR_SUB_UI_LANG";

  const I18N = {
    vi: {
      tabKpi: "KPI",
      tabStatus: "HIỆN TRẠNG",
      tabImprove: "CẢI TIẾN",
      weekSelectPrefix: "Tuần",
      weekLatest: "Mới nhất",
      saveMeeting: "Lưu Meeting",
      presentTitle: "Trình chiếu Meeting",
      exitSlide: "Thoát chiếu",
      prevSlide: "Trước",
      nextSlide: "Tiếp",
      backHubTitle: "Quay lại Hub",
      backMeetingTitle: "Quay lại Meeting",
      saleSub: "Sale per son SUB",
      saleTotal: "Sale per son SUB Total",
      openFullKpi: "KPI đầy đủ",
      colTargetCur: "Mục tiêu sale",
      colActualCur: "Đạt",
      colAchRate: "Tỷ lệ đạt",
      colTargetNext: "Mục tiêu",
      colTargetRate: "Tỷ lệ mục tiêu",
      colYearSale: "Sale 2026",
      simTitle: "MÔ PHỎNG DOANH THU",
      simActualLabel: "Đạt được",
      simNextTargetRow: "Mục tiêu tuần sau (phần biến động màu cam)",
      simNextTargetAdj: "Điều chỉnh mục tiêu tuần sau (% tăng so với hiện tại)",
      simDefaultBtn: "Mặc định",
      briefTitle: "Văn bản trình bày",
      autoBriefBtn: "Tạo tự động",
      copyBriefBtn: "Sao chép",
      copiedBrief: "Đã sao chép văn bản trình bày",
      statusHint: "Chọn từng mục bên dưới để mở trực tiếp trang tương ứng (dùng nút Home vàng để quay lại Meeting).",
      subModel: "HIỆU SUẤT MODEL",
      subLosstime: "LOSSTIME",
      subPlan: "HIỆU SUẤT KẾ HOẠCH",
      subHr: "NHÂN LỰC",
      subOther: "KHÁC",
      improveSoonTitle: "Cải tiến",
      improveSoonDesc: "Update sau.",
      updateLater: "Update sau",
      savedServer: "Đã lưu",
      savedLocal: "Đã lưu local"
    },
    ko: {
      tabKpi: "KPI",
      tabStatus: "현황",
      tabImprove: "개선",
      weekSelectPrefix: "주차",
      weekLatest: "최신",
      saveMeeting: "회의 저장",
      presentTitle: "회의 프레젠테이션",
      exitSlide: "종료",
      prevSlide: "이전",
      nextSlide: "다음",
      backHubTitle: "허브로 이동",
      backMeetingTitle: "회의로 돌아가기",
      saleSub: "Sale per son SUB",
      saleTotal: "Sale per son SUB Total",
      openFullKpi: "전체 KPI",
      colTargetCur: "목표 Sale",
      colActualCur: "실적",
      colAchRate: "달성률",
      colTargetNext: "목표",
      colTargetRate: "목표 증가율",
      colYearSale: "2026 Sale",
      simTitle: "매출 시뮬레이션",
      simActualLabel: "실적",
      simNextTargetRow: "차주 목표 (주황색 변동분)",
      simNextTargetAdj: "차주 목표 조정 (현재 대비 증가 %)",
      simDefaultBtn: "기본값",
      briefTitle: "발표 텍스트",
      autoBriefBtn: "자동 생성",
      copyBriefBtn: "복사",
      copiedBrief: "복사되었습니다",
      statusHint: "아래 각 항목을 선택하면 해당 페이지로 이동합니다 (노란색 홈 버튼으로 회의 복귀).",
      subModel: "모델 효율",
      subLosstime: "로스탐",
      subPlan: "계획 달성률",
      subHr: "인력",
      subOther: "기타",
      improveSoonTitle: "개선",
      improveSoonDesc: "Update sau.",
      updateLater: "Update sau",
      savedServer: "저장 완료",
      savedLocal: "로컬 저장 완료"
    }
  };

  const HOME_ICON_SVG = `
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M3 10.5L12 3l9 7.5"></path>
      <path d="M5 9.5V20h14V9.5"></path>
    </svg>
  `;

  const STATE = {
    lang: (localStorage.getItem(LANG_KEY) === "ko" ? "ko" : "vi"),
    mainTab: "kpi",
    statusSubTab: "model",
    selectedWeekNum: 0,
    slideActive: false,
    slideIndex: 0,
    simTargetGrowthOverride: null,
    meetingNote: "",
    noteTouched: false,
    saveStatusMsg: "",
    inMeetingSession: false,
    returnContext: null,
    db: {
      version: 1,
      updatedAt: null,
      latestWeek: "",
      sessions: [],
      simulation: { simTargetGrowthOverride: null, note: "" },
      otherStatusItems: [],
      improvements: []
    }
  };

  let navTimers = [];
  let navObserver = null;

  function t(key) {
    return (I18N[STATE.lang] && I18N[STATE.lang][key]) || I18N.vi[key] || key;
  }

  function escHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmt1(n) {
    const num = Number(n);
    return isFinite(num) ? num.toFixed(1) : "0.0";
  }

  function fmtSignedPct(n) {
    const num = Number(n);
    if (!isFinite(num)) return "0.0%";
    return `${num >= 0 ? "+" : ""}${num.toFixed(1)}%`;
  }

  function extractWeekNum(raw) {
    if (!raw) return 0;
    const m = String(raw).match(/W\s*0*(\d+)/i);
    return m ? (parseInt(m[1], 10) || 0) : 0;
  }

  function getRowYearNum(row) {
    if (!row || typeof row !== "object") return 0;
    const y = Number(row.year);
    if (Number.isFinite(y) && y >= 2000 && y <= 2100) return y;
    for (const c of [row.date, row.period, row.label]) {
      const m = String(c || "").match(/\b(20\d{2})\b/);
      if (m) return parseInt(m[1], 10);
    }
    return 0;
  }

  function getRowWeekNum(row) {
    if (!row || typeof row !== "object") return 0;
    for (const c of [row.week, row.weekCode, row.label, row.date, row.period]) {
      const n = extractWeekNum(c);
      if (n > 0) return n;
    }
    return 0;
  }

  function hasActualKpiData(row) {
    if (!row || typeof row !== "object") return false;
    if (row.isPlaceholder || row.isDraft || row.isForecast) return false;
    const val = row.salesPerson ?? row.value ?? row.sale ?? row.actual;
    return val !== null && val !== undefined && val !== "" && Number.isFinite(Number(val));
  }

  function getLatestKpiYear(rowsList = []) {
    let maxYear = 0;
    for (const rows of rowsList) {
      if (!Array.isArray(rows)) continue;
      for (const r of rows) {
        if (!hasActualKpiData(r)) continue;
        const y = getRowYearNum(r);
        if (y > maxYear) maxYear = y;
      }
    }
    return maxYear || new Date().getFullYear();
  }

  function collectWeeksFromRows(rows, targetYear = 0) {
    const set = new Set();
    if (!Array.isArray(rows)) return set;
    for (const it of rows) {
      if (!hasActualKpiData(it)) continue;
      if (targetYear && getRowYearNum(it) !== targetYear) continue;
      const n = getRowWeekNum(it);
      if (n > 0) set.add(n);
    }
    return set;
  }

  function getSyncedLatestWeekNum() {
    const kpi = (typeof KPI_DB !== "undefined" && KPI_DB) || {};
    const secs = kpi.sections || {};
    const subRows = Array.isArray(secs.SUB) ? secs.SUB : [];
    const totRows = Array.isArray(secs.G_TOTAL) ? secs.G_TOTAL : [];

    const year = getLatestKpiYear([subRows, totRows]);
    const subWeeks = [...collectWeeksFromRows(subRows, year)].sort((a, b) => b - a);
    const totWeeks = [...collectWeeksFromRows(totRows, year)].sort((a, b) => b - a);
    const primaryWeeks = subWeeks.length ? subWeeks : totWeeks;

    const common = (subWeeks.length && totWeeks.length)
      ? subWeeks.filter(w => totWeeks.includes(w))
      : primaryWeeks;

    const weeks = common.length ? common : primaryWeeks;
    return { year, weeks, latest: weeks[0] || 0 };
  }

  function getActiveWeekInfo() {
    const synced = getSyncedLatestWeekNum();
    const kpiWeeks = synced.weeks;
    const weeks = kpiWeeks.length ? kpiWeeks : getAvailableWeeks();
    const latestNum = weeks[0] || 0;

    const curNum = (STATE.selectedWeekNum > 0 && weeks.includes(STATE.selectedWeekNum))
      ? STATE.selectedWeekNum
      : latestNum;

    const nextNum = curNum ? curNum + 1 : 0;
    return {
      year: synced.year,
      weeks,
      latestNum,
      weekNum: curNum,
      curCode: curNum ? `W${curNum}` : "W",
      nextCode: nextNum ? `W${nextNum}` : "W+1",
      title: curNum ? `MEETING WEEK ${curNum}` : "MEETING WEEK"
    };
  }

  function findRowByWeek(rows, weekNum, targetYear = 0) {
    if (!Array.isArray(rows) || !rows.length) return null;
    const validRows = rows.filter(hasActualKpiData);
    const yearPool = targetYear
      ? validRows.filter(r => getRowYearNum(r) === targetYear)
      : validRows;
    const pool = yearPool.length ? yearPool : (validRows.length ? validRows : rows);
    if (!weekNum) return pool[pool.length - 1];

    const exact = pool.filter(r => getRowWeekNum(r) === weekNum);
    if (exact.length) return exact[exact.length - 1];

    const prior = pool
      .filter(r => {
        const w = getRowWeekNum(r);
        return w > 0 && w <= weekNum;
      })
      .sort((a, b) => getRowWeekNum(a) - getRowWeekNum(b));
    return prior.length ? prior[prior.length - 1] : null;
  }

  function normalizeDb(raw) {
    const d = raw && typeof raw === "object" ? raw : {};
    return {
      version: Number(d.version) || 1,
      updatedAt: d.updatedAt || null,
      latestWeek: String(d.latestWeek || ""),
      sessions: Array.isArray(d.sessions) ? d.sessions : [],
      simulation: {
        simTargetGrowthOverride: d.simulation?.simTargetGrowthOverride ?? null,
        note: String(d.simulation?.note || "")
      },
      otherStatusItems: Array.isArray(d.otherStatusItems) ? d.otherStatusItems : [],
      improvements: Array.isArray(d.improvements) ? d.improvements : []
    };
  }

  async function loadMeetingSave() {
    let local = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) local = JSON.parse(raw);
    } catch (_) {}

    if (typeof isServerMode !== "undefined" && isServerMode) {
      try {
        const headers = typeof getAuthHeaders === "function" ? getAuthHeaders() : {};
        const resp = await fetch("/api/meeting", { headers });
        if (resp.ok) {
          const json = await resp.json();
          const serverData = json && (json.data || json.meeting);
          if (serverData && (serverData.updatedAt || (serverData.sessions && serverData.sessions.length))) {
            STATE.db = normalizeDb(serverData);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(STATE.db));
            syncFromDb();
            return;
          }
        }
      } catch (_) {}
    }

    STATE.db = normalizeDb(local);
    syncFromDb();
  }

  function syncFromDb() {
    STATE.simTargetGrowthOverride = STATE.db.simulation.simTargetGrowthOverride;
    if (!STATE.noteTouched) STATE.meetingNote = STATE.db.simulation.note || "";
  }

  function getOtherStatusItems() {
    const fromGlobal = Array.isArray(window.SR_MEETING_OTHER_SLIDES) ? window.SR_MEETING_OTHER_SLIDES : [];
    const fromDb = Array.isArray(STATE.db.otherStatusItems) ? STATE.db.otherStatusItems : [];
    const fromKpi = Array.isArray(window.KPI_DB?.meetingOther) ? window.KPI_DB.meetingOther : [];
    const raw = fromGlobal.length ? fromGlobal : (fromDb.length ? fromDb : fromKpi);
    const items = raw
      .map((item, idx) => {
        if (!item) return null;
        if (typeof item === "string") {
          const s = item.trim();
          return { title: `Khác ${idx + 1}`, summary: s || t("updateLater") };
        }
        const title = String(item.title || item.name || item.label || `Khác ${idx + 1}`).trim();
        const summary = String(item.summary || item.desc || item.content || item.value || t("updateLater")).trim();
        return { title, summary };
      })
      .filter(Boolean);
    return items.length ? items : [{ title: t("subOther"), summary: t("updateLater") }];
  }

  function getImprovementItems() {
    const fromGlobal = Array.isArray(window.SR_MEETING_IMPROVES) ? window.SR_MEETING_IMPROVES : [];
    const fromDb = Array.isArray(STATE.db.improvements) ? STATE.db.improvements : [];
    const raw = fromGlobal.length ? fromGlobal : fromDb;
    const result = [];
    for (let i = 0; i < 3; i++) {
      const item = raw[i];
      if (!item) {
        result.push({ index: i + 1, title: `Cải tiến ${i + 1}`, desc: t("updateLater") });
      } else if (typeof item === "string") {
        result.push({ index: i + 1, title: `Cải tiến ${i + 1}`, desc: item.trim() || t("updateLater") });
      } else {
        result.push({
          index: i + 1,
          title: String(item.title || item.name || `Cải tiến ${i + 1}`).trim(),
          desc: String(item.desc || item.content || item.summary || t("updateLater")).trim()
        });
      }
    }
    return result;
  }

  function buildSlides() {
    const slides = [
      { key: "kpi_sale",      labelVi: "1. KPI sale",                   labelKo: "1. KPI Sale",            subTab: null },
      { key: "kpi_sim",       labelVi: "2. Mô phỏng & trình bày",       labelKo: "2. 시뮬레이션 및 발표",    subTab: null },
      { key: "kpi_chart_sub", labelVi: "2a. Biểu đồ Sale SUB",          labelKo: "2a. Sale SUB 차트",      subTab: null, kpiType: "sub_person" },
      { key: "kpi_chart_tot", labelVi: "2b. Biểu đồ Sale SUB Total",    labelKo: "2b. Sale Total 차트",    subTab: null, kpiType: "sub_total" },
      { key: "status_model",  labelVi: "3. Hiện trạng hiệu suất model", labelKo: "3. 모델 효율 현황",       subTab: "model" },
      { key: "status_loss",   labelVi: "4. Hiện trạng losstime",        labelKo: "4. 로스탐 현황",          subTab: "losstime" },
      { key: "status_plan",   labelVi: "5. Hiện trạng hiệu suất KH",    labelKo: "5. 계획 달성률 현황",     subTab: "plan" },
      { key: "status_hr",     labelVi: "6. Hiện trạng nhân lực",        labelKo: "6. 인력 현황",            subTab: "hr" }
    ];

    const others = getOtherStatusItems();
    others.forEach((item, i) => {
      slides.push({
        key: "status_other",
        labelVi: `7.${others.length > 1 ? i + 1 : ""} ${item.title}`,
        labelKo: `7.${others.length > 1 ? i + 1 : ""} ${item.title}`,
        subTab: "other",
        otherItem: item
      });
    });

    const improves = getImprovementItems();
    improves.forEach((item) => {
      slides.push({
        key: "improve_item",
        labelVi: `8.${item.index} ${item.title}`,
        labelKo: `8.${item.index} ${item.title}`,
        subTab: null,
        improveItem: item
      });
    });

    return slides;
  }

  function findYearRow(rows, targetYear) {
    if (!Array.isArray(rows) || !rows.length) return null;
    const yearRows = rows.filter(
      (r) => hasActualKpiData(r) && r.colType === "year" && getRowYearNum(r) === targetYear
    );
    return yearRows.length ? yearRows[yearRows.length - 1] : null;
  }

  function getSaleMetrics() {
    const wk = getActiveWeekInfo();
    const kpi = (typeof KPI_DB !== "undefined" && KPI_DB) || {};
    const secs = kpi.sections || {};
    const targets = kpi.targets || {};

    const subRows = Array.isArray(secs.SUB) ? secs.SUB : [];
    const totalRows = Array.isArray(secs.G_TOTAL) ? secs.G_TOTAL : [];
    const rowSub = findRowByWeek(subRows, wk.weekNum, wk.year);
    const rowTot = findRowByWeek(totalRows, wk.weekNum, wk.year);

    const subActual = Number(rowSub?.salesPerson ?? rowSub?.value ?? 0) || 0;
    const totActual = Number(rowTot?.salesPerson ?? rowTot?.value ?? 0) || 0;

    const subTarget = Number(targets.sub_week ?? targets.sub_target ?? 28) || 28;
    const totTarget = Number(targets.total_week ?? targets.total_target ?? 30) || 30;

    const subNextTarget = Number(targets.sub_next_week ?? subTarget) || subTarget;
    const totNextTarget = Number(targets.total_next_week ?? totTarget) || totTarget;

    const subAchRate = subTarget > 0 ? (subActual / subTarget) * 100 : 0;
    const totAchRate = totTarget > 0 ? (totActual / totTarget) * 100 : 0;

    const subTargetGrowth = subActual > 0 ? ((subNextTarget - subActual) / subActual) * 100 : 0;
    const totTargetGrowth = totActual > 0 ? ((totNextTarget - totActual) / totActual) * 100 : 0;

    const yearRowSub = findYearRow(subRows, wk.year);
    const yearRowTot = findYearRow(totalRows, wk.year);
    const subYear = Number(kpi.yearSale?.SUB ?? targets.sub_year ?? yearRowSub?.salesPerson ?? subActual) || 0;
    const totYear = Number(kpi.yearSale?.G_TOTAL ?? targets.total_year ?? yearRowTot?.salesPerson ?? totActual) || 0;

    const defaultGrowthPct = +subTargetGrowth.toFixed(1);
    const activeGrowthPct = STATE.simTargetGrowthOverride === null
      ? defaultGrowthPct
      : Number(STATE.simTargetGrowthOverride);

    const simSubNextTarget = +(subActual * (1 + activeGrowthPct / 100)).toFixed(1);
    const simTotNextTarget = +(totActual * (1 + activeGrowthPct / 100)).toFixed(1);

    const simSubNextRate = subTarget > 0 ? (simSubNextTarget / subTarget) * 100 : 0;
    const simTotNextRate = totTarget > 0 ? (simTotNextTarget / totTarget) * 100 : 0;

    return {
      subTarget, totTarget,
      subActual, totActual,
      subAchRate, totAchRate,
      subNextTarget, totNextTarget,
      subTargetGrowth, totTargetGrowth,
      subYear, totYear,
      defaultGrowthPct,
      activeGrowthPct,
      simSubNextTarget, simTotNextTarget,
      simSubNextRate, simTotNextRate
    };
  }

  function buildAutoBriefText() {
    const wk = getActiveWeekInfo();
    const m = getSaleMetrics();
    const yr = typeof getKpiYear === "function" ? getKpiYear() : String(new Date().getFullYear());
    const subGap = +(m.subActual - m.subTarget).toFixed(1);
    const totGap = +(m.totActual - m.totTarget).toFixed(1);
    const subSimDelta = +(m.simSubNextTarget - m.subActual).toFixed(1);
    const totSimDelta = +(m.simTotNextTarget - m.totActual).toFixed(1);
    const subIcon = m.subAchRate >= 100 ? "🟢" : "🔴";
    const totIcon = m.totAchRate >= 100 ? "🟢" : "🔴";
    const verdict = (m.subAchRate >= 100 && m.totAchRate >= 100)
      ? "🚀 Đạt cả 2 chỉ tiêu — giữ nhịp tăng trưởng tuần tới."
      : "⚠️ Chưa đạt 100% — cần siết hiệu suất & giảm losstime.";
    return [
      `📌 ${wk.title}  (${wk.curCode} → ${wk.nextCode} | ${yr})`,
      `${subIcon} SUB: $${fmt1(m.subActual)} / $${fmt1(m.subTarget)} (${fmt1(m.subAchRate)}%, ${subGap >= 0 ? "+" : ""}$${fmt1(subGap)})`,
      `${totIcon} Total: $${fmt1(m.totActual)} / $${fmt1(m.totTarget)} (${fmt1(m.totAchRate)}%, ${totGap >= 0 ? "+" : ""}$${fmt1(totGap)})`,
      `📈 Kỳ vọng ${wk.nextCode} (${fmtSignedPct(m.activeGrowthPct)}): SUB $${fmt1(m.simSubNextTarget)} (${subSimDelta >= 0 ? "+" : ""}$${fmt1(subSimDelta)}) · Total $${fmt1(m.simTotNextTarget)} (${totSimDelta >= 0 ? "+" : ""}$${fmt1(totSimDelta)})`,
      `🗓️ Lũy kế ${yr}: SUB $${fmt1(m.subYear)} · Total $${fmt1(m.totYear)}`,
      verdict
    ].join("\n");
  }

  function renderPercentBar100(label, actualVal, targetVal, actualPct, nextTargetVal, nextPct, colorBase = "#2563eb", colorExtra = "#f59e0b") {
    const clampedActual100 = Math.max(0, Math.min(100, Number(actualPct) || 0));
    const scaleMax = Math.max(100, Number(actualPct) || 0, Number(nextPct) || 0);
    const actualNorm = Math.max(0, Math.min(100, ((Number(actualPct) || 0) / scaleMax) * 100));
    const nextNorm = Math.max(0, Math.min(100, ((Number(nextPct) || 0) / scaleMax) * 100));
    const baseWidth = Math.min(actualNorm, nextNorm);
    const extraWidth = Math.max(0, nextNorm - actualNorm);
    const deltaVal = (Number(nextTargetVal) || 0) - (Number(actualVal) || 0);
    const deltaPct = actualVal > 0 ? (deltaVal / actualVal) * 100 : 0;

    return `
      <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px;">
        <div style="display:flex; justify-content:space-between; font-size:12px; font-weight:800; margin-bottom:5px;">
          <span>${escHtml(label)}</span>
          <span>${fmt1(actualPct)}% / 100%</span>
        </div>
        <div style="position:relative; height:14px; background:#e2e8f0; border-radius:999px; overflow:hidden; margin-bottom:4px;">
          <div style="width:${clampedActual100}%; height:100%; background:${colorBase}; transition:width .2s;"></div>
        </div>
        <div style="display:flex; justify-content:flex-end; font-size:11px; font-weight:700; color:#334155; margin-bottom:10px;">
          <span>${t("simActualLabel")}: <b>$${fmt1(actualVal)}</b> / $${fmt1(targetVal)}</span>
        </div>

        <div style="display:flex; justify-content:space-between; font-size:11px; font-weight:700; color:#475569; margin-bottom:4px;">
          <span>${t("simNextTargetRow")}</span>
          <span>${fmt1(nextPct)}% (${fmtSignedPct(deltaPct)})</span>
        </div>
        <div style="display:flex; height:12px; background:#e2e8f0; border-radius:999px; overflow:hidden; margin-bottom:4px;">
          <div style="width:${baseWidth}%; height:100%; background:#0f172a; transition:width .2s;"></div>
          ${extraWidth > 0 ? `<div style="width:${extraWidth}%; height:100%; background:${colorExtra}; transition:width .2s;"></div>` : ""}
        </div>
        <div style="display:flex; justify-content:flex-end; font-size:11px; font-weight:800; color:#b45309;">
          <span>$${fmt1(nextTargetVal)} (${deltaVal >= 0 ? "+" : ""}$${fmt1(deltaVal)})</span>
        </div>
      </div>
    `;
  }

  function clearNavTimers() {
    for (const id of navTimers) clearTimeout(id);
    navTimers = [];
    if (navObserver) {
      navObserver.disconnect();
      navObserver = null;
    }
  }

  function removeLegacyReturnBar() {
    const bar = document.getElementById("meetingReturnBar");
    if (bar && bar.parentElement) bar.parentElement.removeChild(bar);
    const inlineBtn = document.getElementById("meetingReturnHomeBtn");
    if (inlineBtn && inlineBtn.parentElement) inlineBtn.parentElement.removeChild(inlineBtn);
  }

  function removeSlideOverlayHeader() {
    const topBar = document.getElementById("meetingSlideTopOverlay");
    if (topBar && topBar.parentElement) topBar.parentElement.removeChild(topBar);
  }

  const OVERLAY_STYLE_ID = "meetingSlideUniformStyle";

  function syncPresentationLayoutCss() {
    let styleEl = document.getElementById(OVERLAY_STYLE_ID);
    if (!STATE.slideActive) {
      if (styleEl && styleEl.parentElement) styleEl.parentElement.removeChild(styleEl);
      return;
    }
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = OVERLAY_STYLE_ID;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = `
      body.presentation-active #appMain {
        padding: 64px 16px 16px !important;
        width: 100% !important;
        max-width: none !important;
        box-sizing: border-box;
      }
      body.presentation-active .new-page-card {
        width: 100% !important;
        max-width: none !important;
        min-height: calc(100vh - 80px);
        display: flex !important;
        flex-direction: column !important;
        box-sizing: border-box;
      }
      body.presentation-active #meetingSimBox {
        width: 100% !important;
        max-width: none !important;
        flex: 1 1 auto !important;
        display: flex !important;
        flex-direction: column !important;
        box-sizing: border-box;
      }
      body.presentation-active .new-page-card .slide-toolbar {
        display: none !important;
      }
    `;
  }

  function ensureSlideOverlayHeader(slides) {
    syncPresentationLayoutCss();
    if (!STATE.slideActive) {
      removeSlideOverlayHeader();
      return;
    }
    const wk = getActiveWeekInfo();
    const list = Array.isArray(slides) ? slides : buildSlides();
    const cur = list[STATE.slideIndex] || list[0];
    const title = STATE.lang === "ko" ? (cur?.labelKo || "") : (cur?.labelVi || "");

    let bar = document.getElementById("meetingSlideTopOverlay");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "meetingSlideTopOverlay";
      document.body.appendChild(bar);
    }

    bar.style.cssText = [
      "position:fixed", "top:8px", "left:12px", "right:auto", "transform:none",
      "z-index:9998", "display:inline-flex", "align-items:center", "gap:10px",
      "padding:8px 14px", "border-radius:11px",
      "background:rgba(15,23,42,0.95)", "color:#ffffff",
      "border:1px solid rgba(148,163,184,0.35)",
      "box-shadow:0 8px 22px rgba(15,23,42,0.32)",
      "font-size:13px", "font-weight:800", "white-space:nowrap", "max-width:calc(100vw - 24px)"
    ].join(";");

    bar.innerHTML = `
      <span style="color:#93c5fd;">${escHtml(wk.title)}</span>
      <span style="opacity:0.35;">|</span>
      <button type="button" onclick="window.SR_APP.modules.meeting.prevSlide()" style="background:#334155;color:#fff;border:none;border-radius:7px;padding:5px 10px;cursor:pointer;font-weight:800;font-size:12px;">◀ ${t("prevSlide")}</button>
      <span style="overflow:hidden;text-overflow:ellipsis;">${escHtml(title)} (${STATE.slideIndex + 1}/${list.length})</span>
      <button type="button" onclick="window.SR_APP.modules.meeting.nextSlide()" style="background:#334155;color:#fff;border:none;border-radius:7px;padding:5px 10px;cursor:pointer;font-weight:800;font-size:12px;">${t("nextSlide")} ▶</button>
      <button type="button" onclick="window.SR_APP.modules.meeting.toggleSlide(false)" style="background:#dc2626;color:#fff;border:none;border-radius:7px;padding:5px 10px;cursor:pointer;font-weight:800;font-size:12px;">✕ ${t("exitSlide")}</button>
    `;
  }

  function findCreatorBadgeRect() {
    const els = Array.from(document.querySelectorAll("div, span, p, footer, small, a, button"));
    for (const el of els) {
      if (!el || el.id === "meetingFloatingHomeBtn" || el.id === "meetingSlideTopOverlay") continue;
      if (el.children && el.children.length > 2) continue;
      const txt = (el.textContent || "").trim();
      if (!/creat(ed)?\s*by\s*:/i.test(txt)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0 && rect.bottom > window.innerHeight * 0.6) return rect;
    }
    return null;
  }

  function ensurePersistentMeetingHomeButton() {
    removeLegacyReturnBar();
    if (!STATE.inMeetingSession) {
      removePersistentMeetingHomeButton();
      return;
    }
    let btn = document.getElementById("meetingFloatingHomeBtn");
    if (!btn) {
      btn = document.createElement("button");
      btn.id = "meetingFloatingHomeBtn";
      btn.type = "button";
      btn.title = t("backMeetingTitle");
      btn.setAttribute("aria-label", t("backMeetingTitle"));
      btn.innerHTML = HOME_ICON_SVG;
      btn.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        restoreMeetingFromExternal();
      }, true);
      document.body.appendChild(btn);
    }

    const size = 34;
    const gap = 8;
    const badgeRect = findCreatorBadgeRect();
    const leftPx = badgeRect
      ? Math.max(8, Math.round(badgeRect.left - size - gap))
      : Math.max(8, window.innerWidth - 240 - size - gap);
    const topPx = badgeRect
      ? Math.max(8, Math.round(badgeRect.top + (badgeRect.height - size) / 2))
      : Math.max(8, window.innerHeight - 16 - size);

    btn.title = t("backMeetingTitle");
    btn.setAttribute("aria-label", t("backMeetingTitle"));
    btn.style.cssText = [
      "position:fixed", `left:${leftPx}px`, `top:${topPx}px`, "right:auto", "bottom:auto",
      "z-index:9999", "display:inline-flex", "align-items:center", "justify-content:center",
      `width:${size}px`, `height:${size}px`, "padding:0", "border-radius:9px",
      "border:1px solid #d97706", "background:#f59e0b", "color:#ffffff",
      "box-shadow:0 4px 12px rgba(15,23,42,0.18)", "cursor:pointer"
    ].join(";");

    if (!btn._meetingPosBound) {
      btn._meetingPosBound = true;
      const reposition = () => { if (STATE.inMeetingSession) ensurePersistentMeetingHomeButton(); };
      window.addEventListener("resize", reposition, { passive: true });
      window.addEventListener("scroll", reposition, { passive: true });
    }
  }

  function removePersistentMeetingHomeButton() {
    const btn = document.getElementById("meetingFloatingHomeBtn");
    if (btn && btn.parentElement) btn.parentElement.removeChild(btn);
  }

  function restoreMeetingFromExternal() {
    clearNavTimers();
    removeLegacyReturnBar();
    const ctx = STATE.returnContext;
    STATE.returnContext = null;
    if (ctx) {
      STATE.mainTab = ctx.mainTab || "status";
      STATE.statusSubTab = ctx.statusSubTab || "model";
      STATE.selectedWeekNum = ctx.selectedWeekNum || 0;
      STATE.slideActive = Boolean(ctx.slideActive);
      STATE.slideIndex = Number(ctx.slideIndex) || 0;
      if (STATE.slideActive) document.body.classList.add("presentation-active");
    }
    render();
  }

  function dispatchRealClick(el) {
    if (!el) return false;
    try { el.scrollIntoView({ block: "center", inline: "nearest" }); } catch (_) {}
    try {
      el.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, cancelable: true }));
      el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
      el.click();
      el.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true }));
      return true;
    } catch (_) {
      try { el.click(); return true; } catch (__) { return false; }
    }
  }

  function findTableRowByText(patterns) {
    for (const tbl of Array.from(document.querySelectorAll("table"))) {
      for (const tr of Array.from(tbl.querySelectorAll("tr"))) {
        const txt = (tr.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
        if (txt && patterns.every(re => re.test(txt))) return tr;
      }
    }
    return null;
  }

  function clickKpiEfficiencyTableLink() {
    const row = findTableRowByText([/hiệu\s*suất\s*model/]);
    if (row) {
      const link = row.querySelector("a, button, [role='button'], .cell-link, td:last-child *") || row.querySelector("td:last-child");
      if (link && dispatchRealClick(link)) return true;
    }

    const match = Array.from(document.querySelectorAll("a, button, span, div, td, [role='button'], [role='tab']"))
      .find(el => /xem\s*bảng\s*hiệu\s*suất/.test((el.textContent || "").replace(/\s+/g, " ").trim().toLowerCase()));
    if (match) return dispatchRealClick(match);

    for (const sel of [
      "[data-kpi-tab='efficiency']", "[data-kpi-section='efficiency']",
      "#btnOpenEfficiencyTable", "#toggleEfficiencyTable", ".kpi-efficiency-link"
    ]) {
      const el = document.querySelector(sel);
      if (el) return dispatchRealClick(el);
    }
    return false;
  }

  function openKpiSubEfficiencyTable(keepSlideOverlay = false) {
    clearNavTimers();
    const kpiMod = window.SR_APP && window.SR_APP.modules && window.SR_APP.modules.kpi;
    if (typeof window.openKpiEfficiencyTableFromMeeting === "function") {
      window.openKpiEfficiencyTableFromMeeting();
      if (keepSlideOverlay) ensureSlideOverlayHeader();
      return true;
    }
    if (kpiMod && typeof kpiMod.openEfficiencyTable === "function") {
      kpiMod.openEfficiencyTable();
      if (keepSlideOverlay) ensureSlideOverlayHeader();
      return true;
    }
    if (typeof window.switchTab === "function") window.switchTab("tab2");

    let clicked = false;
    const host = document.getElementById("appMain") || document.body;
    const attempt = () => {
      if (clicked) return true;
      if (clickKpiEfficiencyTableLink()) {
        clicked = true;
        clearNavTimers();
        if (keepSlideOverlay) ensureSlideOverlayHeader();
        return true;
      }
      return false;
    };

    navObserver = new MutationObserver(() => attempt());
    navObserver.observe(host, { childList: true, subtree: true });

    [120, 300, 600, 1000, 1500].forEach(ms => {
      navTimers.push(setTimeout(() => {
        if (!attempt() && ms === 1500 && keepSlideOverlay) ensureSlideOverlayHeader();
      }, ms));
    });
    return true;
  }

  function openRealStatusView(subTab, keepSlideOverlay = false) {
    if (typeof window.setDataNavVisible === "function") window.setDataNavVisible(true);
    if (subTab === "model") return openKpiSubEfficiencyTable(keepSlideOverlay);

    if (subTab === "plan") {
      for (const fnName of [
        "openPlanCompletionSummaryFromMeeting",
        "renderPlanCompletionTable",
        "renderBangTongHopKeHoach"
      ]) {
        if (typeof window[fnName] === "function") {
          window[fnName]({ keepSlideOverlay });
          if (keepSlideOverlay) ensureSlideOverlayHeader();
          return true;
        }
      }

      if (typeof window.renderTabNhanLucKeHoach === "function") {
        window.renderTabNhanLucKeHoach({
          subTab: "ke_hoach",
          view: "plan_summary",
          keepSlideOverlay
        });
        if (keepSlideOverlay) ensureSlideOverlayHeader();
        return true;
      }
    }

    if (subTab === "hr") {
      if (typeof window.renderTabNhanLucKeHoach === "function") {
        window.renderTabNhanLucKeHoach({ subTab: "tong_quan" });
        return true;
      }
    }

    if (subTab === "losstime" && typeof window.openOpsSystemFromHub === "function") {
      window.openOpsSystemFromHub("LOSSTIME");
      return true;
    }
    return false;
  }

  function goToExternalTab(subTab) {
    const prevSlideActive = STATE.slideActive;
    const prevSlideIndex = STATE.slideIndex;
    STATE.slideActive = false;
    removeSlideOverlayHeader();
    document.body.classList.remove("presentation-active");
    STATE.inMeetingSession = true;
    STATE.returnContext = {
      mainTab: STATE.mainTab || "status",
      statusSubTab: subTab,
      selectedWeekNum: STATE.selectedWeekNum,
      slideActive: prevSlideActive,
      slideIndex: prevSlideIndex
    };
    ensurePersistentMeetingHomeButton();

    if (subTab === "other") {
      STATE.returnContext = null;
      renderStatusTab();
      return;
    }
    openRealStatusView(subTab, false);
  }

  function tryClickSaleChartInDom(kpiType) {
    const isTotal = kpiType === "sub_total";
    const row = isTotal
      ? findTableRowByText([/sale\s*per\s*son\s*sub/, /total/])
      : (() => {
          for (const tbl of Array.from(document.querySelectorAll("table"))) {
            for (const tr of Array.from(tbl.querySelectorAll("tr"))) {
              const txt = (tr.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
              if (/sale\s*per\s*son\s*sub/.test(txt) && !/total/.test(txt)) return tr;
            }
          }
          return null;
        })();

    if (row) {
      const candidates = Array.from(row.querySelectorAll("a, button, .cell-link, [data-chart], u, span"))
        .filter(el => {
          const cellTxt = (el.textContent || "").trim();
          return /\d/.test(cellTxt) || el.tagName === "A" || el.tagName === "BUTTON";
        });
      const target = candidates[candidates.length - 1] || row.querySelector("td:nth-child(3)") || row.querySelector("td:last-child");
      if (target && dispatchRealClick(target)) return true;
    }

    const attrSelectors = isTotal
      ? ["[data-kpi='sub_total']", "[data-kpi-type='sub_total']", "[data-metric='sub_total']", "[data-series='G_TOTAL']", "#kpiSubTotalRow", "#saleTotalRow"]
      : ["[data-kpi='sub_person']", "[data-kpi-type='sub_person']", "[data-metric='sub_person']", "[data-series='SUB']", "#kpiSubPersonRow", "#saleSubRow"];
    for (const sel of attrSelectors) {
      const el = document.querySelector(sel);
      if (el) return dispatchRealClick(el);
    }
    return false;
  }

  function drillIntoKpiSaleDetail(kpiType, keepSlideOverlay = false) {
    clearNavTimers();
    if (typeof window.openKpiSaleChartFromMeeting === "function") {
      window.openKpiSaleChartFromMeeting(kpiType);
      if (keepSlideOverlay) ensureSlideOverlayHeader();
      return;
    }
    if (typeof window.openSaleChart === "function") {
      window.openSaleChart(kpiType);
      if (keepSlideOverlay) ensureSlideOverlayHeader();
      return;
    }
    if (typeof window.switchTab === "function") window.switchTab("tab2");

    let clicked = false;
    const host = document.getElementById("appMain") || document.body;
    const attempt = () => {
      if (clicked) return true;
      if (tryClickSaleChartInDom(kpiType)) {
        clicked = true;
        clearNavTimers();
        if (keepSlideOverlay) ensureSlideOverlayHeader();
        return true;
      }
      return false;
    };

    navObserver = new MutationObserver(() => attempt());
    navObserver.observe(host, { childList: true, subtree: true });

    [120, 300, 600, 1000, 1500].forEach(ms => {
      navTimers.push(setTimeout(() => {
        if (!attempt() && ms === 1500 && keepSlideOverlay) ensureSlideOverlayHeader();
      }, ms));
    });
  }

  async function saveSnapshot() {
    const wk = getActiveWeekInfo();
    const m = getSaleMetrics();
    const noteToSave = STATE.meetingNote || buildAutoBriefText();
    const session = {
      id: "mtg_" + Date.now(),
      weekNum: wk.weekNum,
      weekCode: wk.curCode,
      weekTitle: wk.title,
      savedAt: new Date().toISOString(),
      note: noteToSave,
      kpi: {
        subActual: +fmt1(m.subActual),
        totActual: +fmt1(m.totActual),
        subTarget: +fmt1(m.subTarget),
        totTarget: +fmt1(m.totTarget),
        subNextTarget: +fmt1(m.subNextTarget),
        totNextTarget: +fmt1(m.totNextTarget)
      },
      simulation: {
        simTargetGrowthOverride: STATE.simTargetGrowthOverride,
        simSubNextTarget: +fmt1(m.simSubNextTarget),
        simTotNextTarget: +fmt1(m.simTotNextTarget)
      }
    };

    STATE.db = {
      version: 1,
      updatedAt: new Date().toISOString(),
      latestWeek: session.weekCode,
      sessions: [session, ...STATE.db.sessions].slice(0, 60),
      simulation: { simTargetGrowthOverride: STATE.simTargetGrowthOverride, note: noteToSave },
      otherStatusItems: STATE.db.otherStatusItems || [],
      improvements: STATE.db.improvements || []
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(STATE.db));

    if (typeof isServerMode !== "undefined" && isServerMode) {
      try {
        const headers = typeof getAuthHeaders === "function"
          ? getAuthHeaders({ "Content-Type": "application/json" })
          : { "Content-Type": "application/json" };
        const resp = await fetch("/api/meeting", { method: "POST", headers, body: JSON.stringify({ data: STATE.db }) });
        STATE.saveStatusMsg = resp.ok ? t("savedServer") : t("savedLocal");
      } catch (_) {
        STATE.saveStatusMsg = t("savedLocal");
      }
    } else {
      STATE.saveStatusMsg = t("savedLocal");
    }
    render();
  }

  function renderHeaderAndTabs(slides) {
    const wk = getActiveWeekInfo();
    const list = Array.isArray(slides) ? slides : buildSlides();
    const curSlide = list[STATE.slideIndex] || list[0];

    const weekOptions = [
      `<option value="0" ${STATE.selectedWeekNum === 0 ? "selected" : ""}>${t("weekLatest")} (${wk.latestNum ? `W${wk.latestNum}` : "W"})</option>`,
      ...wk.weeks.map(n => `<option value="${n}" ${STATE.selectedWeekNum === n ? "selected" : ""}>${t("weekSelectPrefix")} W${n}</option>`)
    ].join("");

    const bannerHtml = STATE.slideActive ? "" : `
      <div style="background:linear-gradient(90deg,#0f172a,#1e3a8a); color:#fff; padding:12px 16px; border-radius:12px; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
        <div style="font-size:20px; font-weight:900; letter-spacing:0.6px;">${escHtml(wk.title)}</div>
        <div style="font-size:12px; opacity:0.9;">${wk.curCode} → ${wk.nextCode}</div>
      </div>
    `;

    return `
      ${bannerHtml}

      <div class="new-page-header" style="flex-wrap:wrap; gap:8px; margin-bottom:14px;">
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <button type="button" class="btn ${STATE.mainTab === "kpi" ? "btn-ok" : "btn-cancel"}" onclick="window.SR_APP.modules.meeting.setMainTab('kpi')">${t("tabKpi")}</button>
          <button type="button" class="btn ${STATE.mainTab === "status" ? "btn-ok" : "btn-cancel"}" onclick="window.SR_APP.modules.meeting.setMainTab('status')">${t("tabStatus")}</button>
          <button type="button" class="btn ${STATE.mainTab === "improve" ? "btn-ok" : "btn-cancel"}" onclick="window.SR_APP.modules.meeting.setMainTab('improve')">${t("tabImprove")}</button>
          <select aria-label="Chọn tuần" onchange="window.SR_APP.modules.meeting.selectWeek(this.value)"
            style="padding:7px 10px; border-radius:8px; border:1px solid #cbd5e1; background:#fff; font-weight:700; color:#0f172a;">
            ${weekOptions}
          </select>
        </div>

        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <button type="button" class="btn btn-save" onclick="window.SR_APP.modules.meeting.saveSnapshot()">💾 ${t("saveMeeting")}</button>
          <button type="button" class="nav-play-btn" title="${t("presentTitle")}" aria-label="${t("presentTitle")}" onclick="window.SR_APP.modules.meeting.toggleSlide(true)">▶</button>
          <button type="button" class="mini-auth-btn" style="${STATE.lang === "vi" ? "background:#0f172a;color:#fff;" : ""}" onclick="window.SR_APP.modules.meeting.setLang('vi')">VI</button>
          <button type="button" class="mini-auth-btn" style="${STATE.lang === "ko" ? "background:#0f172a;color:#fff;" : ""}" onclick="window.SR_APP.modules.meeting.setLang('ko')">한국어</button>
          <button type="button" class="btn btn-cancel" title="${t("backHubTitle")}" aria-label="${t("backHubTitle")}" onclick="window.SR_APP.modules.meeting.exitToHub()" style="display:inline-flex; align-items:center; justify-content:center; padding:8px 10px;">
            ${HOME_ICON_SVG}
          </button>
        </div>
      </div>

      ${STATE.saveStatusMsg ? `<div style="margin-bottom:12px; padding:8px 12px; border-radius:8px; background:#eff6ff; color:#1e3a8a; font-size:13px; font-weight:700;">${escHtml(STATE.saveStatusMsg)}</div>` : ""}
    `;
  }

  function renderKpiTab(onlySimulation = false, slides = null) {
    const wk = getActiveWeekInfo();
    const m = getSaleMetrics();
    const kpiYear = typeof getKpiYear === "function" ? getKpiYear() : String(new Date().getFullYear());
    const yearSaleLabel = STATE.lang === "ko" ? `${kpiYear} Sale` : `Sale ${kpiYear}`;
    const briefVal = STATE.meetingNote || buildAutoBriefText();
    const lastSaved = STATE.db?.updatedAt
      ? new Date(STATE.db.updatedAt).toLocaleTimeString(STATE.lang === "ko" ? "ko-KR" : "vi-VN", { hour: "2-digit", minute: "2-digit" })
      : null;

    const tableHtml = onlySimulation ? "" : `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px; flex-wrap:wrap;">
        <div style="font-size:12px; color:#64748b; font-weight:700;">
          ${lastSaved ? `🕒 Lưu gần nhất: <b>${escHtml(lastSaved)}</b>` : "🕒 Chưa có bản lưu snapshot"}
        </div>
        <button type="button" class="mini-auth-btn" onclick="window.SR_APP.modules.meeting.openFullKpiPage()">↗ ${t("openFullKpi")}</button>
      </div>
      <div class="table-wrap" style="margin-bottom:14px;">
        <table class="po-detail-table">
          <thead>
            <tr>
              <th>KPI</th>
              <th>${t("colTargetCur")} (${wk.curCode})</th>
              <th>${t("colActualCur")} (${wk.curCode})</th>
              <th>${t("colAchRate")}</th>
              <th>${t("colTargetNext")} (${wk.nextCode})</th>
              <th>${t("colTargetRate")}</th>
              <th>${yearSaleLabel}</th>
            </tr>
          </thead>
          <tbody>
            <tr style="cursor:pointer;" onclick="window.SR_APP.modules.meeting.openMatchedKpi('sub_person')">
              <td class="text-left fw-bold cell-link val-blue">${m.subAchRate >= 100 ? "🟢" : "🟠"} ${t("saleSub")}</td>
              <td class="fw-bold">${fmt1(m.subTarget)}</td>
              <td class="fw-bold ${m.subAchRate < 100 ? "val-red" : "val-green"}">${fmt1(m.subActual)}</td>
              <td class="fw-bold ${m.subAchRate < 100 ? "val-red" : "val-green"}">${fmt1(m.subAchRate)}%</td>
              <td class="fw-bold">${fmt1(m.subNextTarget)}</td>
              <td class="fw-bold val-blue">${m.subTargetGrowth >= 0 ? "↗" : "↘"} ${fmtSignedPct(m.subTargetGrowth)}</td>
              <td class="fw-bold">${fmt1(m.subYear)}</td>
            </tr>
            <tr style="cursor:pointer;" onclick="window.SR_APP.modules.meeting.openMatchedKpi('sub_total')">
              <td class="text-left fw-bold cell-link val-blue">${m.totAchRate >= 100 ? "🟢" : "🟠"} ${t("saleTotal")}</td>
              <td class="fw-bold">${fmt1(m.totTarget)}</td>
              <td class="fw-bold ${m.totAchRate < 100 ? "val-red" : "val-green"}">${fmt1(m.totActual)}</td>
              <td class="fw-bold ${m.totAchRate < 100 ? "val-red" : "val-green"}">${fmt1(m.totAchRate)}%</td>
              <td class="fw-bold">${fmt1(m.totNextTarget)}</td>
              <td class="fw-bold val-blue">${m.totTargetGrowth >= 0 ? "↗" : "↘"} ${fmtSignedPct(m.totTargetGrowth)}</td>
              <td class="fw-bold">${fmt1(m.totYear)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    `;

    const sliderMin = Math.min(-20, Math.floor(m.defaultGrowthPct) - 25);
    const sliderMax = Math.max(60, Math.ceil(m.defaultGrowthPct) + 35);
    const simSubDelta = +(m.simSubNextTarget - m.subActual).toFixed(1);
    const simTotDelta = +(m.simTotNextTarget - m.totActual).toFixed(1);

    const briefRows = onlySimulation ? 7 : 6;
    const kpiCardsHtml = onlySimulation ? `
      <div style="display:grid; grid-template-columns:repeat(4, minmax(160px, 1fr)); gap:12px; margin-bottom:14px; width:100%;">
        <div style="background:#fff; border:1px solid #e2e8f0; border-radius:10px; padding:12px 14px;">
          <div style="font-size:12px; color:#64748b; font-weight:700;">${t("saleSub")} (${wk.curCode})</div>
          <div style="font-size:20px; font-weight:900; color:${m.subAchRate < 100 ? "#dc2626" : "#16a34a"};">$${fmt1(m.subActual)} <span style="font-size:13px;">(${fmt1(m.subAchRate)}%)</span></div>
        </div>
        <div style="background:#fff; border:1px solid #e2e8f0; border-radius:10px; padding:12px 14px;">
          <div style="font-size:12px; color:#64748b; font-weight:700;">${t("saleTotal")} (${wk.curCode})</div>
          <div style="font-size:20px; font-weight:900; color:${m.totAchRate < 100 ? "#dc2626" : "#16a34a"};">$${fmt1(m.totActual)} <span style="font-size:13px;">(${fmt1(m.totAchRate)}%)</span></div>
        </div>
        <div style="background:#fff; border:1px solid #e2e8f0; border-radius:10px; padding:12px 14px;">
          <div style="font-size:12px; color:#64748b; font-weight:700;">Mô phỏng SUB (${wk.nextCode})</div>
          <div style="font-size:20px; font-weight:900; color:#b45309;">$${fmt1(m.simSubNextTarget)} <span style="font-size:13px;">(${fmt1(m.simSubNextRate)}%)</span></div>
        </div>
        <div style="background:#fff; border:1px solid #e2e8f0; border-radius:10px; padding:12px 14px;">
          <div style="font-size:12px; color:#64748b; font-weight:700;">Mô phỏng Total (${wk.nextCode})</div>
          <div style="font-size:20px; font-weight:900; color:#1d4ed8;">$${fmt1(m.simTotNextTarget)} <span style="font-size:13px;">(${fmt1(m.simTotNextRate)}%)</span></div>
        </div>
      </div>
    ` : "";

    const briefBoxHtml = `
      <div style="background:#ffffff; border:1px solid #cbd5e1; border-left:4px solid #2563eb; border-radius:12px; padding:12px 14px; display:flex; flex-direction:column; flex:1 1 auto;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px; flex-wrap:wrap;">
          <div style="font-size:13px; font-weight:900; color:#0f172a;">📝 ${t("briefTitle")}</div>
          <div style="display:flex; gap:6px;">
            <button type="button" class="mini-auth-btn" onclick="window.SR_APP.modules.meeting.fillAutoBrief()">✨ ${t("autoBriefBtn")}</button>
            <button type="button" class="mini-auth-btn" onclick="window.SR_APP.modules.meeting.copyBrief()">📋 ${t("copyBriefBtn")}</button>
          </div>
        </div>
        <textarea rows="${briefRows}" oninput="window.SR_APP.modules.meeting.updateNote(this.value)"
          style="flex:1 1 auto; min-height:${onlySimulation ? 220 : 190}px; width:100%; padding:12px 14px; border:1px solid #cbd5e1; border-radius:9px; background:#f8fafc; color:#0f172a; font-family:ui-sans-serif,system-ui,-apple-system,sans-serif; font-size:15px; font-weight:600; line-height:1.7; box-sizing:border-box; resize:vertical;">${escHtml(briefVal)}</textarea>
      </div>
    `;

    const simBodyHtml = `
      ${kpiCardsHtml}
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(320px, 1fr)); gap:14px; margin-bottom:14px; width:100%;">
        ${renderPercentBar100(t("saleSub"), m.subActual, m.subTarget, m.subAchRate, m.simSubNextTarget, m.simSubNextRate, "#2563eb", "#f59e0b")}
        ${renderPercentBar100(t("saleTotal"), m.totActual, m.totTarget, m.totAchRate, m.simTotNextTarget, m.simTotNextRate, "#0284c7", "#f59e0b")}
      </div>
      <div style="margin-bottom:14px; background:#ffffff; border:1px solid #e2e8f0; border-radius:12px; padding:12px 14px; width:100%; box-sizing:border-box;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px; flex-wrap:wrap;">
          <span style="font-size:13px; font-weight:800; color:#0f172a;">
            🎛️ ${t("simNextTargetAdj")}: <span style="padding:2px 8px; border-radius:6px; background:#fffbeb; color:#b45309; border:1px solid #fde68a;">${fmtSignedPct(m.activeGrowthPct)}</span>
          </span>
          <div style="display:flex; gap:5px; flex-wrap:wrap;">
            <button type="button" class="mini-auth-btn" onclick="window.SR_APP.modules.meeting.updateSimGrowth(${(m.defaultGrowthPct - 5).toFixed(1)})">-5%</button>
            <button type="button" class="mini-auth-btn" onclick="window.SR_APP.modules.meeting.resetSimGrowth()">↺ ${t("simDefaultBtn")} (${fmtSignedPct(m.defaultGrowthPct)})</button>
            <button type="button" class="mini-auth-btn" onclick="window.SR_APP.modules.meeting.updateSimGrowth(${(m.defaultGrowthPct + 5).toFixed(1)})">+5%</button>
          </div>
        </div>
        <input type="range" min="${sliderMin}" max="${sliderMax}" step="0.5" value="${m.activeGrowthPct}" style="width:100%; accent-color:#0f172a;"
          oninput="window.SR_APP.modules.meeting.updateSimGrowth(this.value)" />
      </div>
      ${briefBoxHtml}
    `;

    const simHtml = `
      <div id="meetingSimBox" style="background:linear-gradient(180deg,#ffffff 0%,#f8fafc 100%); border:1px solid #cbd5e1; border-top:4px solid #0f172a; border-radius:14px; padding:16px; text-align:left; box-shadow:0 6px 18px rgba(15,23,42,0.06);">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:12px;">
          <div style="display:flex; align-items:center; gap:8px;">
            <span style="display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:8px; background:#eff6ff; color:#1d4ed8; font-weight:900;">📈</span>
            <div>
              <div style="font-size:15px; font-weight:900; color:#0f172a; letter-spacing:0.3px;">${t("simTitle")}</div>
              <div style="font-size:11px; color:#64748b; font-weight:600;">Luồng kỳ vọng: <b>${wk.curCode}</b> → <b>${wk.nextCode}</b></div>
            </div>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <span style="padding:4px 10px; border-radius:999px; background:#eef2ff; color:#3730a3; font-size:11px; font-weight:800;">SUB ${simSubDelta >= 0 ? "↗ +" : "↘ "}$${fmt1(Math.abs(simSubDelta))}</span>
            <span style="padding:4px 10px; border-radius:999px; background:#fef3c7; color:#92400e; font-size:11px; font-weight:800;">Total ${simTotDelta >= 0 ? "↗ +" : "↘ "}$${fmt1(Math.abs(simTotDelta))}</span>
          </div>
        </div>
        ${simBodyHtml}
      </div>
    `;
     

    const host = document.getElementById("appMain");
    if (!host) return;
    host.innerHTML = `
      <div class="new-page-card">
        ${renderHeaderAndTabs(slides)}
        ${tableHtml}
        ${simHtml}
      </div>
    `;
  }

  function renderOtherSlideCard(item, slides) {
    const host = document.getElementById("appMain");
    if (!host) return;
    host.innerHTML = `
      <div class="new-page-card">
        ${renderHeaderAndTabs(slides)}
        <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:12px; padding:24px; text-align:left;">
          <div style="font-size:17px; font-weight:900; color:#0f172a; margin-bottom:8px;">${escHtml(item?.title || t("subOther"))}</div>
          <div style="font-size:14px; color:#475569; white-space:pre-line;">${escHtml(item?.summary || t("updateLater"))}</div>
        </div>
      </div>
    `;
  }

  function renderImproveSlideCard(item, slides) {
    const host = document.getElementById("appMain");
    if (!host) return;
    host.innerHTML = `
      <div class="new-page-card">
        ${renderHeaderAndTabs(slides)}
        <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:12px; padding:24px; text-align:left;">
          <div class="soon-title" style="text-align:left; margin-bottom:8px;">${escHtml(item?.title || t("improveSoonTitle"))}</div>
          <div class="soon-desc" style="text-align:left; white-space:pre-line;">${escHtml(item?.desc || t("updateLater"))}</div>
        </div>
      </div>
    `;
  }

  function renderStatusTab() {
    const host = document.getElementById("appMain");
    if (!host) return;
    const subs = [
      { key: "model",    label: t("subModel") },
      { key: "losstime", label: t("subLosstime") },
      { key: "plan",     label: t("subPlan") },
      { key: "hr",       label: t("subHr") },
      { key: "other",    label: t("subOther") }
    ];
    const others = getOtherStatusItems();
    const otherPreview = `
      <div style="margin-top:12px; display:grid; gap:8px; text-align:left;">
        ${others.map((it, i) => `
          <div style="background:#fff; border:1px solid #e2e8f0; border-radius:8px; padding:10px;">
            <div style="font-weight:800; color:#0f172a; font-size:13px;">${i + 1}. ${escHtml(it.title)}</div>
            <div style="font-size:12px; color:#475569; margin-top:2px;">${escHtml(it.summary)}</div>
          </div>
        `).join("")}
      </div>
    `;

    host.innerHTML = `
      <div class="new-page-card">
        ${renderHeaderAndTabs()}
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:14px;">
          ${subs.map(x => `
            <button type="button" class="btn ${STATE.statusSubTab === x.key ? "btn-save" : "btn-cancel"}"
              onclick="window.SR_APP.modules.meeting.setStatusSubTab('${x.key}')">${x.label}</button>
          `).join("")}
        </div>
        <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:12px; padding:22px; text-align:center; color:#475569; font-size:13px;">
          ${t("statusHint")}
          ${otherPreview}
        </div>
      </div>
    `;
  }

  function renderImproveTab() {
    const host = document.getElementById("appMain");
    if (!host) return;
    const items = getImprovementItems();
    host.innerHTML = `
      <div class="new-page-card">
        ${renderHeaderAndTabs()}
        <div style="display:grid; gap:10px; text-align:left;">
          ${items.map((it, i) => `
            <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:10px; padding:14px;">
              <div style="font-weight:900; color:#1e3a8a; font-size:14px;">Cải tiến ${i + 1}: ${escHtml(it.title)}</div>
              <div style="font-size:13px; color:#334155; margin-top:4px; white-space:pre-line;">${escHtml(it.desc)}</div>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }

  function render() {
    clearNavTimers();
    removeLegacyReturnBar();
    ensurePersistentMeetingHomeButton();
    if (typeof APP.setDataNavVisible === "function") APP.setDataNavVisible(false);

    if (STATE.slideActive) {
      const slides = buildSlides();
      if (STATE.slideIndex >= slides.length) STATE.slideIndex = 0;
      const s = slides[STATE.slideIndex] || slides[0];
      ensureSlideOverlayHeader(slides);

      if (s.key === "kpi_sale")      { STATE.mainTab = "kpi";     return renderKpiTab(false, slides); }
      if (s.key === "kpi_sim")       { STATE.mainTab = "kpi";     return renderKpiTab(true, slides); }
      if (s.key === "kpi_chart_sub" || s.key === "kpi_chart_tot") {
        STATE.mainTab = "kpi";
        STATE.returnContext = {
          mainTab: "kpi",
          statusSubTab: STATE.statusSubTab,
          selectedWeekNum: STATE.selectedWeekNum,
          slideActive: true,
          slideIndex: STATE.slideIndex
        };
        drillIntoKpiSaleDetail(s.kpiType, true);
        ensurePersistentMeetingHomeButton();
        return;
      }
      if (s.key === "status_other")  { STATE.mainTab = "status";  return renderOtherSlideCard(s.otherItem, slides); }
      if (s.key === "improve_item")  { STATE.mainTab = "improve"; return renderImproveSlideCard(s.improveItem, slides); }

      STATE.mainTab = "status";
      STATE.statusSubTab = s.subTab || "model";
      STATE.returnContext = {
        mainTab: "status",
        statusSubTab: STATE.statusSubTab,
        selectedWeekNum: STATE.selectedWeekNum,
        slideActive: true,
        slideIndex: STATE.slideIndex
      };
      openRealStatusView(STATE.statusSubTab, true);
      ensurePersistentMeetingHomeButton();
      return;
    }

    removeSlideOverlayHeader();
    syncPresentationLayoutCss();
    if (STATE.mainTab === "status") return renderStatusTab();
    if (STATE.mainTab === "improve") return renderImproveTab();
    return renderKpiTab(false);
  }

  function toggleSlide(force) {
    STATE.slideActive = typeof force === "boolean" ? force : !STATE.slideActive;
    if (STATE.slideActive) STATE.slideIndex = 0;
    document.body.classList.toggle("presentation-active", STATE.slideActive);
    if (STATE.slideActive && document.documentElement.requestFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else if (!STATE.slideActive && document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    render();
  }

  function nextSlide() {
    const slides = buildSlides();
    STATE.slideIndex = (STATE.slideIndex + 1) % slides.length;
    render();
  }

  function prevSlide() {
    const slides = buildSlides();
    STATE.slideIndex = (STATE.slideIndex - 1 + slides.length) % slides.length;
    render();
  }

  document.addEventListener("keydown", function (e) {
    if (!STATE.slideActive) return;
    if (e.key === "ArrowRight") { e.preventDefault(); nextSlide(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); prevSlide(); }
    else if (e.key === "Escape") { e.preventDefault(); toggleSlide(false); }
  });

  APP.registerModule("meeting", {
    async open(initialState = {}) {
      if (initialState.mainTab) STATE.mainTab = initialState.mainTab;
      if (initialState.statusSubTab) STATE.statusSubTab = initialState.statusSubTab;
      STATE.inMeetingSession = true;
      STATE.returnContext = null;
      STATE.noteTouched = false;
      STATE.selectedWeekNum = 0;

      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw && /"W53"/i.test(raw)) localStorage.removeItem(STORAGE_KEY);
      } catch (_) {}

      for (const fnName of ["loadKpiDb", "fetchKpiData", "reloadKpi"]) {
        if (typeof window[fnName] === "function") {
          try { await window[fnName](); break; } catch (_) {}
        }
      }

      await loadMeetingSave();
      render();
    },
    setMainTab(tab) { STATE.mainTab = tab; render(); },
    selectWeek(val) {
      STATE.selectedWeekNum = Number(val) || 0;
      STATE.simTargetGrowthOverride = null;
      STATE.noteTouched = false;
      render();
    },
    setStatusSubTab(sub) { STATE.statusSubTab = sub; goToExternalTab(sub); },
    openMatchedKpi(kpiType) {
      const prevSlideActive = STATE.slideActive;
      const prevSlideIndex = STATE.slideIndex;
      STATE.slideActive = false;
      removeSlideOverlayHeader();
      document.body.classList.remove("presentation-active");
      STATE.inMeetingSession = true;
      STATE.returnContext = {
        mainTab: STATE.mainTab,
        statusSubTab: STATE.statusSubTab,
        selectedWeekNum: STATE.selectedWeekNum,
        slideActive: prevSlideActive,
        slideIndex: prevSlideIndex
      };
      ensurePersistentMeetingHomeButton();
      drillIntoKpiSaleDetail(kpiType, false);
    },
    openFullKpiPage() {
      const prevSlideActive = STATE.slideActive;
      const prevSlideIndex = STATE.slideIndex;
      STATE.slideActive = false;
      removeSlideOverlayHeader();
      document.body.classList.remove("presentation-active");
      STATE.inMeetingSession = true;
      STATE.returnContext = {
        mainTab: STATE.mainTab,
        statusSubTab: STATE.statusSubTab,
        selectedWeekNum: STATE.selectedWeekNum,
        slideActive: prevSlideActive,
        slideIndex: prevSlideIndex
      };
      ensurePersistentMeetingHomeButton();
      if (typeof window.switchTab === "function") window.switchTab("tab2");
    },
    updateSimGrowth(val) {
      STATE.simTargetGrowthOverride = Number(val);
      const slides = buildSlides();
      renderKpiTab(STATE.slideActive && slides[STATE.slideIndex]?.key === "kpi_sim", slides);
    },
    resetSimGrowth() {
      STATE.simTargetGrowthOverride = null;
      const slides = buildSlides();
      renderKpiTab(STATE.slideActive && slides[STATE.slideIndex]?.key === "kpi_sim", slides);
    },
    updateNote(val) { STATE.noteTouched = true; STATE.meetingNote = String(val || ""); },
    fillAutoBrief() {
      STATE.noteTouched = true;
      STATE.meetingNote = buildAutoBriefText();
      const slides = buildSlides();
      renderKpiTab(STATE.slideActive && slides[STATE.slideIndex]?.key === "kpi_sim", slides);
    },
    copyBrief() {
      const txt = STATE.meetingNote || buildAutoBriefText();
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).catch(() => {});
      STATE.saveStatusMsg = t("copiedBrief");
      render();
    },
    saveSnapshot,
    setLang(lang) {
      STATE.lang = lang === "ko" ? "ko" : "vi";
      localStorage.setItem(LANG_KEY, STATE.lang);
      render();
    },
    toggleSlide,
    nextSlide,
    prevSlide,
    exitToHub() {
      clearNavTimers();
      removeLegacyReturnBar();
      removeSlideOverlayHeader();
      syncPresentationLayoutCss();
      removePersistentMeetingHomeButton();
      STATE.slideActive = false;
      STATE.inMeetingSession = false;
      document.body.classList.remove("presentation-active");
      STATE.returnContext = null;
      if (typeof window.renderHubScreen === "function") window.renderHubScreen();
    }
  });
})(window.SR_APP);

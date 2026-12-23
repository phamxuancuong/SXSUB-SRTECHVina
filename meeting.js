/* =========================================================================
   MEETING.JS v17:
   - Giữ nguyên 100% chức năng v16 (KPI, mô phỏng, lưu tuần, VI/KO, nút Home vàng)
   - Vá Slide: Thứ tự 1..8 động (KPI Sale, Mô phỏng, Model, Losstime, Kế hoạch,
     Nhân lực, Khác [tách từng item nếu nhiều], Cải tiến 1/2/3 nếu có)
   - Hỗ trợ click vào biểu đồ/chi tiết ngay trong slide hiện trạng
   ========================================================================= */
(function (APP) {
  "use strict";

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
      colYearSale: "Sale năm nay",
      simTitle: "MÔ PHỎNG DOANH THU",
      simActualLabel: "Đạt được",
      simNextTargetRow: "Mục tiêu tuần sau (phần biến động màu cam)",
      simNextTargetAdj: "Điều chỉnh mục tiêu tuần sau (% tăng so với hiện tại)",
      simDefaultBtn: "Mặc định",
      briefTitle: "Văn bản trình bày",
      autoBriefBtn: "Tạo tự động",
      copyBriefBtn: "Sao chép",
      copiedBrief: "Đã sao chép văn bản trình bày",
      statusHint: "Chọn từng mục bên dưới để mở trực tiếp trang tương ứng (dùng nút Home vàng ở góc dưới phải để quay lại Meeting).",
      subModel: "HIỆU SUẤT MODEL",
      subLosstime: "LOSSTIME",
      subPlan: "HIỆU SUẤT KẾ HOẠCH",
      subHr: "NHÂN LỰC",
      subOther: "KHÁC",
      improveSoonTitle: "Cải tiến",
      improveSoonDesc: "Sẽ hoàn thiện sau.",
      slideChartHint: "Click vào biểu đồ hoặc nút bên dưới để mở xem chi tiết như tab gốc.",
      slideOpenDetail: "Mở trang chi tiết",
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
      colYearSale: "연간 Sale",
      simTitle: "매출 시뮬레이션",
      simActualLabel: "실적",
      simNextTargetRow: "차주 목표 (주황색 변동분)",
      simNextTargetAdj: "차주 목표 조정 (현재 대비 증가 %)",
      simDefaultBtn: "기본값",
      briefTitle: "발표 텍스트",
      autoBriefBtn: "자동 생성",
      copyBriefBtn: "복사",
      copiedBrief: "복사되었습니다",
      statusHint: "아래 각 항목을 선택하면 해당 페이지로 이동합니다 (우측 하단 노란색 홈 버튼으로 회의 복귀).",
      subModel: "모델 효율",
      subLosstime: "로스탐",
      subPlan: "계획 달성률",
      subHr: "인력",
      subOther: "기타",
      improveSoonTitle: "개선",
      improveSoonDesc: "추후 완료 예정입니다.",
      slideChartHint: "차트 또는 버튼을 클릭하면 기존 탭과 동일하게 상세를 볼 수 있습니다.",
      slideOpenDetail: "상세 열기",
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

  let modelNavTimers = [];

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

  function getAvailableWeeks() {
    const kpi = (typeof KPI_DB !== "undefined" && KPI_DB) || {};
    const secs = kpi.sections || {};
    const pools = [
      ...(Array.isArray(secs.SUB) ? secs.SUB : []),
      ...(Array.isArray(secs.G_TOTAL) ? secs.G_TOTAL : [])
    ];
    const set = new Set();
    for (const it of pools) {
      if (!it) continue;
      for (const c of [it.week, it.label, it.date]) {
        const n = extractWeekNum(c);
        if (n > 0) set.add(n);
      }
    }
    for (const s of (STATE.db.sessions || [])) {
      const n = Number(s.weekNum) || extractWeekNum(s.weekCode || s.weekTitle);
      if (n > 0) set.add(n);
    }
    return Array.from(set).sort((a, b) => b - a);
  }

  function getActiveWeekInfo() {
    const weeks = getAvailableWeeks();
    const latestNum = weeks.length ? weeks[0] : 0;
    const curNum = STATE.selectedWeekNum > 0 ? STATE.selectedWeekNum : latestNum;
    const nextNum = curNum ? curNum + 1 : 0;
    return {
      weeks,
      latestNum,
      weekNum: curNum,
      curCode: curNum ? `W${curNum}` : "W",
      nextCode: nextNum ? `W${nextNum}` : "W+1",
      title: curNum ? `MEETING WEEK ${curNum}` : "MEETING WEEK"
    };
  }

  function findRowByWeek(rows, weekNum) {
    if (!Array.isArray(rows) || !rows.length) return null;
    if (!weekNum) return rows[rows.length - 1];
    const matched = rows.filter(r => extractWeekNum(r?.week || r?.label || r?.date) === weekNum);
    return matched.length ? matched[matched.length - 1] : rows[rows.length - 1];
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
    return raw
      .map((item, idx) => {
        if (!item) return null;
        if (typeof item === "string") {
          const s = item.trim();
          if (!s) return null;
          return { title: `Khác ${idx + 1}`, summary: s, subTab: "other" };
        }
        const title = String(item.title || item.name || item.label || "").trim();
        const summary = String(item.summary || item.desc || item.content || item.value || "").trim();
        if (!title && !summary) return null;
        return {
          title: title || `Khác ${idx + 1}`,
          summary,
          subTab: item.subTab || "other",
          chartSeries: Array.isArray(item.chartSeries) ? item.chartSeries : []
        };
      })
      .filter(Boolean);
  }

  function getImprovementItems() {
    const fromGlobal = Array.isArray(window.SR_MEETING_IMPROVES) ? window.SR_MEETING_IMPROVES : [];
    const fromDb = Array.isArray(STATE.db.improvements) ? STATE.db.improvements : [];
    const raw = fromGlobal.length ? fromGlobal : fromDb;
    return raw
      .slice(0, 3)
      .map((item, idx) => {
        if (!item) return null;
        if (typeof item === "string") {
          const s = item.trim();
          if (!s) return null;
          return { index: idx + 1, title: `Cải tiến ${idx + 1}`, desc: s };
        }
        const title = String(item.title || item.name || "").trim();
        const desc = String(item.desc || item.content || item.summary || "").trim();
        if (!title && !desc) return null;
        return { index: idx + 1, title: title || `Cải tiến ${idx + 1}`, desc };
      })
      .filter(Boolean);
  }

  function buildSlides() {
    const slides = [
      { key: "kpi_sale",      labelVi: "1. KPI sale",                   labelKo: "1. KPI Sale",        subTab: null },
      { key: "kpi_sim",       labelVi: "2. Mô phỏng & trình bày",       labelKo: "2. 시뮬레이션 및 발표", subTab: null },
      { key: "status_model",  labelVi: "3. Hiện trạng hiệu suất model", labelKo: "3. 모델 효율 현황",   subTab: "model" },
      { key: "status_loss",   labelVi: "4. Hiện trạng losstime",        labelKo: "4. 로스탐 현황",      subTab: "losstime" },
      { key: "status_plan",   labelVi: "5. Hiện trạng hiệu suất KH",    labelKo: "5. 계획 달성률 현황", subTab: "plan" },
      { key: "status_hr",     labelVi: "6. Hiện trạng nhân lực",        labelKo: "6. 인력 현황",        subTab: "hr" }
    ];

    const others = getOtherStatusItems();
    others.forEach((item, i) => {
      slides.push({
        key: "status_other",
        labelVi: `7.${others.length > 1 ? i + 1 : ""} ${item.title || "Hiện trạng khác"}`,
        labelKo: `7.${others.length > 1 ? i + 1 : ""} ${item.title || "기타 현황"}`,
        subTab: "other",
        otherItem: item
      });
    });

    const improves = getImprovementItems();
    improves.forEach((item, i) => {
      slides.push({
        key: "improve_item",
        labelVi: `8.${i + 1} ${item.title}`,
        labelKo: `8.${i + 1} ${item.title}`,
        subTab: null,
        improveItem: item
      });
    });

    return slides;
  }

  function getSaleMetrics() {
    const wk = getActiveWeekInfo();
    const kpi = (typeof KPI_DB !== "undefined" && KPI_DB) || {};
    const secs = kpi.sections || {};
    const targets = kpi.targets || {};

    const subRows = Array.isArray(secs.SUB) ? secs.SUB : [];
    const totalRows = Array.isArray(secs.G_TOTAL) ? secs.G_TOTAL : [];
    const savedSession = (STATE.db.sessions || []).find(s => Number(s.weekNum) === wk.weekNum);

    const rowSub = findRowByWeek(subRows, wk.weekNum);
    const rowTot = findRowByWeek(totalRows, wk.weekNum);

    const subActual = Number(savedSession?.kpi?.subActual ?? rowSub?.salesPerson ?? rowSub?.value ?? 0) || 0;
    const totActual = Number(savedSession?.kpi?.totActual ?? rowTot?.salesPerson ?? rowTot?.value ?? 0) || 0;

    const subTarget = Number(savedSession?.kpi?.subTarget ?? targets.sub_week ?? targets.sub_target ?? 28) || 28;
    const totTarget = Number(savedSession?.kpi?.totTarget ?? targets.total_week ?? targets.total_target ?? 30) || 30;

    const subNextTarget = Number(savedSession?.kpi?.subNextTarget ?? targets.sub_next_week ?? subTarget) || subTarget;
    const totNextTarget = Number(savedSession?.kpi?.totNextTarget ?? targets.total_next_week ?? totTarget) || totTarget;

    const subAchRate = subTarget > 0 ? (subActual / subTarget) * 100 : 0;
    const totAchRate = totTarget > 0 ? (totActual / totTarget) * 100 : 0;

    const subTargetGrowth = subActual > 0 ? ((subNextTarget - subActual) / subActual) * 100 : 0;
    const totTargetGrowth = totActual > 0 ? ((totNextTarget - totActual) / totActual) * 100 : 0;

    const subYear = Number(kpi.yearSale?.SUB ?? targets.sub_year ?? subActual) || 0;
    const totYear = Number(kpi.yearSale?.G_TOTAL ?? targets.total_year ?? totActual) || 0;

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
    return [
      `${wk.title} (${wk.curCode} → ${wk.nextCode})`,
      `• SUB: ${fmt1(m.subActual)}/${fmt1(m.subTarget)} (${fmt1(m.subAchRate)}%) · ${wk.nextCode} ${fmt1(m.subNextTarget)} (${fmtSignedPct(m.subTargetGrowth)}) · Năm ${fmt1(m.subYear)}`,
      `• SUB Total: ${fmt1(m.totActual)}/${fmt1(m.totTarget)} (${fmt1(m.totAchRate)}%) · ${wk.nextCode} ${fmt1(m.totNextTarget)} (${fmtSignedPct(m.totTargetGrowth)}) · Năm ${fmt1(m.totYear)}`,
      `• Mô phỏng ${wk.nextCode} (${fmtSignedPct(m.activeGrowthPct)}): SUB $${fmt1(m.simSubNextTarget)} (${fmt1(m.simSubNextRate)}%), Total $${fmt1(m.simTotNextTarget)} (${fmt1(m.simTotNextRate)}%)`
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

  function clearModelNavTimers() {
    for (const id of modelNavTimers) clearTimeout(id);
    modelNavTimers = [];
  }

  function removeLegacyReturnBar() {
    const bar = document.getElementById("meetingReturnBar");
    if (bar && bar.parentElement) bar.parentElement.removeChild(bar);
    const inlineBtn = document.getElementById("meetingReturnHomeBtn");
    if (inlineBtn && inlineBtn.parentElement) inlineBtn.parentElement.removeChild(inlineBtn);
  }

  function findCreatorBadgeRect() {
    const els = Array.from(document.querySelectorAll("div, span, p, footer, small, a, button"));
    for (const el of els) {
      if (!el || el.id === "meetingFloatingHomeBtn") continue;
      if (el.children && el.children.length > 2) continue;
      const txt = (el.textContent || "").trim();
      if (!/creat(ed)?\s*by\s*:/i.test(txt)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0 && rect.bottom > window.innerHeight * 0.6) {
        return rect;
      }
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

    let leftPx;
    let topPx;
    if (badgeRect) {
      leftPx = Math.max(8, Math.round(badgeRect.left - size - gap));
      topPx = Math.max(8, Math.round(badgeRect.top + (badgeRect.height - size) / 2));
    } else {
      leftPx = Math.max(8, window.innerWidth - 240 - size - gap);
      topPx = Math.max(8, window.innerHeight - 16 - size);
    }

    btn.title = t("backMeetingTitle");
    btn.setAttribute("aria-label", t("backMeetingTitle"));
    btn.style.cssText = [
      "position:fixed",
      `left:${leftPx}px`,
      `top:${topPx}px`,
      "right:auto",
      "bottom:auto",
      "z-index:9999",
      "display:inline-flex",
      "align-items:center",
      "justify-content:center",
      `width:${size}px`,
      `height:${size}px`,
      "padding:0",
      "border-radius:9px",
      "border:1px solid #d97706",
      "background:#f59e0b",
      "color:#ffffff",
      "box-shadow:0 4px 12px rgba(15,23,42,0.18)",
      "cursor:pointer"
    ].join(";");

    if (!btn._meetingPosBound) {
      btn._meetingPosBound = true;
      const reposition = () => {
        if (STATE.inMeetingSession) ensurePersistentMeetingHomeButton();
      };
      window.addEventListener("resize", reposition, { passive: true });
      window.addEventListener("scroll", reposition, { passive: true });
    }
  }

  function removePersistentMeetingHomeButton() {
    const btn = document.getElementById("meetingFloatingHomeBtn");
    if (btn && btn.parentElement) btn.parentElement.removeChild(btn);
  }

  function restoreMeetingFromExternal() {
    clearModelNavTimers();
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

  function activateKpiModelInnerTab() {
    const selectors = [
      "[data-kpi-tab='model']",
      "[data-subtab='model']",
      "[data-tab='model']",
      "#kpiModelTab",
      "#tabModelPerformance"
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el && el.offsetParent !== null) {
        el.click();
        return true;
      }
    }

    const els = Array.from(document.querySelectorAll("button, a, [role='tab'], .tab-btn, .sub-tab-btn, .nav-tab"));
    const perfEl = els.find(el => {
      if (!el.offsetParent) return false;
      const txt = (el.textContent || "").trim();
      if (/meeting|ranking|nhân lực|kế hoạch|losstime|kpi sx sub/i.test(txt)) return false;
      return /^(hiệu suất model|hiệu suất|model efficiency|model performance|performance)$/i.test(txt)
        || /hiệu suất\s*model/i.test(txt);
    });
    if (perfEl) {
      perfEl.click();
      return true;
    }

    const sec = document.querySelector("[data-kpi-section='model'], #kpiModelSection, #modelPerformanceSection");
    if (sec && typeof sec.scrollIntoView === "function") {
      sec.scrollIntoView({ behavior: "smooth", block: "start" });
      return true;
    }
    return false;
  }

  function openKpiPerformanceSection() {
    clearModelNavTimers();

    if (typeof window.openKpiModelTab === "function") {
      window.openKpiModelTab();
      return true;
    }
    if (typeof window.openKpiPerformanceFromMeeting === "function") {
      window.openKpiPerformanceFromMeeting();
      return true;
    }
    if (typeof window.openKpiDetailFromMeeting === "function") {
      window.openKpiDetailFromMeeting("model");
      modelNavTimers.push(setTimeout(activateKpiModelInnerTab, 120));
      return true;
    }

    const kpiMod = window.SR_APP && window.SR_APP.modules && window.SR_APP.modules.kpi;
    if (kpiMod) {
      if (typeof kpiMod.openModel === "function") {
        kpiMod.openModel();
        return true;
      }
      if (typeof kpiMod.setSubTab === "function") {
        if (typeof window.switchTab === "function") window.switchTab("tab2");
        kpiMod.setSubTab("model");
        return true;
      }
      if (typeof kpiMod.open === "function") {
        kpiMod.open({ tab: "model", subTab: "model", section: "model" });
        modelNavTimers.push(setTimeout(activateKpiModelInnerTab, 120));
        return true;
      }
    }

    if (typeof window.switchTab === "function") {
      window.switchTab("tab2");
      const delays = [60, 160, 340, 650];
      for (const ms of delays) {
        modelNavTimers.push(setTimeout(() => {
          activateKpiModelInnerTab();
        }, ms));
      }
      return true;
    }
    return false;
  }

  function goToExternalTab(subTab) {
    const prevSlideActive = STATE.slideActive;
    const prevSlideIndex = STATE.slideIndex;
    STATE.slideActive = false;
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

    if (subTab === "model") {
      if (openKpiPerformanceSection()) {
        if (typeof window.setDataNavVisible === "function") window.setDataNavVisible(true);
        return;
      }
    }

    if (subTab === "hr" || subTab === "plan") {
      if (typeof window.renderTabNhanLucKeHoach === "function") {
        if (typeof window.setDataNavVisible === "function") window.setDataNavVisible(true);
        window.renderTabNhanLucKeHoach({ subTab: subTab === "plan" ? "ke_hoach" : "tong_quan" });
        return;
      }
    }

    if (subTab === "other") {
      STATE.returnContext = null;
      renderStatusTab();
      return;
    }

    const moduleName = subTab === "losstime" ? "LOSSTIME" : "HIỆU SUẤT MODEL";
    if (typeof window.openOpsSystemFromHub === "function") {
      if (typeof window.setDataNavVisible === "function") window.setDataNavVisible(true);
      window.openOpsSystemFromHub(moduleName);
    }
  }

  function openSlideDetail(subTab) {
    if (!subTab) return;
    STATE.statusSubTab = subTab;
    goToExternalTab(subTab);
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
      simulation: {
        simTargetGrowthOverride: STATE.simTargetGrowthOverride,
        note: noteToSave
      },
      otherStatusItems: STATE.db.otherStatusItems || [],
      improvements: STATE.db.improvements || []
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(STATE.db));

    if (typeof isServerMode !== "undefined" && isServerMode) {
      try {
        const headers = typeof getAuthHeaders === "function"
          ? getAuthHeaders({ "Content-Type": "application/json" })
          : { "Content-Type": "application/json" };
        const resp = await fetch("/api/meeting", {
          method: "POST",
          headers,
          body: JSON.stringify({ data: STATE.db })
        });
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

    const slideBar = STATE.slideActive ? `
      <div class="slide-toolbar" style="margin-bottom:10px; border-radius:10px;">
        <div class="slide-nav-group">
          <button type="button" class="slide-btn" onclick="window.SR_APP.modules.meeting.prevSlide()">◀ ${t("prevSlide")}</button>
          <span class="slide-indicator">${escHtml(STATE.lang === "ko" ? (curSlide?.labelKo || "") : (curSlide?.labelVi || ""))} (${STATE.slideIndex + 1}/${list.length})</span>
          <button type="button" class="slide-btn" onclick="window.SR_APP.modules.meeting.nextSlide()">${t("nextSlide")} ▶</button>
        </div>
        <button type="button" class="slide-btn" style="background:#dc2626; border-color:#ef4444;" onclick="window.SR_APP.modules.meeting.toggleSlide(false)">✕ ${t("exitSlide")} (Esc)</button>
      </div>
    ` : "";

    return `
      ${slideBar}
      <div style="background:linear-gradient(90deg,#0f172a,#1e3a8a); color:#fff; padding:12px 16px; border-radius:12px; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
        <div style="font-size:20px; font-weight:900; letter-spacing:0.6px;">${escHtml(wk.title)}</div>
        <div style="font-size:12px; opacity:0.9;">${wk.curCode} → ${wk.nextCode}</div>
      </div>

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
    const briefVal = STATE.meetingNote || buildAutoBriefText();

    const tableHtml = onlySimulation ? "" : `
      <div style="display:flex; justify-content:flex-end; margin-bottom:8px;">
        <button type="button" class="mini-auth-btn" onclick="window.SR_APP.modules.meeting.openFullKpiPage()">${t("openFullKpi")}</button>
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
              <th>${t("colYearSale")}</th>
            </tr>
          </thead>
          <tbody>
            <tr style="cursor:pointer;" onclick="window.SR_APP.modules.meeting.openMatchedKpi('sub_person')">
              <td class="text-left fw-bold cell-link val-blue">${t("saleSub")}</td>
              <td class="fw-bold">${fmt1(m.subTarget)}</td>
              <td class="fw-bold ${m.subAchRate < 100 ? "val-red" : "val-green"}">${fmt1(m.subActual)}</td>
              <td class="fw-bold ${m.subAchRate < 100 ? "val-red" : "val-green"}">${fmt1(m.subAchRate)}%</td>
              <td class="fw-bold">${fmt1(m.subNextTarget)}</td>
              <td class="fw-bold val-blue">${fmtSignedPct(m.subTargetGrowth)}</td>
              <td class="fw-bold">${fmt1(m.subYear)}</td>
            </tr>
            <tr style="cursor:pointer;" onclick="window.SR_APP.modules.meeting.openMatchedKpi('sub_total')">
              <td class="text-left fw-bold cell-link val-blue">${t("saleTotal")}</td>
              <td class="fw-bold">${fmt1(m.totTarget)}</td>
              <td class="fw-bold ${m.totAchRate < 100 ? "val-red" : "val-green"}">${fmt1(m.totActual)}</td>
              <td class="fw-bold ${m.totAchRate < 100 ? "val-red" : "val-green"}">${fmt1(m.totAchRate)}%</td>
              <td class="fw-bold">${fmt1(m.totNextTarget)}</td>
              <td class="fw-bold val-blue">${fmtSignedPct(m.totTargetGrowth)}</td>
              <td class="fw-bold">${fmt1(m.totYear)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    `;

    const sliderMin = Math.min(-20, Math.floor(m.defaultGrowthPct) - 25);
    const sliderMax = Math.max(60, Math.ceil(m.defaultGrowthPct) + 35);

    const simHtml = `
      <div id="meetingSimBox" style="background:#fff; border:1px solid #cbd5e1; border-top:4px solid #0284c7; border-radius:12px; padding:14px; text-align:left;">
        <div style="font-size:15px; font-weight:900; color:#1e3a8a; margin-bottom:10px;">${t("simTitle")}</div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:12px; margin-bottom:12px;">
          ${renderPercentBar100(t("saleSub"), m.subActual, m.subTarget, m.subAchRate, m.simSubNextTarget, m.simSubNextRate, "#2563eb", "#f59e0b")}
          ${renderPercentBar100(t("saleTotal"), m.totActual, m.totTarget, m.totAchRate, m.simTotNextTarget, m.simTotNextRate, "#0284c7", "#f59e0b")}
        </div>

        <div style="margin-bottom:12px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px; flex-wrap:wrap;">
            <span style="font-size:12px; font-weight:800; color:#0f172a;">
              ${t("simNextTargetAdj")}: <span style="color:#d97706;">${fmtSignedPct(m.activeGrowthPct)}</span>
            </span>
            <button type="button" class="mini-auth-btn" onclick="window.SR_APP.modules.meeting.resetSimGrowth()">
              ${t("simDefaultBtn")} (${fmtSignedPct(m.defaultGrowthPct)})
            </button>
          </div>
          <input type="range" min="${sliderMin}" max="${sliderMax}" step="0.5" value="${m.activeGrowthPct}" style="width:100%;"
            oninput="window.SR_APP.modules.meeting.updateSimGrowth(this.value)" />
        </div>

        <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:10px; padding:10px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px; flex-wrap:wrap;">
            <div style="font-size:13px; font-weight:900; color:#1e3a8a;">${t("briefTitle")}</div>
            <div style="display:flex; gap:6px;">
              <button type="button" class="mini-auth-btn" onclick="window.SR_APP.modules.meeting.fillAutoBrief()">${t("autoBriefBtn")}</button>
              <button type="button" class="mini-auth-btn" onclick="window.SR_APP.modules.meeting.copyBrief()">${t("copyBriefBtn")}</button>
            </div>
          </div>
          <textarea rows="4" oninput="window.SR_APP.modules.meeting.updateNote(this.value)"
            style="width:100%; padding:10px; border:1px solid #cbd5e1; border-radius:8px; background:#fff; font-size:13px;">${escHtml(briefVal)}</textarea>
        </div>
      </div>
    `;

    document.getElementById("appMain").innerHTML = `
      <div class="new-page-card">
        ${renderHeaderAndTabs(slides)}
        ${tableHtml}
        ${simHtml}
      </div>
    `;
  }

  function renderStatusSlideCard(subTab, titleText, slides = null, customItem = null) {
    const bars = [
      { label: "W-3", pct: 64 },
      { label: "W-2", pct: 78 },
      { label: "W-1", pct: 86 },
      { label: "Now", pct: 94 }
    ];
    const series = (customItem && Array.isArray(customItem.chartSeries) && customItem.chartSeries.length)
      ? customItem.chartSeries
      : bars;

    const chartHtml = `
      <div role="button" tabindex="0" onclick="window.SR_APP.modules.meeting.openSlideDetail('${subTab}')"
        onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();window.SR_APP.modules.meeting.openSlideDetail('${subTab}');}"
        style="cursor:pointer; background:#f8fafc; border:1px solid #cbd5e1; border-radius:12px; padding:18px; text-align:left; transition:border-color .15s;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:12px;">
          <div>
            <div style="font-size:16px; font-weight:900; color:#0f172a;">${escHtml(titleText)}</div>
            <div style="font-size:12px; color:#475569; margin-top:2px;">${t("slideChartHint")}</div>
          </div>
          <button type="button" class="btn btn-save" onclick="event.stopPropagation(); window.SR_APP.modules.meeting.openSlideDetail('${subTab}')">${t("slideOpenDetail")}</button>
        </div>

        ${customItem && customItem.summary ? `
          <div style="background:#fff; border:1px solid #e2e8f0; border-radius:10px; padding:12px; margin-bottom:14px; font-size:13px; color:#1e293b; white-space:pre-line;">${escHtml(customItem.summary)}</div>
        ` : ""}

        <div style="display:grid; grid-template-columns:repeat(${Math.min(series.length, 6)}, minmax(60px, 1fr)); gap:12px; align-items:end; height:160px; background:#fff; border:1px solid #e2e8f0; border-radius:10px; padding:14px;">
          ${series.map(d => {
            const p = Math.max(8, Math.min(100, Number(d.pct ?? d.value ?? 50) || 50));
            return `
              <div style="display:flex; flex-direction:column; align-items:center; height:100%; justify-content:flex-end; gap:6px;">
                <span style="font-size:11px; font-weight:800; color:#1e3a8a;">${fmt1(p)}%</span>
                <div style="width:100%; max-width:56px; height:${p}%; background:linear-gradient(180deg,#2563eb,#0284c7); border-radius:8px 8px 0 0;"></div>
                <span style="font-size:11px; font-weight:700; color:#475569;">${escHtml(d.label || d.name || "")}</span>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;

    document.getElementById("appMain").innerHTML = `
      <div class="new-page-card">
        ${renderHeaderAndTabs(slides)}
        ${chartHtml}
      </div>
    `;
  }

  function renderImproveSlideCard(item, slides = null) {
    document.getElementById("appMain").innerHTML = `
      <div class="new-page-card">
        ${renderHeaderAndTabs(slides)}
        <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:12px; padding:22px; text-align:left;">
          <div class="soon-title" style="text-align:left; margin-bottom:8px;">${escHtml(item?.title || t("improveSoonTitle"))}</div>
          <div class="soon-desc" style="text-align:left; white-space:pre-line;">${escHtml(item?.desc || t("improveSoonDesc"))}</div>
        </div>
      </div>
    `;
  }

  function renderStatusTab() {
    const subs = [
      { key: "model",    label: t("subModel") },
      { key: "losstime", label: t("subLosstime") },
      { key: "plan",     label: t("subPlan") },
      { key: "hr",       label: t("subHr") },
      { key: "other",    label: t("subOther") }
    ];

    const others = getOtherStatusItems();
    const otherPreview = others.length ? `
      <div style="margin-top:12px; display:grid; gap:8px; text-align:left;">
        ${others.map((it, i) => `
          <div onclick="window.SR_APP.modules.meeting.openSlideDetail('other')" style="cursor:pointer; background:#fff; border:1px solid #e2e8f0; border-radius:8px; padding:10px;">
            <div style="font-weight:800; color:#0f172a; font-size:13px;">${i + 1}. ${escHtml(it.title)}</div>
            ${it.summary ? `<div style="font-size:12px; color:#475569; margin-top:2px;">${escHtml(it.summary)}</div>` : ""}
          </div>
        `).join("")}
      </div>
    ` : "";

    document.getElementById("appMain").innerHTML = `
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
    const items = getImprovementItems();
    const body = items.length ? `
      <div style="display:grid; gap:10px; text-align:left;">
        ${items.map((it, i) => `
          <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:10px; padding:14px;">
            <div style="font-weight:900; color:#1e3a8a; font-size:14px;">Cải tiến ${i + 1}: ${escHtml(it.title)}</div>
            ${it.desc ? `<div style="font-size:13px; color:#334155; margin-top:4px; white-space:pre-line;">${escHtml(it.desc)}</div>` : ""}
          </div>
        `).join("")}
      </div>
    ` : `
      <div class="soon-title">${t("improveSoonTitle")}</div>
      <div class="soon-desc">${t("improveSoonDesc")}</div>
    `;

    document.getElementById("appMain").innerHTML = `
      <div class="new-page-card">
        ${renderHeaderAndTabs()}
        ${body}
      </div>
    `;
  }

  function render() {
    clearModelNavTimers();
    removeLegacyReturnBar();
    ensurePersistentMeetingHomeButton();
    if (typeof APP.setDataNavVisible === "function") APP.setDataNavVisible(false);

    if (STATE.slideActive) {
      const slides = buildSlides();
      if (STATE.slideIndex >= slides.length) STATE.slideIndex = 0;
      const s = slides[STATE.slideIndex] || slides[0];

      if (s.key === "kpi_sale")     { STATE.mainTab = "kpi";     return renderKpiTab(false, slides); }
      if (s.key === "kpi_sim")      { STATE.mainTab = "kpi";     return renderKpiTab(true, slides); }
      if (s.key === "status_model") { STATE.mainTab = "status";  return renderStatusSlideCard("model", t("subModel"), slides); }
      if (s.key === "status_loss")  { STATE.mainTab = "status";  return renderStatusSlideCard("losstime", t("subLosstime"), slides); }
      if (s.key === "status_plan")  { STATE.mainTab = "status";  return renderStatusSlideCard("plan", t("subPlan"), slides); }
      if (s.key === "status_hr")    { STATE.mainTab = "status";  return renderStatusSlideCard("hr", t("subHr"), slides); }
      if (s.key === "status_other") { STATE.mainTab = "status";  return renderStatusSlideCard("other", s.otherItem?.title || t("subOther"), slides, s.otherItem); }
      if (s.key === "improve_item") { STATE.mainTab = "improve"; return renderImproveSlideCard(s.improveItem, slides); }
    }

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
      await loadMeetingSave();
      render();
    },
    setMainTab(tab) {
      STATE.mainTab = tab;
      render();
    },
    selectWeek(val) {
      STATE.selectedWeekNum = Number(val) || 0;
      STATE.simTargetGrowthOverride = null;
      STATE.noteTouched = false;
      render();
    },
    setStatusSubTab(sub) {
      STATE.statusSubTab = sub;
      goToExternalTab(sub);
    },
    openSlideDetail,
    openMatchedKpi(kpiType) {
      const prevSlideActive = STATE.slideActive;
      const prevSlideIndex = STATE.slideIndex;
      STATE.slideActive = false;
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
      if (typeof window.openKpiDetailFromMeeting === "function") {
        window.openKpiDetailFromMeeting(kpiType);
        return;
      }
      if (typeof window.switchTab === "function") window.switchTab("tab2");
    },
    openFullKpiPage() {
      const prevSlideActive = STATE.slideActive;
      const prevSlideIndex = STATE.slideIndex;
      STATE.slideActive = false;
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
      const cur = slides[STATE.slideIndex];
      renderKpiTab(STATE.slideActive && cur?.key === "kpi_sim", slides);
    },
    resetSimGrowth() {
      STATE.simTargetGrowthOverride = null;
      const slides = buildSlides();
      const cur = slides[STATE.slideIndex];
      renderKpiTab(STATE.slideActive && cur?.key === "kpi_sim", slides);
    },
    updateNote(val) {
      STATE.noteTouched = true;
      STATE.meetingNote = String(val || "");
    },
    fillAutoBrief() {
      STATE.noteTouched = true;
      STATE.meetingNote = buildAutoBriefText();
      const slides = buildSlides();
      const cur = slides[STATE.slideIndex];
      renderKpiTab(STATE.slideActive && cur?.key === "kpi_sim", slides);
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
      clearModelNavTimers();
      removeLegacyReturnBar();
      removePersistentMeetingHomeButton();
      STATE.slideActive = false;
      STATE.inMeetingSession = false;
      document.body.classList.remove("presentation-active");
      STATE.returnContext = null;
      if (typeof window.renderHubScreen === "function") window.renderHubScreen();
    }
  });
})(window.SR_APP);

/* =========================================================================
   MEETING.JS (đã sửa thật 2 chỗ: Hiệu suất Model -> KPI, Home vàng -> LOSSTIME)
   - Giữ nguyên toàn bộ chức năng KPI, mô phỏng USD/thang động, slide, lưu tuần, VI/KO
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
      statusHint: "Chọn từng mục bên dưới để mở trực tiếp trang tương ứng (có nút Home vàng cạnh nút OK để quay lại Meeting).",
      subModel: "HIỆU SUẤT MODEL",
      subLosstime: "LOSSTIME",
      subPlan: "HIỆU SUẤT KẾ HOẠCH",
      subHr: "NHÂN LỰC",
      subOther: "KHÁC",
      improveSoonTitle: "Cải tiến",
      improveSoonDesc: "Sẽ hoàn thiện sau.",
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
      statusHint: "아래 각 항목을 선택하면 해당 페이지로 이동합니다 (OK 옆 노란색 홈 버튼으로 회의 복귀).",
      subModel: "모델 효율",
      subLosstime: "로스탐",
      subPlan: "계획 달성률",
      subHr: "인력",
      subOther: "기타",
      improveSoonTitle: "개선",
      improveSoonDesc: "추후 완료 예정입니다.",
      savedServer: "저장 완료",
      savedLocal: "로컬 저장 완료"
    }
  };

  const SLIDES = [
    { key: "kpi_sale", labelVi: "Slide 1: KPI Sale",             labelKo: "슬라이드 1: KPI Sale" },
    { key: "kpi_sim",  labelVi: "Slide 2: Mô phỏng & Trình bày", labelKo: "슬라이드 2: 시뮬레이션 및 발표" },
    { key: "status",   labelVi: "Slide 3: Hiện trạng",           labelKo: "슬라이드 3: 현황" },
    { key: "improve",  labelVi: "Slide 4: Cải tiến",             labelKo: "슬라이드 4: 개선" }
  ];

  const HOME_ICON_SVG = `
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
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
    returnContext: null,
    db: {
      version: 1,
      updatedAt: null,
      latestWeek: "",
      sessions: [],
      simulation: { simTargetGrowthOverride: null, note: "" }
    }
  };

  let returnObserver = null;
  let returnTimers = [];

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
      }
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

  function removeReturnHomeButton() {
    const existing = document.getElementById("meetingReturnHomeBtn");
    if (existing && existing.parentElement) existing.parentElement.removeChild(existing);
  }

  function clearReturnWatchers() {
    for (const id of returnTimers) clearTimeout(id);
    returnTimers = [];
    if (returnObserver) {
      returnObserver.disconnect();
      returnObserver = null;
    }
  }

  function restoreMeetingFromExternal() {
    clearReturnWatchers();
    removeReturnHomeButton();
    const ctx = STATE.returnContext;
    STATE.returnContext = null;
    if (ctx) {
      STATE.mainTab = ctx.mainTab || "status";
      STATE.statusSubTab = ctx.statusSubTab || "model";
      STATE.selectedWeekNum = ctx.selectedWeekNum || 0;
    }
    render();
  }

  function findOkAnchorButton() {
    const candidates = Array.from(document.querySelectorAll("button, a, [role='button']"));
    return candidates.find(el => {
      if (el.id === "meetingReturnHomeBtn") return false;
      const txt = (el.textContent || "").trim().toUpperCase();
      return txt === "OK" && el.offsetParent !== null;
    }) || candidates.find(el => el.id !== "meetingReturnHomeBtn" && (el.textContent || "").trim().toUpperCase() === "OK") || null;
  }

  function findExternalHeaderContainer() {
    const okBtn = findOkAnchorButton();
    if (okBtn && okBtn.parentElement) {
      return { el: okBtn.parentElement, anchor: okBtn, mode: "afterOk" };
    }
    const headers = Array.from(document.querySelectorAll(".new-page-header, .page-header, .tab-header, .section-header, .ops-header"));
    for (const h of headers) {
      if (!h.offsetParent) continue;
      if (h.closest("nav, .top-nav, .main-nav")) continue;
      return { el: h, anchor: h, mode: "append" };
    }
    const appMain = document.getElementById("appMain");
    if (appMain && appMain.firstElementChild) {
      return { el: appMain.firstElementChild, anchor: appMain.firstElementChild, mode: "prependBar" };
    }
    return null;
  }

  function injectReturnHomeButtonToExternalHeader() {
    if (!STATE.returnContext) return false;

    const target = findExternalHeaderContainer();
    if (!target) return false;

    let btn = document.getElementById("meetingReturnHomeBtn");
    if (!btn) {
      btn = document.createElement("button");
      btn.id = "meetingReturnHomeBtn";
      btn.type = "button";
      btn.title = t("backMeetingTitle");
      btn.setAttribute("aria-label", t("backMeetingTitle"));
      btn.innerHTML = HOME_ICON_SVG;
      btn.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        restoreMeetingFromExternal();
      }, true);
    }

    btn.style.cssText = [
      "display:inline-flex",
      "align-items:center",
      "justify-content:center",
      "width:36px",
      "height:34px",
      "margin-left:8px",
      "padding:0",
      "border-radius:8px",
      "border:1px solid #d97706",
      "background:#f59e0b",
      "color:#ffffff",
      "cursor:pointer",
      "vertical-align:middle",
      "flex-shrink:0",
      "position:relative",
      "z-index:100"
    ].join(";");

    if (target.mode === "afterOk") {
      if (btn.previousElementSibling !== target.anchor) {
        target.anchor.insertAdjacentElement("afterend", btn);
      }
      return true;
    }

    if (target.mode === "prependBar") {
      let bar = document.getElementById("meetingReturnBar");
      if (!bar) {
        bar = document.createElement("div");
        bar.id = "meetingReturnBar";
        bar.style.cssText = "display:flex; justify-content:flex-end; align-items:center; padding:6px 10px; margin-bottom:8px; background:#fffbeb; border:1px solid #fde68a; border-radius:8px;";
        target.el.insertBefore(bar, target.el.firstChild);
      }
      if (btn.parentElement !== bar) bar.appendChild(btn);
      return true;
    }

    if (btn.parentElement !== target.el) {
      target.el.appendChild(btn);
    }
    return true;
  }

  function scheduleReturnHomeInjection() {
    clearReturnWatchers();
    const delays = [0, 80, 220, 500, 1000, 1600];
    for (const ms of delays) {
      returnTimers.push(setTimeout(() => {
        injectReturnHomeButtonToExternalHeader();
      }, ms));
    }

    const root = document.getElementById("appMain") || document.body;
    if (root && typeof MutationObserver !== "undefined") {
      returnObserver = new MutationObserver(() => {
        if (!STATE.returnContext) {
          clearReturnWatchers();
          return;
        }
        injectReturnHomeButtonToExternalHeader();
      });
      returnObserver.observe(root, { childList: true, subtree: true });
      returnTimers.push(setTimeout(() => {
        if (returnObserver) {
          returnObserver.disconnect();
          returnObserver = null;
        }
      }, 4000));
    }
  }

  function openKpiPerformanceSection() {
    if (typeof window.openKpiDetailFromMeeting === "function") {
      window.openKpiDetailFromMeeting("model");
      return true;
    }
    const kpiMod = window.SR_APP && window.SR_APP.modules && window.SR_APP.modules.kpi;
    if (kpiMod && typeof kpiMod.open === "function") {
      kpiMod.open({ section: "model", subTab: "model" });
      return true;
    }
    if (typeof window.switchTab === "function") {
      window.switchTab("tab2");
      const tryClickModel = () => {
        const els = Array.from(document.querySelectorAll("button, a, [role='tab'], .tab-btn, .sub-tab-btn"));
        const perfEl = els.find(el => {
          const txt = (el.textContent || "").trim();
          return /hiệu suất|model|performance/i.test(txt) && !/meeting/i.test(txt);
        });
        if (perfEl) {
          perfEl.click();
          return true;
        }
        return false;
      };
      [80, 240, 550].forEach(ms => setTimeout(tryClickModel, ms));
      return true;
    }
    return false;
  }

  function goToExternalTab(subTab) {
    STATE.slideActive = false;
    document.body.classList.remove("presentation-active");
    STATE.returnContext = {
      mainTab: "status",
      statusSubTab: subTab,
      selectedWeekNum: STATE.selectedWeekNum
    };

    if (subTab === "model") {
      if (openKpiPerformanceSection()) {
        if (typeof window.setDataNavVisible === "function") window.setDataNavVisible(true);
        scheduleReturnHomeInjection();
        return;
      }
    }

    if (subTab === "hr" || subTab === "plan") {
      if (typeof window.renderTabNhanLucKeHoach === "function") {
        if (typeof window.setDataNavVisible === "function") window.setDataNavVisible(true);
        window.renderTabNhanLucKeHoach({ subTab: subTab === "plan" ? "ke_hoach" : "tong_quan" });
        scheduleReturnHomeInjection();
        return;
      }
    }

    if (subTab === "other") {
      STATE.returnContext = null;
      removeReturnHomeButton();
      renderStatusTab();
      return;
    }

    const moduleName = subTab === "losstime" ? "LOSSTIME" : "HIỆU SUẤT MODEL";
    if (typeof window.openOpsSystemFromHub === "function") {
      if (typeof window.setDataNavVisible === "function") window.setDataNavVisible(true);
      window.openOpsSystemFromHub(moduleName);
      scheduleReturnHomeInjection();
    }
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
      }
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

  function renderHeaderAndTabs() {
    const wk = getActiveWeekInfo();
    const weekOptions = [
      `<option value="0" ${STATE.selectedWeekNum === 0 ? "selected" : ""}>${t("weekLatest")} (${wk.latestNum ? `W${wk.latestNum}` : "W"})</option>`,
      ...wk.weeks.map(n => `<option value="${n}" ${STATE.selectedWeekNum === n ? "selected" : ""}>${t("weekSelectPrefix")} W${n}</option>`)
    ].join("");

    const slideBar = STATE.slideActive ? `
      <div class="slide-toolbar" style="margin-bottom:10px; border-radius:10px;">
        <div class="slide-nav-group">
          <button type="button" class="slide-btn" onclick="window.SR_APP.modules.meeting.prevSlide()">◀ ${t("prevSlide")}</button>
          <span class="slide-indicator">${STATE.lang === "ko" ? (SLIDES[STATE.slideIndex]?.labelKo || "") : (SLIDES[STATE.slideIndex]?.labelVi || "")} (${STATE.slideIndex + 1}/${SLIDES.length})</span>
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

  function renderKpiTab(onlySimulation = false) {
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
        ${renderHeaderAndTabs()}
        ${tableHtml}
        ${simHtml}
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
        </div>
      </div>
    `;
  }

  function renderImproveTab() {
    document.getElementById("appMain").innerHTML = `
      <div class="new-page-card">
        ${renderHeaderAndTabs()}
        <div class="soon-title">${t("improveSoonTitle")}</div>
        <div class="soon-desc">${t("improveSoonDesc")}</div>
      </div>
    `;
  }

  function render() {
    clearReturnWatchers();
    removeReturnHomeButton();
    if (typeof APP.setDataNavVisible === "function") APP.setDataNavVisible(false);

    if (STATE.slideActive) {
      const s = SLIDES[STATE.slideIndex] || SLIDES[0];
      if (s.key === "kpi_sale") { STATE.mainTab = "kpi"; return renderKpiTab(false); }
      if (s.key === "kpi_sim")  { STATE.mainTab = "kpi"; return renderKpiTab(true); }
      if (s.key === "status")   { STATE.mainTab = "status"; return renderStatusTab(); }
      if (s.key === "improve")  { STATE.mainTab = "improve"; return renderImproveTab(); }
    }

    if (STATE.mainTab === "status") return renderStatusTab();
    if (STATE.mainTab === "improve") return renderImproveTab();
    return renderKpiTab(false);
  }

  function toggleSlide(force) {
    STATE.slideActive = typeof force === "boolean" ? force : !STATE.slideActive;
    document.body.classList.toggle("presentation-active", STATE.slideActive);
    if (STATE.slideActive && document.documentElement.requestFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else if (!STATE.slideActive && document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    render();
  }

  function nextSlide() {
    STATE.slideIndex = (STATE.slideIndex + 1) % SLIDES.length;
    render();
  }

  function prevSlide() {
    STATE.slideIndex = (STATE.slideIndex - 1 + SLIDES.length) % SLIDES.length;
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
    openMatchedKpi(kpiType) {
      STATE.slideActive = false;
      document.body.classList.remove("presentation-active");
      if (typeof window.openKpiDetailFromMeeting === "function") {
        window.openKpiDetailFromMeeting(kpiType);
        return;
      }
      if (typeof window.switchTab === "function") window.switchTab("tab2");
    },
    openFullKpiPage() {
      STATE.slideActive = false;
      document.body.classList.remove("presentation-active");
      if (typeof window.switchTab === "function") window.switchTab("tab2");
    },
    updateSimGrowth(val) {
      STATE.simTargetGrowthOverride = Number(val);
      renderKpiTab(STATE.slideActive && SLIDES[STATE.slideIndex]?.key === "kpi_sim");
    },
    resetSimGrowth() {
      STATE.simTargetGrowthOverride = null;
      renderKpiTab(STATE.slideActive && SLIDES[STATE.slideIndex]?.key === "kpi_sim");
    },
    updateNote(val) {
      STATE.noteTouched = true;
      STATE.meetingNote = String(val || "");
    },
    fillAutoBrief() {
      STATE.noteTouched = true;
      STATE.meetingNote = buildAutoBriefText();
      renderKpiTab(STATE.slideActive && SLIDES[STATE.slideIndex]?.key === "kpi_sim");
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
      clearReturnWatchers();
      removeReturnHomeButton();
      STATE.slideActive = false;
      document.body.classList.remove("presentation-active");
      STATE.returnContext = null;
      if (typeof window.renderHubScreen === "function") window.renderHubScreen();
    }
  });
})(window.SR_APP);

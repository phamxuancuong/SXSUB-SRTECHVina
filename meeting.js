/* =========================================================================
   MEETING.JS v2: MODULE ĐỘC LẬP CHO KHU VỰC MEETING
   - Tiêu đề: MEETING WEEK n (tự lấy tuần gần nhất của Sale person trong KPI)
   - Tab 1 (KPI): Chỉ 2 phần Sale (SUB & SUB Total) + Phân tích & Mô phỏng
   - Tab 2 (HIỆN TRẠNG): LOSSTIME | HIỆU SUẤT MODEL | NHÂN LỰC | KẾ HOẠCH | KHÁC
   - Tab 3 (CẢI TIẾN): Quản lý đề xuất/cải tiến (đồng bộ DEXUAT_DB nếu có)
   - Tab phụ (LỊCH SỬ): Xem & nạp lại các phiên họp từ meeting-save.json
   - Trình chiếu (▶): Fullscreen slide deck có điều hướng ← / → / Esc & nút quay lại
   - Đa ngôn ngữ: VI / KO đồng bộ với SR_SUB_UI_LANG
   ========================================================================= */
(function (APP) {
  "use strict";

  const STORAGE_KEY = "SR_SUB_MEETING_SAVE_V2";
  const LANG_KEY = "SR_SUB_UI_LANG";

  const I18N = {
    vi: {
      storageFile: "File lưu trữ",
      tabKpi: "KPI",
      tabStatus: "HIỆN TRẠNG",
      tabImprove: "CẢI TIẾN",
      tabHistory: "Lịch sử",
      saveMeeting: "Lưu Meeting",
      presentTitle: "Trình chiếu Meeting",
      backHub: "Quay lại Hub",
      backMeeting: "← Quay lại Meeting",
      kpiTitle: "KPI — 2 PHẦN SALE (SUB & SUB TOTAL)",
      kpiSubDesc: "Chỉ hiển thị 2 phần Sale person (SUB và SUB Total) để tập trung họp.",
      openFullKpi: "Mở KPI đầy đủ (nếu cần)",
      saleSub: "Sale per son SUB",
      saleTotal: "Sale per son SUB Total",
      actual: "Thực tế",
      target: "Mục tiêu",
      gap: "Chênh lệch",
      simTitle: "PHÂN TÍCH & MÔ PHỎNG KPI CHƯA ĐẠT",
      simSubTotal: "Mô phỏng SUB / TOTAL",
      effDelta: "Cải thiện hiệu suất / UPH",
      hcDelta: "Biến động nhân lực",
      lossRec: "Thu hồi Losstime",
      noteLabel: "Ghi chú kết luận cuộc họp (lưu vào meeting-save.json)",
      notePlaceholder: "Nhập nguyên nhân chính, hành động, người phụ trách...",
      subLosstime: "LOSSTIME",
      subModel: "HIỆU SUẤT MODEL",
      subHr: "NHÂN LỰC",
      subPlan: "HIỆU SUẤT KẾ HOẠCH",
      subOther: "KHÁC",
      improveTitle: "CẢI TIẾN & ĐỀ XUẤT HÀNH ĐỘNG",
      improveAddPlaceholder: "Nhập nội dung cải tiến / hành động...",
      improveAddBtn: "+ Thêm cải tiến",
      historyTitle: "LỊCH SỬ CÁC TUẦN HỌP (meeting-save.json)",
      loadSession: "Nạp phiên này",
      noHistory: "Chưa có phiên họp nào được lưu.",
      savedServer: "Đã lưu vào meeting-save.json",
      savedLocal: "Đã lưu local (offline fallback)",
      exitSlide: "Thoát chiếu",
      prevSlide: "Trước",
      nextSlide: "Tiếp"
    },
    ko: {
      storageFile: "저장 파일",
      tabKpi: "KPI",
      tabStatus: "현황",
      tabImprove: "개선",
      tabHistory: "이력",
      saveMeeting: "회의 저장",
      presentTitle: "회의 프레젠테이션",
      backHub: "허브로 이동",
      backMeeting: "← 회의로 돌아가기",
      kpiTitle: "KPI — SALE 2개 항목 (SUB & SUB TOTAL)",
      kpiSubDesc: "회의 집중을 위해 Sale person 2개 항목(SUB, SUB Total)만 표시합니다.",
      openFullKpi: "전체 KPI 보기",
      saleSub: "Sale per son SUB",
      saleTotal: "Sale per son SUB Total",
      actual: "실적",
      target: "목표",
      gap: "차이",
      simTitle: "미달 KPI 분석 및 시뮬레이션",
      simSubTotal: "시뮬레이션 SUB / TOTAL",
      effDelta: "효율 / UPH 개선",
      hcDelta: "인원 변동",
      lossRec: "로스탐 회수",
      noteLabel: "회의 결론 메모 (meeting-save.json 저장)",
      notePlaceholder: "주요 원인, 실행 항목, 담당자를 입력하세요...",
      subLosstime: "로스탐",
      subModel: "모델 효율",
      subHr: "인력",
      subPlan: "계획 달성률",
      subOther: "기타",
      improveTitle: "개선 및 실행 제안",
      improveAddPlaceholder: "개선/실행 항목을 입력하세요...",
      improveAddBtn: "+ 개선 추가",
      historyTitle: "이전 회의 이력 (meeting-save.json)",
      loadSession: "이 세션 불러오기",
      noHistory: "저장된 회의 이력이 없습니다.",
      savedServer: "meeting-save.json에 저장됨",
      savedLocal: "로컬 저장됨 (오프라인 백업)",
      exitSlide: "종료",
      prevSlide: "이전",
      nextSlide: "다음"
    }
  };

  const SLIDES = [
    { key: "kpi_sale",  labelVi: "Slide 1: KPI Sale (SUB & Total)", labelKo: "슬라이드 1: KPI Sale" },
    { key: "kpi_sim",   labelVi: "Slide 2: Phân tích & Mô phỏng",    labelKo: "슬라이드 2: 분석 및 시뮬레이션" },
    { key: "losstime",  labelVi: "Slide 3: Hiện trạng - LOSSTIME",    labelKo: "슬라이드 3: 현황 - 로스탐" },
    { key: "model",     labelVi: "Slide 4: Hiện trạng - Model",       labelKo: "슬라이드 4: 현황 - 모델 효율" },
    { key: "hr",        labelVi: "Slide 5: Hiện trạng - Nhân lực",    labelKo: "슬라이드 5: 현황 - 인력" },
    { key: "plan",      labelVi: "Slide 6: Hiện trạng - Kế hoạch",    labelKo: "슬라이드 6: 현황 - 계획 달성률" },
    { key: "improve",   labelVi: "Slide 7: Cải tiến",                 labelKo: "슬라이드 7: 개선" },
    { key: "history",   labelVi: "Slide 8: Lịch sử họp",              labelKo: "슬라이드 8: 회의 이력" }
  ];

  const STATE = {
    lang: (localStorage.getItem(LANG_KEY) === "ko" ? "ko" : "vi"),
    mainTab: "kpi",           // "kpi" | "status" | "improve" | "history"
    statusSubTab: "losstime", // "losstime" | "model" | "hr" | "plan" | "other"
    hrSubTab: "tong_quan",
    kpiSubView: "summary",    // "summary" | "detail_sub" | "detail_total"
    slideActive: false,
    slideIndex: 0,
    simEffDelta: 3,
    simHeadcountDelta: 0,
    simLossRecovery: 50,
    meetingNote: "",
    newImproveText: "",
    localImprovements: [],
    selectedHistoryId: "",
    saveStatusMsg: "",
    db: {
      version: 1,
      updatedAt: null,
      latestWeek: "",
      sessions: [],
      simulation: { simEffDelta: 3, simHeadcountDelta: 0, simLossRecovery: 50, note: "" }
    }
  };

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

  function extractWeekNum(raw) {
    if (!raw) return 0;
    const m = String(raw).match(/W\s*0*(\d+)/i);
    if (m) return parseInt(m[1], 10) || 0;
    return 0;
  }

  function getLatestSalePersonWeek() {
    const kpi = (typeof KPI_DB !== "undefined" && KPI_DB) || {};
    const secs = kpi.sections || {};
    const pools = [
      ...(Array.isArray(secs.SUB) ? secs.SUB : []),
      ...(Array.isArray(secs.G_TOTAL) ? secs.G_TOTAL : [])
    ];
    let bestNum = 0;
    for (const it of pools) {
      if (!it) continue;
      for (const c of [it.week, it.label, it.date]) {
        const n = extractWeekNum(c);
        if (n > bestNum) bestNum = n;
      }
    }
    return {
      weekNum: bestNum,
      weekCode: bestNum ? `W${bestNum}` : "",
      title: bestNum ? `MEETING WEEK ${bestNum}` : "MEETING WEEK"
    };
  }

  function normalizeDb(raw) {
    const d = raw && typeof raw === "object" ? raw : {};
    return {
      version: Number(d.version) || 1,
      updatedAt: d.updatedAt || null,
      latestWeek: String(d.latestWeek || ""),
      sessions: Array.isArray(d.sessions) ? d.sessions : [],
      simulation: {
        simEffDelta: Number(d.simulation?.simEffDelta ?? 3) || 0,
        simHeadcountDelta: Number(d.simulation?.simHeadcountDelta ?? 0) || 0,
        simLossRecovery: Number(d.simulation?.simLossRecovery ?? 50) || 0,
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
    STATE.simEffDelta = STATE.db.simulation.simEffDelta;
    STATE.simHeadcountDelta = STATE.db.simulation.simHeadcountDelta;
    STATE.simLossRecovery = STATE.db.simulation.simLossRecovery;
    STATE.meetingNote = STATE.db.simulation.note || "";
    if (!STATE.selectedHistoryId && STATE.db.sessions.length) {
      STATE.selectedHistoryId = STATE.db.sessions[0].id;
    }
  }

  function getSaleSections() {
    const kpi = (typeof KPI_DB !== "undefined" && KPI_DB) || {};
    const secs = kpi.sections || {};
    const targets = kpi.targets || {};
    const subRows = Array.isArray(secs.SUB) ? secs.SUB : [];
    const totalRows = Array.isArray(secs.G_TOTAL) ? secs.G_TOTAL : [];

    const lastSub = subRows.length ? subRows[subRows.length - 1] : null;
    const lastTot = totalRows.length ? totalRows[totalRows.length - 1] : null;

    const subActual = Number(lastSub?.salesPerson ?? lastSub?.value ?? 0) || 0;
    const totActual = Number(lastTot?.salesPerson ?? lastTot?.value ?? 0) || 0;
    const subTarget = Number(targets.sub_week ?? targets.next_week_target ?? 28) || 28;
    const totTarget = Number(targets.total_week ?? targets.next_week_target ?? 30) || 30;

    return { subRows, totalRows, lastSub, lastTot, subActual, totActual, subTarget, totTarget };
  }

  function computeSimulation() {
    const s = getSaleSections();
    const factor =
      (1 + STATE.simEffDelta / 100) *
      (1 + STATE.simLossRecovery * 0.0005) /
      Math.max(0.5, 1 + STATE.simHeadcountDelta / 100);
    return {
      ...s,
      subGap: +(s.subActual - s.subTarget).toFixed(2),
      totGap: +(s.totActual - s.totTarget).toFixed(2),
      simSub: +(s.subActual * factor).toFixed(2),
      simTot: +(s.totActual * factor).toFixed(2)
    };
  }

  async function saveSnapshot() {
    const wk = getLatestSalePersonWeek();
    const sim = computeSimulation();
    const actor = (typeof CURRENT_USER !== "undefined" && CURRENT_USER)
      ? `${CURRENT_USER.fullName || CURRENT_USER.username} (${CURRENT_USER.username})`
      : "Local";

    const session = {
      id: "mtg_" + Date.now(),
      weekNum: wk.weekNum,
      weekCode: wk.weekCode || "W0",
      weekTitle: wk.title,
      savedAt: new Date().toISOString(),
      actor,
      note: STATE.meetingNote || "",
      kpi: {
        subActual: sim.subActual,
        totActual: sim.totActual,
        subTarget: sim.subTarget,
        totTarget: sim.totTarget
      },
      simulation: {
        simEffDelta: STATE.simEffDelta,
        simHeadcountDelta: STATE.simHeadcountDelta,
        simLossRecovery: STATE.simLossRecovery,
        simSub: sim.simSub,
        simTot: sim.simTot
      }
    };

    STATE.db = {
      version: 1,
      updatedAt: new Date().toISOString(),
      latestWeek: session.weekCode,
      sessions: [session, ...STATE.db.sessions].slice(0, 60),
      simulation: {
        simEffDelta: STATE.simEffDelta,
        simHeadcountDelta: STATE.simHeadcountDelta,
        simLossRecovery: STATE.simLossRecovery,
        note: STATE.meetingNote || ""
      }
    };
    STATE.selectedHistoryId = session.id;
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
        const json = await resp.json().catch(() => ({}));
        if (!resp.ok) throw new Error(json.error || "API error");
        STATE.saveStatusMsg = `${t("savedServer")} (${session.weekTitle})`;
      } catch (err) {
        STATE.saveStatusMsg = `${t("savedLocal")}: ${err.message}`;
      }
    } else {
      STATE.saveStatusMsg = t("savedLocal");
    }
    render();
  }

  function applyLang(lang) {
    STATE.lang = lang === "ko" ? "ko" : "vi";
    localStorage.setItem(LANG_KEY, STATE.lang);
    if (typeof window.switchLanguageGlobal === "function") {
      window.switchLanguageGlobal(STATE.lang);
    }
    render();
  }

  function renderHeaderAndTabs() {
    const wk = getLatestSalePersonWeek();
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
        <div style="font-size:12px; opacity:0.92;">
          ${t("storageFile")}: <b>meeting-save.json</b>
          ${STATE.db.updatedAt ? ` · ${new Date(STATE.db.updatedAt).toLocaleString(STATE.lang === "ko" ? "ko-KR" : "vi-VN")}` : ""}
        </div>
      </div>

      <div class="new-page-header" style="flex-wrap:wrap; gap:8px; margin-bottom:14px;">
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn ${STATE.mainTab === "kpi" ? "btn-ok" : "btn-cancel"}" onclick="window.SR_APP.modules.meeting.setMainTab('kpi')">${t("tabKpi")}</button>
          <button type="button" class="btn ${STATE.mainTab === "status" ? "btn-ok" : "btn-cancel"}" onclick="window.SR_APP.modules.meeting.setMainTab('status')">${t("tabStatus")}</button>
          <button type="button" class="btn ${STATE.mainTab === "improve" ? "btn-ok" : "btn-cancel"}" onclick="window.SR_APP.modules.meeting.setMainTab('improve')">${t("tabImprove")}</button>
          <button type="button" class="mini-auth-btn" style="${STATE.mainTab === "history" ? "background:#1e3a8a;color:#fff;border-color:#1e3a8a;" : ""}" onclick="window.SR_APP.modules.meeting.setMainTab('history')">🕒 ${t("tabHistory")} (${STATE.db.sessions.length})</button>
        </div>

        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <button type="button" class="btn btn-save" onclick="window.SR_APP.modules.meeting.saveSnapshot()">💾 ${t("saveMeeting")}</button>
          <button type="button" class="nav-play-btn" title="${t("presentTitle")}" onclick="window.SR_APP.modules.meeting.toggleSlide(true)">▶</button>
          <button type="button" class="mini-auth-btn" style="${STATE.lang === "vi" ? "background:#0f172a;color:#fff;" : ""}" onclick="window.SR_APP.modules.meeting.setLang('vi')">VI</button>
          <button type="button" class="mini-auth-btn" style="${STATE.lang === "ko" ? "background:#0f172a;color:#fff;" : ""}" onclick="window.SR_APP.modules.meeting.setLang('ko')">한국어</button>
          <button type="button" class="btn btn-cancel" onclick="window.SR_APP.modules.meeting.exitToHub()">← ${t("backHub")}</button>
        </div>
      </div>

      ${STATE.saveStatusMsg ? `<div style="margin-bottom:12px; padding:8px 12px; border-radius:8px; background:#eff6ff; color:#1e3a8a; font-size:13px; font-weight:700;">${escHtml(STATE.saveStatusMsg)}</div>` : ""}
    `;
  }

  function renderSaleRowsTable(rows, title) {
    const slice = (rows || []).slice(-12).reverse();
    return `
      <div style="background:#fff; border:1px solid #cbd5e1; border-radius:10px; padding:12px;">
        <div style="font-weight:800; color:#1e3a8a; margin-bottom:8px;">${escHtml(title)}</div>
        <div class="table-wrap">
          <table class="po-detail-table">
            <thead>
              <tr><th>${STATE.lang === "ko" ? "구분" : "Mốc"}</th><th>Sale/person</th><th>Labor</th></tr>
            </thead>
            <tbody>
              ${slice.length ? slice.map(r => `
                <tr>
                  <td class="fw-bold">${escHtml(r.label || r.date || r.week || "-")}</td>
                  <td>${Number(r.salesPerson ?? r.value ?? 0).toFixed(2)}</td>
                  <td>${r.labor ?? "-"}</td>
                </tr>
              `).join("") : `<tr><td colspan="3">-</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderKpiTab(onlySimulation = false) {
    const s = computeSimulation();

    if (STATE.kpiSubView === "detail_sub" || STATE.kpiSubView === "detail_total") {
      const isSub = STATE.kpiSubView === "detail_sub";
      const rows = isSub ? s.subRows : s.totalRows;
      document.getElementById("appMain").innerHTML = `
        <div class="new-page-card">
          ${renderHeaderAndTabs()}
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; flex-wrap:wrap; gap:8px;">
            <div style="font-size:17px; font-weight:900; color:#1e3a8a;">
              ${isSub ? t("saleSub") : t("saleTotal")}
            </div>
            <button type="button" class="btn btn-ok" onclick="window.SR_APP.modules.meeting.setKpiSubView('summary')">
              ${t("backMeeting")}
            </button>
          </div>
          ${renderSaleRowsTable(rows, isSub ? "SUB Sale per son" : "SUB Total Sale per son")}
        </div>
      `;
      return;
    }

    const saleCardsHtml = onlySimulation ? "" : `
      <div style="margin-bottom:14px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
          <div>
            <div style="font-size:16px; font-weight:900; color:#0f172a;">${t("kpiTitle")}</div>
            <div style="font-size:12px; color:#475569;">${t("kpiSubDesc")}</div>
          </div>
          <button type="button" class="mini-auth-btn" onclick="window.SR_APP.modules.meeting.openFullKpiPage()">
            ${t("openFullKpi")}
          </button>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:12px;">
          <div style="background:#f8fafc; border:2px solid #2563eb; border-radius:12px; padding:14px;">
            <div style="font-size:13px; font-weight:800; color:#1e3a8a;">1. ${t("saleSub")}</div>
            <div style="font-size:24px; font-weight:900; color:${s.subGap < 0 ? "#dc2626" : "#15803d"}; margin:6px 0;">
              ${s.subActual} <span style="font-size:13px; color:#475569;">/ ${t("target")} ${s.subTarget}</span>
            </div>
            <div style="font-size:12px; color:#334155; margin-bottom:10px;">
              ${t("gap")}: <b>${s.subGap >= 0 ? "+" : ""}${s.subGap}</b>
            </div>
            <button type="button" class="btn btn-save" onclick="window.SR_APP.modules.meeting.setKpiSubView('detail_sub')">
              ${STATE.lang === "ko" ? "상세 보기" : "Xem chi tiết SUB"}
            </button>
          </div>

          <div style="background:#f8fafc; border:2px solid #0284c7; border-radius:12px; padding:14px;">
            <div style="font-size:13px; font-weight:800; color:#0369a1;">2. ${t("saleTotal")}</div>
            <div style="font-size:24px; font-weight:900; color:${s.totGap < 0 ? "#dc2626" : "#15803d"}; margin:6px 0;">
              ${s.totActual} <span style="font-size:13px; color:#475569;">/ ${t("target")} ${s.totTarget}</span>
            </div>
            <div style="font-size:12px; color:#334155; margin-bottom:10px;">
              ${t("gap")}: <b>${s.totGap >= 0 ? "+" : ""}${s.totGap}</b>
            </div>
            <button type="button" class="btn btn-save" onclick="window.SR_APP.modules.meeting.setKpiSubView('detail_total')">
              ${STATE.lang === "ko" ? "상세 보기" : "Xem chi tiết Total"}
            </button>
          </div>
        </div>
      </div>
    `;

    const simHtml = `
      <div id="meetingSimBox" style="background:#fff; border:1px solid #cbd5e1; border-top:4px solid #0284c7; border-radius:12px; padding:14px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
          <div style="font-size:15px; font-weight:900; color:#1e3a8a;">${t("simTitle")}</div>
          <div style="font-size:13px; font-weight:800; color:#0284c7;">${t("simSubTotal")}: ${s.simSub} / ${s.simTot}</div>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:12px; margin-bottom:12px;">
          <label style="font-size:12px; font-weight:700;">
            ${t("effDelta")}: ${STATE.simEffDelta}%
            <input type="range" min="-10" max="20" step="1" value="${STATE.simEffDelta}" style="width:100%;"
              oninput="window.SR_APP.modules.meeting.updateSim('simEffDelta', this.value)" />
          </label>
          <label style="font-size:12px; font-weight:700;">
            ${t("hcDelta")}: ${STATE.simHeadcountDelta}%
            <input type="range" min="-15" max="15" step="1" value="${STATE.simHeadcountDelta}" style="width:100%;"
              oninput="window.SR_APP.modules.meeting.updateSim('simHeadcountDelta', this.value)" />
          </label>
          <label style="font-size:12px; font-weight:700;">
            ${t("lossRec")}: ${STATE.simLossRecovery}%
            <input type="range" min="0" max="100" step="5" value="${STATE.simLossRecovery}" style="width:100%;"
              oninput="window.SR_APP.modules.meeting.updateSim('simLossRecovery', this.value)" />
          </label>
        </div>

        <label style="display:block; font-size:12px; font-weight:700; margin-bottom:4px;">${t("noteLabel")}</label>
        <input type="text" value="${escHtml(STATE.meetingNote)}" placeholder="${t("notePlaceholder")}"
          oninput="window.SR_APP.modules.meeting.updateNote(this.value)"
          style="width:100%; padding:8px 10px; border:1px solid #cbd5e1; border-radius:8px;" />
      </div>
    `;

    document.getElementById("appMain").innerHTML = `
      <div class="new-page-card">
        ${renderHeaderAndTabs()}
        ${saleCardsHtml}
        ${simHtml}
      </div>
    `;
  }

  function renderStatusTab() {
    const subs = [
      { key: "losstime", label: t("subLosstime") },
      { key: "model",    label: t("subModel") },
      { key: "hr",       label: t("subHr") },
      { key: "plan",     label: t("subPlan") },
      { key: "other",    label: t("subOther") }
    ];

    let body = "";
    if (STATE.statusSubTab === "losstime") {
      const records = (window.SR_LOSSTIME && Array.isArray(window.SR_LOSSTIME.records)) ? window.SR_LOSSTIME.records : [];
      body = `
        <div class="table-wrap">
          <table class="po-detail-table">
            <thead><tr><th>#</th><th>${STATE.lang === "ko" ? "일자" : "Ngày"}</th><th>${STATE.lang === "ko" ? "라인/항목" : "Line / Hạng mục"}</th><th>Minutes</th></tr></thead>
            <tbody>
              ${records.length ? records.slice(0, 40).map((r, i) => `
                <tr><td>${i + 1}</td><td>${escHtml(r.date || "-")}</td><td class="text-left">${escHtml(r.line || r.category || r.note || "-")}</td><td>${r.minutes ?? r.loss ?? "-"}</td></tr>
              `).join("") : `<tr><td colspan="4">${STATE.lang === "ko" ? "로스탐 데이터가 없습니다." : "Chưa có dữ liệu Losstime."}</td></tr>`}
            </tbody>
          </table>
        </div>
      `;
    } else if (STATE.statusSubTab === "model") {
      const hdb = (typeof HIEU_SUAT_DB !== "undefined" && HIEU_SUAT_DB) || { weeks: {} };
      const keys = Object.keys(hdb.weeks || {});
      const wk = hdb.latestWeek || keys[keys.length - 1] || "";
      const items = (wk && Array.isArray(hdb.weeks[wk]?.items)) ? hdb.weeks[wk].items : [];
      body = `
        <div style="font-weight:800; color:#1e3a8a; margin-bottom:8px;">${wk || "-"} (${items.length})</div>
        <div class="table-wrap">
          <table class="po-detail-table">
            <thead><tr><th>#</th><th>Model</th><th>Line</th></tr></thead>
            <tbody>
              ${items.length ? items.slice(0, 40).map((it, i) => `
                <tr><td>${i + 1}</td><td class="text-left fw-bold">${escHtml(it.model || it.name || "-")}</td><td>${escHtml(it.line || "-")}</td></tr>
              `).join("") : `<tr><td colspan="3">-</td></tr>`}
            </tbody>
          </table>
        </div>
      `;
    } else if (STATE.statusSubTab === "hr") {
      const recs = (typeof NHAN_LUC_DB !== "undefined" && Array.isArray(NHAN_LUC_DB?.records)) ? NHAN_LUC_DB.records : [];
      body = `<div style="padding:12px; background:#f8fafc; border-radius:10px; font-weight:700;">${STATE.lang === "ko" ? "등록된 인력 레코드" : "Bản ghi nhân lực hiện có"}: ${recs.length}</div>`;
    } else if (STATE.statusSubTab === "plan") {
      const db = (typeof DB !== "undefined" && DB) || {};
      const list = Array.isArray(db.ontime) ? db.ontime.slice(-10).reverse() : [];
      body = `
        <div class="table-wrap">
          <table class="po-detail-table">
            <thead><tr><th>Date</th><th>Plan</th><th>OK</th><th>Rate</th></tr></thead>
            <tbody>
              ${list.length ? list.map(r => `
                <tr><td>${escHtml(r.date || "-")}</td><td>${Number(r.plan || 0).toLocaleString()}</td><td>${Number(r.ok || 0).toLocaleString()}</td><td>${formatPct(r.rate)}</td></tr>
              `).join("") : `<tr><td colspan="4">-</td></tr>`}
            </tbody>
          </table>
        </div>
      `;
    } else {
      body = `<div class="soon-desc">${STATE.lang === "ko" ? "기타 현황 항목" : "Thông tin bổ sung khác."}</div>`;
    }

    document.getElementById("appMain").innerHTML = `
      <div class="new-page-card">
        ${renderHeaderAndTabs()}
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:12px;">
          ${subs.map(x => `
            <button type="button" class="btn ${STATE.statusSubTab === x.key ? "btn-save" : "btn-cancel"}"
              onclick="window.SR_APP.modules.meeting.setStatusSubTab('${x.key}')">${x.label}</button>
          `).join("")}
        </div>
        ${body}
      </div>
    `;
  }

  function renderImproveTab() {
    const extItems = (typeof DEXUAT_DB !== "undefined" && Array.isArray(DEXUAT_DB?.items)) ? DEXUAT_DB.items : [];
    const allItems = [
      ...STATE.localImprovements.map(x => ({ title: x.title, status: x.status || "Open", source: "Meeting" })),
      ...extItems.map(x => ({ title: x.title || x.name || JSON.stringify(x).slice(0, 80), status: x.status || "DEXUAT", source: "dexuat.json" }))
    ];

    document.getElementById("appMain").innerHTML = `
      <div class="new-page-card">
        ${renderHeaderAndTabs()}
        <div style="font-size:16px; font-weight:900; color:#1e3a8a; margin-bottom:10px;">${t("improveTitle")}</div>
        <div style="display:flex; gap:8px; margin-bottom:12px; flex-wrap:wrap;">
          <input type="text" id="meetingImproveInput" value="${escHtml(STATE.newImproveText)}" placeholder="${t("improveAddPlaceholder")}"
            oninput="window.SR_APP.modules.meeting.setImproveDraft(this.value)"
            style="flex:1; min-width:240px; padding:8px 10px; border:1px solid #cbd5e1; border-radius:8px;" />
          <button type="button" class="btn btn-ok" onclick="window.SR_APP.modules.meeting.addImproveItem()">${t("improveAddBtn")}</button>
        </div>
        <div class="table-wrap">
          <table class="po-detail-table">
            <thead><tr><th>#</th><th>${STATE.lang === "ko" ? "내용" : "Nội dung"}</th><th>${STATE.lang === "ko" ? "출처" : "Nguồn"}</th><th>${STATE.lang === "ko" ? "상태" : "Trạng thái"}</th></tr></thead>
            <tbody>
              ${allItems.length ? allItems.map((it, i) => `
                <tr><td>${i + 1}</td><td class="text-left fw-bold">${escHtml(it.title)}</td><td>${escHtml(it.source)}</td><td>${escHtml(it.status)}</td></tr>
              `).join("") : `<tr><td colspan="4">-</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderHistoryTab() {
    const sessions = STATE.db.sessions || [];
    document.getElementById("appMain").innerHTML = `
      <div class="new-page-card">
        ${renderHeaderAndTabs()}
        <div style="font-size:16px; font-weight:900; color:#1e3a8a; margin-bottom:10px;">${t("historyTitle")}</div>
        <div class="table-wrap">
          <table class="po-detail-table">
            <thead>
              <tr>
                <th>Week</th>
                <th>${STATE.lang === "ko" ? "저장일시" : "Thời gian"}</th>
                <th>SUB / Target</th>
                <th>TOTAL / Target</th>
                <th>Sim SUB</th>
                <th>${STATE.lang === "ko" ? "메모" : "Ghi chú"}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${sessions.length ? sessions.map(s => `
                <tr>
                  <td class="fw-bold">${escHtml(s.weekTitle || s.weekCode || "-")}</td>
                  <td>${s.savedAt ? new Date(s.savedAt).toLocaleString(STATE.lang === "ko" ? "ko-KR" : "vi-VN") : "-"}</td>
                  <td>${s.kpi?.subActual ?? "-"} / ${s.kpi?.subTarget ?? "-"}</td>
                  <td>${s.kpi?.totActual ?? "-"} / ${s.kpi?.totTarget ?? "-"}</td>
                  <td class="fw-bold">${s.simulation?.simSub ?? "-"}</td>
                  <td class="text-left">${escHtml(s.note || "-")}</td>
                  <td><button type="button" class="mini-auth-btn" onclick="window.SR_APP.modules.meeting.loadSession('${s.id}')">${t("loadSession")}</button></td>
                </tr>
              `).join("") : `<tr><td colspan="7">${t("noHistory")}</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function render() {
    if (typeof APP.setDataNavVisible === "function") APP.setDataNavVisible(false);

    if (STATE.slideActive) {
      const s = SLIDES[STATE.slideIndex] || SLIDES[0];
      if (s.key === "kpi_sale")  { STATE.mainTab = "kpi"; STATE.kpiSubView = "summary"; renderKpiTab(false); return; }
      if (s.key === "kpi_sim")   { STATE.mainTab = "kpi"; STATE.kpiSubView = "summary"; renderKpiTab(true); return; }
      if (s.key === "losstime")  { STATE.mainTab = "status"; STATE.statusSubTab = "losstime"; renderStatusTab(); return; }
      if (s.key === "model")     { STATE.mainTab = "status"; STATE.statusSubTab = "model"; renderStatusTab(); return; }
      if (s.key === "hr")        { STATE.mainTab = "status"; STATE.statusSubTab = "hr"; renderStatusTab(); return; }
      if (s.key === "plan")      { STATE.mainTab = "status"; STATE.statusSubTab = "plan"; renderStatusTab(); return; }
      if (s.key === "improve")   { STATE.mainTab = "improve"; renderImproveTab(); return; }
      if (s.key === "history")   { STATE.mainTab = "history"; renderHistoryTab(); return; }
    }

    if (STATE.mainTab === "status") return renderStatusTab();
    if (STATE.mainTab === "improve") return renderImproveTab();
    if (STATE.mainTab === "history") return renderHistoryTab();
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
      STATE.kpiSubView = "summary";
      await loadMeetingSave();
      render();
    },
    setMainTab(tab) {
      STATE.mainTab = tab;
      STATE.kpiSubView = "summary";
      render();
    },
    setStatusSubTab(sub) {
      STATE.statusSubTab = sub;
      render();
    },
    setKpiSubView(view) {
      STATE.kpiSubView = view;
      render();
    },
    openFullKpiPage() {
      STATE.slideActive = false;
      document.body.classList.remove("presentation-active");
      if (typeof window.switchTab === "function") window.switchTab("tab2");
    },
    updateSim(field, val) {
      STATE[field] = Number(val) || 0;
      const box = document.getElementById("meetingSimBox");
      if (box) renderKpiTab(STATE.slideActive && SLIDES[STATE.slideIndex]?.key === "kpi_sim");
    },
    updateNote(val) {
      STATE.meetingNote = String(val || "");
    },
    setImproveDraft(val) {
      STATE.newImproveText = String(val || "");
    },
    addImproveItem() {
      const txt = STATE.newImproveText.trim();
      if (!txt) return;
      STATE.localImprovements.unshift({ title: txt, status: "Open" });
      STATE.newImproveText = "";
      renderImproveTab();
    },
    loadSession(id) {
      const s = STATE.db.sessions.find(x => x.id === id);
      if (!s) return;
      STATE.selectedHistoryId = id;
      STATE.simEffDelta = Number(s.simulation?.simEffDelta ?? 3) || 0;
      STATE.simHeadcountDelta = Number(s.simulation?.simHeadcountDelta ?? 0) || 0;
      STATE.simLossRecovery = Number(s.simulation?.simLossRecovery ?? 50) || 0;
      STATE.meetingNote = String(s.note || "");
      STATE.mainTab = "kpi";
      STATE.kpiSubView = "summary";
      STATE.saveStatusMsg = `Loaded ${s.weekTitle || s.weekCode}`;
      render();
    },
    saveSnapshot,
    setLang: applyLang,
    toggleSlide,
    nextSlide,
    prevSlide,
    exitToHub() {
      STATE.slideActive = false;
      document.body.classList.remove("presentation-active");
      if (typeof window.renderHubScreen === "function") window.renderHubScreen();
    }
  });
})(window.SR_APP);

/* =========================================================================
   MEETING.JS v3: MODULE ĐỘC LẬP CHO KHU VỰC MEETING
   - Tiêu đề: MEETING WEEK n (tự lấy tuần gần nhất của Sale person trong KPI)
   - Tab 1 (KPI): 2 bảng Sale (SUB & SUB Total, 1 số sau dấu phẩy) + click mở chi tiết/biểu đồ + Mô phỏng & Văn bản trình bày
   - Tab 2 (HIỆN TRẠNG): HIỆU SUẤT MODEL | LOSSTIME | HIỆU SUẤT KẾ HOẠCH | NHÂN LỰC | KHÁC
   - Tab 3 (CẢI TIẾN): Tạm giữ khung hoàn thiện sau (kèm danh sách đề xuất nếu có)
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
      tabKpi: "KPI",
      tabStatus: "HIỆN TRẠNG",
      tabImprove: "CẢI TIẾN",
      tabHistory: "Lịch sử",
      saveMeeting: "Lưu Meeting",
      presentTitle: "Trình chiếu Meeting",
      backHub: "Quay lại Hub",
      backMeeting: "← Quay lại Meeting",
      saleSub: "Sale per son SUB",
      saleTotal: "Sale per son SUB Total",
      detailSub: "Chi tiết Sale per son SUB",
      detailTotal: "Chi tiết Sale per son SUB Total",
      openChart: "Biểu đồ đường",
      openFullKpi: "KPI đầy đủ",
      actual: "Thực tế",
      target: "Mục tiêu",
      gap: "Chênh lệch",
      period: "Mốc",
      labor: "Labor",
      simTitle: "PHÂN TÍCH & MÔ PHỎNG DOANH THU",
      simSubTotal: "Mô phỏng SUB / TOTAL",
      effDelta: "Hiệu suất / UPH",
      hcDelta: "Nhân lực",
      lossRec: "Thu hồi Losstime",
      briefTitle: "Văn bản trình bày",
      briefPlaceholder: "Nhập nội dung trình bày, nguyên nhân, hành động...",
      autoBriefBtn: "Tạo văn bản tự động",
      subModel: "HIỆU SUẤT MODEL",
      subLosstime: "LOSSTIME",
      subPlan: "HIỆU SUẤT KẾ HOẠCH",
      subHr: "NHÂN LỰC",
      subOther: "KHÁC",
      hrOverview: "TỔNG QUAN",
      hrDist: "PHÂN BỔ NHÓM NHÂN LỰC",
      hrProd: "NHÂN LỰC SẢN XUẤT",
      improveSoonTitle: "Cải tiến",
      improveSoonDesc: "Sẽ hoàn thiện sau.",
      improveAddPlaceholder: "Nội dung cải tiến...",
      improveAddBtn: "+ Thêm",
      historyTitle: "Lịch sử họp",
      loadSession: "Nạp phiên",
      noHistory: "Chưa có dữ liệu.",
      savedServer: "Đã lưu",
      savedLocal: "Đã lưu local",
      exitSlide: "Thoát chiếu",
      prevSlide: "Trước",
      nextSlide: "Tiếp"
    },
    ko: {
      tabKpi: "KPI",
      tabStatus: "현황",
      tabImprove: "개선",
      tabHistory: "이력",
      saveMeeting: "회의 저장",
      presentTitle: "회의 프레젠테이션",
      backHub: "허브로 이동",
      backMeeting: "← 회의로 돌아가기",
      saleSub: "Sale per son SUB",
      saleTotal: "Sale per son SUB Total",
      detailSub: "Sale per son SUB 상세",
      detailTotal: "Sale per son SUB Total 상세",
      openChart: "추이 그래프",
      openFullKpi: "전체 KPI",
      actual: "실적",
      target: "목표",
      gap: "차이",
      period: "구분",
      labor: "Labor",
      simTitle: "매출 분석 및 시뮬레이션",
      simSubTotal: "시뮬레이션 SUB / TOTAL",
      effDelta: "효율 / UPH",
      hcDelta: "인원",
      lossRec: "로스탐 회수",
      briefTitle: "발표 텍스트",
      briefPlaceholder: "발표 내용, 원인, 조치 사항을 입력하세요...",
      autoBriefBtn: "자동 생성",
      subModel: "모델 효율",
      subLosstime: "로스탐",
      subPlan: "계획 달성률",
      subHr: "인력",
      subOther: "기타",
      hrOverview: "종합",
      hrDist: "인력 그룹 배분",
      hrProd: "생산 인력",
      improveSoonTitle: "개선",
      improveSoonDesc: "추후 완료 예정입니다.",
      improveAddPlaceholder: "개선 항목...",
      improveAddBtn: "+ 추가",
      historyTitle: "회의 이력",
      loadSession: "불러오기",
      noHistory: "저장된 이력이 없습니다.",
      savedServer: "저장 완료",
      savedLocal: "로컬 저장 완료",
      exitSlide: "종료",
      prevSlide: "이전",
      nextSlide: "다음"
    }
  };

  const SLIDES = [
    { key: "kpi_sale",  labelVi: "Slide 1: KPI Sale",                 labelKo: "슬라이드 1: KPI Sale" },
    { key: "kpi_sim",   labelVi: "Slide 2: Mô phỏng & Trình bày",     labelKo: "슬라이드 2: 시뮬레이션 및 발표" },
    { key: "model",     labelVi: "Slide 3: Hiệu suất Model",          labelKo: "슬라이드 3: 모델 효율" },
    { key: "losstime",  labelVi: "Slide 4: Losstime",                 labelKo: "슬라이드 4: 로스탐" },
    { key: "plan",      labelVi: "Slide 5: Hiệu suất Kế hoạch",       labelKo: "슬라이드 5: 계획 달성률" },
    { key: "hr",        labelVi: "Slide 6: Nhân lực",                 labelKo: "슬라이드 6: 인력" },
    { key: "improve",   labelVi: "Slide 7: Cải tiến",                 labelKo: "슬라이드 7: 개선" },
    { key: "history",   labelVi: "Slide 8: Lịch sử",                  labelKo: "슬라이드 8: 이력" }
  ];

  const STATE = {
    lang: (localStorage.getItem(LANG_KEY) === "ko" ? "ko" : "vi"),
    mainTab: "kpi",            // "kpi" | "status" | "improve" | "history"
    statusSubTab: "model",     // "model" | "losstime" | "plan" | "hr" | "other"
    hrSubTab: "tong_quan",     // "tong_quan" | "phan_bo" | "san_xuat"
    kpiSubView: "summary",     // "summary" | "detail_sub" | "detail_total"
    slideActive: false,
    slideIndex: 0,
    simEffDelta: 3,
    simHeadcountDelta: 0,
    simLossRecovery: 50,
    meetingNote: "",
    noteTouched: false,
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

  function fmt1(n) {
    const num = Number(n);
    if (!isFinite(num)) return "0.0";
    return num.toFixed(1);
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
    if (!STATE.noteTouched) {
      STATE.meetingNote = STATE.db.simulation.note || "";
    }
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
      subGap: +(s.subActual - s.subTarget).toFixed(1),
      totGap: +(s.totActual - s.totTarget).toFixed(1),
      simSub: +(s.subActual * factor).toFixed(1),
      simTot: +(s.totActual * factor).toFixed(1)
    };
  }

  function buildAutoBriefText() {
    const wk = getLatestSalePersonWeek();
    const s = computeSimulation();
    if (STATE.lang === "ko") {
      return [
        `${wk.title} 요약:`,
        `- Sale per son SUB: ${fmt1(s.subActual)} / 목표 ${fmt1(s.subTarget)} (차이 ${s.subGap >= 0 ? "+" : ""}${fmt1(s.subGap)}) -> 시뮬레이션 ${fmt1(s.simSub)}`,
        `- Sale per son SUB Total: ${fmt1(s.totActual)} / 목표 ${fmt1(s.totTarget)} (차이 ${s.totGap >= 0 ? "+" : ""}${fmt1(s.totGap)}) -> 시뮬레이션 ${fmt1(s.simTot)}`,
        `- 가정: 효율 ${STATE.simEffDelta >= 0 ? "+" : ""}${STATE.simEffDelta}%, 인원 ${STATE.simHeadcountDelta >= 0 ? "+" : ""}${STATE.simHeadcountDelta}%, 로스탐 회수 ${STATE.simLossRecovery}%`
      ].join("\n");
    }
    return [
      `${wk.title} — Tổng hợp doanh thu:`,
      `- Sale per son SUB: ${fmt1(s.subActual)} / Mục tiêu ${fmt1(s.subTarget)} (Chênh lệch ${s.subGap >= 0 ? "+" : ""}${fmt1(s.subGap)}) → Mô phỏng ${fmt1(s.simSub)}`,
      `- Sale per son SUB Total: ${fmt1(s.totActual)} / Mục tiêu ${fmt1(s.totTarget)} (Chênh lệch ${s.totGap >= 0 ? "+" : ""}${fmt1(s.totGap)}) → Mô phỏng ${fmt1(s.simTot)}`,
      `- Kịch bản: Hiệu suất ${STATE.simEffDelta >= 0 ? "+" : ""}${STATE.simEffDelta}%, Nhân lực ${STATE.simHeadcountDelta >= 0 ? "+" : ""}${STATE.simHeadcountDelta}%, Thu hồi Losstime ${STATE.simLossRecovery}%`
    ].join("\n");
  }

  async function saveSnapshot() {
    const wk = getLatestSalePersonWeek();
    const sim = computeSimulation();
    const noteToSave = STATE.meetingNote || buildAutoBriefText();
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
      note: noteToSave,
      kpi: {
        subActual: +fmt1(sim.subActual),
        totActual: +fmt1(sim.totActual),
        subTarget: +fmt1(sim.subTarget),
        totTarget: +fmt1(sim.totTarget)
      },
      simulation: {
        simEffDelta: STATE.simEffDelta,
        simHeadcountDelta: STATE.simHeadcountDelta,
        simLossRecovery: STATE.simLossRecovery,
        simSub: +fmt1(sim.simSub),
        simTot: +fmt1(sim.simTot)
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
        note: noteToSave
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
        <div style="font-size:12px; opacity:0.9;">
          ${STATE.db.updatedAt ? new Date(STATE.db.updatedAt).toLocaleString(STATE.lang === "ko" ? "ko-KR" : "vi-VN") : ""}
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
    const slice = (rows || []).slice(-20).reverse();
    return `
      <div style="background:#fff; border:1px solid #cbd5e1; border-radius:10px; padding:12px;">
        <div style="font-weight:800; color:#1e3a8a; margin-bottom:8px;">${escHtml(title)}</div>
        <div class="table-wrap">
          <table class="po-detail-table">
            <thead>
              <tr><th>${t("period")}</th><th>Sale/person</th><th>${t("labor")}</th></tr>
            </thead>
            <tbody>
              ${slice.length ? slice.map(r => `
                <tr>
                  <td class="fw-bold">${escHtml(r.label || r.date || r.week || "-")}</td>
                  <td class="fw-bold">${fmt1(r.salesPerson ?? r.value ?? 0)}</td>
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
              ${isSub ? t("detailSub") : t("detailTotal")}
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" class="mini-auth-btn" onclick="window.SR_APP.modules.meeting.openKpiChart('${isSub ? "sub_person" : "sub_total"}')">${t("openChart")}</button>
              <button type="button" class="btn btn-ok" onclick="window.SR_APP.modules.meeting.setKpiSubView('summary')">${t("backMeeting")}</button>
            </div>
          </div>
          ${renderSaleRowsTable(rows, isSub ? t("saleSub") : t("saleTotal"))}
        </div>
      `;
      return;
    }

    const saleTableHtml = onlySimulation ? "" : `
      <div style="margin-bottom:14px;">
        <div style="display:flex; justify-content:flex-end; margin-bottom:8px;">
          <button type="button" class="mini-auth-btn" onclick="window.SR_APP.modules.meeting.openFullKpiPage()">${t("openFullKpi")}</button>
        </div>

        <div class="table-wrap">
          <table class="po-detail-table">
            <thead>
              <tr>
                <th>${t("saleSub")} / ${t("saleTotal")}</th>
                <th>${t("actual")}</th>
                <th>${t("target")}</th>
                <th>${t("gap")}</th>
                <th>${t("simSubTotal")}</th>
              </tr>
            </thead>
            <tbody>
              <tr style="cursor:pointer;" onclick="window.SR_APP.modules.meeting.setKpiSubView('detail_sub')">
                <td class="text-left fw-bold cell-link val-blue">${t("saleSub")}</td>
                <td class="fw-bold ${s.subGap < 0 ? "val-red" : "val-green"}">${fmt1(s.subActual)}</td>
                <td class="fw-bold">${fmt1(s.subTarget)}</td>
                <td class="fw-bold ${s.subGap < 0 ? "val-red" : "val-green"}">${s.subGap >= 0 ? "+" : ""}${fmt1(s.subGap)}</td>
                <td class="fw-bold val-blue">${fmt1(s.simSub)}</td>
              </tr>
              <tr style="cursor:pointer;" onclick="window.SR_APP.modules.meeting.setKpiSubView('detail_total')">
                <td class="text-left fw-bold cell-link val-blue">${t("saleTotal")}</td>
                <td class="fw-bold ${s.totGap < 0 ? "val-red" : "val-green"}">${fmt1(s.totActual)}</td>
                <td class="fw-bold">${fmt1(s.totTarget)}</td>
                <td class="fw-bold ${s.totGap < 0 ? "val-red" : "val-green"}">${s.totGap >= 0 ? "+" : ""}${fmt1(s.totGap)}</td>
                <td class="fw-bold val-blue">${fmt1(s.simTot)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    `;

    const briefVal = STATE.meetingNote || buildAutoBriefText();

    const simHtml = `
      <div id="meetingSimBox" style="background:#fff; border:1px solid #cbd5e1; border-top:4px solid #0284c7; border-radius:12px; padding:14px; text-align:left;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
          <div style="font-size:15px; font-weight:900; color:#1e3a8a;">${t("simTitle")}</div>
          <div style="font-size:14px; font-weight:900; color:#0284c7;">${t("simSubTotal")}: ${fmt1(s.simSub)} / ${fmt1(s.simTot)}</div>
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

        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px; flex-wrap:wrap;">
          <label style="font-size:13px; font-weight:800; color:#0f172a;">${t("briefTitle")}</label>
          <button type="button" class="mini-auth-btn" onclick="window.SR_APP.modules.meeting.fillAutoBrief()">${t("autoBriefBtn")}</button>
        </div>
        <textarea rows="4" placeholder="${t("briefPlaceholder")}"
          oninput="window.SR_APP.modules.meeting.updateNote(this.value)"
          style="width:100%; padding:10px; border:1px solid #cbd5e1; border-radius:8px; font-size:13px; line-height:1.5;">${escHtml(briefVal)}</textarea>
      </div>
    `;

    document.getElementById("appMain").innerHTML = `
      <div class="new-page-card">
        ${renderHeaderAndTabs()}
        ${saleTableHtml}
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

    let body = "";
    if (STATE.statusSubTab === "model") {
      const hdb = (typeof HIEU_SUAT_DB !== "undefined" && HIEU_SUAT_DB) || { weeks: {} };
      const keys = Object.keys(hdb.weeks || {});
      const wk = hdb.latestWeek || keys[keys.length - 1] || "";
      const items = (wk && Array.isArray(hdb.weeks[wk]?.items)) ? hdb.weeks[wk].items : [];
      body = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; flex-wrap:wrap; gap:8px;">
          <div style="font-weight:800; color:#1e3a8a;">${wk || "-"} (${items.length})</div>
          <button type="button" class="mini-auth-btn" onclick="window.SR_APP.modules.meeting.openOpsModule('HIỆU SUẤT MODEL')">${t("subModel")}</button>
        </div>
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
    } else if (STATE.statusSubTab === "losstime") {
      const records = (window.SR_LOSSTIME && Array.isArray(window.SR_LOSSTIME.records)) ? window.SR_LOSSTIME.records : [];
      body = `
        <div style="display:flex; justify-content:flex-end; margin-bottom:8px;">
          <button type="button" class="mini-auth-btn" onclick="window.SR_APP.modules.meeting.openOpsModule('LOSSTIME')">${t("subLosstime")}</button>
        </div>
        <div class="table-wrap">
          <table class="po-detail-table">
            <thead><tr><th>#</th><th>${STATE.lang === "ko" ? "일자" : "Ngày"}</th><th>${STATE.lang === "ko" ? "라인/항목" : "Line / Hạng mục"}</th><th>Minutes</th></tr></thead>
            <tbody>
              ${records.length ? records.slice(0, 40).map((r, i) => `
                <tr><td>${i + 1}</td><td>${escHtml(r.date || "-")}</td><td class="text-left">${escHtml(r.line || r.category || r.note || "-")}</td><td>${r.minutes ?? r.loss ?? "-"}</td></tr>
              `).join("") : `<tr><td colspan="4">-</td></tr>`}
            </tbody>
          </table>
        </div>
      `;
    } else if (STATE.statusSubTab === "plan") {
      if (typeof window.renderTabNhanLucKeHoach === "function") {
        document.getElementById("appMain").innerHTML = `
          <div class="new-page-card">
            ${renderHeaderAndTabs()}
            <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:12px;">
              ${subs.map(x => `
                <button type="button" class="btn ${STATE.statusSubTab === x.key ? "btn-save" : "btn-cancel"}"
                  onclick="window.SR_APP.modules.meeting.setStatusSubTab('${x.key}')">${x.label}</button>
              `).join("")}
            </div>
            <div id="meetingEmbeddedHrPlan"></div>
          </div>
        `;
        const prevMain = document.getElementById("appMain");
        const host = document.getElementById("meetingEmbeddedHrPlan");
        host.id = "appMain";
        window.renderTabNhanLucKeHoach({ subTab: "ke_hoach" });
        host.id = "meetingEmbeddedHrPlan";
        prevMain.id = "appMain";
        return;
      }
      body = `<div class="soon-desc">-</div>`;
    } else if (STATE.statusSubTab === "hr") {
      const hrTabs = [
        { key: "tong_quan", label: t("hrOverview") },
        { key: "phan_bo",   label: t("hrDist") },
        { key: "san_xuat",  label: t("hrProd") }
      ];
      if (typeof window.renderTabNhanLucKeHoach === "function") {
        document.getElementById("appMain").innerHTML = `
          <div class="new-page-card">
            ${renderHeaderAndTabs()}
            <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
              ${subs.map(x => `
                <button type="button" class="btn ${STATE.statusSubTab === x.key ? "btn-save" : "btn-cancel"}"
                  onclick="window.SR_APP.modules.meeting.setStatusSubTab('${x.key}')">${x.label}</button>
              `).join("")}
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:12px;">
              ${hrTabs.map(h => `
                <button type="button" class="mini-auth-btn" style="${STATE.hrSubTab === h.key ? "background:#1e3a8a;color:#fff;" : ""}"
                  onclick="window.SR_APP.modules.meeting.setHrSubTab('${h.key}')">${h.label}</button>
              `).join("")}
            </div>
            <div id="meetingEmbeddedHr"></div>
          </div>
        `;
        const prevMain = document.getElementById("appMain");
        const host = document.getElementById("meetingEmbeddedHr");
        host.id = "appMain";
        window.renderTabNhanLucKeHoach({ subTab: STATE.hrSubTab });
        host.id = "meetingEmbeddedHr";
        prevMain.id = "appMain";
        return;
      }
      body = `<div class="soon-desc">-</div>`;
    } else {
      body = `<div class="soon-desc">${t("subOther")}</div>`;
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
        <div class="soon-title">${t("improveSoonTitle")}</div>
        <div class="soon-desc" style="margin-bottom:16px;">${t("improveSoonDesc")}</div>
        <div style="display:flex; gap:8px; margin-bottom:12px; flex-wrap:wrap; max-width:720px; margin-left:auto; margin-right:auto;">
          <input type="text" value="${escHtml(STATE.newImproveText)}" placeholder="${t("improveAddPlaceholder")}"
            oninput="window.SR_APP.modules.meeting.setImproveDraft(this.value)"
            style="flex:1; min-width:220px; padding:8px 10px; border:1px solid #cbd5e1; border-radius:8px;" />
          <button type="button" class="btn btn-ok" onclick="window.SR_APP.modules.meeting.addImproveItem()">${t("improveAddBtn")}</button>
        </div>
        ${allItems.length ? `
          <div class="table-wrap">
            <table class="po-detail-table">
              <thead><tr><th>#</th><th>${STATE.lang === "ko" ? "내용" : "Nội dung"}</th><th>${STATE.lang === "ko" ? "출처" : "Nguồn"}</th></tr></thead>
              <tbody>
                ${allItems.map((it, i) => `
                  <tr><td>${i + 1}</td><td class="text-left fw-bold">${escHtml(it.title)}</td><td>${escHtml(it.source)}</td></tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        ` : ""}
      </div>
    `;
  }

  function renderHistoryTab() {
    const sessions = STATE.db.sessions || [];
    document.getElementById("appMain").innerHTML = `
      <div class="new-page-card">
        ${renderHeaderAndTabs()}
        <div style="font-size:16px; font-weight:900; color:#1e3a8a; margin-bottom:10px; text-align:left;">${t("historyTitle")}</div>
        <div class="table-wrap">
          <table class="po-detail-table">
            <thead>
              <tr>
                <th>Week</th>
                <th>${STATE.lang === "ko" ? "저장일시" : "Thời gian"}</th>
                <th>SUB / Target</th>
                <th>TOTAL / Target</th>
                <th>Sim SUB</th>
                <th>${STATE.lang === "ko" ? "메모" : "Nội dung"}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${sessions.length ? sessions.map(s => `
                <tr>
                  <td class="fw-bold">${escHtml(s.weekTitle || s.weekCode || "-")}</td>
                  <td>${s.savedAt ? new Date(s.savedAt).toLocaleString(STATE.lang === "ko" ? "ko-KR" : "vi-VN") : "-"}</td>
                  <td>${fmt1(s.kpi?.subActual ?? 0)} / ${fmt1(s.kpi?.subTarget ?? 0)}</td>
                  <td>${fmt1(s.kpi?.totActual ?? 0)} / ${fmt1(s.kpi?.totTarget ?? 0)}</td>
                  <td class="fw-bold">${fmt1(s.simulation?.simSub ?? 0)}</td>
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
      if (s.key === "model")     { STATE.mainTab = "status"; STATE.statusSubTab = "model"; renderStatusTab(); return; }
      if (s.key === "losstime")  { STATE.mainTab = "status"; STATE.statusSubTab = "losstime"; renderStatusTab(); return; }
      if (s.key === "plan")      { STATE.mainTab = "status"; STATE.statusSubTab = "plan"; renderStatusTab(); return; }
      if (s.key === "hr")        { STATE.mainTab = "status"; STATE.statusSubTab = "hr"; renderStatusTab(); return; }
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
      STATE.noteTouched = false;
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
    setHrSubTab(sub) {
      STATE.hrSubTab = sub;
      renderStatusTab();
    },
    setKpiSubView(view) {
      STATE.kpiSubView = view;
      render();
    },
    openKpiChart(kpiType) {
      STATE.slideActive = false;
      document.body.classList.remove("presentation-active");
      if (typeof window.renderKpiLineChart === "function") {
        if (typeof window.setDataNavVisible === "function") window.setDataNavVisible(true);
        window.renderKpiLineChart({
          kpiType,
          kpiLabel: kpiType === "sub_total" ? "Sale Per Son SUB Total" : "Sale Per Son SUB",
          mode: "overview",
          fromDate: "",
          toDate: ""
        });
      }
    },
    openFullKpiPage() {
      STATE.slideActive = false;
      document.body.classList.remove("presentation-active");
      if (typeof window.switchTab === "function") window.switchTab("tab2");
    },
    openOpsModule(moduleName) {
      STATE.slideActive = false;
      document.body.classList.remove("presentation-active");
      if (typeof window.openOpsSystemFromHub === "function") window.openOpsSystemFromHub(moduleName);
    },
    updateSim(field, val) {
      STATE[field] = Number(val) || 0;
      const box = document.getElementById("meetingSimBox");
      if (box) renderKpiTab(STATE.slideActive && SLIDES[STATE.slideIndex]?.key === "kpi_sim");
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
      STATE.noteTouched = true;
      STATE.meetingNote = String(s.note || "");
      STATE.mainTab = "kpi";
      STATE.kpiSubView = "summary";
      STATE.saveStatusMsg = `${s.weekTitle || s.weekCode}`;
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

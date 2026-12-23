/* =========================================================================
   MEETING.JS v4: MODULE ĐỘC LẬP CHO KHU VỰC MEETING
   - Tiêu đề: MEETING WEEK n (tự lấy tuần gần nhất của Sale person trong KPI)
   - Tab 1 (KPI): Bảng 2 mục Sale (Mục tiêu, Đạt tuần này, Tỷ lệ đạt, Mục tiêu tuần sau,
     Tỷ lệ mục tiêu, Sale năm nay) + click mở chi tiết/biểu đồ
     + Mô phỏng theo Sale & Tỷ lệ đạt + Văn bản trình bày khoa học
   - Tab 2 (HIỆN TRẠNG): HIỆU SUẤT MODEL | LOSSTIME | HIỆU SUẤT KẾ HOẠCH | NHÂN LỰC | KHÁC
     (giữ nguyên trong khung Meeting, không bị đẩy sang tab hệ thống)
   - Tab 3 (CẢI TIẾN): Tạm giữ khung hoàn thiện sau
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
      colTargetCur: "Mục tiêu sale",
      colActualCur: "Đạt tuần hiện tại",
      colAchRate: "Tỷ lệ đạt",
      colTargetNext: "Mục tiêu tuần sau",
      colTargetRate: "Tỷ lệ mục tiêu",
      colYearSale: "Sale năm hiện tại",
      period: "Mốc",
      labor: "Labor",
      simTitle: "MÔ PHỎNG DOANH THU & TỶ LỆ ĐẠT",
      simSaleAdj: "Điều chỉnh Sale",
      simNextTargetAdj: "Điều chỉnh mục tiêu tuần sau",
      simResult: "Mô phỏng SUB / TOTAL",
      briefTitle: "Văn bản trình bày",
      autoBriefBtn: "Tạo tự động",
      copyBriefBtn: "Sao chép",
      copiedBrief: "Đã sao chép văn bản trình bày",
      briefPlaceholder: "Nội dung trình bày...",
      subModel: "HIỆU SUẤT MODEL",
      subLosstime: "LOSSTIME",
      subPlan: "HIỆU SUẤT KẾ HOẠCH",
      subHr: "NHÂN LỰC",
      subOther: "KHÁC",
      hrOverview: "TỔNG QUAN",
      hrDist: "PHÂN BỔ NHÓM NHÂN LỰC",
      hrProd: "NHÂN LỰC SẢN XUẤT",
      openNativeTab: "Mở tab gốc",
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
      colTargetCur: "목표 Sale",
      colActualCur: "당주 실적",
      colAchRate: "달성률",
      colTargetNext: "차주 목표",
      colTargetRate: "목표 대비율",
      colYearSale: "연간 누적 Sale",
      period: "구분",
      labor: "Labor",
      simTitle: "매출 및 달성률 시뮬레이션",
      simSaleAdj: "Sale 조정",
      simNextTargetAdj: "차주 목표 조정",
      simResult: "시뮬레이션 SUB / TOTAL",
      briefTitle: "발표 텍스트",
      autoBriefBtn: "자동 생성",
      copyBriefBtn: "복사",
      copiedBrief: "발표 텍스트가 복사되었습니다",
      briefPlaceholder: "발표 내용...",
      subModel: "모델 효율",
      subLosstime: "로스탐",
      subPlan: "계획 달성률",
      subHr: "인력",
      subOther: "기타",
      hrOverview: "종합",
      hrDist: "인력 그룹 배분",
      hrProd: "생산 인력",
      openNativeTab: "원본 탭 열기",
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
    { key: "kpi_sale",  labelVi: "Slide 1: KPI Sale",             labelKo: "슬라이드 1: KPI Sale" },
    { key: "kpi_sim",   labelVi: "Slide 2: Mô phỏng & Trình bày", labelKo: "슬라이드 2: 시뮬레이션 및 발표" },
    { key: "model",     labelVi: "Slide 3: Hiệu suất Model",      labelKo: "슬라이드 3: 모델 효율" },
    { key: "losstime",  labelVi: "Slide 4: Losstime",             labelKo: "슬라이드 4: 로스탐" },
    { key: "plan",      labelVi: "Slide 5: Hiệu suất Kế hoạch",   labelKo: "슬라이드 5: 계획 달성률" },
    { key: "hr",        labelVi: "Slide 6: Nhân lực",             labelKo: "슬라이드 6: 인력" },
    { key: "improve",   labelVi: "Slide 7: Cải tiến",             labelKo: "슬라이드 7: 개선" },
    { key: "history",   labelVi: "Slide 8: Lịch sử",              labelKo: "슬라이드 8: 이력" }
  ];

  const STATE = {
    lang: (localStorage.getItem(LANG_KEY) === "ko" ? "ko" : "vi"),
    mainTab: "kpi",            // "kpi" | "status" | "improve" | "history"
    statusSubTab: "model",     // "model" | "losstime" | "plan" | "hr" | "other"
    hrSubTab: "tong_quan",     // "tong_quan" | "phan_bo" | "san_xuat"
    kpiSubView: "summary",     // "summary" | "detail_sub" | "detail_total"
    slideActive: false,
    slideIndex: 0,
    simSaleDelta: 0,         // % điều chỉnh Sale hiện tại
    simNextTargetDelta: 0,   // % điều chỉnh mục tiêu tuần sau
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
      simulation: { simSaleDelta: 0, simNextTargetDelta: 0, note: "" }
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
        simSaleDelta: Number(d.simulation?.simSaleDelta ?? 0) || 0,
        simNextTargetDelta: Number(d.simulation?.simNextTargetDelta ?? 0) || 0,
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
    STATE.simSaleDelta = STATE.db.simulation.simSaleDelta;
    STATE.simNextTargetDelta = STATE.db.simulation.simNextTargetDelta;
    if (!STATE.noteTouched) {
      STATE.meetingNote = STATE.db.simulation.note || "";
    }
    if (!STATE.selectedHistoryId && STATE.db.sessions.length) {
      STATE.selectedHistoryId = STATE.db.sessions[0].id;
    }
  }

  function computeYearSale(rows, fallbackActual) {
    if (!Array.isArray(rows) || !rows.length) return Number(fallbackActual) || 0;
    const curYear = String(new Date().getFullYear());
    const vals = rows
      .filter(r => {
        const stamp = String(r?.date || r?.label || r?.week || "");
        return !stamp || stamp.includes(curYear) || !/\b20\d\d\b/.test(stamp);
      })
      .map(r => Number(r?.salesPerson ?? r?.value ?? 0) || 0);
    if (!vals.length) return Number(fallbackActual) || 0;
    const sum = vals.reduce((a, b) => a + b, 0);
    return +(sum / vals.length).toFixed(1);
  }

  function getSaleMetrics() {
    const kpi = (typeof KPI_DB !== "undefined" && KPI_DB) || {};
    const secs = kpi.sections || {};
    const targets = kpi.targets || {};

    const subRows = Array.isArray(secs.SUB) ? secs.SUB : [];
    const totalRows = Array.isArray(secs.G_TOTAL) ? secs.G_TOTAL : [];

    const lastSub = subRows.length ? subRows[subRows.length - 1] : null;
    const lastTot = totalRows.length ? totalRows[totalRows.length - 1] : null;

    const subActual = Number(lastSub?.salesPerson ?? lastSub?.value ?? 0) || 0;
    const totActual = Number(lastTot?.salesPerson ?? lastTot?.value ?? 0) || 0;

    const subTarget = Number(targets.sub_week ?? targets.sub_target ?? targets.next_week_target ?? 28) || 28;
    const totTarget = Number(targets.total_week ?? targets.total_target ?? targets.next_week_target ?? 30) || 30;

    const subNextTarget = Number(targets.sub_next_week ?? targets.next_week_sub ?? subTarget) || subTarget;
    const totNextTarget = Number(targets.total_next_week ?? targets.next_week_total ?? totTarget) || totTarget;

    const subAchRate = subTarget > 0 ? (subActual / subTarget) * 100 : 0;
    const totAchRate = totTarget > 0 ? (totActual / totTarget) * 100 : 0;

    const subTargetRate = subTarget > 0 ? (subNextTarget / subTarget) * 100 : 100;
    const totTargetRate = totTarget > 0 ? (totNextTarget / totTarget) * 100 : 100;

    const subYear = Number(kpi.yearSale?.SUB ?? targets.sub_year ?? computeYearSale(subRows, subActual)) || 0;
    const totYear = Number(kpi.yearSale?.G_TOTAL ?? targets.total_year ?? computeYearSale(totalRows, totActual)) || 0;

    const saleFactor = 1 + STATE.simSaleDelta / 100;
    const targetFactor = 1 + STATE.simNextTargetDelta / 100;

    const simSub = +(subActual * saleFactor).toFixed(1);
    const simTot = +(totActual * saleFactor).toFixed(1);

    const simSubNextTarget = +(subNextTarget * targetFactor).toFixed(1);
    const simTotNextTarget = +(totNextTarget * targetFactor).toFixed(1);

    const simSubAchRate = subTarget > 0 ? (simSub / subTarget) * 100 : 0;
    const simTotAchRate = totTarget > 0 ? (simTot / totTarget) * 100 : 0;

    const simSubVsNextRate = simSubNextTarget > 0 ? (simSub / simSubNextTarget) * 100 : 0;
    const simTotVsNextRate = simTotNextTarget > 0 ? (simTot / simTotNextTarget) * 100 : 0;

    return {
      subRows, totalRows,
      subTarget, totTarget,
      subActual, totActual,
      subAchRate, totAchRate,
      subNextTarget, totNextTarget,
      subTargetRate, totTargetRate,
      subYear, totYear,
      simSub, simTot,
      simSubNextTarget, simTotNextTarget,
      simSubAchRate, simTotAchRate,
      simSubVsNextRate, simTotVsNextRate
    };
  }

  function buildAutoBriefText() {
    const wk = getLatestSalePersonWeek();
    const m = getSaleMetrics();
    if (STATE.lang === "ko") {
      return [
        `${wk.title} 경영 요약`,
        `1) SUB: 목표 ${fmt1(m.subTarget)} / 실적 ${fmt1(m.subActual)} (${fmt1(m.subAchRate)}%) | 차주 목표 ${fmt1(m.subNextTarget)} (${fmt1(m.subTargetRate)}%) | 연간 ${fmt1(m.subYear)}`,
        `2) SUB Total: 목표 ${fmt1(m.totTarget)} / 실적 ${fmt1(m.totActual)} (${fmt1(m.totAchRate)}%) | 차주 목표 ${fmt1(m.totNextTarget)} (${fmt1(m.totTargetRate)}%) | 연간 ${fmt1(m.totYear)}`,
        `3) 시뮬레이션 (Sale ${STATE.simSaleDelta >= 0 ? "+" : ""}${STATE.simSaleDelta}%, 차주 목표 ${STATE.simNextTargetDelta >= 0 ? "+" : ""}${STATE.simNextTargetDelta}%): SUB ${fmt1(m.simSub)} (${fmt1(m.simSubAchRate)}%), Total ${fmt1(m.simTot)} (${fmt1(m.simTotAchRate)}%)`
      ].join("\n");
    }
    return [
      `${wk.title} — Báo cáo doanh thu trọng tâm`,
      `• SUB: Mục tiêu ${fmt1(m.subTarget)} | Đạt ${fmt1(m.subActual)} (${fmt1(m.subAchRate)}%) | Mục tiêu tuần sau ${fmt1(m.subNextTarget)} (${fmt1(m.subTargetRate)}%) | Năm nay ${fmt1(m.subYear)}`,
      `• SUB Total: Mục tiêu ${fmt1(m.totTarget)} | Đạt ${fmt1(m.totActual)} (${fmt1(m.totAchRate)}%) | Mục tiêu tuần sau ${fmt1(m.totNextTarget)} (${fmt1(m.totTargetRate)}%) | Năm nay ${fmt1(m.totYear)}`,
      `• Kịch bản mô phỏng (Sale ${STATE.simSaleDelta >= 0 ? "+" : ""}${STATE.simSaleDelta}%, Mục tiêu tuần sau ${STATE.simNextTargetDelta >= 0 ? "+" : ""}${STATE.simNextTargetDelta}%): SUB đạt ${fmt1(m.simSub)} (${fmt1(m.simSubAchRate)}% mục tiêu hiện tại, ${fmt1(m.simSubVsNextRate)}% mục tiêu tuần sau) · Total đạt ${fmt1(m.simTot)} (${fmt1(m.simTotAchRate)}% mục tiêu hiện tại, ${fmt1(m.simTotVsNextRate)}% mục tiêu tuần sau)`
    ].join("\n");
  }

  async function saveSnapshot() {
    const wk = getLatestSalePersonWeek();
    const m = getSaleMetrics();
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
        subActual: +fmt1(m.subActual),
        totActual: +fmt1(m.totActual),
        subTarget: +fmt1(m.subTarget),
        totTarget: +fmt1(m.totTarget),
        subAchRate: +fmt1(m.subAchRate),
        totAchRate: +fmt1(m.totAchRate),
        subNextTarget: +fmt1(m.subNextTarget),
        totNextTarget: +fmt1(m.totNextTarget),
        subYear: +fmt1(m.subYear),
        totYear: +fmt1(m.totYear)
      },
      simulation: {
        simSaleDelta: STATE.simSaleDelta,
        simNextTargetDelta: STATE.simNextTargetDelta,
        simSub: +fmt1(m.simSub),
        simTot: +fmt1(m.simTot)
      }
    };

    STATE.db = {
      version: 1,
      updatedAt: new Date().toISOString(),
      latestWeek: session.weekCode,
      sessions: [session, ...STATE.db.sessions].slice(0, 60),
      simulation: {
        simSaleDelta: STATE.simSaleDelta,
        simNextTargetDelta: STATE.simNextTargetDelta,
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
    const m = getSaleMetrics();

    if (STATE.kpiSubView === "detail_sub" || STATE.kpiSubView === "detail_total") {
      const isSub = STATE.kpiSubView === "detail_sub";
      const rows = isSub ? m.subRows : m.totalRows;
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
                <th>KPI</th>
                <th>${t("colTargetCur")}</th>
                <th>${t("colActualCur")}</th>
                <th>${t("colAchRate")}</th>
                <th>${t("colTargetNext")}</th>
                <th>${t("colTargetRate")}</th>
                <th>${t("colYearSale")}</th>
              </tr>
            </thead>
            <tbody>
              <tr style="cursor:pointer;" onclick="window.SR_APP.modules.meeting.setKpiSubView('detail_sub')">
                <td class="text-left fw-bold cell-link val-blue">${t("saleSub")}</td>
                <td class="fw-bold">${fmt1(m.subTarget)}</td>
                <td class="fw-bold ${m.subAchRate < 100 ? "val-red" : "val-green"}">${fmt1(m.subActual)}</td>
                <td class="fw-bold ${m.subAchRate < 100 ? "val-red" : "val-green"}">${fmt1(m.subAchRate)}%</td>
                <td class="fw-bold">${fmt1(m.subNextTarget)}</td>
                <td class="fw-bold val-blue">${fmt1(m.subTargetRate)}%</td>
                <td class="fw-bold">${fmt1(m.subYear)}</td>
              </tr>
              <tr style="cursor:pointer;" onclick="window.SR_APP.modules.meeting.setKpiSubView('detail_total')">
                <td class="text-left fw-bold cell-link val-blue">${t("saleTotal")}</td>
                <td class="fw-bold">${fmt1(m.totTarget)}</td>
                <td class="fw-bold ${m.totAchRate < 100 ? "val-red" : "val-green"}">${fmt1(m.totActual)}</td>
                <td class="fw-bold ${m.totAchRate < 100 ? "val-red" : "val-green"}">${fmt1(m.totAchRate)}%</td>
                <td class="fw-bold">${fmt1(m.totNextTarget)}</td>
                <td class="fw-bold val-blue">${fmt1(m.totTargetRate)}%</td>
                <td class="fw-bold">${fmt1(m.totYear)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    `;

    const briefVal = STATE.meetingNote || buildAutoBriefText();
    const presets = [-5, 0, 5, 10];

    const simHtml = `
      <div id="meetingSimBox" style="background:#fff; border:1px solid #cbd5e1; border-top:4px solid #0284c7; border-radius:12px; padding:14px; text-align:left;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
          <div style="font-size:15px; font-weight:900; color:#1e3a8a;">${t("simTitle")}</div>
          <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
            ${presets.map(p => `
              <button type="button" class="mini-auth-btn" style="${STATE.simSaleDelta === p ? "background:#0284c7;color:#fff;border-color:#0284c7;" : ""}"
                onclick="window.SR_APP.modules.meeting.setSimPreset(${p})">${p > 0 ? `+${p}%` : `${p}%`}</button>
            `).join("")}
          </div>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:12px; margin-bottom:12px;">
          <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px;">
            <div style="font-size:12px; font-weight:800; color:#0f172a; margin-bottom:4px;">
              ${t("simSaleAdj")}: <span style="color:#0284c7;">${STATE.simSaleDelta >= 0 ? "+" : ""}${STATE.simSaleDelta}%</span>
            </div>
            <input type="range" min="-20" max="30" step="1" value="${STATE.simSaleDelta}" style="width:100%;"
              oninput="window.SR_APP.modules.meeting.updateSim('simSaleDelta', this.value)" />
            <div style="display:flex; justify-content:space-between; font-size:12px; margin-top:6px; font-weight:700;">
              <span>SUB: ${fmt1(m.simSub)} (${fmt1(m.simSubAchRate)}%)</span>
              <span>TOTAL: ${fmt1(m.simTot)} (${fmt1(m.simTotAchRate)}%)</span>
            </div>
          </div>

          <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px;">
            <div style="font-size:12px; font-weight:800; color:#0f172a; margin-bottom:4px;">
              ${t("simNextTargetAdj")}: <span style="color:#1e3a8a;">${STATE.simNextTargetDelta >= 0 ? "+" : ""}${STATE.simNextTargetDelta}%</span>
            </div>
            <input type="range" min="-20" max="30" step="1" value="${STATE.simNextTargetDelta}" style="width:100%;"
              oninput="window.SR_APP.modules.meeting.updateSim('simNextTargetDelta', this.value)" />
            <div style="display:flex; justify-content:space-between; font-size:12px; margin-top:6px; font-weight:700;">
              <span>SUB vs Next: ${fmt1(m.simSubVsNextRate)}%</span>
              <span>TOTAL vs Next: ${fmt1(m.simTotVsNextRate)}%</span>
            </div>
          </div>
        </div>

        <div style="background:linear-gradient(135deg,#f8fafc,#eff6ff); border:1px solid #bfdbfe; border-radius:10px; padding:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px; flex-wrap:wrap;">
            <div style="font-size:13px; font-weight:900; color:#1e3a8a;">${t("briefTitle")}</div>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <button type="button" class="mini-auth-btn" onclick="window.SR_APP.modules.meeting.fillAutoBrief()">${t("autoBriefBtn")}</button>
              <button type="button" class="mini-auth-btn" onclick="window.SR_APP.modules.meeting.copyBrief()">${t("copyBriefBtn")}</button>
            </div>
          </div>
          <textarea rows="4" placeholder="${t("briefPlaceholder")}"
            oninput="window.SR_APP.modules.meeting.updateNote(this.value)"
            style="width:100%; padding:10px; border:1px solid #93c5fd; border-radius:8px; background:#fff; font-size:13px; line-height:1.55;">${escHtml(briefVal)}</textarea>
        </div>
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
          <button type="button" class="mini-auth-btn" onclick="window.SR_APP.modules.meeting.openOpsModule('HIỆU SUẤT MODEL')">${t("openNativeTab")}</button>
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
          <button type="button" class="mini-auth-btn" onclick="window.SR_APP.modules.meeting.openOpsModule('LOSSTIME')">${t("openNativeTab")}</button>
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
      const db = (typeof DB !== "undefined" && DB) || {};
      const list = Array.isArray(db.ontime) ? db.ontime.slice(-20).reverse() : [];
      body = `
        <div style="display:flex; justify-content:flex-end; margin-bottom:8px;">
          <button type="button" class="mini-auth-btn" onclick="window.SR_APP.modules.meeting.openHrPlanTab('ke_hoach')">${t("openNativeTab")}</button>
        </div>
        <div class="table-wrap">
          <table class="po-detail-table">
            <thead><tr><th>Date</th><th>Plan</th><th>OK</th><th>Rate</th></tr></thead>
            <tbody>
              ${list.length ? list.map(r => `
                <tr>
                  <td class="fw-bold">${escHtml(r.date || "-")}</td>
                  <td>${Number(r.plan || 0).toLocaleString()}</td>
                  <td>${Number(r.ok || 0).toLocaleString()}</td>
                  <td class="fw-bold">${typeof formatPct === "function" ? formatPct(r.rate) : fmt1(r.rate) + "%"}</td>
                </tr>
              `).join("") : `<tr><td colspan="4">-</td></tr>`}
            </tbody>
          </table>
        </div>
      `;
    } else if (STATE.statusSubTab === "hr") {
      const hrTabs = [
        { key: "tong_quan", label: t("hrOverview") },
        { key: "phan_bo",   label: t("hrDist") },
        { key: "san_xuat",  label: t("hrProd") }
      ];
      const hrDb = (typeof NHAN_LUC_DB !== "undefined" && NHAN_LUC_DB) || {};
      const records = Array.isArray(hrDb.records) ? hrDb.records : [];
      const groups = Array.isArray(hrDb.groups) ? hrDb.groups : [];

      let hrTable = "";
      if (STATE.hrSubTab === "phan_bo" && groups.length) {
        hrTable = `
          <div class="table-wrap">
            <table class="po-detail-table">
              <thead><tr><th>#</th><th>Nhóm</th><th>Số lượng</th></tr></thead>
              <tbody>
                ${groups.map((g, i) => `<tr><td>${i + 1}</td><td class="text-left fw-bold">${escHtml(g.name || g.group || "-")}</td><td>${g.count ?? g.total ?? "-"}</td></tr>`).join("")}
              </tbody>
            </table>
          </div>
        `;
      } else {
        hrTable = `
          <div class="table-wrap">
            <table class="po-detail-table">
              <thead><tr><th>#</th><th>${STATE.lang === "ko" ? "구분" : "Hạng mục"}</th><th>${STATE.lang === "ko" ? "값" : "Giá trị"}</th></tr></thead>
              <tbody>
                ${records.length ? records.slice(0, 40).map((r, i) => `
                  <tr><td>${i + 1}</td><td class="text-left fw-bold">${escHtml(r.name || r.line || r.date || "-")}</td><td>${r.value ?? r.count ?? r.total ?? "-"}</td></tr>
                `).join("") : `<tr><td colspan="3">${STATE.lang === "ko" ? "데이터 없음" : "Chưa có dữ liệu"} (${STATE.hrSubTab})</td></tr>`}
              </tbody>
            </table>
          </div>
        `;
      }

      body = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px; flex-wrap:wrap;">
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            ${hrTabs.map(h => `
              <button type="button" class="mini-auth-btn" style="${STATE.hrSubTab === h.key ? "background:#1e3a8a;color:#fff;" : ""}"
                onclick="window.SR_APP.modules.meeting.setHrSubTab('${h.key}')">${h.label}</button>
            `).join("")}
          </div>
          <button type="button" class="mini-auth-btn" onclick="window.SR_APP.modules.meeting.openHrPlanTab(STATE.hrSubTab)">${t("openNativeTab")}</button>
        </div>
        ${hrTable}
      `;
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
    openHrPlanTab(subTab) {
      STATE.slideActive = false;
      document.body.classList.remove("presentation-active");
      if (typeof window.renderTabNhanLucKeHoach === "function") {
        if (typeof window.setDataNavVisible === "function") window.setDataNavVisible(true);
        window.renderTabNhanLucKeHoach({ subTab: subTab || "tong_quan" });
      }
    },
    updateSim(field, val) {
      STATE[field] = Number(val) || 0;
      const box = document.getElementById("meetingSimBox");
      if (box) renderKpiTab(STATE.slideActive && SLIDES[STATE.slideIndex]?.key === "kpi_sim");
    },
    setSimPreset(val) {
      STATE.simSaleDelta = Number(val) || 0;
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
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).catch(() => {});
      }
      STATE.saveStatusMsg = t("copiedBrief");
      render();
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
      STATE.simSaleDelta = Number(s.simulation?.simSaleDelta ?? 0) || 0;
      STATE.simNextTargetDelta = Number(s.simulation?.simNextTargetDelta ?? 0) || 0;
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

/* =========================================================================
   MEETING.JS: MODULE ĐỘC LẬP CHO KHU VỰC MEETING
   - Tiêu đề trên cùng: MEETING WEEK n (n lấy từ tuần gần nhất của Sale person trong KPI)
   - 3 tab chính: KPI | HIỆN TRẠNG | CẢI TIẾN + tab nhỏ LỊCH SỬ (xem lại các tuần họp trước)
   - Lưu / đọc dữ liệu họp qua meeting-save.json (API /api/meeting + localStorage fallback)
   - Nút trình chiếu ▶ (PowerPoint mode) + chuyển ngôn ngữ VI / KO
   ========================================================================= */
(function (APP) {
  "use strict";

  const STORAGE_KEY = "SR_SUB_MEETING_SAVE_V1";

  const STATE = {
    mainTab: "kpi",          // "kpi" | "status" | "improve" | "history"
    statusSubTab: "losstime", // "losstime" | "model" | "hr" | "plan" | "other"
    hrSubTab: "tong_quan",    // "tong_quan" | "phan_bo" | "nhan_luc_sx"
    slideActive: false,
    slideIndex: 0,
    simEffDelta: 3,
    simHeadcountDelta: 0,
    simLossRecovery: 50,
    meetingNote: "",
    selectedHistoryId: "",
    saveStatusMsg: "",
    db: {
      version: 1,
      updatedAt: null,
      latestWeek: "",
      sessions: [],
      simulation: {
        simEffDelta: 3,
        simHeadcountDelta: 0,
        simLossRecovery: 50,
        note: ""
      }
    }
  };

  const SLIDES = [
    { key: "kpi_table", label: "Slide 1: KPI SẢN XUẤT" },
    { key: "kpi_sim",   label: "Slide 2: Phân tích & Mô phỏng KPI" },
    { key: "losstime",  label: "Slide 3: Hiện trạng - LOSSTIME" },
    { key: "model",     label: "Slide 4: Hiện trạng - HIỆU SUẤT MODEL" },
    { key: "hr",        label: "Slide 5: Hiện trạng - NHÂN LỰC" },
    { key: "plan",      label: "Slide 6: Hiện trạng - HIỆU SUẤT KẾ HOẠCH" },
    { key: "history",   label: "Slide 7: LỊCH SỬ HỌP" },
    { key: "improve",   label: "Slide 8: CẢI TIẾN" }
  ];

  function getLang() {
    return localStorage.getItem("SR_SUB_UI_LANG") === "ko" ? "ko" : "vi";
  }

  function setMeetingLang(lang) {
    if (typeof window.switchLanguageGlobal === "function") {
      window.switchLanguageGlobal(lang);
    } else {
      localStorage.setItem("SR_SUB_UI_LANG", lang);
    }
    render();
  }

  function extractWeekNum(raw) {
    if (!raw) return 0;
    const m = String(raw).match(/W\s*0*(\d+)/i);
    if (m) return parseInt(m[1], 10) || 0;
    const d = new Date(raw);
    if (!isNaN(d.getTime())) {
      const firstJan = new Date(d.getFullYear(), 0, 1);
      const days = Math.floor((d - firstJan) / 86400000);
      return Math.ceil((days + firstJan.getDay() + 1) / 7);
    }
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
    let bestLabel = "";

    for (const item of pools) {
      if (!item) continue;
      const candidates = [item.week, item.label, item.date];
      for (const c of candidates) {
        const num = extractWeekNum(c);
        if (num > bestNum) {
          bestNum = num;
          bestLabel = `W${num}`;
        }
      }
    }

    if (!bestNum && kpi.targets && kpi.targets.weekly_targets) {
      const keys = Object.keys(kpi.targets.weekly_targets.SUB || {});
      for (const k of keys) {
        const num = extractWeekNum(k);
        if (num > bestNum) {
          bestNum = num;
          bestLabel = `W${num}`;
        }
      }
    }

    return {
      weekNum: bestNum || 0,
      weekCode: bestNum ? `W${bestNum}` : "",
      title: bestNum ? `MEETING WEEK ${bestNum}` : "MEETING WEEK"
    };
  }

  function normalizeMeetingDb(raw) {
    const base = {
      version: 1,
      updatedAt: null,
      latestWeek: "",
      sessions: [],
      simulation: {
        simEffDelta: 3,
        simHeadcountDelta: 0,
        simLossRecovery: 50,
        note: ""
      }
    };
    if (!raw || typeof raw !== "object") return base;
    return {
      version: Number(raw.version) || 1,
      updatedAt: raw.updatedAt || null,
      latestWeek: String(raw.latestWeek || ""),
      sessions: Array.isArray(raw.sessions) ? raw.sessions : [],
      simulation: {
        simEffDelta: Number(raw.simulation?.simEffDelta ?? 3) || 0,
        simHeadcountDelta: Number(raw.simulation?.simHeadcountDelta ?? 0) || 0,
        simLossRecovery: Number(raw.simulation?.simLossRecovery ?? 50) || 0,
        note: String(raw.simulation?.note || "")
      }
    };
  }

  async function loadMeetingSave() {
    let localData = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) localData = JSON.parse(raw);
    } catch (_) {}

    if (typeof isServerMode !== "undefined" && isServerMode) {
      try {
        const headers = typeof getAuthHeaders === "function" ? getAuthHeaders() : {};
        const resp = await fetch("/api/meeting", { headers });
        if (resp.ok) {
          const payload = await resp.json();
          const serverData = payload && (payload.data || payload.meeting);
          if (serverData) {
            STATE.db = normalizeMeetingDb(serverData);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(STATE.db));
            syncStateFromDb();
            return;
          }
        }
      } catch (_) {}
    }

    STATE.db = normalizeMeetingDb(localData);
    syncStateFromDb();
  }

  function syncStateFromDb() {
    STATE.simEffDelta = STATE.db.simulation.simEffDelta;
    STATE.simHeadcountDelta = STATE.db.simulation.simHeadcountDelta;
    STATE.simLossRecovery = STATE.db.simulation.simLossRecovery;
    STATE.meetingNote = STATE.db.simulation.note || "";
    if (!STATE.selectedHistoryId && STATE.db.sessions.length > 0) {
      STATE.selectedHistoryId = STATE.db.sessions[0].id;
    }
  }

  function getLatestKpiSummary() {
    const kpi = (typeof KPI_DB !== "undefined" && KPI_DB) || {};
    const secs = kpi.sections || {};
    const targets = kpi.targets || {};
    const subArr = Array.isArray(secs.SUB) ? secs.SUB : [];
    const totArr = Array.isArray(secs.G_TOTAL) ? secs.G_TOTAL : [];

    const lastSub = subArr.length ? subArr[subArr.length - 1] : null;
    const lastTot = totArr.length ? totArr[totArr.length - 1] : null;

    const subActual = Number(lastSub?.salesPerson ?? lastSub?.value ?? 0) || 0;
    const totActual = Number(lastTot?.salesPerson ?? lastTot?.value ?? 0) || 0;
    const subTarget = Number(targets.sub_week ?? targets.next_week_target ?? 28) || 28;
    const totTarget = Number(targets.total_week ?? targets.next_week_target ?? 30) || 30;
    const headcount = Number(
      lastSub?.labor ?? lastTot?.labor ??
      (typeof NHAN_LUC_DB !== "undefined" && NHAN_LUC_DB?.records?.length) ?? 0
    ) || 0;

    return {
      subLabel: lastSub?.label || lastSub?.date || "-",
      totLabel: lastTot?.label || lastTot?.date || "-",
      subActual,
      totActual,
      subTarget,
      totTarget,
      headcount
    };
  }

  function computeSimulation() {
    const s = getLatestKpiSummary();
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

  async function saveMeetingSnapshot() {
    const wk = getLatestSalePersonWeek();
    const sim = computeSimulation();
    const actor = (typeof CURRENT_USER !== "undefined" && CURRENT_USER)
      ? `${CURRENT_USER.fullName || CURRENT_USER.username} (${CURRENT_USER.username})`
      : "Local";

    const sessionRecord = {
      id: "mtg_" + Date.now(),
      weekNum: wk.weekNum,
      weekCode: wk.weekCode || "W0",
      weekTitle: wk.title,
      savedAt: new Date().toISOString(),
      actor,
      note: STATE.meetingNote || "",
      kpi: {
        subLabel: sim.subLabel,
        totLabel: sim.totLabel,
        subActual: sim.subActual,
        totActual: sim.totActual,
        subTarget: sim.subTarget,
        totTarget: sim.totTarget,
        headcount: sim.headcount
      },
      simulation: {
        simEffDelta: STATE.simEffDelta,
        simHeadcountDelta: STATE.simHeadcountDelta,
        simLossRecovery: STATE.simLossRecovery,
        simSub: sim.simSub,
        simTot: sim.simTot
      }
    };

    const nextSessions = [
      sessionRecord,
      ...STATE.db.sessions.filter(x => x.weekCode !== sessionRecord.weekCode || x.savedAt.slice(0, 10) !== sessionRecord.savedAt.slice(0, 10))
    ];

    STATE.db = {
      version: 1,
      updatedAt: new Date().toISOString(),
      latestWeek: sessionRecord.weekCode,
      sessions: nextSessions,
      simulation: {
        simEffDelta: STATE.simEffDelta,
        simHeadcountDelta: STATE.simHeadcountDelta,
        simLossRecovery: STATE.simLossRecovery,
        note: STATE.meetingNote || ""
      }
    };
    STATE.selectedHistoryId = sessionRecord.id;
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
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) throw new Error(data.error || "Lưu /api/meeting thất bại");
        STATE.saveStatusMsg = `Đã lưu ${sessionRecord.weekTitle} vào meeting-save.json`;
      } catch (err) {
        STATE.saveStatusMsg = `Đã lưu local. Server báo: ${err.message}`;
      }
    } else {
      STATE.saveStatusMsg = `Đã lưu local ${sessionRecord.weekTitle} (chế độ offline)`;
    }

    render();
  }

  function renderHeaderBanner() {
    const wk = getLatestSalePersonWeek();
    const lang = getLang();
    const t = (vi, ko) => (lang === "ko" ? ko : vi);

    return `
      <div style="background:linear-gradient(90deg,#0f172a,#1e3a8a); color:#fff; padding:10px 16px; border-radius:10px; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <div style="font-size:18px; font-weight:900; letter-spacing:0.5px;">
          ${wk.title}
        </div>
        <div style="font-size:12px; opacity:0.9;">
          ${t("File lưu trữ", "저장 파일")}: <b>meeting-save.json</b>
          ${STATE.db.updatedAt ? ` | ${new Date(STATE.db.updatedAt).toLocaleString("vi-VN")}` : ""}
        </div>
      </div>
    `;
  }

  function renderTopBar() {
    const lang = getLang();
    const t = (vi, ko) => (lang === "ko" ? ko : vi);

    return `
      ${renderHeaderBanner()}
      <div class="new-page-header" style="flex-wrap:wrap; gap:10px; margin-bottom:14px;">
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn ${STATE.mainTab === "kpi" ? "btn-ok" : "btn-cancel"}" onclick="window.SR_APP.modules.meeting.setMainTab('kpi')">
            ${t("KPI", "KPI")}
          </button>
          <button type="button" class="btn ${STATE.mainTab === "status" ? "btn-ok" : "btn-cancel"}" onclick="window.SR_APP.modules.meeting.setMainTab('status')">
            ${t("HIỆN TRẠNG", "현황")}
          </button>
          <button type="button" class="btn ${STATE.mainTab === "improve" ? "btn-ok" : "btn-cancel"}" onclick="window.SR_APP.modules.meeting.setMainTab('improve')">
            ${t("CẢI TIẾN", "개선")}
          </button>
          <button type="button" class="mini-auth-btn" style="${STATE.mainTab === "history" ? "background:#1e3a8a; color:#fff; border-color:#1e3a8a;" : ""}" onclick="window.SR_APP.modules.meeting.setMainTab('history')">
            🕒 ${t("Lịch sử", "이력")} (${STATE.db.sessions.length})
          </button>
        </div>

        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn btn-save" onclick="window.SR_APP.modules.meeting.saveSnapshot()">
            💾 ${t("Lưu Meeting", "회의 저장")}
          </button>
          <button type="button" class="nav-play-btn" title="${t("Trình chiếu Meeting", "회의 프레젠테이션")}" onclick="window.SR_APP.modules.meeting.toggleSlide(true)">▶</button>
          <button type="button" class="mini-auth-btn" onclick="window.SR_APP.modules.meeting.setLang('vi')">VI</button>
          <button type="button" class="mini-auth-btn" onclick="window.SR_APP.modules.meeting.setLang('ko')">한국어 (KO)</button>
          <button type="button" class="btn btn-cancel" onclick="window.SR_APP.modules.meeting.exitToHub()">← ${t("Quay lại", "뒤로 가기")}</button>
        </div>
      </div>
      ${STATE.saveStatusMsg ? `<div style="margin-bottom:10px; padding:8px 12px; border-radius:8px; background:#eff6ff; color:#1e3a8a; font-size:13px; font-weight:700;">${STATE.saveStatusMsg}</div>` : ""}
    `;
  }

  function renderSlideBar() {
    if (!STATE.slideActive) return "";
    const cur = SLIDES[STATE.slideIndex] || SLIDES[0];
    return `
      <div class="slide-toolbar" style="margin-bottom:12px;">
        <div class="slide-nav-group">
          <button type="button" class="slide-btn" onclick="window.SR_APP.modules.meeting.prevSlide()">◀ (←)</button>
          <span class="slide-indicator">${cur.label} (${STATE.slideIndex + 1}/${SLIDES.length})</span>
          <button type="button" class="slide-btn" onclick="window.SR_APP.modules.meeting.nextSlide()">(→) ▶</button>
        </div>
        <div class="slide-nav-group">
          <button type="button" class="slide-btn" style="background:#dc2626; border-color:#ef4444;" onclick="window.SR_APP.modules.meeting.toggleSlide(false)">✕ Esc</button>
        </div>
      </div>
    `;
  }

  function renderKpiAnalysisAndSimulation() {
    const sim = computeSimulation();
    const subPct = sim.subTarget > 0 ? Math.min(130, Math.round((sim.subActual / sim.subTarget) * 100)) : 0;
    const totPct = sim.totTarget > 0 ? Math.min(130, Math.round((sim.totActual / sim.totTarget) * 100)) : 0;

    const causes = [
      sim.subGap < 0
        ? `Sale per son SUB (${sim.subActual}) đang thấp hơn mục tiêu (${sim.subTarget}) ${Math.abs(sim.subGap)}$/người.`
        : "Sale per son SUB đang đạt/vượt mục tiêu.",
      sim.totGap < 0
        ? `Sale per son SUB Total (${sim.totActual}) hụt ${Math.abs(sim.totGap)}$/người so với chuẩn (${sim.totTarget}).`
        : "Sale per son SUB Total đang đạt/vượt mục tiêu.",
      "Đòn bẩy ưu tiên: giảm Loss time chuyển model, cân bằng OP/UPH và kiểm soát tỷ lệ nhân lực gián tiếp."
    ];

    return `
      <div class="new-page-card" style="margin-top:16px; border-top:4px solid #0284c7;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
          <div style="font-size:16px; font-weight:900; color:#1e3a8a;">
            PHÂN TÍCH &amp; MÔ PHỎNG DOANH THU / KPI CHƯA ĐẠT YÊU CẦU
          </div>
          <div style="font-size:12px; color:#475569;">
            Mốc gần nhất: SUB (${sim.subLabel}) | TOTAL (${sim.totLabel}) | Nhân lực: ${sim.headcount || "-"}
          </div>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:10px; margin-bottom:14px;">
          <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:10px; padding:12px;">
            <div style="font-size:12px; color:#475569; font-weight:700;">SUB hiện tại / Mục tiêu</div>
            <div style="font-size:20px; font-weight:900; color:${sim.subGap < 0 ? "#dc2626" : "#15803d"};">
              ${sim.subActual} / ${sim.subTarget} (${sim.subGap >= 0 ? "+" : ""}${sim.subGap})
            </div>
            <div style="height:8px; background:#e2e8f0; border-radius:999px; margin-top:8px; overflow:hidden;">
              <div style="width:${subPct}%; height:100%; background:${sim.subGap < 0 ? "#ef4444" : "#16a34a"};"></div>
            </div>
          </div>

          <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:10px; padding:12px;">
            <div style="font-size:12px; color:#475569; font-weight:700;">SUB Total hiện tại / Mục tiêu</div>
            <div style="font-size:20px; font-weight:900; color:${sim.totGap < 0 ? "#dc2626" : "#15803d"};">
              ${sim.totActual} / ${sim.totTarget} (${sim.totGap >= 0 ? "+" : ""}${sim.totGap})
            </div>
            <div style="height:8px; background:#e2e8f0; border-radius:999px; margin-top:8px; overflow:hidden;">
              <div style="width:${totPct}%; height:100%; background:${sim.totGap < 0 ? "#f59e0b" : "#16a34a"};"></div>
            </div>
          </div>

          <div style="background:#eff6ff; border:1px solid #93c5fd; border-radius:10px; padding:12px;">
            <div style="font-size:12px; color:#1e3a8a; font-weight:700;">Mô phỏng SUB / TOTAL</div>
            <div style="font-size:20px; font-weight:900; color:#0284c7;">
              ${sim.simSub} / ${sim.simTot}
            </div>
            <div style="font-size:12px; color:#334155; margin-top:6px;">
              Chênh lệch chuẩn SUB: <b>${(sim.simSub - sim.subTarget >= 0 ? "+" : "") + (sim.simSub - sim.subTarget).toFixed(2)}</b>
            </div>
          </div>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:12px; background:#f1f5f9; padding:12px; border-radius:10px; margin-bottom:12px;">
          <label style="font-size:12px; font-weight:700; color:#1e293b;">
            Cải thiện hiệu suất / UPH: ${STATE.simEffDelta}%
            <input type="range" min="-10" max="20" step="1" value="${STATE.simEffDelta}"
              oninput="window.SR_APP.modules.meeting.updateSim('simEffDelta', this.value)" style="width:100%;" />
          </label>
          <label style="font-size:12px; font-weight:700; color:#1e293b;">
            Biến động nhân lực: ${STATE.simHeadcountDelta}%
            <input type="range" min="-15" max="15" step="1" value="${STATE.simHeadcountDelta}"
              oninput="window.SR_APP.modules.meeting.updateSim('simHeadcountDelta', this.value)" style="width:100%;" />
          </label>
          <label style="font-size:12px; font-weight:700; color:#1e293b;">
            Thu hồi Losstime: ${STATE.simLossRecovery}%
            <input type="range" min="0" max="100" step="5" value="${STATE.simLossRecovery}"
              oninput="window.SR_APP.modules.meeting.updateSim('simLossRecovery', this.value)" style="width:100%;" />
          </label>
        </div>

        <div style="margin-bottom:12px;">
          <label style="display:block; font-size:12px; font-weight:700; color:#1e293b; margin-bottom:4px;">
            Ghi chú cuộc họp (lưu vào meeting-save.json):
          </label>
          <input type="text" value="${(STATE.meetingNote || "").replace(/"/g, "&quot;")}"
            placeholder="Nhập kết luận / hành động tuần họp..."
            oninput="window.SR_APP.modules.meeting.updateNote(this.value)"
            style="width:100%; padding:8px 10px; border:1px solid #cbd5e1; border-radius:8px; font-size:13px;" />
        </div>

        <div class="table-wrap">
          <table class="po-detail-table">
            <thead>
              <tr>
                <th style="width:160px;">Nhóm đánh giá</th>
                <th>Nhận định &amp; Hành động đề xuất</th>
              </tr>
            </thead>
            <tbody>
              ${causes.map((c, idx) => `
                <tr>
                  <td class="fw-bold">Điểm ${idx + 1}</td>
                  <td class="text-left">${c}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderIntoHost(host, renderCallback) {
    if (!host || typeof renderCallback !== "function") return;
    const origMain = document.getElementById("appMain");
    const mirror = document.createElement("div");
    mirror.id = "appMain";
    origMain.parentNode.insertBefore(mirror, origMain.nextSibling);
    try {
      renderCallback();
      host.innerHTML = mirror.innerHTML;
    } finally {
      mirror.remove();
    }
  }

  function renderKpiTab() {
    const main = document.getElementById("appMain");
    main.innerHTML = `
      <div class="new-page-card">
        ${renderSlideBar()}
        ${renderTopBar()}
        <div class="new-page-heading" style="text-align:center; margin-bottom:10px;">KPI SẢN XUẤT</div>
        <div id="meetingKpiNativeHost"></div>
        <div id="meetingKpiSimHost">${renderKpiAnalysisAndSimulation()}</div>
      </div>
    `;
    renderIntoHost(document.getElementById("meetingKpiNativeHost"), window.renderTab2KPI);
  }

  function renderStatusTab() {
    const subTabs = [
      { key: "losstime", label: "LOSSTIME" },
      { key: "model",    label: "HIỆU SUẤT MODEL" },
      { key: "hr",       label: "NHÂN LỰC" },
      { key: "plan",     label: "HIỆU SUẤT KẾ HOẠCH" },
      { key: "other",    label: "KHÁC" }
    ];

    const main = document.getElementById("appMain");
    main.innerHTML = `
      <div class="new-page-card">
        ${renderSlideBar()}
        ${renderTopBar()}
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:14px;">
          ${subTabs.map(t => `
            <button type="button" class="btn ${STATE.statusSubTab === t.key ? "btn-save" : "btn-cancel"}"
              onclick="window.SR_APP.modules.meeting.setStatusSubTab('${t.key}')">${t.label}</button>
          `).join("")}
        </div>
        <div id="meetingStatusHost"></div>
      </div>
    `;

    const host = document.getElementById("meetingStatusHost");
    if (!host) return;

    if (STATE.statusSubTab === "losstime") {
      if (window.SR_LOSSTIME && typeof window.SR_LOSSTIME.render === "function") {
        renderIntoHost(host, () => window.SR_LOSSTIME.render("LOSSTIME"));
      } else {
        host.innerHTML = `<div class="soon-desc">Chưa tìm thấy module LOSSTIME.</div>`;
      }
      return;
    }

    if (STATE.statusSubTab === "model") {
      const db = (typeof HIEU_SUAT_DB !== "undefined" && HIEU_SUAT_DB) || { weeks: {} };
      const weeks = db.weeks || {};
      const keys = Object.keys(weeks);
      const latestKey = db.latestWeek || keys[keys.length - 1] || "";
      const items = (weeks[latestKey] && Array.isArray(weeks[latestKey].items)) ? weeks[latestKey].items : [];
      host.innerHTML = `
        <div style="font-weight:800; color:#1e3a8a; margin-bottom:8px;">
          HIỆU SUẤT MODEL — Tuần: ${latestKey || "Chưa có dữ liệu"} (${items.length} model)
        </div>
        <div class="table-wrap">
          <table class="po-detail-table">
            <thead>
              <tr><th>#</th><th>Model / Line</th><th>Thông tin công đoạn</th></tr>
            </thead>
            <tbody>
              ${items.length ? items.slice(0, 60).map((it, i) => `
                <tr>
                  <td>${i + 1}</td>
                  <td class="fw-bold text-left">${it.model || it.name || "-"}</td>
                  <td class="text-left">${JSON.stringify(it.stages || {}).slice(0, 140)}</td>
                </tr>
              `).join("") : `<tr><td colspan="3">Chưa có dữ liệu Hiệu suất Model.</td></tr>`}
            </tbody>
          </table>
        </div>
      `;
      return;
    }

    if (STATE.statusSubTab === "hr") {
      host.innerHTML = `
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
          ${[
            ["tong_quan", "TỔNG QUAN"],
            ["phan_bo", "PHÂN BỔ NHÓM NHÂN LỰC"],
            ["nhan_luc_sx", "NHÂN LỰC SẢN XUẤT"]
          ].map(([k, lbl]) => `
            <button type="button" class="mini-auth-btn" onclick="window.SR_APP.modules.meeting.setHrSubTab('${k}')">${lbl}</button>
          `).join("")}
        </div>
        <div id="meetingHrInner"></div>
      `;
      renderIntoHost(document.getElementById("meetingHrInner"), () => {
        if (typeof window.renderTabNhanLucKeHoach === "function") {
          window.renderTabNhanLucKeHoach({ subTab: STATE.hrSubTab });
        }
      });
      return;
    }

    if (STATE.statusSubTab === "plan") {
      renderIntoHost(host, () => {
        if (typeof window.renderTabNhanLucKeHoach === "function") {
          window.renderTabNhanLucKeHoach({ subTab: "ke_hoach" });
        }
      });
      return;
    }

    host.innerHTML = `
      <div class="soon-title">KHÁC</div>
      <div class="soon-desc">Khu vực thông tin bổ sung trong HIỆN TRẠNG.</div>
    `;
  }

  function renderHistoryTab() {
    const sessions = STATE.db.sessions || [];
    const selected = sessions.find(s => s.id === STATE.selectedHistoryId) || sessions[0] || null;

    const main = document.getElementById("appMain");
    main.innerHTML = `
      <div class="new-page-card">
        ${renderSlideBar()}
        ${renderTopBar()}
        <div style="font-size:16px; font-weight:900; color:#1e3a8a; margin-bottom:10px;">
          LỊCH SỬ HỌP CÁC TUẦN TRƯỚC (meeting-save.json)
        </div>
        <div class="table-wrap" style="margin-bottom:14px;">
          <table class="po-detail-table">
            <thead>
              <tr>
                <th>Tuần</th>
                <th>Thời gian lưu</th>
                <th>Người lưu</th>
                <th>SUB / Target</th>
                <th>TOTAL / Target</th>
                <th>Mô phỏng SUB</th>
                <th>Ghi chú</th>
              </tr>
            </thead>
            <tbody>
              ${sessions.length ? sessions.map(s => `
                <tr style="cursor:pointer; ${selected && selected.id === s.id ? "background:#eff6ff;" : ""}"
                    onclick="window.SR_APP.modules.meeting.selectHistory('${s.id}')">
                  <td class="fw-bold">${s.weekTitle || s.weekCode || "-"}</td>
                  <td>${s.savedAt ? new Date(s.savedAt).toLocaleString("vi-VN") : "-"}</td>
                  <td>${s.actor || "-"}</td>
                  <td>${s.kpi?.subActual ?? "-"} / ${s.kpi?.subTarget ?? "-"}</td>
                  <td>${s.kpi?.totActual ?? "-"} / ${s.kpi?.totTarget ?? "-"}</td>
                  <td class="fw-bold">${s.simulation?.simSub ?? "-"}</td>
                  <td class="text-left">${s.note || "-"}</td>
                </tr>
              `).join("") : `<tr><td colspan="7" style="padding:16px; color:#64748b;">Chưa có dữ liệu họp nào được lưu.</td></tr>`}
            </tbody>
          </table>
        </div>

        ${selected ? `
          <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:10px; padding:12px; font-size:13px;">
            <div style="font-weight:900; color:#0f172a; margin-bottom:6px;">
              Chi tiết phiên: ${selected.weekTitle || selected.weekCode}
            </div>
            <div>• Tham số mô phỏng: Hiệu suất ${selected.simulation?.simEffDelta ?? 0}%, Nhân lực ${selected.simulation?.simHeadcountDelta ?? 0}%, Thu hồi Loss ${selected.simulation?.simLossRecovery ?? 0}%</div>
            <div>• Ghi chú: ${selected.note || "(Không có)"}</div>
          </div>
        ` : ""}
      </div>
    `;
  }

  function renderImproveTab() {
    const items = (typeof DEXUAT_DB !== "undefined" && Array.isArray(DEXUAT_DB?.items)) ? DEXUAT_DB.items : [];
    document.getElementById("appMain").innerHTML = `
      <div class="new-page-card">
        ${renderSlideBar()}
        ${renderTopBar()}
        <div class="soon-title">CẢI TIẾN</div>
        <div class="soon-desc">Tab CẢI TIẾN sẽ được hoàn thiện sau. Hiện có ${items.length} mục đề xuất đã lưu.</div>
      </div>
    `;
  }

  function render() {
    if (typeof APP.setDataNavVisible === "function") APP.setDataNavVisible(false);

    if (STATE.slideActive) {
      const s = SLIDES[STATE.slideIndex] || SLIDES[0];
      if (s.key === "kpi_table") { STATE.mainTab = "kpi"; renderKpiTab(); return; }
      if (s.key === "kpi_sim")   {
        document.getElementById("appMain").innerHTML = `
          <div class="new-page-card">${renderSlideBar()}${renderTopBar()}${renderKpiAnalysisAndSimulation()}</div>
        `;
        return;
      }
      if (s.key === "losstime")  { STATE.mainTab = "status"; STATE.statusSubTab = "losstime"; renderStatusTab(); return; }
      if (s.key === "model")     { STATE.mainTab = "status"; STATE.statusSubTab = "model"; renderStatusTab(); return; }
      if (s.key === "hr")        { STATE.mainTab = "status"; STATE.statusSubTab = "hr"; renderStatusTab(); return; }
      if (s.key === "plan")      { STATE.mainTab = "status"; STATE.statusSubTab = "plan"; renderStatusTab(); return; }
      if (s.key === "history")   { STATE.mainTab = "history"; renderHistoryTab(); return; }
      if (s.key === "improve")   { STATE.mainTab = "improve"; renderImproveTab(); return; }
    }

    if (STATE.mainTab === "status") return renderStatusTab();
    if (STATE.mainTab === "history") return renderHistoryTab();
    if (STATE.mainTab === "improve") return renderImproveTab();
    return renderKpiTab();
  }

  function handleKeydown(e) {
    if (!STATE.slideActive) return;
    if (e.key === "ArrowRight") { e.preventDefault(); nextSlide(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); prevSlide(); }
    else if (e.key === "Escape") { e.preventDefault(); toggleSlide(false); }
  }

  function toggleSlide(forceState) {
    STATE.slideActive = typeof forceState === "boolean" ? forceState : !STATE.slideActive;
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

  function exitToHub() {
    STATE.slideActive = false;
    document.body.classList.remove("presentation-active");
    if (typeof window.renderHubScreen === "function") window.renderHubScreen();
  }

  document.addEventListener("keydown", handleKeydown);

  APP.registerModule("meeting", {
    async open(initialState = {}) {
      if (initialState.mainTab) STATE.mainTab = initialState.mainTab;
      if (initialState.statusSubTab) STATE.statusSubTab = initialState.statusSubTab;
      await loadMeetingSave();
      render();
    },
    setMainTab(tab) {
      STATE.mainTab = tab;
      render();
    },
    setStatusSubTab(sub) {
      STATE.statusSubTab = sub;
      render();
    },
    setHrSubTab(sub) {
      STATE.hrSubTab = sub;
      render();
    },
    selectHistory(id) {
      STATE.selectedHistoryId = id;
      renderHistoryTab();
    },
    updateSim(field, val) {
      STATE[field] = Number(val) || 0;
      const host = document.getElementById("meetingKpiSimHost");
      if (host) host.innerHTML = renderKpiAnalysisAndSimulation();
    },
    updateNote(val) {
      STATE.meetingNote = String(val || "");
    },
    saveSnapshot: saveMeetingSnapshot,
    setLang: setMeetingLang,
    toggleSlide,
    nextSlide,
    prevSlide,
    exitToHub
  });
})(window.SR_APP);

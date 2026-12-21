/* =========================================================================
   TAB LOSSTIME (HỆ THỐNG VẬN HÀNH)
   Lưu trữ riêng qua losstime-save.json (/api/losstime) + localStorage
   ========================================================================= */
(function (APP) {
  const STORAGE_KEY = "SR_SUB_LOSSTIME_SAVE";
  const LL_STORAGE_KEY = "SR_SUB_LICHLAMVIEC_SAVE";
  const OPS_TABS = [
    "KẾ HOẠCH SẢN XUẤT",
    "BÁO CÁO SẢN LƯỢNG",
    "LOSSTIME",
    "VẬT LIỆU/KIỂM KÊ",
    "CHẤT LƯỢNG",
    "AUDIT",
    "BẢNG TIN",
    "LỊCH LÀM VIỆC"
  ];

  const DOWNLOAD_ICON_SVG =
    '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.5v7.5"/><path d="M5 7.2L8 10.2l3-3"/><path d="M2.5 13h11"/></svg>';

  let state = {
    tabTitle: "LOSSTIME",
    mainTab: "OVERVIEW", // OVERVIEW | DETAIL | DATA
    overviewTab: "TIME", // TIME | MODEL | LINE | PROCESS | DEPT
    timeMode: "DEFAULT", // DEFAULT (3M+3W) | MONTH | WEEK | DAY

    detailDept: "",
    detailModel: "",
    detailLine: "",
    detailProcess: "",
    detailQuery: "",
    detailWeekKey: "",
    detailMonthKey: "",
    detailDateKey: "",

    recentModels: [],
    selectedModelCompare: "",
    modelCompareMode: "DAY", // DAY | WEEK

    recentLines: [],
    selectedLineCompare: "",
    lineCompareMode: "DAY", // DAY | WEEK

    recentProcesses: [],
    selectedProcessCompare: "",
    processCompareMode: "DAY", // DAY | WEEK

    recentDepts: [],
    selectedDeptCompare: "",
    deptCompareMode: "DAY", // DAY | WEEK

    dataMode: "MANUAL", // MANUAL | EXCEL | AUTO
    exportFrom: "",
    exportTo: "",
    store: { version: 1, updatedAt: null, records: [] },
    scheduleMap: new Map(), // dateStr -> { weekKey, weekLabel, isWorkDay }
    weekDaysCount: new Map(), // weekKey -> number of work days
    loading: false,
    syncStatus: ""
  };

  function normalizeExcelDate(val) {
    if (val === null || val === undefined || val === "") return "";
    if (typeof val === "number" && val > 20000 && val < 80000) {
      const utcDays = Math.floor(val - 25569);
      const dt = new Date(utcDays * 86400 * 1000);
      const y = dt.getUTCFullYear();
      const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
      const d = String(dt.getUTCDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }
    const s = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const dmy = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/.exec(s);
    if (dmy) {
      return `${dmy[3]}-${String(dmy[2]).padStart(2, "0")}-${String(dmy[1]).padStart(2, "0")}`;
    }
    return s;
  }

  function normalizeTimeValue(val) {
    if (val === null || val === undefined || val === "") return "";

    if (val instanceof Date && !isNaN(val.getTime())) {
      const hh = String(val.getUTCHours()).padStart(2, "0");
      const mm = String(val.getUTCMinutes()).padStart(2, "0");
      return `${hh}:${mm}`;
    }

    if (typeof val === "number" && Number.isFinite(val)) {
      const frac = ((val % 1) + 1) % 1;
      const totalMin = Math.round(frac * 24 * 60) % (24 * 60);
      const hh = String(Math.floor(totalMin / 60)).padStart(2, "0");
      const mm = String(totalMin % 60).padStart(2, "0");
      return `${hh}:${mm}`;
    }

    let s = String(val).trim();
    if (!s) return "";
    if (/^0?\.\d+$/.test(s)) {
      const num = Number(s);
      if (Number.isFinite(num)) {
        const totalMin = Math.round(num * 24 * 60) % (24 * 60);
        const hh = String(Math.floor(totalMin / 60)).padStart(2, "0");
        const mm = String(totalMin % 60).padStart(2, "0");
        return `${hh}:${mm}`;
      }
    }

    let meridiem = "";
    const pmMatch = /\b(pm|p\.m\.|ch|chiều|toi|tối)\s*$/i.exec(s);
    const amMatch = /\b(am|a\.m\.|sa|sáng)\s*$/i.exec(s);
    if (pmMatch) {
      meridiem = "PM";
      s = s.slice(0, pmMatch.index).trim();
    } else if (amMatch) {
      meridiem = "AM";
      s = s.slice(0, amMatch.index).trim();
    }

    let hh = null;
    let mm = null;
    const m = /^(\d{1,2})\s*[:hH.]\s*(\d{1,2})(?:\s*[:mM.]\s*\d{1,2})?$/.exec(s);
    if (m) {
      hh = Number(m[1]);
      mm = Number(m[2]);
    } else if (/^(\d{1,2})\s*[hH]$/.test(s)) {
      hh = Number(s.replace(/[^\d]/g, ""));
      mm = 0;
    } else if (/^\d{3,4}$/.test(s)) {
      hh = Number(s.slice(0, -2));
      mm = Number(s.slice(-2));
    }

    if (hh === null || mm === null || !Number.isFinite(hh) || !Number.isFinite(mm)) {
      return s;
    }

    if (meridiem === "PM" && hh < 12) hh += 12;
    if (meridiem === "AM" && hh === 12) hh = 0;

    if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return s;
    return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  }

  function timeToMinutes(hhmm) {
    const m = /^(\d{2}):(\d{2})$/.exec(String(hhmm || "").trim());
    if (!m) return null;
    return Number(m[1]) * 60 + Number(m[2]);
  }

  function calcDurationMinutes(startTime, endTime, fallbackMinutes) {
    const sMin = timeToMinutes(startTime);
    const eMin = timeToMinutes(endTime);
    if (sMin !== null && eMin !== null) {
      let diff = eMin - sMin;
      if (diff < 0) diff += 24 * 60;
      return diff;
    }
    return Math.max(0, Math.round(Number(fallbackMinutes) || 0));
  }

  function normalizeRecord(r) {
    const src = r && typeof r === "object" ? r : {};
    const rawDate = normalizeExcelDate(src.date || src.ngay || "");
    const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : "";
    const model = String(src.model || src.Model || "").trim();
    const line = String(src.line || src.Line || "").trim();
    const processName = String(src.process || src.stage || src.cong_doan || "").trim();
    const startTime = normalizeTimeValue(src.startTime || src.start || src.bat_dau || "");
    const endTime = normalizeTimeValue(src.endTime || src.end || src.ket_thuc || "");

    const rawVal = src.minutes ?? src.duration ?? src.so_phut;
    const hasRawMinutes = rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== "";
    const parsedRaw = hasRawMinutes ? Math.max(0, Math.round(Number(rawVal) || 0)) : null;

    const calcMin = calcDurationMinutes(startTime, endTime, parsedRaw ?? 0);
    const minutes = parsedRaw !== null ? parsedRaw : calcMin;
    const timeMismatch =
      parsedRaw !== null && startTime && endTime && Math.abs(calcMin - parsedRaw) > 5;

    const dept = String(src.dept || src.department || src.bo_phan || "").trim().toUpperCase();
    const reason = String(src.reason || src.nguyen_nhan || "").trim();
    return {
      date,
      model,
      line,
      process: processName,
      startTime,
      endTime,
      minutes,
      dept,
      reason,
      timeMismatch
    };
  }

  function normalizeStore(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const list = Array.isArray(src.records) ? src.records : Array.isArray(src.items) ? src.items : [];
    const isCorruptZipRow = (r) => {
      const blob = `${r.date} ${r.model} ${r.line} ${r.process} ${r.reason}`;
      if (
        /PK\u0003\u0004|docProps\/|xl\/worksheets\/|xl\/theme\/|\[Content_Types\]\.xml|_rels\/|word\/|ppt\//i.test(
          blob
        )
      ) {
        return true;
      }
      const badChars = (blob.match(/[\uFFFD\u0000-\u0008\u000B\u000C\u000E-\u001F]/g) || []).length;
      return badChars >= 2;
    };
    return {
      version: Number(src.version) || 1,
      updatedAt: src.updatedAt || null,
      records: list
        .map(normalizeRecord)
        .filter(
          (r) =>
            !isCorruptZipRow(r) &&
            /^\d{4}-\d{2}-\d{2}$/.test(r.date) &&
            (r.model || r.minutes > 0)
        )
    };
  }

  function loadLocalStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return normalizeStore(null);
      return normalizeStore(JSON.parse(raw));
    } catch (_) {
      return normalizeStore(null);
    }
  }

  function saveLocalStore(store) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (_) {}
  }

  async function fetchServerStore() {
    if (typeof isServerMode !== "undefined" && isServerMode) {
      try {
        const resp = await fetch("/api/losstime", {
          headers: typeof getAuthHeaders === "function" ? getAuthHeaders() : {}
        });
        if (resp.ok) {
          const payload = await resp.json();
          const data = payload && payload.data ? payload.data : payload;
          return normalizeStore(data);
        }
      } catch (_) {}
    }
    return null;
  }

  async function saveServerStore(store) {
    saveLocalStore(store);
    if (typeof isServerMode !== "undefined" && isServerMode) {
      try {
        const resp = await fetch("/api/losstime", {
          method: "POST",
          headers:
            typeof getAuthHeaders === "function"
              ? getAuthHeaders({ "Content-Type": "application/json" })
              : { "Content-Type": "application/json" },
          body: JSON.stringify({ data: store })
        });
        if (resp.ok) {
          state.syncStatus = "Đã lưu losstime-save.json";
          return true;
        }
        state.syncStatus = `Lỗi lưu server (${resp.status})`;
        return false;
      } catch (err) {
        state.syncStatus = `Lỗi mạng khi lưu: ${err?.message || err}`;
        return false;
      }
    }
    state.syncStatus = "Đã lưu cục bộ";
    return false;
  }

  function getIsoWeekKey(dateStr) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || "").trim());
    if (!m) return "";
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
  }

  function buildScheduleMapFromRecords(records) {
    const map = new Map();
    const weekDays = new Map();
    const weekSets = new Map();

    (Array.isArray(records) ? records : []).forEach((rec) => {
      const dateStr = String(
        rec.date ||
          (rec.year && rec.month && rec.day
            ? `${rec.year}-${String(rec.month).padStart(2, "0")}-${String(rec.day).padStart(2, "0")}`
            : "")
      ).trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return;
      const rawWeek = String(rec.week || rec.weekKey || rec.tuần || "").trim();
      const weekKey = rawWeek || getIsoWeekKey(dateStr);
      const status = String(rec.shift || rec.status || rec.work || "").trim().toUpperCase();
      const isOff = status === "OFF" || status === "0" || status === "NGHỈ";
      map.set(dateStr, { weekKey, isWorkDay: !isOff });
      if (!isOff && weekKey) {
        if (!weekSets.has(weekKey)) weekSets.set(weekKey, new Set());
        weekSets.get(weekKey).add(dateStr);
      }
    });

    weekSets.forEach((set, wk) => weekDays.set(wk, set.size || 1));
    state.scheduleMap = map;
    state.weekDaysCount = weekDays;
  }

  async function loadScheduleMapping() {
    try {
      const raw = localStorage.getItem(LL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.records)) buildScheduleMapFromRecords(parsed.records);
      }
    } catch (_) {}

    if (typeof isServerMode !== "undefined" && isServerMode) {
      try {
        const resp = await fetch("/api/lichlamviec", {
          headers: typeof getAuthHeaders === "function" ? getAuthHeaders() : {}
        });
        if (resp.ok) {
          const payload = await resp.json();
          const data = payload && payload.data ? payload.data : payload;
          if (data && Array.isArray(data.records)) buildScheduleMapFromRecords(data.records);
        }
      } catch (_) {}
    }
  }

  function getWeekKeyForDate(dateStr) {
    const info = state.scheduleMap.get(dateStr);
    if (info && info.weekKey) return info.weekKey;
    return getIsoWeekKey(dateStr);
  }

  function getWeekDivisor(weekKey) {
    const cnt = state.weekDaysCount.get(weekKey);
    return cnt && cnt > 0 ? cnt : 7;
  }

  function getMonthKeyForDate(dateStr) {
    return /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr.slice(0, 7) : "";
  }

  function getDaysInMonth(monthKey) {
    const m = /^(\d{4})-(\d{2})$/.exec(monthKey);
    if (!m) return 30;
    return new Date(+m[1], +m[2], 0).getDate();
  }

  function escapeHtml(v) {
    return String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function downloadElementAsImage(targetId, filename) {
    const el = document.getElementById(targetId);
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const width = Math.max(320, Math.round(rect.width || 600));
    const height = Math.max(180, Math.round(rect.height || 300));
    const clone = el.cloneNode(true);
    clone.querySelectorAll(".lt-dl-btn").forEach((b) => b.remove());

    const xhtml = new XMLSerializer().serializeToString(clone);
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
      `<foreignObject width="100%" height="100%">` +
      `<div xmlns="http://www.w3.org/1999/xhtml" style="background:#fff;width:${width}px;height:${height}px;">${xhtml}</div>` +
      `</foreignObject></svg>`;

    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = width * 2;
      canvas.height = height * 2;
      const ctx = canvas.getContext("2d");
      ctx.scale(2, 2);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(url);
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = `${filename || "losstime"}.png`;
      a.click();
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  }

  function renderDownloadBtn(targetId, filename) {
    return `<button type="button" class="lt-dl-btn" title="Tải ảnh" aria-label="Tải ảnh" onclick="window.SR_LOSSTIME.exportImage('${escapeHtml(targetId)}','${escapeHtml(filename)}')">${DOWNLOAD_ICON_SVG}</button>`;
  }

  function buildTimeSeries(mode) {
    const records = state.store.records;
    const monthTotals = new Map();
    const weekTotals = new Map();
    const dayTotals = new Map();

    records.forEach((r) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date)) return;
      const mKey = getMonthKeyForDate(r.date);
      const wKey = getWeekKeyForDate(r.date);
      monthTotals.set(mKey, (monthTotals.get(mKey) || 0) + r.minutes);
      if (wKey) weekTotals.set(wKey, (weekTotals.get(wKey) || 0) + r.minutes);
      dayTotals.set(r.date, (dayTotals.get(r.date) || 0) + r.minutes);
    });

    const topMonths = [...monthTotals.keys()].sort().slice(-3);
    const topWeeks = [...weekTotals.keys()].sort().slice(-3);
    const topDays = [...dayTotals.keys()].sort().slice(-6);

    const makeMonthCard = (key) => {
      if (!key) return { key: "", label: "", value: null, filterType: "", filterValue: "" };
      const total = monthTotals.get(key) || 0;
      const avg = Math.round(total / getDaysInMonth(key));
      return { key, label: key, value: avg, filterType: "month", filterValue: key };
    };

    const makeWeekCard = (key) => {
      if (!key) return { key: "", label: "", value: null, filterType: "", filterValue: "" };
      const total = weekTotals.get(key) || 0;
      const avg = Math.round(total / getWeekDivisor(key));
      const shortLabel = key.replace(/^\d{4}-/, "");
      return { key, label: shortLabel, value: avg, filterType: "week", filterValue: key };
    };

    const makeDayCard = (key) => {
      if (!key) return { key: "", label: "", value: null, filterType: "", filterValue: "" };
      return { key, label: key.slice(5), value: Math.round(dayTotals.get(key) || 0), filterType: "day", filterValue: key };
    };

    if (mode === "MONTH") {
      const keys = [...monthTotals.keys()].sort().slice(-6);
      return Array.from({ length: 6 }, (_, i) => makeMonthCard(keys[i] || ""));
    }
    if (mode === "WEEK") {
      const keys = [...weekTotals.keys()].sort().slice(-6);
      return Array.from({ length: 6 }, (_, i) => makeWeekCard(keys[i] || ""));
    }
    if (mode === "DAY") {
      return Array.from({ length: 6 }, (_, i) => makeDayCard(topDays[i] || ""));
    }
    return [
      ...Array.from({ length: 3 }, (_, i) => makeMonthCard(topMonths[i] || "")),
      ...Array.from({ length: 3 }, (_, i) => makeWeekCard(topWeeks[i] || ""))
    ];
  }

  function getLatestWeekRecords() {
    const weeks = [...new Set(state.store.records.map((r) => getWeekKeyForDate(r.date)).filter(Boolean))].sort();
    const latestWeek = weeks[weeks.length - 1] || "";
    return {
      latestWeek,
      records: latestWeek ? state.store.records.filter((r) => getWeekKeyForDate(r.date) === latestWeek) : state.store.records
    };
  }

  function buildPieData(field, topN) {
    const { latestWeek, records } = getLatestWeekRecords();
    const map = new Map();
    records.forEach((r) => {
      const k = String(r[field] || "KHÁC").trim() || "KHÁC";
      map.set(k, (map.get(k) || 0) + r.minutes);
    });
    const sorted = [...map.entries()].sort((a, b) => b[1] - a[1]);
    const total = sorted.reduce((s, x) => s + x[1], 0);
    const top = sorted.slice(0, topN);
    const rest = sorted.slice(topN).reduce((s, x) => s + x[1], 0);
    const slices = top.map(([name, value]) => ({
      name,
      value,
      pct: total > 0 ? Math.round((value / total) * 100) : 0,
      isOther: false
    }));
    if (rest > 0) {
      slices.push({
        name: "other",
        value: rest,
        pct: total > 0 ? Math.round((rest / total) * 100) : 0,
        isOther: true
      });
    }
    return { latestWeek, total, slices };
  }

  function normalizeCompareKey(field, val) {
    const s = String(val || "").trim();
    return field === "dept" ? s.toUpperCase() : s.toLowerCase();
  }

  function buildCompareSeries(field, keyValue, mode) {
    if (!keyValue) return [];
    const target = normalizeCompareKey(field, keyValue);
    const filtered = state.store.records.filter(
      (r) => normalizeCompareKey(field, r[field]) === target
    );
    const map = new Map();
    filtered.forEach((r) => {
      const k = mode === "WEEK" ? getWeekKeyForDate(r.date) : r.date;
      if (!k) return;
      map.set(k, (map.get(k) || 0) + r.minutes);
    });
    const keys = [...map.keys()].sort().slice(-6);
    return Array.from({ length: 6 }, (_, i) => {
      const k = keys[i] || "";
      return {
        key: k,
        label: mode === "WEEK" ? k : k.slice(5),
        value: k ? Math.round(map.get(k) || 0) : null
      };
    });
  }

  function renderBarCardsHtml(items, chartId, onClickFnName, titleText = "") {
    const maxVal = Math.max(1, ...items.map((x) => (x.value == null ? 0 : x.value)));
    return `
      <div class="lt-chart-card" id="${chartId}">
        <div class="lt-chart-head">
          <span class="lt-chart-title">${escapeHtml(titleText)}</span>
          ${renderDownloadBtn(chartId, chartId)}
        </div>
        <div class="lt-ranking-bars">
          ${items
            .map((item) => {
              if (item.value == null) {
                return `
                  <div class="lt-rbar-col is-empty">
                    <div class="lt-rbar-val">-</div>
                    <div class="lt-rbar-slot"><div class="lt-rbar-empty-line"></div></div>
                    <div class="lt-rbar-lbl">Chưa có dữ liệu</div>
                  </div>
                `;
              }
              const pct = Math.max(10, Math.round((item.value / maxVal) * 100));
              return `
                <div class="lt-rbar-col" onclick="${onClickFnName}('${escapeHtml(item.filterType || item.key)}','${escapeHtml(item.filterValue || item.key)}')">
                  <div class="lt-rbar-val">${item.value}</div>
                  <div class="lt-rbar-slot">
                    <div class="lt-rbar-fill" style="height:${pct}%"></div>
                  </div>
                  <div class="lt-rbar-lbl">${escapeHtml(item.label)}</div>
                </div>
              `;
            })
            .join("")}
        </div>
      </div>
    `;
  }

  function renderPieHtml(pieData, containerId, clickHandler) {
    const colors = ["#4ade80", "#fb923c", "#fca5a5", "#38bdf8", "#fde047", "#cbd5e1"];
    const total = pieData.total || 0;
    let acc = 0;
    const stops = pieData.slices.map((s, i) => {
      const start = total > 0 ? (acc / total) * 360 : 0;
      acc += s.value;
      const end = total > 0 ? (acc / total) * 360 : 0;
      return `${colors[i % colors.length]} ${start.toFixed(1)}deg ${end.toFixed(1)}deg`;
    });
    const bg = stops.length ? `conic-gradient(${stops.join(",")})` : "#e2e8f0";

    return `<div class="lt-pie-wrap" id="${containerId}">
      ${renderDownloadBtn(containerId, containerId)}
      <div class="lt-pie-ring" style="background:${bg}"></div>
      <div class="lt-pie-legend">
        ${pieData.slices
          .map((s, i) => {
            const labelText = s.isOther ? "other" : `${s.name} (${s.pct}%)`;
            const clickable = !s.isOther;
            return `<button type="button" class="lt-pie-item ${clickable ? "" : "is-muted"}" ${
              clickable ? `onclick="${clickHandler}('${escapeHtml(s.name)}')"` : "disabled"
            }>
              <span class="lt-dot" style="background:${colors[i % colors.length]}"></span>
              <span>${escapeHtml(labelText)}</span>
              <strong>${s.value}p</strong>
            </button>`;
          })
          .join("")}
      </div>
    </div>`;
  }

  function renderDimensionOverviewHtml(cfg) {
    const pie = buildPieData(cfg.field, cfg.topN);
    const activeVal =
      state[cfg.selectedKey] ||
      (pie.slices[0] && !pie.slices[0].isOther ? pie.slices[0].name : "");
    const cmpSeries = buildCompareSeries(cfg.field, activeVal, state[cfg.modeKey]);
    const chips = [
      ...new Set([
        ...(state[cfg.recentKey] || []),
        ...pie.slices.filter((x) => !x.isOther).map((x) => x.name)
      ])
    ]
      .filter(Boolean)
      .slice(0, 6);

    return `
      <div class="lt-sub-toolbar">
        <span class="lt-hint">Tuần gần nhất: <strong>${escapeHtml(pie.latestWeek || "Tất cả")}</strong> · Top ${cfg.topN} ${cfg.label} + other</span>
      </div>
      ${renderPieHtml(pie, cfg.pieId, cfg.drillFn)}
      <div class="lt-recent-box" id="${cfg.recentBoxId}">
        ${renderDownloadBtn(cfg.recentBoxId, cfg.exportName)}
        <div class="lt-recent-head">
          <div class="lt-chip-group">
            ${chips
              .map(
                (item) =>
                  `<button type="button" class="lt-chip ${activeVal === item ? "is-active" : ""}" onclick="${cfg.selectFn}('${escapeHtml(item)}')">${escapeHtml(item)}</button>`
              )
              .join("")}
          </div>
          <div class="lt-chip-group">
            <button type="button" class="lt-chip ${state[cfg.modeKey] === "DAY" ? "is-active" : ""}" onclick="${cfg.modeFn}('DAY')">Ngày</button>
            <button type="button" class="lt-chip ${state[cfg.modeKey] === "WEEK" ? "is-active" : ""}" onclick="${cfg.modeFn}('WEEK')">Tuần</button>
          </div>
        </div>
        ${renderBarCardsHtml(cmpSeries, cfg.cmpId, "window.SR_LOSSTIME.noop", `So sánh ${cfg.label}: ${activeVal}`)}
      </div>
    `;
  }

  function renderOverviewHtml() {
    let subHtml = "";
    if (state.overviewTab === "TIME") {
      const series = buildTimeSeries(state.timeMode);
      subHtml = `
        <div class="lt-sub-toolbar">
          <div class="lt-chip-group">
            ${["DEFAULT", "MONTH", "WEEK", "DAY"]
              .map((m) => {
                const text =
                  m === "DEFAULT"
                    ? "Tổng quan (3T+3W)"
                    : m === "MONTH"
                    ? "Tháng"
                    : m === "WEEK"
                    ? "Tuần"
                    : "Ngày";
                return `<button type="button" class="lt-chip ${state.timeMode === m ? "is-active" : ""}" onclick="window.SR_LOSSTIME.setTimeMode('${m}')">${text}</button>`;
              })
              .join("")}
          </div>
          <span class="lt-hint">Click cột để mở bảng chi tiết tương ứng</span>
        </div>
        ${renderBarCardsHtml(series, "lt_time_bar", "window.SR_LOSSTIME.drillFromTime", "Biểu đồ Losstime theo thời gian")}
      `;
    } else if (state.overviewTab === "MODEL") {
      subHtml = renderDimensionOverviewHtml({
        field: "model",
        topN: 5,
        label: "Model",
        pieId: "lt_model_pie",
        recentBoxId: "lt_model_recent",
        exportName: "model_compare",
        cmpId: "lt_model_cmp",
        selectedKey: "selectedModelCompare",
        modeKey: "modelCompareMode",
        recentKey: "recentModels",
        drillFn: "window.SR_LOSSTIME.drillFromModel",
        selectFn: "window.SR_LOSSTIME.selectModelCompare",
        modeFn: "window.SR_LOSSTIME.setModelCompareMode"
      });
    } else if (state.overviewTab === "LINE") {
      subHtml = renderDimensionOverviewHtml({
        field: "line",
        topN: 5,
        label: "Line",
        pieId: "lt_line_pie",
        recentBoxId: "lt_line_recent",
        exportName: "line_compare",
        cmpId: "lt_line_cmp",
        selectedKey: "selectedLineCompare",
        modeKey: "lineCompareMode",
        recentKey: "recentLines",
        drillFn: "window.SR_LOSSTIME.drillFromLine",
        selectFn: "window.SR_LOSSTIME.selectLineCompare",
        modeFn: "window.SR_LOSSTIME.setLineCompareMode"
      });
    } else if (state.overviewTab === "PROCESS") {
      subHtml = renderDimensionOverviewHtml({
        field: "process",
        topN: 5,
        label: "Công đoạn",
        pieId: "lt_process_pie",
        recentBoxId: "lt_process_recent",
        exportName: "process_compare",
        cmpId: "lt_process_cmp",
        selectedKey: "selectedProcessCompare",
        modeKey: "processCompareMode",
        recentKey: "recentProcesses",
        drillFn: "window.SR_LOSSTIME.drillFromProcess",
        selectFn: "window.SR_LOSSTIME.selectProcessCompare",
        modeFn: "window.SR_LOSSTIME.setProcessCompareMode"
      });
    } else {
      subHtml = renderDimensionOverviewHtml({
        field: "dept",
        topN: 3,
        label: "Bộ phận",
        pieId: "lt_dept_pie",
        recentBoxId: "lt_dept_recent",
        exportName: "dept_compare",
        cmpId: "lt_dept_cmp",
        selectedKey: "selectedDeptCompare",
        modeKey: "deptCompareMode",
        recentKey: "recentDepts",
        drillFn: "window.SR_LOSSTIME.drillFromDept",
        selectFn: "window.SR_LOSSTIME.selectDeptCompare",
        modeFn: "window.SR_LOSSTIME.setDeptCompareMode"
      });
    }

    return `
      <div class="lt-subtabs">
        <button type="button" class="lt-subtab ${state.overviewTab === "TIME" ? "is-active" : ""}" onclick="window.SR_LOSSTIME.setOverviewTab('TIME')">Thời gian</button>
        <button type="button" class="lt-subtab ${state.overviewTab === "MODEL" ? "is-active" : ""}" onclick="window.SR_LOSSTIME.setOverviewTab('MODEL')">Model</button>
        <button type="button" class="lt-subtab ${state.overviewTab === "LINE" ? "is-active" : ""}" onclick="window.SR_LOSSTIME.setOverviewTab('LINE')">Line</button>
        <button type="button" class="lt-subtab ${state.overviewTab === "PROCESS" ? "is-active" : ""}" onclick="window.SR_LOSSTIME.setOverviewTab('PROCESS')">Công đoạn</button>
        <button type="button" class="lt-subtab ${state.overviewTab === "DEPT" ? "is-active" : ""}" onclick="window.SR_LOSSTIME.setOverviewTab('DEPT')">Bộ phận</button>
      </div>
      ${subHtml}
    `;
  }

  function getFilteredDetailRecords() {
    const q = state.detailQuery.trim().toLowerCase();
    return state.store.records
      .filter((r) => {
        if (state.detailDept && r.dept !== state.detailDept) return false;
        if (state.detailModel && r.model !== state.detailModel) return false;
        if (state.detailLine && r.line !== state.detailLine) return false;
        if (state.detailProcess && r.process !== state.detailProcess) return false;
        if (state.detailMonthKey && getMonthKeyForDate(r.date) !== state.detailMonthKey) return false;
        if (state.detailWeekKey && getWeekKeyForDate(r.date) !== state.detailWeekKey) return false;
        if (state.detailDateKey && r.date !== state.detailDateKey) return false;
        if (q) {
          const hay = `${r.date} ${r.model} ${r.line} ${r.process} ${r.dept} ${r.reason}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) =>
        `${a.date} ${a.startTime} ${a.model}`.localeCompare(`${b.date} ${b.startTime} ${b.model}`)
      );
  }

  function renderDetailHtml() {
    const records = state.store.records;
    const cleanOption = (v) =>
      String(v ?? "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 40);

    const depts = [...new Set(records.map((r) => cleanOption(r.dept)).filter(Boolean))].sort();
    const models = [...new Set(records.map((r) => cleanOption(r.model)).filter(Boolean))].sort();
    const lines = [...new Set(records.map((r) => cleanOption(r.line)).filter(Boolean))].sort();
    const processes = [...new Set(records.map((r) => cleanOption(r.process)).filter(Boolean))].sort();
    const filtered = getFilteredDetailRecords();
    const totalMin = filtered.reduce((s, r) => s + r.minutes, 0);

    return `
      <div class="lt-filter-bar">
        <select onchange="window.SR_LOSSTIME.setDetailDept(this.value)">
          <option value="">Tất cả bộ phận</option>
          ${depts.map((d) => `<option value="${escapeHtml(d)}" ${state.detailDept === d ? "selected" : ""}>${escapeHtml(d)}</option>`).join("")}
        </select>
        <select class="lt-select-model" onchange="window.SR_LOSSTIME.setDetailModel(this.value)">
          <option value="">Tất cả model</option>
          ${models
            .map((m) => {
              const shortLabel = m.length > 32 ? `${m.slice(0, 32)}…` : m;
              return `<option value="${escapeHtml(m)}" title="${escapeHtml(m)}" ${state.detailModel === m ? "selected" : ""}>${escapeHtml(shortLabel)}</option>`;
            })
            .join("")}
        </select>
        <select onchange="window.SR_LOSSTIME.setDetailLine(this.value)">
          <option value="">Tất cả line</option>
          ${lines.map((l) => `<option value="${escapeHtml(l)}" ${state.detailLine === l ? "selected" : ""}>${escapeHtml(l)}</option>`).join("")}
        </select>
        <select onchange="window.SR_LOSSTIME.setDetailProcess(this.value)">
          <option value="">Tất cả công đoạn</option>
          ${processes.map((p) => `<option value="${escapeHtml(p)}" ${state.detailProcess === p ? "selected" : ""}>${escapeHtml(p)}</option>`).join("")}
        </select>
        <input type="text" placeholder="Tìm ngày / line / công đoạn" value="${escapeHtml(state.detailQuery)}" oninput="window.SR_LOSSTIME.setDetailQuery(this.value)" />
        ${
          state.detailWeekKey || state.detailMonthKey || state.detailDateKey
            ? `<button type="button" class="lt-chip" onclick="window.SR_LOSSTIME.clearTimeDrill()">Bỏ lọc thời gian (${escapeHtml(state.detailDateKey || state.detailWeekKey || state.detailMonthKey)})</button>`
            : ""
        }
        <button type="button" class="lt-chip" onclick="window.SR_LOSSTIME.cleanAnomalies()">Lọc dòng bất thường (&gt;360p)</button>
        <span class="lt-meta">Lưu tại: losstime-save.json | Dòng: ${filtered.length} | Tổng Loss: ${totalMin} phút</span>
      </div>
      <div class="lt-table-wrap" id="lt_detail_table_box">
        ${renderDownloadBtn("lt_detail_table_box", "chi_tiet_losstime")}
        <table class="lt-table">
          <thead>
            <tr>
              <th>Ngày</th><th>Model</th><th>Line</th><th>Công đoạn</th>
              <th>Bắt đầu</th><th>Kết thúc</th><th>Số phút</th><th>Bộ phận</th><th>Nguyên nhân</th><th>Xóa</th>
            </tr>
          </thead>
          <tbody>
            ${
              filtered.length
                ? filtered
                    .map((r) => {
                      const idx = state.store.records.indexOf(r);
                      const isAnomaly = Number(r.minutes) > 360 || r.timeMismatch;
                      return `<tr class="${isAnomaly ? "lt-row-anomaly" : ""}">
                        <td>${escapeHtml(r.date)}</td>
                        <td><strong>${escapeHtml(r.model)}</strong></td>
                        <td>${escapeHtml(r.line)}</td>
                        <td>${escapeHtml(r.process)}</td>
                        <td>${escapeHtml(r.startTime)}</td>
                        <td>${escapeHtml(r.endTime)}</td>
                        <td class="lt-num ${isAnomaly ? "lt-num-alert" : ""}">${r.minutes}</td>
                        <td class="lt-dept">${escapeHtml(r.dept)}</td>
                        <td>${escapeHtml(r.reason)}</td>
                        <td>${
                          idx >= 0
                            ? `<button type="button" class="lt-chip" onclick="window.SR_LOSSTIME.deleteRecordAt(${idx})">Xóa</button>`
                            : ""
                        }</td>
                      </tr>`;
                    })
                    .join("")
                : `<tr><td colspan="10" class="lt-empty-row">Chưa có dữ liệu</td></tr>`
            }
          </tbody>
        </table>
      </div>
    `;
  }

  function parseManualText(text) {
    const lines = String(text || "")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed = [];
    lines.forEach((line) => {
      const parts = line.split("|").map((p) => p.trim());
      if (parts.length >= 6) {
        const hasExplicitMin = parts.length >= 7 && parts[6] !== "";
        parsed.push(
          normalizeRecord({
            date: parts[0],
            model: parts[1],
            line: parts[2],
            process: parts[3],
            startTime: parts[4],
            endTime: parts[5],
            minutes: hasExplicitMin ? parts[6] : undefined,
            dept: parts[7] || "EQM",
            reason: parts.slice(8).join(" | ")
          })
        );
      }
    });
    return parsed;
  }

  function renderDataHtml() {
    return `
      <div class="lt-data-grid">
        <div class="lt-card">
          <h3>Nhập dữ liệu</h3>
          <div class="lt-chip-group">
            <button type="button" class="lt-chip ${state.dataMode === "MANUAL" ? "is-active" : ""}" onclick="window.SR_LOSSTIME.setDataMode('MANUAL')">Manual (Text)</button>
            <button type="button" class="lt-chip ${state.dataMode === "EXCEL" ? "is-active" : ""}" onclick="window.SR_LOSSTIME.setDataMode('EXCEL')">Nhập Excel</button>
            <button type="button" class="lt-chip ${state.dataMode === "AUTO" ? "is-active" : ""}" onclick="window.SR_LOSSTIME.setDataMode('AUTO')">Tự động</button>
          </div>
          ${
            state.dataMode === "MANUAL"
              ? `<textarea id="ltManualInput" class="lt-textarea" placeholder="2026-12-19 | MD S956 | MD 2 | lvdt | 09:22 | 10:02 | 40 | EQM | mô tả"></textarea>
                 <button type="button" class="lt-btn-primary" onclick="window.SR_LOSSTIME.saveManual()">Lưu dữ liệu</button>`
              : state.dataMode === "EXCEL"
              ? `<input type="file" accept=".csv,.xlsx,.xls" onchange="window.SR_LOSSTIME.handleExcelFile(this.files[0])" />
                 <p class="lt-hint">Hỗ trợ CSV / bảng xuất từ file mẫu Chi tiết Losstime.</p>`
              : `<div class="lt-auto-box">Kênh tự động (KakaoTalk / Agent) đang để sẵn khung cấu hình ở pha thiết kế sau.</div>`
          }
        </div>
        <div class="lt-card">
          <h3>Tải dữ liệu</h3>
          <div class="lt-range-row">
            <input type="date" id="ltExportFrom" value="${escapeHtml(state.exportFrom)}" onchange="window.SR_LOSSTIME.setExportRange()" />
            <span>→</span>
            <input type="date" id="ltExportTo" value="${escapeHtml(state.exportTo)}" onchange="window.SR_LOSSTIME.setExportRange()" />
          </div>
          <div class="lt-actions-row">
            <button type="button" class="lt-btn-primary" onclick="window.SR_LOSSTIME.exportCsv()">Tải Excel (CSV) Chi tiết</button>
            <button type="button" class="lt-chip" onclick="window.SR_LOSSTIME.downloadTemplate()">Tải file mẫu</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderView() {
    const host =
      document.getElementById("opsSystemView") ||
      document.getElementById("appMain") ||
      document.getElementById("app");
    if (!host) return;

    const opsBar = OPS_TABS.map(
      (t) => `<button type="button" class="lt-nav-pill ${t === "LOSSTIME" ? "is-active" : ""}" onclick="window.SR_LOSSTIME.switchOpsTab('${t}')">${t}</button>`
    ).join("");

    host.innerHTML = `
      <section class="lt-wrap">
        <div class="lt-topbar">
          <div class="lt-title">HỆ THỐNG VẬN HÀNH - ${escapeHtml(state.tabTitle)}</div>
          <div class="lt-top-actions">
            <span class="lt-sync">${escapeHtml(state.syncStatus)}</span>
            <button type="button" class="lt-btn-secondary" onclick="window.SR_LOSSTIME.goHome()">HOME</button>
            <button type="button" class="lt-chip" onclick="window.SR_LOSSTIME.downloadTemplate()">Tải file mẫu</button>
            <button type="button" class="lt-btn-success" onclick="window.SR_LOSSTIME.openExcelImport()">Nhập Excel</button>
          </div>
        </div>
        <div class="lt-ops-bar">${opsBar}</div>
        <div class="lt-main-tabs">
          <button type="button" class="lt-main-tab ${state.mainTab === "OVERVIEW" ? "is-active" : ""}" onclick="window.SR_LOSSTIME.setMainTab('OVERVIEW')">TỔNG QUAN</button>
          <button type="button" class="lt-main-tab ${state.mainTab === "DETAIL" ? "is-active" : ""}" onclick="window.SR_LOSSTIME.setMainTab('DETAIL')">CHI TIẾT LOSSTIME</button>
          <button type="button" class="lt-main-tab ${state.mainTab === "DATA" ? "is-active" : ""}" onclick="window.SR_LOSSTIME.setMainTab('DATA')">DỮ LIỆU</button>
        </div>
        <div class="lt-body">
          ${state.mainTab === "OVERVIEW" ? renderOverviewHtml() : state.mainTab === "DETAIL" ? renderDetailHtml() : renderDataHtml()}
        </div>
      </section>
    `;
  }

  async function render(title = "LOSSTIME") {
    state.tabTitle = title || "LOSSTIME";
    state.store = loadLocalStore();
    await loadScheduleMapping();
    renderView();
    const remote = await fetchServerStore();
    if (remote && remote.records.length) {
      const beforeJson = JSON.stringify(remote.records);
      const cleaned = normalizeStore(remote);
      state.store = cleaned;
      saveLocalStore(cleaned);
      if (JSON.stringify(cleaned.records) !== beforeJson) {
        await saveServerStore(cleaned);
      }
      renderView();
    }
  }

  window.SR_LOSSTIME = {
    render,
    exportImage: downloadElementAsImage,
    noop: () => {},
    switchOpsTab: (tabName) => {
      if (tabName === "LỊCH LÀM VIỆC" && window.SR_LICHLAMVIEC && typeof window.SR_LICHLAMVIEC.render === "function") {
        window.SR_LICHLAMVIEC.render("LỊCH LÀM VIỆC");
      } else if (typeof openOpsSystemFromHub === "function") {
        openOpsSystemFromHub(tabName);
      }
    },
    goHome: () => {
      if (typeof goHome === "function") goHome();
    },
    setMainTab: (t) => {
      state.mainTab = t;
      renderView();
    },
    setOverviewTab: (t) => {
      state.overviewTab = t;
      renderView();
    },
    setTimeMode: (m) => {
      state.timeMode = m;
      renderView();
    },
    drillFromTime: (type, val) => {
      state.detailWeekKey = type === "week" ? val : "";
      state.detailMonthKey = type === "month" ? val : "";
      state.detailDateKey = type === "day" ? val : "";
      state.mainTab = "DETAIL";
      renderView();
    },
    drillFromModel: (modelName) => {
      const { latestWeek } = getLatestWeekRecords();
      state.detailModel = modelName;
      state.detailWeekKey = latestWeek;
      state.detailMonthKey = "";
      state.detailDateKey = "";
      state.mainTab = "DETAIL";
      renderView();
    },
    drillFromLine: (lineName) => {
      const { latestWeek } = getLatestWeekRecords();
      state.detailLine = lineName;
      state.detailWeekKey = latestWeek;
      state.detailMonthKey = "";
      state.detailDateKey = "";
      state.mainTab = "DETAIL";
      renderView();
    },
    drillFromProcess: (processName) => {
      const { latestWeek } = getLatestWeekRecords();
      state.detailProcess = processName;
      state.detailWeekKey = latestWeek;
      state.detailMonthKey = "";
      state.detailDateKey = "";
      state.mainTab = "DETAIL";
      renderView();
    },
    drillFromDept: (deptName) => {
      const { latestWeek } = getLatestWeekRecords();
      state.detailDept = deptName;
      state.detailWeekKey = latestWeek;
      state.detailMonthKey = "";
      state.detailDateKey = "";
      state.mainTab = "DETAIL";
      renderView();
    },
    selectModelCompare: (m) => {
      state.selectedModelCompare = m;
      if (!state.recentModels.includes(m)) state.recentModels = [m, ...state.recentModels].slice(0, 6);
      renderView();
    },
    setModelCompareMode: (m) => {
      state.modelCompareMode = m;
      renderView();
    },
    selectLineCompare: (l) => {
      state.selectedLineCompare = l;
      if (!state.recentLines.includes(l)) state.recentLines = [l, ...state.recentLines].slice(0, 6);
      renderView();
    },
    setLineCompareMode: (m) => {
      state.lineCompareMode = m;
      renderView();
    },
    selectProcessCompare: (p) => {
      state.selectedProcessCompare = p;
      if (!state.recentProcesses.includes(p)) state.recentProcesses = [p, ...state.recentProcesses].slice(0, 6);
      renderView();
    },
    setProcessCompareMode: (m) => {
      state.processCompareMode = m;
      renderView();
    },
    selectDeptCompare: (d) => {
      state.selectedDeptCompare = d;
      if (!state.recentDepts.includes(d)) state.recentDepts = [d, ...state.recentDepts].slice(0, 6);
      renderView();
    },
    setDeptCompareMode: (m) => {
      state.deptCompareMode = m;
      renderView();
    },
    setDetailDept: (v) => {
      state.detailDept = v;
      renderView();
    },
    setDetailModel: (v) => {
      state.detailModel = v;
      renderView();
    },
    setDetailLine: (v) => {
      state.detailLine = v;
      renderView();
    },
    setDetailProcess: (v) => {
      state.detailProcess = v;
      renderView();
    },
    setDetailQuery: (v) => {
      state.detailQuery = v;
      renderView();
    },
    clearTimeDrill: () => {
      state.detailWeekKey = "";
      state.detailMonthKey = "";
      state.detailDateKey = "";
      renderView();
    },
    cleanAnomalies: async () => {
      const bad = state.store.records.filter((r) => Number(r.minutes) > 360);
      if (!bad.length) return;
      const ok =
        typeof confirm === "function"
          ? confirm(`Xóa ${bad.length} dòng bất thường (>360 phút), gồm ${bad.map((x) => `${x.date} ${x.minutes}p`).join(", ")}?`)
          : true;
      if (!ok) return;

      state.store.records = state.store.records.filter((r) => Number(r.minutes) <= 360);
      state.store.updatedAt = new Date().toISOString();
      await saveServerStore(state.store);
      renderView();
    },
    deleteRecordAt: async (index) => {
      if (index < 0 || index >= state.store.records.length) return;
      const target = state.store.records[index];
      const ok =
        typeof confirm === "function"
          ? confirm(`Xóa dòng ${target.date} | ${target.model} | ${target.minutes} phút?`)
          : true;
      if (!ok) return;

      state.store.records.splice(index, 1);
      state.store.updatedAt = new Date().toISOString();
      await saveServerStore(state.store);
      renderView();
    },
    setDataMode: (m) => {
      state.dataMode = m;
      renderView();
    },
    saveManual: async () => {
      const el = document.getElementById("ltManualInput");
      const items = parseManualText(el ? el.value : "");
      if (!items.length) return;
      state.store.records = [...state.store.records, ...items];
      state.store.updatedAt = new Date().toISOString();
      await saveServerStore(state.store);
      state.mainTab = "DETAIL";
      renderView();
    },
    openExcelImport: () => {
      state.mainTab = "DATA";
      state.dataMode = "EXCEL";
      renderView();
    },
    handleExcelFile: async (file) => {
      if (!file) return;
      const name = String(file.name || "").toLowerCase();
      let parsed = [];

      if (/\.(xlsx|xls|xlsm)$/i.test(name) && typeof XLSX !== "undefined") {
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: "array" });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });

        let headIdx = rows.findIndex((r) =>
          r.some((c) => /ngày|date|model/i.test(String(c || "")))
        );
        if (headIdx < 0) headIdx = 0;

        const header = (rows[headIdx] || []).map((h) => String(h || "").trim().toLowerCase());
        const findCol = (re, fallback) => {
          const i = header.findIndex((h) => re.test(h));
          return i >= 0 ? i : fallback;
        };

        const cDate = findCol(/ngày|date/, 0);
        const cModel = findCol(/model/, 1);
        const cLine = findCol(/line/, 2);
        const cProc = findCol(/công đoạn|cong doan|process|stage/, 3);
        const cStart = findCol(/bắt đầu|bat dau|start/, 4);
        const cEnd = findCol(/kết thúc|ket thuc|end/, 5);
        const cMin = findCol(/số phút|so phut|phút|minute|duration/, 6);
        const cDept = findCol(/bộ phận|bo phan|dept|department/, 7);
        const cReason = findCol(/nguyên nhân|nguyen nhan|reason|mô tả/, 8);

        parsed = rows
          .slice(headIdx + 1)
          .filter((r) => r.some((v) => String(v ?? "").trim() !== ""))
          .map((cols) =>
            normalizeRecord({
              date: cols[cDate],
              model: cols[cModel],
              line: cols[cLine],
              process: cols[cProc],
              startTime: cols[cStart],
              endTime: cols[cEnd],
              minutes: cols[cMin],
              dept: cols[cDept],
              reason: cols[cReason]
            })
          );
      } else {
        const text = await file.text();
        const rows = text.split(/\r?\n/).slice(1).filter(Boolean);
        parsed = rows.map((line) => {
          const cols = line.split(",").map((c) => c.replace(/^"|"$/g, "").trim());
          return normalizeRecord({
            date: cols[0],
            model: cols[1],
            line: cols[2],
            process: cols[3],
            startTime: cols[4],
            endTime: cols[5],
            minutes: cols[6],
            dept: cols[7],
            reason: cols[8]
          });
        });
      }

      parsed = parsed.filter((r) => {
        const blob = `${r.date} ${r.model} ${r.reason}`;
        if (/PK\u0003\u0004|docProps\/|xl\/worksheets\/|\[Content_Types\]\.xml/i.test(blob)) return false;
        return r.date || r.model || r.minutes > 0;
      });

      if (!parsed.length) return;

      const keyOf = (r) =>
        `${r.date}|${r.model}|${r.line}|${r.process}|${r.startTime}|${r.endTime}|${r.dept}|${r.reason}`;
      const validParsed = parsed.filter((r) => Number(r.minutes) <= 360);
      const merged = new Map();
      state.store.records.forEach((r) => merged.set(keyOf(r), r));
      validParsed.forEach((r) => merged.set(keyOf(r), r));
      state.store.records = [...merged.values()].sort((a, b) =>
        `${a.date} ${a.startTime} ${a.model}`.localeCompare(`${b.date} ${b.startTime} ${b.model}`)
      );
      state.store.updatedAt = new Date().toISOString();

      state.detailDept = "";
      state.detailModel = "";
      state.detailLine = "";
      state.detailProcess = "";
      state.detailQuery = "";
      state.detailWeekKey = "";
      state.detailMonthKey = "";
      state.detailDateKey = "";

      await saveServerStore(state.store);
      state.mainTab = "DETAIL";
      renderView();
    },
    setExportRange: () => {
      const f = document.getElementById("ltExportFrom");
      const t = document.getElementById("ltExportTo");
      state.exportFrom = f ? f.value : "";
      state.exportTo = t ? t.value : "";
    },
    exportCsv: () => {
      const rows = state.store.records.filter((r) => {
        if (state.exportFrom && r.date < state.exportFrom) return false;
        if (state.exportTo && r.date > state.exportTo) return false;
        return true;
      });
      const header = ["Ngày", "Model", "Line", "Công đoạn", "Bắt đầu", "Kết thúc", "Số phút", "Bộ phận", "Nguyên nhân"];
      const csv = [header, ...rows.map((r) => [r.date, r.model, r.line, r.process, r.startTime, r.endTime, r.minutes, r.dept, r.reason])]
        .map((line) => line.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))
        .join("\n");
      const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "chi-tiet-losstime.csv";
      a.click();
    },
    downloadTemplate: () => {
      const header = ["Ngày", "Model", "Line", "Công đoạn", "Bắt đầu", "Kết thúc", "Số phút", "Bộ phận", "Nguyên nhân"];
      const sample = ["2026-12-19", "MD S956", "MD 2", "lvdt", "09:22", "10:02", "40", "EQM", "mô tả"];
      const csv = [header, sample].map((l) => l.join(",")).join("\n");
      const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "mau-losstime.csv";
      a.click();
    }
  };
})(window);

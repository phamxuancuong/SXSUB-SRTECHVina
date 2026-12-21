/* =========================================================================
   LICHLAMVIEC.JS: TAB LỊCH LÀM VIỆC (HỆ THỐNG VẬN HÀNH)
   Lưu trữ riêng qua lichlamviecsave.json (/api/lichlamviec) + localStorage
   ========================================================================= */
(function (APP) {
  const STORAGE_KEY = "SR_SUB_LICHLAMVIEC_SAVE";
  const OPS_TABS = [
    "KẾ HOẠCH SẢN XUẤT",
    "BÁO CÁO SẢN LƯỢNG",
    "VẬT LIỆU/KIỂM KÊ",
    "CHẤT LƯỢNG",
    "AUDIT",
    "BẢNG TIN",
    "LỊCH LÀM VIỆC"
  ];

  const state = {
    data: { version: 1, updatedAt: null, records: [], notes: {} },
    filterYear: "",
    filterMonth: "",
    filterWeek: "",
    searchText: "",
    modalKey: null,
    modalDraftImage: ""
  };

  function cleanNoteEntry(entry) {
    if (!entry || typeof entry !== "object") return null;
    const text = String(entry.text ?? "").trim();
    const image = String(entry.image ?? "").trim();
    if (!text && !image) return null;
    return {
      text,
      image,
      updatedAt: entry.updatedAt || new Date().toISOString()
    };
  }

  function normalizeNotesMap(rawNotes) {
    const out = {};
    if (!rawNotes || typeof rawNotes !== "object") return out;
    for (const [k, v] of Object.entries(rawNotes)) {
      const cleaned = cleanNoteEntry(v);
      if (cleaned) out[k] = cleaned;
    }
    return out;
  }

  function normalizeStore(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    return {
      version: Number(src.version) || 1,
      updatedAt: src.updatedAt || null,
      records: Array.isArray(src.records) ? src.records : [],
      notes: normalizeNotesMap(src.notes)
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

  function formatDayCell(rawDay, rawYear, rawMonth) {
    if (typeof rawDay === "number" && window.XLSX && XLSX.SSF && rawDay > 31) {
      const dt = XLSX.SSF.parse_date_code(rawDay);
      if (dt && dt.d) return String(dt.d).padStart(2, "0");
    }
    if (rawDay instanceof Date && !isNaN(rawDay.getTime())) {
      return String(rawDay.getDate()).padStart(2, "0");
    }
    const str = String(rawDay ?? "").trim();
    if (!str) return "";
    const isoMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (isoMatch) return isoMatch[3].padStart(2, "0");
    const numMatch = str.match(/^(\d{1,2})$/);
    if (numMatch) return numMatch[1].padStart(2, "0");
    return str;
  }

  function parseExcelDateParts(rawYear, rawMonth, rawWeek, rawDay) {
    const yearStr = String(rawYear ?? "").trim();
    const monthStr = String(rawMonth ?? "").trim();
    const weekStr = String(rawWeek ?? "").trim();
    const dayStr = formatDayCell(rawDay, yearStr, monthStr);

    const yNum = Number(yearStr) || 0;
    const mNum = Number(monthStr) || 0;
    const dNum = Number(dayStr) || 0;
    const iso = yNum && mNum && dNum
      ? `${yNum}-${String(mNum).padStart(2, "0")}-${String(dNum).padStart(2, "0")}`
      : "";

    return {
      year: yearStr,
      month: monthStr,
      week: weekStr,
      day: dayStr,
      date: iso
    };
  }

  function makeRecordKey(rec, idx = 0) {
    const parts = [rec.year, rec.month, rec.week, rec.day, rec.dow]
      .map(v => String(v ?? "").trim())
      .filter(Boolean);
    return parts.length ? parts.join("_") : `row_${idx}`;
  }

  function makeNoteKey(recKey, shift) {
    return `${recKey}__${shift}`;
  }

  function normalizeShiftStatus(val) {
    const s = String(val ?? "").trim().toUpperCase();
    if (s === "OFF" || s === "0" || s === "FALSE" || s === "NGHỈ") return "OFF";
    if (s === "ON" || s === "1" || s === "TRUE" || s === "LÀM") return "ON";
    return s || "ON";
  }

  function isSunday(rec) {
    const dow = String(rec.dow || "").trim().toLowerCase();
    return ["cn", "sun", "sunday", "chủ nhật", "chu nhat", "일", "일요일"].includes(dow);
  }

  function hashPalette(str, palettes) {
    const s = String(str || "");
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return palettes[h % palettes.length];
  }

  const YEAR_COLORS = ["#1e3a8a", "#0f766e", "#6d28d9", "#9a3412"];
  const MONTH_COLORS = ["#eff6ff", "#f0fdf4", "#fefce8", "#fdf2f8", "#f0f9ff", "#f5f3ff"];
  const WEEK_BORDERS = ["#2563eb", "#0d9488", "#d97706", "#7c3aed", "#db2777"];

  function parseWorkbookToRecords(workbook, existingNotes = {}) {
    const firstSheet = workbook.SheetNames[0];
    const ws = workbook.Sheets[firstSheet];
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
    const records = [];
    const nextNotes = {};
    const nowIso = new Date().toISOString();

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (!Array.isArray(r) || r.every(c => String(c ?? "").trim() === "")) continue;
      const c0 = String(r[0] ?? "").trim().toLowerCase();
      if (i === 0 && (c0 === "năm" || c0 === "nam" || c0 === "year")) continue;

      // Cột: 0=Năm, 1=Tháng, 2=Tuần, 3=Ngày, 4=Thứ, 5=Ca Ngày, 6=Note, 7=Ca đêm, 8=Note
      const dateParts = parseExcelDateParts(r[0], r[1], r[2], r[3]);
      const dayShift = normalizeShiftStatus(r[5] || "ON");
      const nightShift = normalizeShiftStatus(r[7] || "OFF");

      const rec = {
        year: dateParts.year,
        month: dateParts.month,
        week: dateParts.week,
        day: dateParts.day,
        date: dateParts.date,
        dow: String(r[4] ?? "").trim(),
        dayShift,
        nightShift
      };

      if (!rec.year && !rec.month && !rec.day && !rec.dow) continue;

      const key = makeRecordKey(rec, records.length);
      const noteDay = String(r[6] ?? "").trim();
      const noteNight = String(r[8] ?? "").trim();

      const dayNoteKey = makeNoteKey(key, "day");
      const oldDay = cleanNoteEntry(existingNotes[dayNoteKey]);
      if (noteDay) {
        nextNotes[dayNoteKey] = { text: noteDay, image: oldDay?.image || "", updatedAt: nowIso };
      } else if (oldDay?.image) {
        nextNotes[dayNoteKey] = oldDay;
      }

      const nightNoteKey = makeNoteKey(key, "night");
      const oldNight = cleanNoteEntry(existingNotes[nightNoteKey]);
      if (noteNight) {
        nextNotes[nightNoteKey] = { text: noteNight, image: oldNight?.image || "", updatedAt: nowIso };
      } else if (oldNight?.image) {
        nextNotes[nightNoteKey] = oldNight;
      }

      records.push(rec);
    }

    return { records, notes: nextNotes };
  }

  async function fetchServerData() {
    if (typeof isServerMode !== "undefined" && isServerMode) {
      try {
        const resp = await fetch("/api/lichlamviec", {
          headers: typeof getAuthHeaders === "function" ? getAuthHeaders() : {}
        });
        if (resp.ok) {
          const payload = await resp.json();
          if (payload && payload.data) {
            state.data = normalizeStore(payload.data);
            saveLocalStore(state.data);
            return;
          }
        }
      } catch (_) {}
    }
    state.data = loadLocalStore();
  }

  async function persistStore(nextStore) {
    state.data = normalizeStore({
      ...nextStore,
      updatedAt: new Date().toISOString()
    });
    saveLocalStore(state.data);

    if (typeof isServerMode !== "undefined" && isServerMode) {
      const resp = await fetch("/api/lichlamviec", {
        method: "POST",
        headers: typeof getAuthHeaders === "function"
          ? getAuthHeaders({ "Content-Type": "application/json" })
          : { "Content-Type": "application/json" },
        body: JSON.stringify({ data: state.data })
      });
      const out = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(out.error || "Lưu lichlamviecsave.json thất bại");
      }
    }
  }

  function showToast(msg, isErr = false) {
    const el = document.getElementById("llvToast");
    if (!el) return;
    el.style.display = "block";
    el.style.background = isErr ? "#fee2e2" : "#dcfce7";
    el.style.color = isErr ? "#991b1b" : "#14532d";
    el.textContent = msg;
  }

  function renderNoteCell(rec, idx, shift) {
    const recKey = makeRecordKey(rec, idx);
    const noteKey = makeNoteKey(recKey, shift);
    const entry = cleanNoteEntry(state.data.notes[noteKey]);

    if (entry) {
      return `
        <button type="button" class="llv-note-detail" title="Xem chi tiết ghi chú"
          onclick="window.SR_LICHLAMVIEC.openNoteModal('${encodeURIComponent(recKey)}','${shift}')">
          chi tiết
        </button>
      `;
    }
    return `
      <button type="button" class="llv-note-dash" title="Nhấn để thêm ghi chú hoặc ảnh"
        onclick="window.SR_LICHLAMVIEC.openNoteModal('${encodeURIComponent(recKey)}','${shift}')">
        —
      </button>
    `;
  }

  function renderShiftBadge(status) {
    const st = normalizeShiftStatus(status);
    const cls = st === "OFF" ? "llv-shift-off" : "llv-shift-on";
    return `<span class="llv-shift-badge ${cls}">${st}</span>`;
  }

  function compareRecordsDesc(a, b) {
    const dateA = String(a.date || "");
    const dateB = String(b.date || "");
    if (dateA && dateB && dateA !== dateB) {
      return dateB.localeCompare(dateA);
    }
    const yDiff = (Number(b.year) || 0) - (Number(a.year) || 0);
    if (yDiff !== 0) return yDiff;
    const mDiff = (Number(b.month) || 0) - (Number(a.month) || 0);
    if (mDiff !== 0) return mDiff;
    const wDiff = (Number(b.week) || 0) - (Number(a.week) || 0);
    if (wDiff !== 0) return wDiff;
    const dDiff = (Number(b.day) || 0) - (Number(a.day) || 0);
    if (dDiff !== 0) return dDiff;
    return String(b.date || "").localeCompare(String(a.date || ""));
  }

  function getFilteredRecords() {
    return state.data.records
      .filter(r => {
        if (state.filterYear && String(r.year) !== state.filterYear) return false;
        if (state.filterMonth && String(r.month) !== state.filterMonth) return false;
        if (state.filterWeek && String(r.week) !== state.filterWeek) return false;
        if (state.searchText) {
          const q = state.searchText.toLowerCase();
          const hay = `${r.year} ${r.month} ${r.week} ${r.day} ${r.dow} ${r.dayShift} ${r.nightShift}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort(compareRecordsDesc);
  }

  function renderTableRows(records) {
    if (!records.length) {
      return `
        <tr>
          <td colspan="9" style="padding:20px;color:#64748b;font-size:14px;">
            Chưa có dữ liệu Lịch làm việc. Nhấn <b>Tải file mẫu</b> để lấy Excel, điền dữ liệu rồi bấm <b>Nhập Excel</b>.
          </td>
        </tr>
      `;
    }

    return records.map((rec, idx) => {
      const sun = isSunday(rec);
      const yearColor = hashPalette(rec.year, YEAR_COLORS);
      const monthBg = hashPalette(rec.month, MONTH_COLORS);
      const weekBorder = hashPalette(rec.week, WEEK_BORDERS);

      const dayStyle = sun ? "color:#dc2626;font-weight:900;" : "font-weight:700;";
      const dowStyle = sun ? "color:#dc2626;font-weight:900;" : "font-weight:700;";

      return `
        <tr style="background:${monthBg};border-left:4px solid ${weekBorder};">
          <td style="color:${yearColor};font-weight:900;">${rec.year || ""}</td>
          <td style="font-weight:800;">${rec.month || ""}</td>
          <td style="border-right:2px solid ${weekBorder};font-weight:800;">${rec.week || ""}</td>
          <td style="${dayStyle}">${rec.day || ""}</td>
          <td style="${dowStyle}">${rec.dow || ""}</td>
          <td>${renderShiftBadge(rec.dayShift)}</td>
          <td>${renderNoteCell(rec, idx, "day")}</td>
          <td>${renderShiftBadge(rec.nightShift)}</td>
          <td>${renderNoteCell(rec, idx, "night")}</td>
        </tr>
      `;
    }).join("");
  }

  function paint() {
    const main = document.getElementById("appMain");
    if (!main) return;
    if (typeof setDataNavVisible === "function") setDataNavVisible(false);

    const years = [...new Set(state.data.records.map(r => String(r.year || "")).filter(Boolean))]
      .sort((a, b) => (Number(b) || 0) - (Number(a) || 0));
    const months = [...new Set(state.data.records.map(r => String(r.month || "")).filter(Boolean))]
      .sort((a, b) => (Number(b) || 0) - (Number(a) || 0));
    const weeks = [...new Set(state.data.records.map(r => String(r.week || "")).filter(Boolean))]
      .sort((a, b) => (Number(b) || 0) - (Number(a) || 0));
    const filtered = getFilteredRecords();

    const opsSubNavHtml = `
      <div class="sub-tabs-bar" style="margin-bottom:14px;">
        ${OPS_TABS.map(t => `
          <button type="button" class="sub-tab-btn ${t === "LỊCH LÀM VIỆC" ? "active" : ""}"
            onclick="window.SR_LICHLAMVIEC.goOpsTab('${t}')">${t}</button>
        `).join("")}
      </div>
    `;

    main.innerHTML = `
      <div class="view-container">
        <div class="view-header">
          <div class="view-title">HỆ THỐNG VẬN HÀNH - LỊCH LÀM VIỆC</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <button type="button" class="btn btn-cancel" onclick="renderHubScreen()">🏠 HOME</button>
            <button type="button" class="btn btn-excel" onclick="window.SR_LICHLAMVIEC.downloadTemplate()">⬇ Tải file mẫu</button>
            <label class="btn btn-save" style="cursor:pointer;margin:0;">
              📥 Nhập Excel
              <input type="file" accept=".xlsx,.xls,.csv" style="display:none;" onchange="window.SR_LICHLAMVIEC.handleExcelUpload(event)" />
            </label>
          </div>
        </div>

        ${opsSubNavHtml}

        <div class="filter-bar">
          <select class="date-input" onchange="window.SR_LICHLAMVIEC.setFilter('filterYear', this.value)">
            <option value="">Tất cả Năm</option>
            ${years.map(y => `<option value="${y}" ${state.filterYear === y ? "selected" : ""}>${y}</option>`).join("")}
          </select>
          <select class="date-input" onchange="window.SR_LICHLAMVIEC.setFilter('filterMonth', this.value)">
            <option value="">Tất cả Tháng</option>
            ${months.map(m => `<option value="${m}" ${state.filterMonth === m ? "selected" : ""}>Tháng ${m}</option>`).join("")}
          </select>
          <select class="date-input" onchange="window.SR_LICHLAMVIEC.setFilter('filterWeek', this.value)">
            <option value="">Tất cả Tuần</option>
            ${weeks.map(w => `<option value="${w}" ${state.filterWeek === w ? "selected" : ""}>Tuần ${w}</option>`).join("")}
          </select>
          <input type="text" class="date-input" placeholder="Tìm ngày / thứ / ON-OFF..."
            value="${state.searchText}" oninput="window.SR_LICHLAMVIEC.setFilter('searchText', this.value)" />
          <span style="margin-left:auto;font-size:12px;color:#475569;font-weight:700;">
            Lưu tại: lichlamviecsave.json | Số dòng: ${filtered.length}
          </span>
        </div>

        <div id="llvToast" class="toast-msg"></div>

        <div class="table-wrap">
          <table class="po-detail-table llv-table">
            <thead>
              <tr>
                <th>Năm</th>
                <th>Tháng</th>
                <th>Tuần</th>
                <th>Ngày</th>
                <th>Thứ</th>
                <th>Ca Ngày</th>
                <th>Note</th>
                <th>Ca đêm</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>${renderTableRows(filtered)}</tbody>
          </table>
        </div>
      </div>

      <div id="llvNoteModal" class="llv-modal-backdrop" style="display:none;" onclick="if(event.target===this) window.SR_LICHLAMVIEC.closeNoteModal()">
        <div class="llv-modal-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <div id="llvNoteTitle" style="font-size:16px;font-weight:900;color:#1e3a8a;">GHI CHÚ LỊCH LÀM VIỆC</div>
            <button type="button" class="mini-auth-btn" onclick="window.SR_LICHLAMVIEC.closeNoteModal()">✕ Đóng</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:10px;">
            <label style="font-size:12px;font-weight:700;color:#334155;">Nội dung chi tiết</label>
            <textarea id="llvNoteText" rows="4" class="date-input" style="width:100%;resize:vertical;" placeholder="Nhập ghi chú ca làm việc..."></textarea>
            <label style="font-size:12px;font-weight:700;color:#334155;">Tải ảnh đính kèm</label>
            <input type="file" accept="image/*" onchange="window.SR_LICHLAMVIEC.handleNoteImage(event)" />
            <div id="llvNotePreview" style="text-align:center;"></div>
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:6px;">
              <button type="button" class="btn btn-cancel" onclick="window.SR_LICHLAMVIEC.clearNote()">Xóa note</button>
              <button type="button" class="btn btn-save" onclick="window.SR_LICHLAMVIEC.saveNote()">Lưu</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  async function render(activeSubTab = "LỊCH LÀM VIỆC") {
    if (activeSubTab && activeSubTab !== "LỊCH LÀM VIỆC") {
      if (typeof openOpsSystemFromHub === "function") openOpsSystemFromHub(activeSubTab);
      return;
    }
    await fetchServerData();
    paint();
  }

  function setFilter(field, value) {
    state[field] = value;
    paint();
  }

  function goOpsTab(tabName) {
    if (tabName === "LỊCH LÀM VIỆC") {
      render("LỊCH LÀM VIỆC");
      return;
    }
    if (typeof openOpsSystemFromHub === "function") {
      openOpsSystemFromHub(tabName);
    }
  }

  function downloadTemplate() {
    if (!window.XLSX) {
      showToast("Chưa tải được thư viện XLSX.", true);
      return;
    }
    const sample = [
      ["Năm", "Tháng", "Tuần", "Ngày", "Thứ", "Ca Ngày", "Note", "Ca đêm", "Note"],
      [2026, 12, 49, "01", "Ba", "ON", "", "ON", ""],
      [2026, 12, 49, "05", "Bảy", "ON", "Molding", "ON", "Molding"],
      [2026, 12, 49, "06", "CN", "OFF", "", "OFF", ""]
    ];
    const ws = XLSX.utils.aoa_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "LichLamViec");
    XLSX.writeFile(wb, "Mau_Lich_Lam_Viec.xlsx");
  }

  async function handleExcelUpload(event) {
    const file = event.target.files && event.target.files[0];
    event.target.value = "";
    if (!file || !window.XLSX) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const { records, notes } = parseWorkbookToRecords(wb, state.data.notes);
      if (!records.length) {
        showToast("File Excel không có dòng dữ liệu hợp lệ.", true);
        return;
      }
      await persistStore({ ...state.data, records, notes });
      paint();
      showToast(`Đã nhập ${records.length} dòng từ ${file.name} và lưu vào lichlamviecsave.json.`);
    } catch (err) {
      showToast("Lỗi nhập Excel: " + err.message, true);
    }
  }

  function openNoteModal(encodedKey, shift) {
    const recKey = decodeURIComponent(encodedKey);
    const noteKey = makeNoteKey(recKey, shift);
    const entry = cleanNoteEntry(state.data.notes[noteKey]) || { text: "", image: "" };
    state.modalKey = noteKey;
    state.modalDraftImage = entry.image || "";

    const modal = document.getElementById("llvNoteModal");
    const title = document.getElementById("llvNoteTitle");
    const ta = document.getElementById("llvNoteText");
    const prev = document.getElementById("llvNotePreview");
    if (!modal || !ta || !prev) return;

    title.textContent = `GHI CHÚ - ${recKey} (${shift === "day" ? "Ca Ngày" : "Ca Đêm"})`;
    ta.value = entry.text || "";
    prev.innerHTML = state.modalDraftImage
      ? `<img src="${state.modalDraftImage}" style="max-width:100%;max-height:220px;border-radius:8px;border:1px solid #cbd5e1;" />`
      : "";
    modal.style.display = "flex";
  }

  function closeNoteModal() {
    const modal = document.getElementById("llvNoteModal");
    if (modal) modal.style.display = "none";
    state.modalKey = null;
    state.modalDraftImage = "";
  }

  function handleNoteImage(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      state.modalDraftImage = String(reader.result || "");
      const prev = document.getElementById("llvNotePreview");
      if (prev) {
        prev.innerHTML = `<img src="${state.modalDraftImage}" style="max-width:100%;max-height:220px;border-radius:8px;border:1px solid #cbd5e1;" />`;
      }
    };
    reader.readAsDataURL(file);
  }

  async function saveNote() {
    if (!state.modalKey) return;
    const ta = document.getElementById("llvNoteText");
    const text = ta ? ta.value.trim() : "";
    const nextNotes = { ...state.data.notes };
    if (!text && !state.modalDraftImage) {
      delete nextNotes[state.modalKey];
    } else {
      nextNotes[state.modalKey] = {
        text,
        image: state.modalDraftImage,
        updatedAt: new Date().toISOString()
      };
    }
    try {
      await persistStore({ ...state.data, notes: nextNotes });
      closeNoteModal();
      paint();
      showToast("Đã lưu ghi chú vào lichlamviecsave.json.");
    } catch (err) {
      showToast("Lỗi lưu ghi chú: " + err.message, true);
    }
  }

  async function clearNote() {
    if (!state.modalKey) return;
    const nextNotes = { ...state.data.notes };
    delete nextNotes[state.modalKey];
    try {
      await persistStore({ ...state.data, notes: nextNotes });
      closeNoteModal();
      paint();
      showToast("Đã xóa ghi chú.");
    } catch (err) {
      showToast("Lỗi xóa ghi chú: " + err.message, true);
    }
  }

  const api = {
    render,
    setFilter,
    goOpsTab,
    downloadTemplate,
    handleExcelUpload,
    openNoteModal,
    closeNoteModal,
    handleNoteImage,
    saveNote,
    clearNote
  };

  window.SR_LICHLAMVIEC = api;
  if (APP && typeof APP.registerModule === "function") {
    APP.registerModule("lichLamViec", api);
  }
})(window.SR_APP || {});

/* =========================================================================
   LOSSTIME.JS: TAB LOSSTIME (HỆ THỐNG VẬN HÀNH)
   Đặt sau tab BÁO CÁO SẢN LƯỢNG, sub-tab CHI TIẾT LOSSTIME
   Lưu trữ riêng qua losstime-save.json (/api/losstime) + localStorage
   ========================================================================= */
(function (APP) {
  const STORAGE_KEY = "SR_SUB_LOSSTIME_SAVE";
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

  const state = {
    data: { version: 1, updatedAt: null, records: [] },
    subTab: "CHI TIẾT LOSSTIME",
    filterDept: "",
    filterModel: "",
    searchText: ""
  };

  function normalizeStore(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    return {
      version: Number(src.version) || 1,
      updatedAt: src.updatedAt || null,
      records: Array.isArray(src.records) ? src.records : []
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

  function formatExcelDate(val) {
    if (typeof val === "number" && window.XLSX && XLSX.SSF) {
      const dt = XLSX.SSF.parse_date_code(val);
      if (dt && dt.y && dt.m && dt.d) {
        return `${dt.y}-${String(dt.m).padStart(2, "0")}-${String(dt.d).padStart(2, "0")}`;
      }
    }
    if (val instanceof Date && !isNaN(val.getTime())) {
      return `${val.getFullYear()}-${String(val.getMonth() + 1).padStart(2, "0")}-${String(val.getDate()).padStart(2, "0")}`;
    }
    return String(val ?? "").trim();
  }

  function formatExcelTime(val) {
    if (typeof val === "number" && val >= 0 && val < 1 && window.XLSX && XLSX.SSF) {
      const dt = XLSX.SSF.parse_date_code(val);
      if (dt) {
        const hh = String(dt.H || 0).padStart(2, "0");
        const mm = String(dt.M || 0).padStart(2, "0");
        return `${hh}:${mm}`;
      }
    }
    return String(val ?? "").trim();
  }

  function calcMinutes(startStr, endStr, rawMinutes) {
    const num = Number(String(rawMinutes ?? "").replace(/,/g, "").trim());
    if (!isNaN(num) && String(rawMinutes ?? "").trim() !== "") return num;

    const m1 = String(startStr || "").match(/^(\d{1,2}):(\d{2})$/);
    const m2 = String(endStr || "").match(/^(\d{1,2}):(\d{2})$/);
    if (!m1 || !m2) return 0;

    let t1 = Number(m1[1]) * 60 + Number(m1[2]);
    let t2 = Number(m2[1]) * 60 + Number(m2[2]);
    if (t2 < t1) t2 += 24 * 60;
    return t2 - t1;
  }

  function parseWorkbookToRecords(workbook) {
    const firstSheet = workbook.SheetNames[0];
    const ws = workbook.Sheets[firstSheet];
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
    const records = [];

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (!Array.isArray(r)) continue;
      // Bỏ dòng tiêu đề/mô tả của file mẫu nếu có
      const joined = r.map(c => String(c ?? "").trim().toLowerCase()).join(" ");
      if (!joined) continue;
      if (joined.includes("thiết lập thêm tab loss time") || joined.includes("tap nhỏ: chi tiết losstime") || joined.includes("là bảng có dữ liệu thống kê")) {
        continue;
      }

      const startIdx = String(r[0] ?? "").trim() === "" && String(r[1] ?? "").trim().toLowerCase() === "ngày" ? 1 : 0;
      const col0 = String(r[startIdx] ?? "").trim().toLowerCase();
      if (col0 === "ngày" || col0 === "date") continue;

      const date = formatExcelDate(r[startIdx]);
      const model = String(r[startIdx + 1] ?? "").trim();
      const line = String(r[startIdx + 2] ?? "").trim();
      const stage = String(r[startIdx + 3] ?? "").trim();
      const startTime = formatExcelTime(r[startIdx + 4]);
      const endTime = formatExcelTime(r[startIdx + 5]);
      const minutes = calcMinutes(startTime, endTime, r[startIdx + 6]);
      const dept = String(r[startIdx + 7] ?? "").trim();
      const reason = String(r[startIdx + 8] ?? "").trim();

      if (!date && !model && !line && !stage && !reason) continue;
      records.push({ date, model, line, stage, startTime, endTime, minutes, dept, reason });
    }
    return records;
  }

  async function fetchServerData() {
    if (typeof isServerMode !== "undefined" && isServerMode) {
      try {
        const resp = await fetch("/api/losstime", {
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
      const resp = await fetch("/api/losstime", {
        method: "POST",
        headers: typeof getAuthHeaders === "function"
          ? getAuthHeaders({ "Content-Type": "application/json" })
          : { "Content-Type": "application/json" },
        body: JSON.stringify({ data: state.data })
      });
      const out = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(out.error || "Lưu losstime-save.json thất bại");
      }
    }
  }

  function showToast(msg, isErr = false) {
    const el = document.getElementById("ltToast");
    if (!el) return;
    el.style.display = "block";
    el.style.background = isErr ? "#fee2e2" : "#dcfce7";
    el.style.color = isErr ? "#991b1b" : "#14532d";
    el.textContent = msg;
  }

  function getFilteredRecords() {
    return state.data.records.filter(r => {
      if (state.filterDept && String(r.dept || "") !== state.filterDept) return false;
      if (state.filterModel && String(r.model || "") !== state.filterModel) return false;
      if (state.searchText) {
        const q = state.searchText.toLowerCase();
        const hay = `${r.date} ${r.model} ${r.line} ${r.stage} ${r.dept} ${r.reason}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderTableRows(records) {
    if (!records.length) {
      return `
        <tr>
          <td colspan="9" style="padding:22px;color:#64748b;font-size:14px;">
            Chưa có dữ liệu LOSSTIME. Nhấn <b>Tải file mẫu</b> hoặc <b>Nhập Excel</b> để cập nhật.
          </td>
        </tr>
      `;
    }
    return records.map(r => `
      <tr>
        <td style="font-weight:700;white-space:nowrap;">${r.date || ""}</td>
        <td style="font-weight:700;">${r.model || ""}</td>
        <td>${r.line || ""}</td>
        <td>${r.stage || ""}</td>
        <td>${r.startTime || ""}</td>
        <td>${r.endTime || ""}</td>
        <td style="font-weight:800;color:#dc2626;">${Number(r.minutes || 0).toLocaleString("en-US")}</td>
        <td style="font-weight:700;color:#1e3a8a;">${r.dept || ""}</td>
        <td class="text-left">${r.reason || ""}</td>
      </tr>
    `).join("");
  }

  function paint() {
    const main = document.getElementById("appMain");
    if (!main) return;
    if (typeof setDataNavVisible === "function") setDataNavVisible(false);

    const depts = [...new Set(state.data.records.map(r => String(r.dept || "")).filter(Boolean))];
    const models = [...new Set(state.data.records.map(r => String(r.model || "")).filter(Boolean))];
    const filtered = getFilteredRecords();
    const totalMinutes = filtered.reduce((sum, r) => sum + (Number(r.minutes) || 0), 0);

    const opsSubNavHtml = `
      <div class="sub-tabs-bar" style="margin-bottom:12px;">
        ${OPS_TABS.map(t => `
          <button type="button" class="sub-tab-btn ${t === "LOSSTIME" ? "active" : ""}"
            onclick="window.SR_LOSSTIME.goOpsTab('${t}')">${t}</button>
        `).join("")}
      </div>
    `;

    const miniTabsHtml = `
      <div class="sub-tabs-bar" style="margin-bottom:14px;border-bottom:none;padding-bottom:0;">
        <button type="button" class="sub-tab-btn active">CHI TIẾT LOSSTIME</button>
      </div>
    `;

    main.innerHTML = `
      <div class="view-container">
        <div class="view-header">
          <div class="view-title">HỆ THỐNG VẬN HÀNH - LOSSTIME</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <button type="button" class="btn btn-cancel" onclick="renderHubScreen()">🏠 HOME</button>
            <button type="button" class="btn btn-excel" onclick="window.SR_LOSSTIME.downloadTemplate()">⬇ Tải file mẫu</button>
            <label class="btn btn-save" style="cursor:pointer;margin:0;">
              📥 Nhập Excel
              <input type="file" accept=".xlsx,.xls,.csv" style="display:none;" onchange="window.SR_LOSSTIME.handleExcelUpload(event)" />
            </label>
          </div>
        </div>

        ${opsSubNavHtml}
        ${miniTabsHtml}

        <div class="filter-bar">
          <select class="date-input" onchange="window.SR_LOSSTIME.setFilter('filterDept', this.value)">
            <option value="">Tất cả Bộ phận</option>
            ${depts.map(d => `<option value="${d}" ${state.filterDept === d ? "selected" : ""}>${d}</option>`).join("")}
          </select>
          <select class="date-input" onchange="window.SR_LOSSTIME.setFilter('filterModel', this.value)">
            <option value="">Tất cả Model</option>
            ${models.map(m => `<option value="${m}" ${state.filterModel === m ? "selected" : ""}>${m}</option>`).join("")}
          </select>
          <input type="text" class="date-input" placeholder="Tìm ngày / line / công đoạn / nguyên nhân..."
            value="${state.searchText}" oninput="window.SR_LOSSTIME.setFilter('searchText', this.value)" />
          <span style="margin-left:auto;font-size:12px;color:#475569;font-weight:700;">
            Lưu tại: losstime-save.json | Dòng: ${filtered.length} | Tổng Loss: ${totalMinutes.toLocaleString("en-US")} phút
          </span>
        </div>

        <div id="ltToast" class="toast-msg"></div>

        <div class="table-wrap">
          <table class="po-detail-table">
            <thead>
              <tr>
                <th>Ngày</th>
                <th>Model</th>
                <th>Line</th>
                <th>Công đoạn</th>
                <th>Bắt đầu</th>
                <th>Kết thúc</th>
                <th>Số phút</th>
                <th>Bộ phận</th>
                <th>Nguyên nhân</th>
              </tr>
            </thead>
            <tbody>${renderTableRows(filtered)}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  async function render(activeSubTab = "LOSSTIME") {
    if (activeSubTab && activeSubTab !== "LOSSTIME") {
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
    if (tabName === "LOSSTIME") {
      render("LOSSTIME");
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
      ["Ngày", "Model", "Line", "Công đoạn", "Bắt đầu", "Kết thúc", "Số phút", "Bộ phận", "Nguyên nhân"],
      ["2026-12-19", "SUB-A", "Line 1", "Molding", "08:00", "08:15", 15, "EQM", "Kẹt khuôn"]
    ];
    const ws = XLSX.utils.aoa_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "CHI TIET LOSSTIME");
    XLSX.writeFile(wb, "Mau_Losstime.xlsx");
  }

  async function handleExcelUpload(event) {
    const file = event.target.files && event.target.files[0];
    event.target.value = "";
    if (!file || !window.XLSX) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const records = parseWorkbookToRecords(wb);
      if (!records.length) {
        showToast("File Excel không có dòng dữ liệu LOSSTIME hợp lệ.", true);
        return;
      }
      await persistStore({ ...state.data, records });
      paint();
      showToast(`Đã nhập ${records.length} dòng từ ${file.name} và lưu vào losstime-save.json.`);
    } catch (err) {
      showToast("Lỗi nhập Excel: " + err.message, true);
    }
  }

  const api = {
    render,
    setFilter,
    goOpsTab,
    downloadTemplate,
    handleExcelUpload
  };

  window.SR_LOSSTIME = api;
  if (APP && typeof APP.registerModule === "function") {
    APP.registerModule("lossTime", api);
  }
})(window.SR_APP || {});
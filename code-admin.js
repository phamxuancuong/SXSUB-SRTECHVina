/* =========================================================================
   TAB 3: NHẬP DỮ LIỆU & IMPORT EXCEL TỔNG / TỪNG MỤC / KPI / NHÂN LỰC
   ========================================================================= */
function renderTab3Input() {
  if (!CURRENT_USER) {
    openAuthModal("login");
    return;
  }

  const canManual = hasPerm("canManualInput");
  const canExcelNew = hasPerm("canImportNewExcel");
  const canEditOld = hasPerm("canEditOldData");
  const canAnyExcel = canExcelNew || canEditOld;
  const todayStr = new Date().toISOString().slice(0, 10);

  document.getElementById("appMain").innerHTML = `
    <div class="view-container">
      <div class="view-header">
        <div class="view-title">NHẬP DỮ LIỆU SẢN XUẤT</div>
        <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
          <div style="background:#f8fafc; border:1px solid #cbd5e1; padding:4px 10px; border-radius:6px; display:flex; align-items:center; gap:8px;">
            <span style="font-size:13px; font-weight:700; color:#1d3587;">Tải file Excel Tổng:</span>
            <input type="file" id="masterExcelInput" accept=".xlsx, .xls" style="font-size:12px;" ${canAnyExcel ? "" : "disabled"} onchange="handleMasterExcelUpload(event)" />
          </div>
          <div style="background:#f8fafc; border:1px solid #cbd5e1; padding:4px 10px; border-radius:6px; display:flex; align-items:center; gap:8px;">
            <span style="font-size:13px; font-weight:700; color:#1d3587;">Tải file Dữ liệu gốc KPI:</span>
            <input type="file" id="kpiExcelInput" accept=".xlsx, .xls" style="font-size:12px;" ${canAnyExcel ? "" : "disabled"} onchange="handleKpiExcelUpload(event)" />
          </div>
          <div style="background:#f8fafc; border:1px solid #cbd5e1; padding:4px 10px; border-radius:6px; display:flex; align-items:center; gap:8px;">
            <span style="font-size:13px; font-weight:700; color:#1d3587;">Tải file Nhân lực & Sale per son:</span>
            <input type="file" id="hrExcelInput" accept=".xlsx, .xls" style="font-size:12px;" ${canAnyExcel ? "" : "disabled"} onchange="handleNhanLucExcelUpload(event)" />
          </div>
          <button class="btn btn-edit" ${canEditOld ? "" : "disabled style='opacity:0.45; cursor:not-allowed;'"} onclick="handleEditClick()">Sửa</button>
          <button class="btn btn-save" ${(canManual || canEditOld) ? "" : "disabled style='opacity:0.45; cursor:not-allowed;'"} onclick="handleSaveInput()">Lưu</button>
          <button class="btn btn-cancel" onclick="handleCancelInput()">Hủy</button>
        </div>
      </div>

      <div class="filter-bar">
        <label class="fw-bold" for="inputDate">Chọn ngày nhập dữ liệu:</label>
        <input type="date" id="inputDate" class="date-input" value="${todayStr}" onchange="loadExistingValuesForDate()" />
        <span id="editNotice" style="margin-left:16px; color:#d97706; font-weight:700; font-size:13px;"></span>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Hạng mục</th>
              <th>Sheet lưu trữ trong Excel</th>
              <th>Plan Qty (Kế hoạch)</th>
              <th>OK Qty (Đạt)</th>
              <th>Tải Excel riêng cho hạng mục</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="fw-bold text-left">Ontime</td>
              <td>Ontime.Ranking</td>
              <td><input type="number" id="plan_ontime" class="input-cell" ${canManual ? "" : "disabled"} placeholder="Nhập Plan..." /></td>
              <td><input type="number" id="ok_ontime" class="input-cell" ${canManual ? "" : "disabled"} placeholder="Nhập OK..." /></td>
              <td>
                <input type="file" id="file_ontime" accept=".xlsx, .xls" style="display:none;" onchange="handleCategoryExcelUpload('ontime', event)" />
                <button class="btn btn-excel" ${canAnyExcel ? "" : "disabled style='opacity:0.45; cursor:not-allowed;'"} onclick="document.getElementById('file_ontime').click()">Chọn file Ontime</button>
              </td>
            </tr>
            <tr>
              <td class="fw-bold text-left">ML CKD, Pcell</td>
              <td>ML CKD,Pcell.Ranking</td>
              <td><input type="number" id="plan_ckd_pcell" class="input-cell" ${canManual ? "" : "disabled"} placeholder="Nhập Plan..." /></td>
              <td><input type="number" id="ok_ckd_pcell" class="input-cell" ${canManual ? "" : "disabled"} placeholder="Nhập OK..." /></td>
              <td>
                <input type="file" id="file_ckd_pcell" accept=".xlsx, .xls" style="display:none;" onchange="handleCategoryExcelUpload('ckd_pcell', event)" />
                <button class="btn btn-excel" ${canAnyExcel ? "" : "disabled style='opacity:0.45; cursor:not-allowed;'"} onclick="document.getElementById('file_ckd_pcell').click()">Chọn file CKD/Pcell</button>
              </td>
            </tr>
            <tr>
              <td class="fw-bold text-left">ML SVC</td>
              <td>ML SVC.Ranking</td>
              <td><input type="number" id="plan_ml_svc" class="input-cell" ${canManual ? "" : "disabled"} placeholder="Nhập Plan..." /></td>
              <td><input type="number" id="ok_ml_svc" class="input-cell" ${canManual ? "" : "disabled"} placeholder="Nhập OK..." /></td>
              <td>
                <input type="file" id="file_ml_svc" accept=".xlsx, .xls" style="display:none;" onchange="handleCategoryExcelUpload('ml_svc', event)" />
                <button class="btn btn-excel" ${canAnyExcel ? "" : "disabled style='opacity:0.45; cursor:not-allowed;'"} onclick="document.getElementById('file_ml_svc').click()">Chọn file ML SVC</button>
              </td>
            </tr>
            <tr>
  <td class="fw-bold text-left">Sale Per Son SUB</td>
  <td>SALE PERSON THEO ITEM FILE OK (SUB)</td>
  <td>
    <select id="week_sub_sp" class="input-cell" style="width:110px; text-align:center;" ${canManual ? "" : "disabled"} onchange="loadExistingValuesForDate()">
      <option value="W48">W48</option>
      <option value="W49" selected>W49</option>
      <option value="W50">W50</option>
      <option value="W51">W51</option>
      <option value="W52">W52</option>
    </select>
  </td>
  <td>
    <input type="number" step="0.01" id="target_sub_sp" class="input-cell" ${canManual ? "" : "disabled"} placeholder="Mục tiêu Sale..." />
  </td>
  <td>
    <input type="file" id="file_sub_sp" accept=".xlsx, .xls" style="display:none;" onchange="handleKpiExcelUpload(event)" />
    <button class="btn btn-excel" ${canAnyExcel ? "" : "disabled style='opacity:0.45; cursor:not-allowed;'"} onclick="document.getElementById('file_sub_sp').click()">Chọn file Sale Per Son SUB</button>
  </td>
</tr>
<tr>
  <td class="fw-bold text-left">Sale Per Son SUB Total</td>
  <td>SALE PERSON THEO ITEM FILE OK (G.TOTAL)</td>
  <td>
    <select id="week_total_sp" class="input-cell" style="width:110px; text-align:center;" ${canManual ? "" : "disabled"} onchange="loadExistingValuesForDate()">
      <option value="W48">W48</option>
      <option value="W49" selected>W49</option>
      <option value="W50">W50</option>
      <option value="W51">W51</option>
      <option value="W52">W52</option>
    </select>
  </td>
  <td>
    <input type="number" step="0.01" id="target_total_sp" class="input-cell" ${canManual ? "" : "disabled"} placeholder="Mục tiêu Sale..." />
  </td>
  <td>
    <input type="file" id="file_total_sp" accept=".xlsx, .xls" style="display:none;" onchange="handleKpiExcelUpload(event)" />
    <button class="btn btn-excel" ${canAnyExcel ? "" : "disabled style='opacity:0.45; cursor:not-allowed;'"} onclick="document.getElementById('file_total_sp').click()">Chọn file Sale Per Son Total</button>
  </td>
</tr>
            <tr>
              <td class="fw-bold text-left">Nhân lực / Kế hoạch (BPSX & Sale per son)</td>
              <td>Dữ liệu (Tổng nhân lực, ST, Sale per son, Kế hoạch)</td>
              <td colspan="2" style="color:#64748b; font-size:13px; font-weight:600;">Nạp từ file Excel Tỷ lệ nhân lực BPSX và sale per son</td>
              <td>
                <input type="file" id="file_nhan_luc_kh" accept=".xlsx, .xls" style="display:none;" onchange="handleNhanLucExcelUpload(event)" />
                <button class="btn btn-excel" ${canAnyExcel ? "" : "disabled style='opacity:0.45; cursor:not-allowed;'"} onclick="document.getElementById('file_nhan_luc_kh').click()">Chọn file Nhân lực/Kế hoạch</button>
              </td>
            </tr>
            <tr>
              <td class="fw-bold text-left">Hiệu suất Model (KPI SX SUB)</td>
              <td>Hiệu suất Model (Wxx)</td>
              <td colspan="2" style="color:#64748b; font-size:13px; font-weight:600;">Nạp từ file Excel 2026 New Hiệu suất xưởng SUB</td>
              <td>
                <input type="file" id="file_hieu_suat" accept=".xlsx, .xls" style="display:none;" onchange="handleHieuSuatExcelUpload(event)" />
                <button class="btn btn-excel" ${canAnyExcel ? "" : "disabled style='opacity:0.45; cursor:not-allowed;'"} onclick="document.getElementById('file_hieu_suat').click()">Chọn file Hiệu suất</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div id="saveFeedback" class="toast-msg"></div>
    </div>
  `;
  loadExistingValuesForDate();
}

function showInputToast(msg, type = "success") {
  const fb = document.getElementById("saveFeedback");
  if (!fb) return;
  fb.style.display = "block";
  if (type === "error") {
    fb.style.background = "#fee2e2";
    fb.style.color = "#b91c1c";
  } else {
    fb.style.background = "#dcfce7";
    fb.style.color = "#15803d";
  }
  fb.textContent = msg;
}

function loadExistingValuesForDate() {
  const dateVal = document.getElementById("inputDate")?.value;
  if (!dateVal) return;

  if (isEditOldUnlocked) {
    ["ontime", "ckd_pcell", "ml_svc"].forEach(k => {
      const found = (DB[k] || []).find(r => r.date === dateVal);
      const pEl = document.getElementById(`plan_${k}`);
      const oEl = document.getElementById(`ok_${k}`);
      if (pEl) pEl.value = found ? found.plan : "";
      if (oEl) oEl.value = found ? found.ok : "";
    });
  }

  const weeklyTargets = KPI_DB?.targets?.weekly_targets || {};
  const wSubEl = document.getElementById("week_sub_sp");
  const tSubEl = document.getElementById("target_sub_sp");
  const wTotEl = document.getElementById("week_total_sp");
  const tTotEl = document.getElementById("target_total_sp");

  if (wSubEl && tSubEl) {
    const subVal = weeklyTargets.SUB?.[wSubEl.value];
    tSubEl.value = subVal !== undefined ? subVal : "";
  }
  if (wTotEl && tTotEl) {
    const totVal = weeklyTargets.G_TOTAL?.[wTotEl.value];
    tTotEl.value = totVal !== undefined ? totVal : "";
  }
}

function parseHieuSuatWorkbook(workbook) {
  const weeks = {};
  const matchedSheets = (workbook.SheetNames || []).filter(n =>
    /hiệu suất model/i.test(n)
  );

  for (const sheetName of matchedSheets) {
    const ws = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null });
    if (!rows || rows.length < 9) continue;

    const weekMatch = sheetName.match(/(?:^|[\s(])(W\d+)(?:[\s)]|$)/i);
    const weekCode = weekMatch ? weekMatch[1].toUpperCase() : sheetName.trim();

    function parseHieuSuatWorkbook(workbook) {
  const weeks = {};
  const matchedSheets = (workbook.SheetNames || []).filter(n =>
    /hiệu suất model/i.test(n)
  );

  const normalizeMetric = (raw) => {
    const t = String(raw ?? "").trim().toUpperCase().replace(/\s+/g, "");
    if (!t) return "";
    if (t === "OP" || t.includes("MAN") || t.includes("NHÂN LỰC")) return "OP";
    if (t === "UPH" || t.includes("S/P") || t.includes("SP/H")) return "UPH";
    if (t === "NEED" || t.includes("CẦN") || t.includes("REQ")) return "NEED";
    return "";
  };

  for (const sheetName of matchedSheets) {
    const ws = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null });
    if (!rows || rows.length < 3) continue;

    const weekMatch = sheetName.match(/(?:^|[\s(])(W\d+)(?:[\s)]|$)/i);
    const weekCode = weekMatch ? weekMatch[1].toUpperCase() : sheetName.trim();

    // 1. Tìm hàng metric (OP / UPH / NEED) trong 15 dòng đầu
    let metricRowIdx = -1;
    let bestMetricHits = 0;
    const scanLimit = Math.min(rows.length, 15);
    for (let r = 0; r < scanLimit; r++) {
      const row = rows[r] || [];
      let hits = 0;
      for (let c = 1; c < row.length; c++) {
        if (normalizeMetric(row[c])) hits++;
      }
      if (hits > bestMetricHits) {
        bestMetricHits = hits;
        metricRowIdx = r;
      }
    }

    // Fallback nếu không tìm thấy dòng metric riêng
    if (metricRowIdx === -1) metricRowIdx = 6;
    const stageRowIdx = metricRowIdx > 0 ? metricRowIdx - 1 : 0;

    const rowMetric = rows[metricRowIdx] || [];
    const rowStageRaw = rows[stageRowIdx] || [];
    const rowStagePrev = stageRowIdx > 0 ? (rows[stageRowIdx - 1] || []) : [];

    // Fill-forward tên công đoạn theo chiều ngang (do merge cell trong Excel)
    const maxCols = Math.max(rowStageRaw.length, rowMetric.length, rowStagePrev.length);
    const filledStage = [];
    let curStage = "";
    for (let c = 0; c < maxCols; c++) {
      const s1 = String(rowStageRaw[c] ?? "").trim();
      const s2 = String(rowStagePrev[c] ?? "").trim();
      const candidate = s1 || s2;
      if (candidate && !/^(op|uph|need|model|no\.?|stt)$/i.test(candidate)) {
        curStage = candidate;
      }
      filledStage[c] = curStage || `Cột ${c + 1}`;
    }

    const stages = [];
    for (let c = 1; c < maxCols; c++) {
      const metric = normalizeMetric(rowMetric[c]);
      if (metric) {
        stages.push({
          col: c,
          metric,
          stage: filledStage[c]
        });
      }
    }

    // 2. Xác định cột Model và dòng bắt đầu dữ liệu
    let modelCol = 1;
    for (let r = 0; r < Math.min(rows.length, metricRowIdx + 1); r++) {
      const row = rows[r] || [];
      const foundIdx = row.findIndex(v => /model/i.test(String(v ?? "")));
      if (foundIdx >= 0) {
        modelCol = foundIdx;
        break;
      }
    }

    const dataStartRow = metricRowIdx + 1;
    const items = [];
    for (let r = dataStartRow; r < rows.length; r++) {
      const row = rows[r] || [];
      const model = String(row[modelCol] ?? row[1] ?? row[0] ?? "").trim();
      if (!model || /^(total|tổng|sum|grand total|model)$/i.test(model)) continue;

      const stageValues = {};
      for (const st of stages) {
        const val = row[st.col];
        if (val === null || val === undefined || val === "") continue;
        if (!stageValues[st.stage]) stageValues[st.stage] = {};
        stageValues[st.stage][st.metric] = val;
      }
      items.push({ model, stages: stageValues });
    }

    weeks[weekCode] = {
      sheetName,
      updatedAt: new Date().toISOString(),
      items
    };
  }

  return weeks;
}

    const items = [];
    for (let r = 8; r < rows.length; r++) {
      const row = rows[r] || [];
      const model = String(row[1] ?? row[0] ?? "").trim();
      if (!model) continue;

      const stageValues = {};
      for (const st of stages) {
        const val = row[st.col];
        if (val === null || val === undefined || val === "") continue;
        if (!stageValues[st.stage]) stageValues[st.stage] = {};
        stageValues[st.stage][st.metric] = val;
      }
      items.push({ model, stages: stageValues });
    }

    weeks[weekCode] = {
      sheetName,
      updatedAt: new Date().toISOString(),
      items
    };
  }

  return weeks;
}

function handleHieuSuatExcelUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  if (!hasPerm("canImportNewExcel") && !hasPerm("canEditOldData")) {
    showInputToast("Tài khoản của bạn chưa được cấp quyền nhập dữ liệu Excel.", "error");
    return;
  }

  const reader = new FileReader();
  reader.onload = async function(e) {
    try {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: "array", cellDates: true });
      const parsedWeeks = parseHieuSuatWorkbook(workbook);
      const weekKeys = Object.keys(parsedWeeks);
      if (weekKeys.length === 0) {
        throw new Error("Không tìm thấy sheet 'Hiệu suất model' hợp lệ.");
      }

      const mergedWeeks = {
        ...(HIEU_SUAT_DB?.weeks || {}),
        ...parsedWeeks
      };
      const allWeekKeys = Object.keys(mergedWeeks).sort(
        (a, b) => (parseInt(a.replace(/\D+/g, ""), 10) || 0) - (parseInt(b.replace(/\D+/g, ""), 10) || 0)
      );
      const nextHieuSuat = {
        version: 1,
        latestWeek: allWeekKeys[allWeekKeys.length - 1] || "",
        weeks: mergedWeeks
      };

      HIEU_SUAT_DB = nextHieuSuat;
      if (typeof HIEU_SUAT_STORAGE_KEY !== "undefined") {
        localStorage.setItem(HIEU_SUAT_STORAGE_KEY, JSON.stringify(HIEU_SUAT_DB));
      }
      if (typeof syncHieuSuatToServer === "function") {
        await syncHieuSuatToServer(HIEU_SUAT_DB);
      }

      appendDataHistoryLog(
        "THÊM DỮ LIỆU",
        `Import Excel [Hiệu suất Model] từ file ${file.name}`,
        `Tuần: ${weekKeys.join(", ")}`
      );

      showInputToast(
        `Đã đọc dữ liệu Hiệu suất (${weekKeys.join(", ")}) từ file ${file.name}.`,
        "success"
      );
    } catch (err) {
      showInputToast("Lỗi khi đọc file Hiệu suất Model: " + err.message, "error");
    } finally {
      event.target.value = "";
    }
  };
  reader.readAsArrayBuffer(file);
}

function handleNhanLucExcelUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  if (!hasPerm("canImportNewExcel") && !hasPerm("canEditOldData")) {
    showInputToast("Tài khoản của bạn chưa được cấp quyền nhập dữ liệu Excel.", "error");
    return;
  }

  const reader = new FileReader();
  reader.onload = async function(e) {
    try {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: "array", cellDates: true });
      const parsedHr = parseNhanLucKeHoachWorkbook(workbook);
      if (!parsedHr.records || parsedHr.records.length === 0) {
        throw new Error("Không tìm thấy dữ liệu hợp lệ trong sheet Dữ liệu.");
      }

      await syncToServer("excel", DB, KPI_DB, parsedHr);
      NHAN_LUC_DB = parsedHr;
      localStorage.setItem(NHAN_LUC_STORAGE_KEY, JSON.stringify(NHAN_LUC_DB));

      appendDataHistoryLog(
        "THÊM DỮ LIỆU",
        `Import Excel [Nhân lực / Kế hoạch] từ file ${file.name}`,
        `Sheet: ${parsedHr.sheetName} (${parsedHr.records.length} mốc)`
      );

      showInputToast(`Đã cập nhật dữ liệu Nhân lực/Kế hoạch từ file ${file.name} (${parsedHr.records.length} mốc)!`, "success");
      switchTab("tab_hr_plan");
    } catch (err) {
      showInputToast("Lỗi khi đọc/lưu file Nhân lực & Sale per son: " + err.message, "error");
    } finally {
      event.target.value = "";
    }
  };
  reader.readAsArrayBuffer(file);
}

function handleTieuChuanQlsxUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  if (!hasPerm("canImportNewExcel") && !hasPerm("canEditOldData")) {
    showInputToast("Tài khoản của bạn chưa được cấp quyền nhập dữ liệu Excel.", "error");
    return;
  }

  const reader = new FileReader();
  reader.onload = async function(e) {
    try {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: "array" });
      const nextDb = JSON.parse(JSON.stringify(DB));
      nextDb.tieu_chuan_qlsx = parseTieuChuanQlsxWorkbook(workbook);

      await syncToServer("excel", nextDb, KPI_DB, NHAN_LUC_DB);
      DB = nextDb;
      localStorage.setItem("SR_SUB_OFFLINE_DB", JSON.stringify(DB));

      appendDataHistoryLog(
        "THÊM DỮ LIỆU",
        `Import Excel [Tiêu chuẩn QLSX] từ file ${file.name}`,
        "Cập nhật Sơ đồ vận hành / Tiêu chuẩn / Hiện tại"
      );

      showInputToast(`Đã lưu dữ liệu Tiêu chuẩn QLSX lên server từ file ${file.name}!`, "success");
      switchTab("tab_other");
    } catch (err) {
      showInputToast("Lỗi khi đọc/lưu file Tiêu chuẩn QLSX: " + err.message, "error");
    } finally {
      event.target.value = "";
    }
  };
  reader.readAsArrayBuffer(file);
}

function handleKpiExcelUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  if (!hasPerm("canImportNewExcel") && !hasPerm("canEditOldData")) {
    showInputToast("Tài khoản của bạn chưa được cấp quyền nhập dữ liệu Excel.", "error");
    return;
  }

  const reader = new FileReader();
  reader.onload = async function(e) {
    try {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: "array" });
      const targetSheetName = workbook.SheetNames.find(n =>
        n.toLowerCase().includes("sale person theo item")
      ) || workbook.SheetNames[0];

      const parsedSections = parseKpiSheet(workbook.Sheets[targetSheetName]);
      const nextKpi = {
        version: 1,
        sections: parsedSections,
        targets: KPI_DB?.targets || { sub_week: 28, total_week: 30, next_week_target: "30" }
      };

      await syncToServer("excel", DB, nextKpi, NHAN_LUC_DB);
      KPI_DB = nextKpi;
      localStorage.setItem("SR_SUB_KPI_DB", JSON.stringify(KPI_DB));

      appendDataHistoryLog(
        "THÊM DỮ LIỆU",
        `Import Excel [KPI Sales Person] từ file ${file.name}`,
        `Sheet: ${targetSheetName}`
      );

      showInputToast(`Đã lưu dữ liệu KPI (${targetSheetName}) lên server từ file ${file.name}!`, "success");
      switchTab("tab2");
    } catch (err) {
      showInputToast("Lỗi khi đọc/lưu file Excel KPI: " + err.message, "error");
    } finally {
      event.target.value = "";
    }
  };
  reader.readAsArrayBuffer(file);
}

function handleCategoryExcelUpload(catKey, event) {
  const file = event.target.files[0];
  if (!file) return;
  if (!hasPerm("canImportNewExcel") && !hasPerm("canEditOldData")) {
    showInputToast("Tài khoản của bạn chưa được cấp quyền nhập dữ liệu Excel.", "error");
    return;
  }

  const reader = new FileReader();
  reader.onload = async function(e) {
    try {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: "array" });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = parseHorizontalSheet(firstSheet);

      if (rows.length > 0) {
        const nextDb = JSON.parse(JSON.stringify(DB));
        nextDb[catKey] = rows;
        await syncToServer("excel", nextDb, KPI_DB, NHAN_LUC_DB);
        DB = nextDb;
        localStorage.setItem("SR_SUB_OFFLINE_DB", JSON.stringify(DB));

        appendDataHistoryLog(
          "THÊM DỮ LIỆU",
          `Import Excel hạng mục [${catKey}] từ file ${file.name}`,
          `Số bản ghi: ${rows.length}`
        );

        showInputToast(`Đã lưu dữ liệu ${catKey} (${rows.length} bản ghi) lên server từ file ${file.name}!`, "success");
      } else {
        showInputToast("File Excel không có dữ liệu hợp lệ.", "error");
      }
    } catch (err) {
      showInputToast("Lỗi khi đọc/lưu file Excel: " + err.message, "error");
    } finally {
      event.target.value = "";
    }
  };
  reader.readAsArrayBuffer(file);
}

function handleMasterExcelUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  if (!hasPerm("canImportNewExcel") && !hasPerm("canEditOldData")) {
    showInputToast("Tài khoản của bạn chưa được cấp quyền nhập dữ liệu Excel.", "error");
    return;
  }

  const reader = new FileReader();
  reader.onload = async function(e) {
    try {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: "array" });
      const sheetNames = workbook.SheetNames;
      const nextDb = JSON.parse(JSON.stringify(DB));
      let nextKpi = KPI_DB ? JSON.parse(JSON.stringify(KPI_DB)) : loadKpiFromStorageOrFallback();
      let nextHr = NHAN_LUC_DB ? JSON.parse(JSON.stringify(NHAN_LUC_DB)) : null;

      let updatedCount = 0;

      const findSheet = (keywords) => {
        const lowerKw = keywords.map(k => k.toLowerCase());
        return sheetNames.find(name => {
          const n = name.toLowerCase();
          return lowerKw.some(k => n.includes(k));
        });
      };

      const sOntime = findSheet(["ontime.ranking", "ontime"]);
      if (sOntime) {
        nextDb.ontime = parseHorizontalSheet(workbook.Sheets[sOntime]);
        updatedCount++;
      }

      const sCkd = findSheet(["ckd", "pcell"]);
      if (sCkd) {
        nextDb.ckd_pcell = parseHorizontalSheet(workbook.Sheets[sCkd]);
        updatedCount++;
      }

      const sSvc = findSheet(["ml svc", "svc.ranking", "svc"]);
      if (sSvc) {
        nextDb.ml_svc = parseHorizontalSheet(workbook.Sheets[sSvc]);
        updatedCount++;
      }

      const parsePoList = (sheet) => {
        const raw = XLSX.utils.sheet_to_json(sheet, { defval: "" });
        return raw.map(r => {
          const pDateRaw = r["Plan Date"] ?? r["Plan date"] ?? r["plan date"] ?? "";
          let normDate = "";
          if (typeof pDateRaw === "number" && pDateRaw > 20000) {
            const dt = new Date(Math.floor(pDateRaw - 25569) * 86400 * 1000);
            normDate = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
          } else if (pDateRaw instanceof Date && !isNaN(pDateRaw)) {
            normDate = `${pDateRaw.getFullYear()}-${String(pDateRaw.getMonth() + 1).padStart(2, "0")}-${String(pDateRaw.getDate()).padStart(2, "0")}`;
          } else if (String(pDateRaw).trim()) {
            const parsed = new Date(String(pDateRaw).trim());
            if (!isNaN(parsed)) {
              normDate = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`;
            } else {
              normDate = String(pDateRaw).trim().slice(0, 10);
            }
          }
          return { ...r, _normPlanDate: normDate };
        });
      };

      const sPoOntime = findSheet(["po ontime", "ontime po"]);
      if (sPoOntime) {
        nextDb.po_ontime = parsePoList(workbook.Sheets[sPoOntime]);
        updatedCount++;
      }

      const sPoCkd = findSheet(["po ckd", "ckd po", "pcell po"]);
      if (sPoCkd) {
        nextDb.po_ckd_pcell = parsePoList(workbook.Sheets[sPoCkd]);
        updatedCount++;
      }

      const sPoSvc = findSheet(["po svc", "svc po"]);
      if (sPoSvc) {
        nextDb.po_svc = parsePoList(workbook.Sheets[sPoSvc]);
        updatedCount++;
      }

      const sKpi = findSheet(["sale person theo item"]);
      if (sKpi) {
        nextKpi = {
          version: 1,
          sections: parseKpiSheet(workbook.Sheets[sKpi]),
          targets: nextKpi?.targets || { sub_week: 28, total_week: 30, next_week_target: "30" }
        };
        updatedCount++;
      }

      const sHrData = findSheet(["dữ liệu", "du lieu"]);
      if (sHrData && (findSheet(["tỷ lệ nhân lực", "sale per son"]) || sheetNames.some(n => n.toLowerCase().includes("hướng dẫn")))) {
        const hrParsed = parseNhanLucKeHoachWorkbook(workbook);
        if (hrParsed.records && hrParsed.records.length > 0) {
          nextHr = hrParsed;
          updatedCount++;
        }
      }

      if (findSheet(["sơ đồ", "tiêu chuẩn", "hiện tại"])) {
        nextDb.tieu_chuan_qlsx = parseTieuChuanQlsxWorkbook(workbook);
        updatedCount++;
      }

      if (updatedCount > 0) {
        await syncToServer("excel", nextDb, nextKpi, nextHr);
        DB = nextDb;
        KPI_DB = nextKpi;
        if (nextHr) {
          NHAN_LUC_DB = nextHr;
          localStorage.setItem(NHAN_LUC_STORAGE_KEY, JSON.stringify(NHAN_LUC_DB));
        }
        localStorage.setItem("SR_SUB_OFFLINE_DB", JSON.stringify(DB));
        localStorage.setItem("SR_SUB_KPI_DB", JSON.stringify(KPI_DB));

        appendDataHistoryLog(
          "THÊM DỮ LIỆU",
          `Import file Excel Tổng [${file.name}]`,
          `Cập nhật ${updatedCount} hạng mục/sheet`
        );

        showInputToast(`Đã lưu thành công lên server ${updatedCount} hạng mục/sheet từ file ${file.name}!`, "success");
      } else {
        showInputToast("Không tìm thấy sheet phù hợp trong file Excel.", "error");
      }
    } catch (err) {
      showInputToast("Lỗi khi đọc/lưu file Excel Tổng: " + err.message, "error");
    } finally {
      event.target.value = "";
    }
  };
  reader.readAsArrayBuffer(file);
}

function handleEditClick() {
  if (!hasPerm("canEditOldData")) {
    showInputToast("Bạn không có quyền Sửa dữ liệu cũ.", "error");
    return;
  }
  isEditOldUnlocked = true;
  document.getElementById("editNotice").textContent = "Đang bật chế độ SỬA dữ liệu cũ (chọn ngày để tải dữ liệu).";
  loadExistingValuesForDate();
}

async function handleSaveInput() {
  const canManual = hasPerm("canManualInput");
  const canEditOld = hasPerm("canEditOldData");
  if (!canManual && !canEditOld) {
    showInputToast("Tài khoản của bạn không có quyền Lưu dữ liệu.", "error");
    return;
  }

  const dateVal = document.getElementById("inputDate")?.value;
  if (!dateVal) {
    showInputToast("Vui lòng chọn ngày nhập dữ liệu.", "error");
    return;
  }

  const dt = new Date(dateVal + "T00:00:00");
  const year = dt.getFullYear();
  const month = dt.getMonth() + 1;
  const week = Math.ceil((((dt - new Date(dt.getFullYear(), 0, 1)) / 86400000) + new Date(dt.getFullYear(), 0, 1).getDay() + 1) / 7);
  const dowNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const dow = dowNames[dt.getDay()];

  let baseDb = DB;
  let baseKpi = KPI_DB || loadKpiFromStorageOrFallback();

  if (isServerMode) {
    try {
      const latestResp = await fetch("/api/data", { headers: getAuthHeaders() });
      if (latestResp.ok) {
        const latestPayload = await latestResp.json();
        if (latestPayload?.db) baseDb = latestPayload.db;
        if (latestPayload?.kpi) baseKpi = latestPayload.kpi;
      }
    } catch (_) {}
  }

  const nextDb = JSON.parse(JSON.stringify(baseDb));
  const nextKpi = JSON.parse(JSON.stringify(baseKpi));
  nextKpi.sections = nextKpi.sections || {};

  let hasAnyEntry = false;
  ["ontime", "ckd_pcell", "ml_svc"].forEach(catKey => {
    const pRaw = document.getElementById(`plan_${catKey}`)?.value;
    const oRaw = document.getElementById(`ok_${catKey}`)?.value;
    if (pRaw !== "" && oRaw !== "") {
      hasAnyEntry = true;
      const plan = Number(pRaw);
      const ok = Number(oRaw);
      const ng = Math.max(0, plan - ok);
      const rate = plan > 0 ? ok / plan : 1;
      const status = ng === 0 ? "ON" : "OFF";

      const list = nextDb[catKey] || [];
      const existingIdx = list.findIndex(r => r.date === dateVal);
      const record = { year, month, week, date: dateVal, dow, plan, ok, ng, rate, status };

      if (existingIdx >= 0) list[existingIdx] = record;
      else list.push(record);
      nextDb[catKey] = list;
    }
  });
  nextKpi.sections = nextKpi.sections || {};

  const weekSubSp = document.getElementById("week_sub_sp")?.value || `W${week}`;
  const targetSubSp = document.getElementById("target_sub_sp")?.value;
  const weekTotalSp = document.getElementById("week_total_sp")?.value || `W${week}`;
  const targetTotSp = document.getElementById("target_total_sp")?.value;

  nextKpi.targets = nextKpi.targets || {};
  nextKpi.targets.weekly_targets = nextKpi.targets.weekly_targets || { SUB: {}, G_TOTAL: {} };
  nextKpi.targets.weekly_targets.SUB = nextKpi.targets.weekly_targets.SUB || {};
  nextKpi.targets.weekly_targets.G_TOTAL = nextKpi.targets.weekly_targets.G_TOTAL || {};

  const changedSummary = [];

  if (targetSubSp !== "" && !isNaN(Number(targetSubSp))) {
    hasAnyEntry = true;
    const v = Number(targetSubSp);
    nextKpi.targets.weekly_targets.SUB[weekSubSp] = v;
    if (weekSubSp === `W${week}`) {
      nextKpi.targets.sub_week = v;
    }
    changedSummary.push(`Mục tiêu SUB ${weekSubSp}: ${v}`);
  }

  if (targetTotSp !== "" && !isNaN(Number(targetTotSp))) {
    hasAnyEntry = true;
    const v = Number(targetTotSp);
    nextKpi.targets.weekly_targets.G_TOTAL[weekTotalSp] = v;
    nextKpi.targets.total_week = v;
    nextKpi.targets.latest_target_week = weekTotalSp;
    changedSummary.push(`Mục tiêu G.TOTAL ${weekTotalSp}: ${v}`);
  }

  if (!hasAnyEntry) {
    showInputToast("Vui lòng nhập ít nhất một cặp Plan/OK hoặc mục tiêu Sale theo tuần trước khi Lưu.", "error");
    return;
  }

  const saveBtn = document.querySelector(".btn-save");
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.dataset.origText = saveBtn.textContent;
    saveBtn.textContent = "Đang lưu...";
  }
  try {
    const wasEditOld = isEditOldUnlocked;
    await syncToServer("manual", nextDb, nextKpi, NHAN_LUC_DB);
    isEditOldUnlocked = false;
    const editNoticeEl = document.getElementById("editNotice");
    if (editNoticeEl) editNoticeEl.textContent = "";
    DB = nextDb;
    KPI_DB = nextKpi;
    localStorage.setItem("SR_SUB_OFFLINE_DB", JSON.stringify(DB));
    localStorage.setItem("SR_SUB_KPI_DB", JSON.stringify(KPI_DB));

    appendDataHistoryLog(
      wasEditOld ? "SỬA DỮ LIỆU" : "NHẬP TAY",
      `Lưu dữ liệu ngày ${dateVal}${changedSummary.length ? " (" + changedSummary.join(", ") + ")" : ""}`,
      `Tuần ${weekSubSp} / W${week}/${year}`
    );

    showInputToast(`Đã lưu dữ liệu ngày ${dateVal} thành công!`, "success");
  } catch (err) {
    showInputToast("Lỗi khi lưu dữ liệu: " + err.message, "error");
  }
}

function handleCancelInput() {
  ["ontime", "ckd_pcell", "ml_svc"].forEach(k => {
    const pEl = document.getElementById(`plan_${k}`);
    const oEl = document.getElementById(`ok_${k}`);
    if (pEl) pEl.value = "";
    if (oEl) oEl.value = "";
  });
  ["target_sub_sp", "target_total_sp"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  const wSub = document.getElementById("week_sub_sp");
  const wTot = document.getElementById("week_total_sp");
  if (wSub) wSub.value = "W49";
  if (wTot) wTot.value = "W49";
  const fb = document.getElementById("saveFeedback");
  if (fb) fb.style.display = "none";
}

/* =========================================================================
   TAB QUẢN TRỊ ADMIN (PHÊ DUYỆT USER & PHÂN QUYỀN)
   ========================================================================= */
async function renderTabAdmin() {
  if (!CURRENT_USER || !CURRENT_USER.isSuperAdmin) {
    switchTab("tab1");
    return;
  }

  document.getElementById("appMain").innerHTML = `
    <div class="view-container">
      <div class="view-header">
        <div class="view-title">QUẢN TRỊ TÀI KHOẢN & PHÂN QUYỀN (ADMIN)</div>
        <button class="btn btn-ok" onclick="switchTab('tab1')">OK</button>
      </div>
      <div id="adminUsersContainer" style="color:#475569; font-weight:700;">Đang tải danh sách tài khoản...</div>
    </div>
  `;

  try {
    const resp = await fetch("/api/auth/users", { headers: getAuthHeaders() });
    const data = await resp.json();
    if (!resp.ok) {
      document.getElementById("adminUsersContainer").innerHTML =
        `<div style="color:#b91c1c; font-weight:700;">${data.error || "Không thể tải danh sách tài khoản."}</div>`;
      return;
    }

    const pending = data.pendingRequests || data.pending || [];
    const users = data.users || [];

    const pendingHtml = pending.length === 0
      ? `<div style="padding:12px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; color:#64748b;">Không có tài khoản nào đang chờ phê duyệt.</div>`
      : `
        <div class="table-wrap">
          <table class="po-detail-table">
            <thead>
              <tr>
                <th>Họ tên</th>
                <th>Mã NV</th>
                <th>Username</th>
                <th>Bộ phận</th>
                <th>Thành viên</th>
                <th>Khu vực</th>
                <th>Ngày đăng ký</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              ${pending.map(u => `
                <tr>
                  <td class="fw-bold">${u.fullName}</td>
                  <td>${u.empCode}</td>
                  <td class="fw-bold">${u.username}</td>
                  <td>${u.department}</td>
                  <td>${u.memberRole}</td>
                  <td>${u.area}</td>
                  <td>${(u.createdAt || "").slice(0, 10)}</td>
                  <td style="white-space:nowrap;">
                    <button class="btn btn-save" style="padding:5px 10px; font-size:12px;" onclick="approvePendingUser('${u.id}')">Phê duyệt</button>
                    <button class="btn btn-cancel" style="padding:5px 10px; font-size:12px;" onclick="rejectPendingUser('${u.id}')">Từ chối</button>
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      `;

    const usersHtml = `
      <div class="table-wrap">
        <table class="po-detail-table">
          <thead>
            <tr>
              <th>Họ tên</th>
              <th>Mã NV</th>
              <th>Username</th>
              <th>Bộ phận / Khu vực</th>
              <th>Nhập tay</th>
              <th>Import Excel mới</th>
              <th>Sửa dữ liệu cũ</th>
              <th>Lưu</th>
            </tr>
          </thead>
          <tbody>
            ${users.map(u => {
              const p = u.permissions || {};
              const dis = u.isSuperAdmin ? "disabled" : "";
              return `
                <tr>
                  <td class="fw-bold text-left">${u.fullName} ${u.isSuperAdmin ? "👑" : ""}</td>
                  <td>${u.empCode}</td>
                  <td class="fw-bold">${u.username}</td>
                  <td>${u.department} - ${u.area}</td>
                  <td><input type="checkbox" id="perm_man_${u.id}" ${p.canManualInput ? "checked" : ""} ${dis} /></td>
                  <td><input type="checkbox" id="perm_imp_${u.id}" ${p.canImportNewExcel ? "checked" : ""} ${dis} /></td>
                  <td><input type="checkbox" id="perm_edt_${u.id}" ${p.canEditOldData ? "checked" : ""} ${dis} /></td>
                  <td>
                    ${u.isSuperAdmin
                      ? `<span style="font-size:12px; color:#92400e; font-weight:700;">Toàn quyền</span>`
                      : `<button class="btn btn-ok" style="padding:5px 12px; font-size:12px; min-width:auto;" onclick="saveUserPermissions('${u.id}')">Lưu quyền</button>`
                    }
                  </td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    `;

    document.getElementById("adminUsersContainer").innerHTML = `
      <div style="margin-bottom:22px;">
        <div style="font-size:16px; font-weight:800; color:#b45309; margin-bottom:8px;">⏳ Tài khoản chờ phê duyệt (${pending.length})</div>
        ${pendingHtml}
      </div>
      <div>
        <div style="font-size:16px; font-weight:800; color:#1e3a8a; margin-bottom:8px;">👥 Danh sách tài khoản & Phân quyền (${users.length})</div>
        ${usersHtml}
      </div>
    `;
  } catch (err) {
    document.getElementById("adminUsersContainer").innerHTML =
      `<div style="color:#b91c1c; font-weight:700;">Lỗi kết nối server: ${err.message}</div>`;
  }
}

async function approvePendingUser(id) {
  const resp = await fetch("/api/auth/approve", {
    method: "POST",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({
      requestId: id,
      action: "approve",
      permissions: {
        canManualInput: true,
        canImportNewExcel: true,
        canEditOldData: false
      }
    })
  });
  if (resp.ok) renderTabAdmin();
}

async function rejectPendingUser(id) {
  const resp = await fetch("/api/auth/approve", {
    method: "POST",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ requestId: id, action: "reject" })
  });
  if (resp.ok) renderTabAdmin();
}

async function saveUserPermissions(id) {
  const permissions = {
    canManualInput: Boolean(document.getElementById(`perm_man_${id}`)?.checked),
    canImportNewExcel: Boolean(document.getElementById(`perm_imp_${id}`)?.checked),
    canEditOldData: Boolean(document.getElementById(`perm_edt_${id}`)?.checked)
  };
  const resp = await fetch("/api/auth/permissions", {
    method: "POST",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ userId: id, permissions })
  });
  if (resp.ok) renderTabAdmin();
}


if (window.SR_APP) { window.SR_APP.registerModule("dataInputAdmin", { renderInput: renderTab3Input, renderAdmin: renderTabAdmin }); }

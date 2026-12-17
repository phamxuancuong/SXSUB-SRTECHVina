/* =========================================================================
   BỘ ĐỌC EXCEL & GIAO DIỆN TAB OTHER -> TIÊU CHUẨN QLSX
   ========================================================================= */
function findSheetByKeywords(workbook, keywords) {
  const lowerKw = keywords.map(k => k.toLowerCase());
  return workbook.SheetNames.find(name => {
    const n = name.toLowerCase();
    return lowerKw.some(k => n.includes(k));
  });
}

function colLetterToIndex(colStr) {
  let idx = 0;
  for (let i = 0; i < colStr.length; i++) {
    idx = idx * 26 + (colStr.charCodeAt(i) - 64);
  }
  return idx - 1;
}

function evalSimpleMath(expr) {
  const clean = String(expr).trim().replace(/^=/, "").trim();
  if (!clean) return "";
  if (/^[0-9+\-*/().\s]+$/.test(clean)) {
    try {
      const val = Function(`"use strict"; return (${clean});`)();
      return typeof val === "number" && isFinite(val) ? val : "";
    } catch (_) {
      return "";
    }
  }
  return clean;
}

function resolveSheetFormula(rawVal, rIdx, cIdx, grid) {
  if (rawVal === null || rawVal === undefined || rawVal === "") return "";
  if (typeof rawVal === "number") return rawVal;
  const s = String(rawVal).trim();
  if (!s.startsWith("=")) return s;

  let expr = s.slice(1);
  expr = expr.replace(/SUM\(([A-Z]+)(\d+):([A-Z]+)(\d+)\)/gi, (_, c1, r1, c2, r2) => {
    const startC = colLetterToIndex(c1), endC = colLetterToIndex(c2);
    const startR = parseInt(r1, 10) - 1, endR = parseInt(r2, 10) - 1;
    let sum = 0;
    for (let rr = startR; rr <= endR; rr++) {
      for (let cc = startC; cc <= endC; cc++) {
        const v = resolveSheetFormula(grid[rr]?.[cc], rr, cc, grid);
        const n = typeof v === "number" ? v : (parseFloat(v) || 0);
        sum += n;
      }
    }
    return String(sum);
  });

  const cellRefs = expr.match(/\$?[A-Z]+\$?\d+/g) || [];
  for (const ref of cellRefs) {
    const cleanRef = ref.replace(/\$/g, "");
    const m = cleanRef.match(/^([A-Z]+)(\d+)$/);
    if (!m) continue;
    const targetC = colLetterToIndex(m[1]);
    const targetR = parseInt(m[2], 10) - 1;
    if (targetR === rIdx && targetC === cIdx) continue;
    const targetVal = resolveSheetFormula(grid[targetR]?.[targetC], targetR, targetC, grid);
    const numVal = typeof targetVal === "number" ? targetVal : (parseFloat(targetVal) || 0);
    expr = expr.replace(new RegExp(ref.replace(/\$/g, "\\$"), "g"), String(numVal));
  }
  return evalSimpleMath(expr);
}

function parseTieuChuanQlsxWorkbook(workbook) {
  const result = { so_do: null, tieu_chuan: null, hien_tai: null };

  const soDoName = findSheetByKeywords(workbook, ["sơ đồ", "so do"]);
  if (soDoName) {
    const rows = XLSX.utils.sheet_to_json(workbook.Sheets[soDoName], { header: 1, defval: null });
    const summary = [];
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r] || [];
      const bRole = String(row[2] || "").trim();
      const bQty = row[5];
      const aRole = String(row[15] || "").trim();
      const aQty = row[18];
      if ((bRole || aRole) && (bQty !== null || aQty !== null)) {
        summary.push({
          beforeRole: bRole,
          beforeQty: bQty !== null && bQty !== undefined ? bQty : "",
          afterRole: aRole,
          afterQty: aQty !== null && aQty !== undefined ? aQty : ""
        });
      }
    }
    result.so_do = {
      beforeTitle: (rows[1] && rows[1][1]) || "TRƯỚC",
      afterTitle: (rows[1] && rows[1][15]) || "SAU",
      topRole: (rows[3] && rows[3][3]) || "TRƯỞNG PHÒNG SX",
      beforeCaA: (rows[5] && rows[5][1]) || "Phó phòng ca A",
      beforeCaB: (rows[5] && rows[5][6]) || "Phó phòng ca B",
      afterCaA: (rows[5] && rows[5][15]) || "Phó phòng ca A",
      afterCaB: (rows[5] && rows[5][20]) || "Phó phòng ca B",
      beforeTier2: (rows[8] && rows[8][1]) || "Chủ Nhiệm",
      beforeTier3: (rows[11] && rows[11][1]) || "Trưởng Ca",
      afterTier2: (rows[9] && rows[9][15]) || "Trưởng ca / Chủ Nhiệm",
      tier4: (rows[14] && rows[14][1]) || "Tổ trưởng",
      tier5: (rows[17] && rows[17][1]) || "OP",
      summary
    };
  }

  const tcName = findSheetByKeywords(workbook, ["tiêu chuẩn", "tieu chuan"]);
  if (tcName) {
    const rows = XLSX.utils.sheet_to_json(workbook.Sheets[tcName], { header: 1, defval: null });
    const toTruong = [];
    const truongCa = [];
    const lineStd = [];
    let section = "";
    let lastAreaTT = "";
    let lastAreaTC = "";
    let lastAreaLine = "";

    for (let r = 0; r < rows.length; r++) {
      const row = rows[r] || [];
      const joinedLower = row
        .map(v => (v === null || v === undefined ? "" : String(v).trim()))
        .join(" ")
        .toLowerCase();

      if (joinedLower.includes("tiêu chuẩn quản lý của tổ trưởng")) { section = "tt"; continue; }
      if (joinedLower.includes("tiêu chuẩn quản lý của trưởng ca")) { section = "tc"; continue; }
      if (joinedLower.includes("tiêu chuẩn nhân lực và capa line")) { section = "line"; continue; }

      const c0 = String(row[0] || "").trim();
      const c1 = String(row[1] || "").trim();
      const c2 = String(row[2] || "").trim();
      const c3 = String(row[3] || "").trim();
      const c5 = String(row[5] || "").trim();
      const c6 = String(row[6] || "").trim();

      const c0Lower = c0.toLowerCase();
      const c1Lower = c1.toLowerCase();
      const c5Lower = c5.toLowerCase();
      const c6Lower = c6.toLowerCase();

      if (
        c0Lower.startsWith("khu vực") ||
        c0Lower.startsWith("line và nhân lực") ||
        c0Lower.startsWith("capa") ||
        c1Lower === "process" ||
        c1Lower === "model" ||
        c1Lower === "line và nhân lực" ||
        c1Lower.startsWith("tiêu chuẩn 1") ||
        c5Lower === "capa" ||
        c5Lower === "capa/giờ" ||
        c6Lower === "capa/ca" ||
        c3.toLowerCase() === "transfer"
      ) {
        continue;
      }

      if (section === "tt" || section === "tc") {
        const proc = c1;
        const lineM = c2;
        const opM = c3;
        const note1 = row[4] !== null && row[4] !== undefined ? String(row[4]).trim() : "";
        const capaHour = resolveSheetFormula(row[5], r, 5, rows);
        const capaShift = resolveSheetFormula(row[6], r, 6, rows);
        const note2 = row[7] !== null && row[7] !== undefined ? String(row[7]).trim() : "";

        const hasValidData = Boolean(proc || lineM || opM || capaHour !== "" || capaShift !== "");
        if (!hasValidData) continue;

        if (section === "tt") {
          if (c0) lastAreaTT = c0;
          toTruong.push({ area: c0 || lastAreaTT, process: proc, line: lineM, op: opM, note1, capaHour, capaShift, note2 });
        } else {
          if (c0) lastAreaTC = c0;
          truongCa.push({ area: c0 || lastAreaTC, process: proc, line: lineM, op: opM, note1, capaHour, capaShift, note2 });
        }
      } else if (section === "line") {
        const model = c1;
        const proc = c2;
        if (c0) lastAreaLine = c0;
        if (c0 || model || proc || row[4] !== null || row[5] !== null || row[8] !== null) {
          lineStd.push({
            area: c0 || lastAreaLine,
            model,
            process: proc,
            transfer: resolveSheetFormula(row[3], r, 3, rows),
            op: resolveSheetFormula(row[4], r, 4, rows),
            total: resolveSheetFormula(row[5], r, 5, rows),
            note: row[6] !== null && row[6] !== undefined ? String(row[6]).trim() : "",
            tacttime: resolveSheetFormula(row[7], r, 7, rows),
            uph: resolveSheetFormula(row[8], r, 8, rows),
            capaShift: resolveSheetFormula(row[9], r, 9, rows)
          });
        }
      }
    }
    result.tieu_chuan = { toTruong, truongCa, lineStd };
  }

  const htName = findSheetByKeywords(workbook, ["hiện tại", "hien tai"]);
  if (htName) {
    const wsHT = workbook.Sheets[htName];
    const rows = XLSX.utils.sheet_to_json(wsHT, { header: 1, defval: null });
    const merges = Array.isArray(wsHT["!merges"]) ? wsHT["!merges"] : [];

    for (const m of merges) {
      if (m.s.r < 4) continue;
      const startVal = rows[m.s.r]?.[m.s.c];
      if (startVal === null || startVal === undefined || String(startVal).trim() === "") continue;
      for (let rr = m.s.r; rr <= m.e.r; rr++) {
        if (!rows[rr]) rows[rr] = [];
        for (let cc = m.s.c; cc <= m.e.c; cc++) {
          if (rows[rr][cc] === null || rows[rr][cc] === undefined || String(rows[rr][cc]).trim() === "") {
            rows[rr][cc] = startVal;
          }
        }
      }
    }

    const items = [];
    let totalRow = null;
    let mdVal = null;
    let subVal = null;
    let lastAreaHT = "";
    let mergedCurDiff = null;

    const cleanHeaderLeak = (val) => {
      if (val === null || val === undefined || val === "") return "";
      const low = String(val).trim().toLowerCase();
      if (low === "hiện tại" || low === "chênh lệch" || low === "tt" || low === "tc/cn" || low === "total") {
        return "";
      }
      return val;
    };

    for (let r = 4; r < rows.length; r++) {
      const row = rows[r] || [];
      const aVal = String(row[0] || "").trim();
      const bVal = String(row[1] || "").trim();
      const xLabel = String(row[23] || "").trim().toLowerCase();

      if (aVal.toLowerCase() === "total") {
        totalRow = {
          plan: resolveSheetFormula(row[3], r, 3, rows),
          uph: resolveSheetFormula(row[4], r, 4, rows),
          lineTotal: resolveSheetFormula(row[5], r, 5, rows),
          dayLine: resolveSheetFormula(row[6], r, 6, rows),
          dayTT: resolveSheetFormula(row[7], r, 7, rows),
          dayTC: resolveSheetFormula(row[8], r, 8, rows),
          dayTot: resolveSheetFormula(row[9], r, 9, rows),
          nightLine: resolveSheetFormula(row[10], r, 10, rows),
          nightTT: resolveSheetFormula(row[11], r, 11, rows),
          nightTC: resolveSheetFormula(row[12], r, 12, rows),
          nightTot: resolveSheetFormula(row[13], r, 13, rows),
          reqTT: resolveSheetFormula(row[14], r, 14, rows),
          reqTC: resolveSheetFormula(row[15], r, 15, rows),
          reqTot: resolveSheetFormula(row[16], r, 16, rows),
          curTT: cleanHeaderLeak(resolveSheetFormula(row[17], r, 17, rows)),
          curTC: cleanHeaderLeak(resolveSheetFormula(row[18], r, 18, rows)),
          curTot: cleanHeaderLeak(resolveSheetFormula(row[19], r, 19, rows)),
          diffTT: cleanHeaderLeak(resolveSheetFormula(row[20], r, 20, rows)),
          diffTC: cleanHeaderLeak(resolveSheetFormula(row[21], r, 21, rows)),
          diffTot: cleanHeaderLeak(resolveSheetFormula(row[22], r, 22, rows)),
          st: resolveSheetFormula(row[23], r, 23, rows),
          stTotal: resolveSheetFormula(row[24], r, 24, rows)
        };
      } else if (xLabel === "md") {
        mdVal = resolveSheetFormula(row[24], r, 24, rows);
      } else if (xLabel === "sub") {
        subVal = resolveSheetFormula(row[24], r, 24, rows);
      } else if (aVal || bVal || row[3] !== null) {
        if (aVal) lastAreaHT = aVal;

        const cTT = cleanHeaderLeak(resolveSheetFormula(row[17], r, 17, rows));
        const cTC = cleanHeaderLeak(resolveSheetFormula(row[18], r, 18, rows));
        const cTot = cleanHeaderLeak(resolveSheetFormula(row[19], r, 19, rows));
        const dTT = cleanHeaderLeak(resolveSheetFormula(row[20], r, 20, rows));
        const dTC = cleanHeaderLeak(resolveSheetFormula(row[21], r, 21, rows));
        const dTot = cleanHeaderLeak(resolveSheetFormula(row[22], r, 22, rows));

        const hasAny = (v) => v !== "" && v !== null && v !== undefined;
        if (!mergedCurDiff && (hasAny(cTT) || hasAny(cTC) || hasAny(cTot) || hasAny(dTT) || hasAny(dTC) || hasAny(dTot))) {
          mergedCurDiff = {
            curTT: cTT, curTC: cTC, curTot: cTot,
            diffTT: dTT, diffTC: dTC, diffTot: dTot
          };
        }

        items.push({
          area: aVal || lastAreaHT,
          model: bVal,
          process: row[2] || "",
          plan: resolveSheetFormula(row[3], r, 3, rows),
          uph: resolveSheetFormula(row[4], r, 4, rows),
          lineTotal: resolveSheetFormula(row[5], r, 5, rows),
          dayLine: resolveSheetFormula(row[6], r, 6, rows),
          dayTT: resolveSheetFormula(row[7], r, 7, rows),
          dayTC: resolveSheetFormula(row[8], r, 8, rows),
          dayTot: resolveSheetFormula(row[9], r, 9, rows),
          nightLine: resolveSheetFormula(row[10], r, 10, rows),
          nightTT: resolveSheetFormula(row[11], r, 11, rows),
          nightTC: resolveSheetFormula(row[12], r, 12, rows),
          nightTot: resolveSheetFormula(row[13], r, 13, rows),
          reqTT: resolveSheetFormula(row[14], r, 14, rows),
          reqTC: resolveSheetFormula(row[15], r, 15, rows),
          reqTot: resolveSheetFormula(row[16], r, 16, rows),
          curTT: cTT,
          curTC: cTC,
          curTot: cTot,
          diffTT: dTT,
          diffTC: dTC,
          diffTot: dTot,
          st: resolveSheetFormula(row[23], r, 23, rows),
          stTotal: resolveSheetFormula(row[24], r, 24, rows)
        });
      }
    }

    result.hien_tai = { items, totalRow, mdVal, subVal, mergedCurDiff };
  }

  return result;
}

function fmtCell(v, digits = 2) {
  if (v === null || v === undefined || v === "") return "";
  if (typeof v === "number") {
    return Number.isInteger(v) ? formatNum(v) : formatDec(v, digits);
  }
  const num = Number(String(v).replace(/,/g, ""));
  if (!isNaN(num) && String(v).trim() !== "") {
    return Number.isInteger(num) ? formatNum(num) : formatDec(num, digits);
  }
  return v;
}

function renderArrowSvg(color = "#475569") {
  return `
    <div class="org-arrow-svg" aria-hidden="true">
      <svg width="20" height="22" viewBox="0 0 20 22" fill="none">
        <path d="M10 2V16M10 16L4.5 10.5M10 16L15.5 10.5" stroke="${color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    </div>
  `;
}

/* =========================================================================
   PHÂN HỆ CẢI TIẾN / ĐỀ XUẤT TRONG TAB OTHER (LƯU RIÊNG DEXUAT.JSON)
   ========================================================================= */
function ensureDexuatStore() {
  if (!DEXUAT_DB || !Array.isArray(DEXUAT_DB.items)) {
    const cached = loadJsonFromLocalStorage("SR_SUB_DEXUAT_DB", { version: 1, items: [] });
    DEXUAT_DB = cached && Array.isArray(cached.items) ? cached : { version: 1, items: [] };
  }
  return DEXUAT_DB;
}

function getSelectedProposal(store, selectedId) {
  const list = store.items || [];
  if (!list.length) return null;
  if (selectedId) {
    const found = list.find(it => String(it.id) === String(selectedId));
    if (found) return found;
  }
  return list[0];
}

function openDexuatUploadModal() {
  if (isViewOnlyMode()) {
    openAuthModal("login");
    return;
  }
  openUtilityModal(
    "📥 THÊM DỮ LIỆU CẢI TIẾN / ĐỀ XUẤT (ẢNH / FILE PP)",
    `
      <form id="dexuatUploadForm" onsubmit="submitDexuatUpload(event)" style="text-align:left;">
        <div class="auth-form-grid">
          <div class="auth-field full">
            <label for="dexuatTitleInput">Tiêu đề / Ghi chú</label>
            <input type="text" id="dexuatTitleInput" placeholder="VD: Đề xuất cải tiến thao tác / bố trí line..." />
          </div>
          <div class="auth-field full">
            <label for="dexuatFileInput">Chọn Ảnh hoặc file PowerPoint (.ppt, .pptx) *</label>
            <input
              type="file"
              id="dexuatFileInput"
              accept="image/*,.ppt,.pptx,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"
              required
              onchange="previewDexuatFileSelection(this)"
            />
          </div>
          <div class="auth-field full" id="dexuatPreviewBox" style="display:none; background:#f8fafc; border:1px dashed #94a3b8; border-radius:8px; padding:10px; text-align:center;">
            <div id="dexuatPreviewLabel" style="font-size:12px; font-weight:700; color:#334155; margin-bottom:6px;"></div>
            <img id="dexuatPreviewImg" alt="Xem trước" style="display:none; max-width:100%; max-height:220px; border-radius:6px; margin:0 auto;" />
          </div>
        </div>
        <div style="margin-top:16px; display:flex; justify-content:flex-end; gap:8px;">
          <button type="button" class="btn btn-cancel" onclick="closeUtilityModal()">Hủy</button>
          <button type="submit" id="dexuatSubmitBtn" class="btn btn-save">Lưu vào dexuat.json</button>
        </div>
      </form>
    `,
    "560px"
  );
}
window.openDexuatUploadModal = openDexuatUploadModal;

function previewDexuatFileSelection(inputEl) {
  const file = inputEl.files && inputEl.files[0];
  const box = document.getElementById("dexuatPreviewBox");
  const label = document.getElementById("dexuatPreviewLabel");
  const img = document.getElementById("dexuatPreviewImg");
  if (!file || !box || !label || !img) return;

  box.style.display = "block";
  const isImage = file.type.startsWith("image/") || /\.(png|jpe?g|gif|webp|bmp)$/i.test(file.name);
  if (isImage) {
    const reader = new FileReader();
    reader.onload = () => {
      img.src = reader.result;
      img.style.display = "block";
      label.textContent = `Ảnh đã chọn: ${file.name} (${(file.size / 1024).toFixed(1)} KB)`;
    };
    reader.readAsDataURL(file);
  } else {
    img.style.display = "none";
    label.textContent = `File PowerPoint đã chọn: ${file.name} (${(file.size / 1024).toFixed(1)} KB) — Lưu vào dexuat.json`;
  }
}
window.previewDexuatFileSelection = previewDexuatFileSelection;

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Không đọc được file đã chọn."));
    reader.readAsDataURL(file);
  });
}

async function submitDexuatUpload(e) {
  e.preventDefault();
  const titleInput = document.getElementById("dexuatTitleInput");
  const fileInput = document.getElementById("dexuatFileInput");
  const submitBtn = document.getElementById("dexuatSubmitBtn");
  const file = fileInput && fileInput.files && fileInput.files[0];
  if (!file) return;

  const isImage = file.type.startsWith("image/") || /\.(png|jpe?g|gif|webp|bmp)$/i.test(file.name);
  const isPowerPoint = /\.(ppt|pptx)$/i.test(file.name);

  if (!isImage && !isPowerPoint) {
    alert("Vui lòng chọn file ảnh (JPG, PNG, WEBP...) hoặc file PowerPoint (.ppt, .pptx).");
    return;
  }

  try {
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Đang lưu...";
    }
    const dataUrl = await readFileAsDataUrl(file);
    const store = ensureDexuatStore();
    const actor = CURRENT_USER
      ? `${CURRENT_USER.fullName || CURRENT_USER.username} (${CURRENT_USER.username})`
      : "User";

    const newItem = {
      id: "DX_" + Date.now(),
      title: (titleInput && titleInput.value.trim()) || file.name,
      fileName: file.name,
      fileKind: isImage ? "image" : "ppt",
      mimeType: file.type || (isImage ? "image/png" : "application/vnd.ms-powerpoint"),
      dataUrl,
      createdAt: new Date().toISOString(),
      createdBy: actor
    };

    store.items = [newItem, ...(store.items || [])];
    await syncDexuatToServer(store);
    appendDataHistoryLog("Thêm Cải tiến / Đề xuất", `Thêm "${newItem.title}" (${newItem.fileName}) vào dexuat.json`);

    closeUtilityModal();
    updateOtherView({ subTab: "de_xuat", selectedProposalId: newItem.id, showHistoryDrawer: false });
  } catch (err) {
    alert("Lỗi lưu Cải tiến / Đề xuất: " + err.message);
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = "Lưu vào dexuat.json";
    }
  }
}
window.submitDexuatUpload = submitDexuatUpload;

function selectProposalFromHistory(proposalId) {
  updateOtherView({
    subTab: "de_xuat",
    selectedProposalId: proposalId,
    showHistoryDrawer: false
  });
}
window.selectProposalFromHistory = selectProposalFromHistory;

function renderDexuatSection(state) {
  const store = ensureDexuatStore();
  const items = store.items || [];
  const current = getSelectedProposal(store, state.selectedProposalId);
  const showHistory = Boolean(state.showHistoryDrawer);

  let viewerHtml = "";
  if (!current) {
    viewerHtml = `
      <div class="dexuat-fullscreen-stage dexuat-empty-stage">
        <div class="dexuat-empty-title">CHƯA CÓ DỮ LIỆU CẢI TIẾN / ĐỀ XUẤT</div>
        <div class="dexuat-empty-sub">Nhấn <b>Thêm dữ liệu</b> ở thanh dưới cùng để tải ảnh hoặc file PP (lưu riêng tại <b>dexuat.json</b>).</div>
      </div>
    `;
  } else if (current.fileKind === "image") {
    viewerHtml = `
      <div class="dexuat-fullscreen-stage">
        <img src="${current.dataUrl}" alt="${current.title}" class="dexuat-fullscreen-img" />
      </div>
    `;
  } else {
    viewerHtml = `
      <div class="dexuat-fullscreen-stage dexuat-ppt-stage">
        <div class="dexuat-ppt-badge">📊 FILE POWERPOINT (${current.fileName})</div>
        <div class="dexuat-ppt-title">${current.title}</div>
        <div class="dexuat-ppt-meta">Người tải: ${current.createdBy || "-"} • Thời gian: ${new Date(current.createdAt).toLocaleString("vi-VN")}</div>
        <a class="btn btn-ok" href="${current.dataUrl}" download="${current.fileName}" style="margin-top:14px; text-decoration:none; display:inline-block;">
          ⬇ Tải file ${current.fileName}
        </a>
      </div>
    `;
  }

  const historyDrawerHtml = showHistory
    ? `
      <div class="dexuat-history-panel">
        <div class="dexuat-history-header">
          <b>📜 Lịch sử các dữ liệu đã báo cáo (${items.length}) — File: dexuat.json</b>
          <button type="button" class="mini-auth-btn" onclick="updateOtherView({ showHistoryDrawer: false })">✕ Đóng lịch sử</button>
        </div>
        ${
          items.length === 0
            ? `<div style="padding:12px; color:#64748b; font-size:13px;">Chưa có bản ghi nào trong lịch sử.</div>`
            : `
              <div class="dexuat-history-list">
                ${items.map((it, idx) => {
                  const isActive = current && String(current.id) === String(it.id);
                  const timeStr = it.createdAt ? new Date(it.createdAt).toLocaleString("vi-VN") : "";
                  return `
                    <div class="dexuat-history-item ${isActive ? "active" : ""}" onclick="selectProposalFromHistory('${it.id}')">
                      ${
                        it.fileKind === "image"
                          ? `<img src="${it.dataUrl}" alt="${it.title}" class="dexuat-thumb" />`
                          : `<div class="dexuat-thumb-ppt">PP</div>`
                      }
                      <div class="dexuat-history-info">
                        <div class="dexuat-history-name">${idx === 0 ? "🆕 " : ""}${it.title}</div>
                        <div class="dexuat-history-sub">${it.fileName} • ${timeStr} • ${it.createdBy || ""}</div>
                      </div>
                    </div>
                  `;
                }).join("")}
              </div>
            `
        }
      </div>
    `
    : "";

  return `
    <div class="dexuat-workspace">
      ${viewerHtml}
      ${historyDrawerHtml}
      <div class="dexuat-bottom-bar">
        <button type="button" class="dexuat-mini-tab" onclick="openDexuatUploadModal()">
          + Thêm dữ liệu
        </button>
        <button
          type="button"
          class="dexuat-mini-tab ${showHistory ? "active" : ""}"
          title="Xem các dữ liệu báo cáo trước đó trong lịch sử"
          aria-label="Xem lịch sử dữ liệu trước đó"
          onclick="updateOtherView({ showHistoryDrawer: !Boolean(viewStack[viewStack.length - 1]?.state?.showHistoryDrawer) })"
        >
          ⇄ Lịch sử
        </button>
      </div>
    </div>
  `;
}

function renderTabOther(state = {}) {
  const activeSub = state.subTab || "tieu_chuan_qlsx";
  const bottomMode = state.bottomMode || "so_do";
  const tcRole = state.tcRole || "to_truong";
  const qlsx = DB?.tieu_chuan_qlsx || {};

  let innerHtml = "";
  let showQlsxBottomNav = true;

  if (activeSub === "de_xuat") {
    showQlsxBottomNav = false;
    innerHtml = renderDexuatSection(state);
  } else if (!qlsx.so_do && !qlsx.tieu_chuan && !qlsx.hien_tai) {
    innerHtml = `
      <div class="fullscreen-banner" style="min-height:280px; flex-direction:column; gap:12px; padding:24px; text-align:center;">
        <div style="font-size:20px; font-weight:800; color:#1e3a8a;">CHƯA CÓ DỮ LIỆU TIÊU CHUẨN QLSX</div>
        <div style="font-size:14px; color:#475569;">Vui lòng vào tab <b>NHẬP DỮ LIỆU</b> và tải file Excel <b>Tiêu chuẩn QLSX</b> lên hệ thống.</div>
      </div>
    `;
  } else if (bottomMode === "so_do") {
    const sd = qlsx.so_do || {};
    const sumRows = (sd.summary || []).map(r => `
      <tr>
        <td class="fw-bold text-left" style="background:#f1f5f9;">${r.beforeRole}</td>
        <td class="fw-bold" style="background:#f1f5f9;">${r.beforeQty}</td>
        <td class="fw-bold text-left" style="background:#dcfce7; color:#14532d;">${r.afterRole}</td>
        <td class="fw-bold" style="background:#dcfce7; color:#14532d;">${r.afterQty}</td>
      </tr>
    `).join("");

    const buildBeforeCol = (caLabel) => `
      <div class="org-branch-col">
        <div class="org-node before-node">${caLabel}</div>
        ${renderArrowSvg("#475569")}
        <div class="org-node before-node">${sd.beforeTier2 || "Chủ Nhiệm"}</div>
        ${renderArrowSvg("#475569")}
        <div class="org-node before-node">${sd.beforeTier3 || "Trưởng Ca"}</div>
        ${renderArrowSvg("#475569")}
        <div class="org-node before-node">${sd.tier4 || "Tổ trưởng"}</div>
        ${renderArrowSvg("#475569")}
        <div class="org-node before-node">${sd.tier5 || "OP"}</div>
      </div>
    `;

    const buildAfterCol = (caLabel) => `
      <div class="org-branch-col">
        <div class="org-node after-node">${caLabel}</div>
        ${renderArrowSvg("#15803d")}
        <div class="org-node merged-node">★ ${sd.afterTier2 || "Trưởng ca / Chủ Nhiệm"} ★</div>
        <div class="org-cut-banner">✂ Cắt giảm 1 bậc (Chủ nhiệm + Trưởng ca)</div>
        ${renderArrowSvg("#15803d")}
        <div class="org-node after-node">${sd.tier4 || "Tổ trưởng"}</div>
        ${renderArrowSvg("#15803d")}
        <div class="org-node after-node">${sd.tier5 || "OP"}</div>
      </div>
    `;

    innerHtml = `
      <div class="org-grid">
        <div class="org-card before-card">
          <div class="org-card-title" style="background:#475569;">${sd.beforeTitle || "TRƯỚC"}</div>
          <div class="org-tier-top" style="background:#475569; color:#ffffff;">${sd.topRole || "TRƯỞNG PHÒNG SX"}</div>
          <div class="org-branches">
            ${buildBeforeCol(sd.beforeCaA || "Phó phòng ca A")}
            ${buildBeforeCol(sd.beforeCaB || "Phó phòng ca B")}
          </div>
        </div>

        <div class="org-card after-card">
          <div class="org-card-title" style="background:#15803d;">${sd.afterTitle || "SAU"}</div>
          <div class="org-tier-top" style="background:#15803d; color:#ffffff;">${sd.topRole || "TRƯỞNG PHÒNG SX"}</div>
          <div class="org-branches">
            ${buildAfterCol(sd.afterCaA || "Phó phòng ca A")}
            ${buildAfterCol(sd.afterCaB || "Phó phòng ca B")}
          </div>
        </div>
      </div>

      ${sumRows ? `
      <div class="table-wrap" style="margin-top:18px;">
        <table class="po-detail-table">
          <thead>
            <tr>
              <th>Cấp quản lý (Trước)</th>
              <th>Số lượng (Trước)</th>
              <th>Cấp quản lý (Sau cải tiến)</th>
              <th>Số lượng (Sau cải tiến)</th>
            </tr>
          </thead>
          <tbody>${sumRows}</tbody>
        </table>
      </div>` : ""}

      <div class="qlsx-note-box">
        <b>Mô tả sau cải tiến:</b> Cải tiến mô hình quản lý sản xuất bằng cách <b>bỏ đi 01 bậc quản lý trung gian</b> — gộp hai cấp <i>Chủ nhiệm</i> và <i>Trưởng ca</i> trước đây thành một cấp thống nhất <b>Trưởng ca / Chủ nhiệm</b> dưới Phó phòng ca A/B, giúp rút ngắn luồng điều hành, phản hồi nhanh tại chuyền và tinh gọn cơ cấu nhân sự quản lý.
      </div>
    `;
  } else if (bottomMode === "tieu_chuan") {
    const tc = qlsx.tieu_chuan || { toTruong: [], truongCa: [], lineStd: [] };
    let rightTableHtml = "";

    if (tcRole === "to_truong" || tcRole === "truong_ca") {
      const isTT = tcRole === "to_truong";
      const list = isTT ? (tc.toTruong || []) : (tc.truongCa || []);
      const titleText = isTT
        ? "TIÊU CHUẨN QUẢN LÝ CỦA TỔ TRƯỞNG"
        : "TIÊU CHUẨN QUẢN LÝ CỦA TRƯỞNG CA / CHỦ NHIỆM";
      const headerRoleCol = isTT
        ? "Tiêu chuẩn 1 Tổ trưởng Quản lý"
        : "Tiêu chuẩn 1 Trưởng ca / Chủ nhiệm Quản lý";

      const bodyRows = list.length > 0
        ? list.map(r => `
            <tr>
              <td class="fw-bold text-left">${r.area}</td>
              <td>${r.process}</td>
              <td class="fw-bold val-blue">${fmtCell(r.line, 0)}</td>
              <td class="fw-bold">${fmtCell(r.op, 0)}</td>
              <td class="text-left">${r.note1 || ""}</td>
              <td>${fmtCell(r.capaHour, 0)}</td>
              <td class="fw-bold">${fmtCell(r.capaShift, 0)}</td>
              <td class="text-left">${r.note2 || ""}</td>
            </tr>
          `).join("")
        : `<tr><td colspan="8" style="padding:16px; color:#64748b;">Không có dữ liệu cho mục này</td></tr>`;

      rightTableHtml = `
        <div style="flex:1; min-width:0;">
          <div style="font-weight:800; font-size:16px; color:#1e3a8a; margin-bottom:8px;">${titleText}</div>
          <div class="table-wrap">
            <table class="po-detail-table">
              <thead>
                <tr>
                  <th rowspan="3">Khu vực , Item</th>
                  <th colspan="7">${headerRoleCol}</th>
                </tr>
                <tr>
                  <th colspan="4">Line và Nhân Lực</th>
                  <th colspan="3">Capa</th>
                </tr>
                <tr>
                  <th>Process</th>
                  <th>Line quản lý</th>
                  <th>OP quản lý</th>
                  <th>Note</th>
                  <th>Capa/giờ</th>
                  <th>Capa/ca</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>${bodyRows}</tbody>
            </table>
          </div>
        </div>
      `;
    } else {
      const list = tc.lineStd || [];
      const bodyRows = list.length > 0
        ? list.map(r => `
            <tr>
              <td class="fw-bold text-left">${r.area}</td>
              <td class="text-left">${r.model}</td>
              <td>${r.process}</td>
              <td>${fmtCell(r.transfer, 2)}</td>
              <td>${fmtCell(r.op, 2)}</td>
              <td class="fw-bold val-blue">${fmtCell(r.total, 2)}</td>
              <td class="text-left">${r.note || ""}</td>
              <td>${fmtCell(r.tacttime, 2)}</td>
              <td>${fmtCell(r.uph, 0)}</td>
              <td class="fw-bold">${fmtCell(r.capaShift, 0)}</td>
            </tr>
          `).join("")
        : `<tr><td colspan="10" style="padding:16px; color:#64748b;">Không có dữ liệu Tiêu chuẩn Line</td></tr>`;

      rightTableHtml = `
        <div style="flex:1; min-width:0;">
          <div style="font-weight:800; font-size:16px; color:#1e3a8a; margin-bottom:8px;">Tiêu chuẩn nhân lực và capa line vận hành</div>
          <div class="table-wrap">
            <table class="po-detail-table">
              <thead>
                <tr>
                  <th rowspan="2">Khu vực , Item</th>
                  <th rowspan="2">Model</th>
                  <th rowspan="2">Process</th>
                  <th colspan="4">Tiêu chuẩn OP / Line</th>
                  <th colspan="3">Capa / Line</th>
                </tr>
                <tr>
                  <th>Transfer</th>
                  <th>OP</th>
                  <th>Total</th>
                  <th>Note</th>
                  <th>Tacttime</th>
                  <th>UPH</th>
                  <th>Capa/Ca</th>
                </tr>
              </thead>
              <tbody>${bodyRows}</tbody>
            </table>
          </div>
        </div>
      `;
    }

    innerHtml = `
      <div class="tc-split-layout">
        <div class="tc-left-radios">
          <div style="font-size:12px; font-weight:800; color:#475569; text-transform:uppercase;">Lựa chọn tiêu chuẩn</div>
          <label class="tc-radio-item ${tcRole === 'to_truong' ? 'active' : ''}" onclick="updateOtherView({ tcRole: 'to_truong' })">
            <input type="radio" name="tcRoleRadio" ${tcRole === 'to_truong' ? 'checked' : ''} />
            <span>Tổ trưởng</span>
          </label>
          <label class="tc-radio-item ${tcRole === 'truong_ca' ? 'active' : ''}" onclick="updateOtherView({ tcRole: 'truong_ca' })">
            <input type="radio" name="tcRoleRadio" ${tcRole === 'truong_ca' ? 'checked' : ''} />
            <span>Trưởng ca / Chủ nhiệm</span>
          </label>
          <label class="tc-radio-item ${tcRole === 'line_std' ? 'active' : ''}" onclick="updateOtherView({ tcRole: 'line_std' })">
            <input type="radio" name="tcRoleRadio" ${tcRole === 'line_std' ? 'checked' : ''} />
            <span>Tiêu chuẩn Line</span>
          </label>
        </div>
        ${rightTableHtml}
      </div>
    `;
  } else if (bottomMode === "hien_tai") {
    const ht = qlsx.hien_tai || { items: [] };
    const items = ht.items || [];
    const mc = ht.mergedCurDiff || {};
    const pickVal = (a, b) => (a !== "" && a !== null && a !== undefined ? a : (b !== "" && b !== null && b !== undefined ? b : ""));

    const rowsHtml = items.map(r => `
      <tr>
        <td class="fw-bold text-left">${r.area}</td>
        <td class="text-left">${r.model}</td>
        <td>${r.process}</td>
        <td>${fmtCell(r.plan, 0)}</td>
        <td>${fmtCell(r.uph, 0)}</td>
        <td>${fmtCell(r.lineTotal, 1)}</td>
        <td>${fmtCell(r.dayLine, 0)}</td>
        <td>${fmtCell(r.dayTT, 2)}</td>
        <td>${fmtCell(r.dayTC, 2)}</td>
        <td class="fw-bold">${fmtCell(r.dayTot, 1)}</td>
        <td>${fmtCell(r.nightLine, 0)}</td>
        <td>${fmtCell(r.nightTT, 2)}</td>
        <td>${fmtCell(r.nightTC, 2)}</td>
        <td class="fw-bold">${fmtCell(r.nightTot, 1)}</td>
        <td>${fmtCell(r.reqTT, 2)}</td>
        <td>${fmtCell(r.reqTC, 2)}</td>
        <td class="fw-bold val-blue">${fmtCell(r.reqTot, 1)}</td>
        <td class="fw-bold">${fmtCell(pickVal(r.curTT, mc.curTT), 0)}</td>
        <td class="fw-bold">${fmtCell(pickVal(r.curTC, mc.curTC), 0)}</td>
        <td class="fw-bold val-blue">${fmtCell(pickVal(r.curTot, mc.curTot), 0)}</td>
        <td class="fw-bold">${fmtCell(pickVal(r.diffTT, mc.diffTT), 2)}</td>
        <td class="fw-bold">${fmtCell(pickVal(r.diffTC, mc.diffTC), 2)}</td>
        <td class="fw-bold">${fmtCell(pickVal(r.diffTot, mc.diffTot), 2)}</td>
        <td>${fmtCell(r.st, 1)}</td>
        <td>${fmtCell(r.stTotal, 0)}</td>
      </tr>
    `).join("");

    const t = ht.totalRow;
    const totalHtml = t ? `
      <tr style="background:#e2e8f0; font-weight:800;">
        <td colspan="3" class="text-left">Total</td>
        <td>${fmtCell(t.plan, 0)}</td>
        <td>${fmtCell(t.uph, 0)}</td>
        <td>${fmtCell(t.lineTotal, 1)}</td>
        <td>${fmtCell(t.dayLine, 0)}</td>
        <td>${fmtCell(t.dayTT, 2)}</td>
        <td>${fmtCell(t.dayTC, 2)}</td>
        <td>${fmtCell(t.dayTot, 1)}</td>
        <td>${fmtCell(t.nightLine, 0)}</td>
        <td>${fmtCell(t.nightTT, 2)}</td>
        <td>${fmtCell(t.nightTC, 2)}</td>
        <td>${fmtCell(t.nightTot, 1)}</td>
        <td>${fmtCell(t.reqTT, 2)}</td>
        <td>${fmtCell(t.reqTC, 2)}</td>
        <td class="val-blue">${fmtCell(t.reqTot, 1)}</td>
        <td>${fmtCell(pickVal(t.curTT, mc.curTT), 0)}</td>
        <td>${fmtCell(pickVal(t.curTC, mc.curTC), 0)}</td>
        <td>${fmtCell(pickVal(t.curTot, mc.curTot), 0)}</td>
        <td>${fmtCell(pickVal(t.diffTT, mc.diffTT), 2)}</td>
        <td>${fmtCell(pickVal(t.diffTC, mc.diffTC), 2)}</td>
        <td>${fmtCell(pickVal(t.diffTot, mc.diffTot), 2)}</td>
        <td>${fmtCell(t.st, 1)}</td>
        <td>${fmtCell(t.stTotal, 0)}</td>
      </tr>
    ` : "";

    innerHtml = `
      <div class="table-wrap">
        <table class="po-detail-table">
          <thead>
            <tr>
              <th rowspan="2">Khu vực , Item</th>
              <th colspan="5">Plan</th>
              <th colspan="4">Ca ngày</th>
              <th colspan="4">Ca Đêm</th>
              <th colspan="3">Total cần</th>
              <th colspan="3">Hiện tại</th>
              <th colspan="3">Chênh lệch</th>
              <th colspan="2">ST</th>
            </tr>
            <tr>
              <th>Model</th><th>Process</th><th>Plan</th><th>UPH</th><th>Line Total</th>
              <th>Line</th><th>TT</th><th>TC/CN</th><th>Total</th>
              <th>Line</th><th>TT</th><th>TC/CN</th><th>Total</th>
              <th>TT</th><th>TC/CN</th><th>Total</th>
              <th>TT</th><th>TC/CN</th><th>Total</th>
              <th>TT</th><th>TC/CN</th><th>Total</th>
              <th>ST</th><th>ST Total</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
            ${totalHtml}
          </tbody>
        </table>
      </div>
      <div class="qlsx-note-box">
        <b>Ghi chú hiện trạng:</b> Dữ liệu được tổng hợp trực tiếp từ sheet <i>Hiện tại</i> theo từng Khu vực/Item, Model, Process và các nhóm Ca ngày, Ca đêm, Total cần, Hiện tại, Chênh lệch và ST.
      </div>
    `;
  }

  document.getElementById("appMain").innerHTML = `
    <div class="view-container">
      <div class="view-header">
        <div class="view-title">OTHER${activeSub === "de_xuat" ? " - CẢI TIẾN / ĐỀ XUẤT" : ""}</div>
        <button class="btn btn-ok" onclick="switchTab('tab1')">OK</button>
      </div>

      <div class="sub-tabs-bar">
        <button class="sub-tab-btn ${activeSub === 'tieu_chuan_qlsx' ? 'active' : ''}" onclick="updateOtherView({ subTab: 'tieu_chuan_qlsx' })">
          Tiêu chuẩn QLSX
        </button>
        <button class="sub-tab-btn ${activeSub === 'de_xuat' ? 'active' : ''}" onclick="updateOtherView({ subTab: 'de_xuat' })">
          Cải tiến / Đề xuất
        </button>
      </div>

      ${innerHtml}

      ${
        showQlsxBottomNav
          ? `
            <div class="qlsx-bottom-nav">
              <button class="qlsx-bottom-btn ${bottomMode === 'so_do' ? 'active' : ''}" onclick="updateOtherView({ bottomMode: 'so_do' })">
                Sơ đồ vận hành QLSX
              </button>
              <button class="qlsx-bottom-btn ${bottomMode === 'tieu_chuan' ? 'active' : ''}" onclick="updateOtherView({ bottomMode: 'tieu_chuan' })">
                Tiêu chuẩn quản lý
              </button>
              <button class="qlsx-bottom-btn ${bottomMode === 'hien_tai' ? 'active' : ''}" onclick="updateOtherView({ bottomMode: 'hien_tai' })">
                Hiện tại
              </button>
            </div>
          `
          : ""
      }
    </div>
  `;
}

function updateOtherView(patch) {
  const current = viewStack[viewStack.length - 1];
  Object.assign(current.state, patch);
  renderTabOther(current.state);
}


if (window.SR_APP) { window.SR_APP.registerModule("dataOtherQlsx", { render: renderTabOther }); }

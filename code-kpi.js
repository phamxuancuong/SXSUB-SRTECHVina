function parseHieuSuatWorkbook(workbook) {
  const weeks = {};
  const matchedSheets = (workbook.SheetNames || []).filter(n =>
    /hiệu suất model/i.test(n)
  );

  const toNumOrNull = (val) => {
    if (val === null || val === undefined || val === "") return null;
    if (typeof val === "number") return Number.isFinite(val) ? val : null;
    const s = String(val).trim();
    if (!s || s === "-" || /^#DIV\/0!$/i.test(s) || /^#N\/A$/i.test(s)) return null;
    const n = Number(s.replace(/,/g, ""));
    return Number.isFinite(n) ? n : null;
  };

  const normalizeMetric = (raw) => {
    const t = String(raw ?? "").trim().toUpperCase().replace(/\s+/g, "");
    if (!t) return "";
    if (t === "OP" || t.includes("MAN") || t.includes("NHÂN LỰC")) return "OP";
    if (t === "UPH" || t.includes("S/P") || t.includes("SP/H")) return "UPH";
    if (t === "NEED" || t.includes("CẦN") || t.includes("REQ")) return "NEED";
    if (t === "TT+TF") return "TT_TF";
    return "";
  };

  for (const sheetName of matchedSheets) {
    const ws = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null });
    if (!rows || rows.length < 3) continue;

    const weekMatch = sheetName.match(/(?:^|[\s(])(W\d+)(?:[\s)]|$)/i);
    const weekCode = weekMatch ? weekMatch[1].toUpperCase() : sheetName.trim();

    // Nhận diện cấu trúc bảng ngang (W47..W51: STT | Model | Type | ST | Front 1 | Front 2 | QC | Hiệu suất | Note)
    const r5 = rows[4] || [];
    const r6 = rows[5] || [];
    const r7 = rows[6] || [];
    const hasSubEfficiencyLayout =
      /stt/i.test(String(r5[1] ?? "")) && /model/i.test(String(r5[2] ?? ""));

    if (hasSubEfficiencyLayout) {
      const findColByHeader = (rowArr, regex, fallbackIdx) => {
        const idx = rowArr.findIndex(v => regex.test(String(v ?? "").trim()));
        return idx >= 0 ? idx : fallbackIdx;
      };

      const colStt = 1;
      const colModel = 2;
      const colType = 3;
      const colSt = 4;

      // Xác định vùng Front 1 (từ sau ST đến trước Front 2)
      const colFront2Group = findColByHeader(r5, /front\s*2/i, 20);
      const colQcGroup = findColByHeader(r5, /\bqc\b/i, 24);
      const colPerfGroup = findColByHeader(r5, /hiệu\s*suất/i, 28);
      const colNote = findColByHeader(r5, /note/i, 32);

      const front1Stages = [];
      let curStageName = "";
      let curStageCols = {};
      for (let c = colSt + 1; c < colFront2Group; c++) {
        const rawStage = String(r6[c] ?? "").trim();
        const rawMetric = String(r7[c] ?? "").trim().toUpperCase();
        if (rawStage) {
          if (curStageName && Object.keys(curStageCols).length > 0) {
            front1Stages.push({ name: curStageName, cols: curStageCols });
          }
          curStageName = rawStage;
          curStageCols = {};
        }
        if (curStageName) {
          if (rawMetric === "OP") curStageCols.OP = c;
          else if (rawMetric === "UPH") curStageCols.UPH = c;
          else if (rawMetric === "NEED") curStageCols.NEED = c;
        }
      }
      if (curStageName && Object.keys(curStageCols).length > 0) {
        front1Stages.push({ name: curStageName, cols: curStageCols });
      }

      const front2Cols = {};
      for (let c = colFront2Group; c < colQcGroup; c++) {
        const m = String(r7[c] ?? "").trim().toUpperCase();
        if (m.includes("TT")) front2Cols.TT_TF = c;
        else if (m === "OP") front2Cols.OP = c;
        else if (m === "UPH") front2Cols.UPH = c;
        else if (m === "NEED") front2Cols.NEED = c;
      }

      const qcCols = {};
      for (let c = colQcGroup; c < colPerfGroup; c++) {
        const m = String(r7[c] ?? "").trim().toLowerCase();
        if (m.includes("tt")) qcCols.TT_TF = c;
        else if (m.includes("iqc")) qcCols.IQC = c;
        else if (m === "rw") qcCols.RW = c;
        else if (m.includes("oqc")) qcCols.OQC = c;
        else if (m.includes("output")) qcCols.OUTPUT = c;
      }

      const perfCols = {};
      for (let c = colPerfGroup; c < colNote; c++) {
        const h = String(r6[c] ?? "").trim().toLowerCase().replace(/\s+/g, " ");
        if (h.includes("total op")) perfCols.totalOP = c;
        else if (h.includes("uph st")) perfCols.uphST = c;
        else if (h.includes("uph ok")) perfCols.uphOK = c;
        else if (h.includes("hiệu suất")) perfCols.efficiency = c;
      }

      // Dòng tổng (thường là row 8: "Hiệu suất SUB W51")
      const r8 = rows[7] || [];
      const summaryRow = {
        label: String(r8[colStt] ?? `Hiệu suất SUB ${weekCode}`).trim(),
        efficiency: toNumOrNull(r8[perfCols.efficiency ?? 31]),
        totalOP: toNumOrNull(r8[perfCols.totalOP ?? 28]),
        uphST: toNumOrNull(r8[perfCols.uphST ?? 29]),
        uphOK: toNumOrNull(r8[perfCols.uphOK ?? 30])
      };

      const items = [];
      let lastModel = "";
      let lastStt = "";

      for (let r = 8; r < rows.length; r++) {
        const row = rows[r] || [];
        const rawStt = row[colStt];
        const rawModel = String(row[colModel] ?? "").trim();
        const rawType = String(row[colType] ?? "").trim();
        const stVal = toNumOrNull(row[colSt]);
        const effVal = toNumOrNull(row[perfCols.efficiency ?? 31]);
        const totalOpVal = toNumOrNull(row[perfCols.totalOP ?? 28]);
        const uphStVal = toNumOrNull(row[perfCols.uphST ?? 29]);
        const uphOkVal = toNumOrNull(row[perfCols.uphOK ?? 30]);

        if (rawStt !== null && rawStt !== "" && !/hiệu suất sub/i.test(String(rawStt))) {
          lastStt = String(rawStt).trim();
        }
        if (rawModel) {
          lastModel = rawModel;
        }

        const modelName = rawModel || (rawType && lastModel ? lastModel : "");
        if (!modelName || /^(total|tổng|sum|grand total|model)$/i.test(modelName)) continue;
        if (stVal === null && effVal === null && totalOpVal === null && !rawType) continue;

        const stagesObj = {};
        const front1Detail = front1Stages.map(st => {
          const op = st.cols.OP !== undefined ? toNumOrNull(row[st.cols.OP]) : null;
          const uph = st.cols.UPH !== undefined ? toNumOrNull(row[st.cols.UPH]) : null;
          const need = st.cols.NEED !== undefined ? toNumOrNull(row[st.cols.NEED]) : null;
          stagesObj[st.name] = { OP: op ?? "-", UPH: uph ?? "-", NEED: need ?? "-" };
          return { stage: st.name, OP: op, UPH: uph, NEED: need };
        });

        const front2Detail = {
          TT_TF: front2Cols.TT_TF !== undefined ? toNumOrNull(row[front2Cols.TT_TF]) : null,
          OP: front2Cols.OP !== undefined ? toNumOrNull(row[front2Cols.OP]) : null,
          UPH: front2Cols.UPH !== undefined ? toNumOrNull(row[front2Cols.UPH]) : null,
          NEED: front2Cols.NEED !== undefined ? toNumOrNull(row[front2Cols.NEED]) : null
        };

        const qcDetail = {
          TT_TF: qcCols.TT_TF !== undefined ? toNumOrNull(row[qcCols.TT_TF]) : null,
          IQC: qcCols.IQC !== undefined ? toNumOrNull(row[qcCols.IQC]) : null,
          RW: qcCols.RW !== undefined ? toNumOrNull(row[qcCols.RW]) : null,
          OQC: qcCols.OQC !== undefined ? toNumOrNull(row[qcCols.OQC]) : null,
          OUTPUT: qcCols.OUTPUT !== undefined ? toNumOrNull(row[qcCols.OUTPUT]) : null
        };

        items.push({
          stt: rawStt !== null && rawStt !== "" ? String(rawStt).trim() : lastStt,
          model: modelName,
          type: rawType || "-",
          st: stVal,
          totalOP: totalOpVal,
          uphST: uphStVal,
          uphOK: uphOkVal,
          efficiency: effVal,
          note: String(row[colNote] ?? "").trim(),
          stages: stagesObj,
          detail: {
            front1: front1Detail,
            front2: front2Detail,
            qc: qcDetail
          }
        });
      }

      weeks[weekCode] = {
        sheetName,
        updatedAt: new Date().toISOString(),
        summaryRow,
        items
      };
      continue;
    }

    // Fallback cho sheet kiểu cũ (như Hiệu suất Model W32)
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
    if (metricRowIdx === -1) metricRowIdx = 6;
    const stageRowIdx = metricRowIdx > 0 ? metricRowIdx - 1 : 0;
    const rowMetric = rows[metricRowIdx] || [];
    const rowStageRaw = rows[stageRowIdx] || [];
    const maxCols = Math.max(rowStageRaw.length, rowMetric.length);
    const stages = [];
    let curStage = "";
    for (let c = 1; c < maxCols; c++) {
      const s = String(rowStageRaw[c] ?? "").trim();
      if (s) curStage = s;
      const m = normalizeMetric(rowMetric[c]);
      if (m) stages.push({ col: c, metric: m, stage: curStage || `Cột ${c + 1}` });
    }
    const items = [];
    for (let r = metricRowIdx + 1; r < rows.length; r++) {
      const row = rows[r] || [];
      const model = String(row[2] ?? row[1] ?? "").trim();
      if (!model) continue;
      const stagesObj = {};
      for (const st of stages) {
        if (!stagesObj[st.stage]) stagesObj[st.stage] = {};
        stagesObj[st.stage][st.metric] = row[st.col] ?? "-";
      }
      items.push({
        stt: String(row[1] ?? ""),
        model,
        type: String(row[3] ?? "-"),
        st: toNumOrNull(row[7]),
        totalOP: toNumOrNull(row[6]),
        uphST: toNumOrNull(row[8]),
        uphOK: toNumOrNull(row[9]),
        efficiency: toNumOrNull(row[10]),
        note: String(row[11] ?? "").trim(),
        stages: stagesObj,
        detail: { front1: [], front2: {}, qc: {} }
      });
    }
    weeks[weekCode] = {
      sheetName,
      updatedAt: new Date().toISOString(),
      summaryRow: null,
      items
    };
  }

  return weeks;
}

function dispatchRealClick(el) {
    if (!el) return false;
    try {
      el.scrollIntoView({ block: "center", inline: "nearest" });
    } catch (_) {}
    try {
      el.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, cancelable: true }));
      el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
      el.click();
      el.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true }));
      return true;
    } catch (_) {
      try { el.click(); return true; } catch (__) { return false; }
    }
  }

  function findTableRowByText(patterns) {
    const tables = Array.from(document.querySelectorAll("table"));
    for (const tbl of tables) {
      const rows = Array.from(tbl.querySelectorAll("tr"));
      for (const tr of rows) {
        const txt = (tr.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
        if (!txt) continue;
        if (patterns.every(re => re.test(txt))) return tr;
      }
    }
    return null;
  }

  function clickKpiEfficiencyTableLink() {
    // 1. Tìm đúng link "Xem bảng hiệu suất (W...)" trong bảng KPI SX SUB
    const row = findTableRowByText([/hiệu\s*suất\s*model/]);
    if (row) {
      const link = row.querySelector("a, button, [role='button'], .cell-link, td:last-child *") || row.querySelector("td:last-child");
      if (link && dispatchRealClick(link)) return true;
    }

    // 2. Quét mọi phần tử có chữ "xem bảng hiệu suất"
    const els = Array.from(document.querySelectorAll("a, button, span, div, td, [role='button'], [role='tab']"));
    const match = els.find(el => {
      const txt = (el.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
      return /xem\s*bảng\s*hiệu\s*suất/.test(txt);
    });
    if (match) return dispatchRealClick(match);

    // 3. Fallback selector cũ
    const selectors = [
      "[data-kpi-tab='efficiency']", "[data-kpi-section='efficiency']",
      "#btnOpenEfficiencyTable", "#toggleEfficiencyTable", ".kpi-efficiency-link"
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) return dispatchRealClick(el);
    }
    return false;
  }

  function tryClickSaleChartInDom(kpiType) {
    const isTotal = kpiType === "sub_total";

    // 1. Tìm đúng dòng trong bảng KPI SX SUB (tránh nhầm "Sale Per Son SUB" với "Sale Per Son SUB Total")
    const row = isTotal
      ? findTableRowByText([/sale\s*per\s*son\s*sub/, /total/])
      : (() => {
          const tbls = Array.from(document.querySelectorAll("table"));
          for (const tbl of tbls) {
            for (const tr of Array.from(tbl.querySelectorAll("tr"))) {
              const txt = (tr.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
              if (/sale\s*per\s*son\s*sub/.test(txt) && !/total/.test(txt)) return tr;
            }
          }
          return null;
        })();

    if (row) {
      // Ưu tiên các ô số có gạch chân / link (như 23.79, 29.05, 27.90, 32.91)
      const candidates = Array.from(row.querySelectorAll("a, button, .cell-link, [data-chart], u, span"))
        .filter(el => {
          const t = (el.textContent || "").trim();
          return /\d/.test(t) || el.tagName === "A" || el.tagName === "BUTTON";
        });
      const target = candidates[candidates.length - 1] || row.querySelector("td:nth-child(3)") || row.querySelector("td:last-child");
      if (target && dispatchRealClick(target)) return true;
    }

    // 2. Fallback theo data-* attributes
    const attrSelectors = isTotal
      ? [
          "[data-kpi='sub_total']", "[data-kpi-type='sub_total']", "[data-metric='sub_total']",
          "[data-series='G_TOTAL']", "[data-section='G_TOTAL']", "#kpiSubTotalRow", "#saleTotalRow"
        ]
      : [
          "[data-kpi='sub_person']", "[data-kpi-type='sub_person']", "[data-metric='sub_person']",
          "[data-series='SUB']", "[data-section='SUB']", "#kpiSubPersonRow", "#saleSubRow"
        ];
    for (const sel of attrSelectors) {
      const el = document.querySelector(sel);
      if (el) return dispatchRealClick(el);
    }

    return false;
  }

  function drillIntoKpiSaleDetail(kpiType, keepSlideOverlay = false) {
    clearNavTimers();

    if (typeof window.openKpiSaleChartFromMeeting === "function") {
      window.openKpiSaleChartFromMeeting(kpiType);
      if (keepSlideOverlay) ensureSlideOverlayHeader();
      return;
    }
    if (typeof window.openSaleChart === "function") {
      window.openSaleChart(kpiType);
      if (keepSlideOverlay) ensureSlideOverlayHeader();
      return;
    }

    if (typeof window.switchTab === "function") {
      window.switchTab("tab2");
    }

    let clicked = false;
    const host = document.getElementById("appMain") || document.body;

    const attempt = () => {
      if (clicked) return true;
      if (tryClickSaleChartInDom(kpiType)) {
        clicked = true;
        clearNavTimers();
        if (keepSlideOverlay) ensureSlideOverlayHeader();
        return true;
      }
      return false;
    };

    navObserver = new MutationObserver(() => {
      attempt();
    });
    navObserver.observe(host, { childList: true, subtree: true });

    [120, 300, 600, 1000, 1500].forEach(ms => {
      navTimers.push(setTimeout(() => {
        if (!attempt() && ms === 1500 && keepSlideOverlay) {
          ensureSlideOverlayHeader();
        }
      }, ms));
    });
  }

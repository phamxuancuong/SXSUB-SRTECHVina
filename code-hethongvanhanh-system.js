/* =========================================================================
   OPS-SYSTEM.JS: PHÂN HỆ HỆ THỐNG VẬN HÀNH (ĐỘC LẬP VỚI INDEX)
   Quản lý 6 mảng vận hành: Kế hoạch SX, Báo cáo sản lượng, Vật liệu/Kiểm kê,
   Chất lượng, Audit, Bảng tin. Dữ liệu lưu riêng tại ops_data.json (/api/ops).
   ========================================================================= */
let __opsTypewriterTimer = null;

const OPS_LINES_BY_LANG = {
  vi: [
    "MỤC TIÊU THIẾT KẾ",
    "Thiết kế vận hành online các dữ liệu liên quan kế hoạch sản xuất, báo cáo sản lượng, vật liệu kiểm kê, chất lượng, audit, bảng tin .....",
    "Các dữ liệu vận hành online, có thể xem trực tiếp trên máy tính và điện thoại, mọi lúc, mọi nơi theo thời gian thực.",
    "Sản lượng quản lý có thể báo cáo online trên điện thoại từ ngoại line",
    "Kế hoạch online",
    "Vật liệu sẽ theo dòng chảy PO, từ MM kitting, đến các quá trình trên line, và kết thúc bằng PO close trong SM khi có magazin. Vật liệu sẽ theo PO dòng chảy để biết tồn Stock từng khu vực",
    "Tương tự với các dữ liệu khác",
    "MỤC TIÊU HOÀN THIỆN",
    "Hoàn thành sớm trong năm 2027",
    "Xin cám ơn !"
  ],
  ko: [
    "설계 목표",
    "생산 계획, 생산량 보고, 자재/재고실사, 품질, 감사, 게시판 등과 관련된 데이터를 온라인으로 운영하는 시스템 설계 .....",
    "온라인 운영 데이터는 PC와 모바일에서 언제 어디서나 실시간으로 직접 조회 가능",
    "관리자는 라인 외부에서도 모바일로 생산량을 온라인 보고 가능",
    "온라인 계획 관리",
    "자재는 MM 키팅부터 라인 공정까지의 PO 흐름을 따르며, 매거진이 발생할 경우 SM에서 PO 마감으로 종료. 자재 PO 흐름을 통해 구역별 재고 현황 파악 가능",
    "기타 데이터도 동일한 방식으로 구성",
    "완료 목표",
    "2027년 조기 완료 목표",
    "감사합니다 !"
  ]
};

function getCurrentOpsLang() {
  try {
    const saved = localStorage.getItem("SR_SUB_UI_LANG");
    if (saved === "ko" || saved === "vi") return saved;
  } catch (_) {}
  return document.documentElement.lang === "ko" ? "ko" : "vi";
}

function stopOpsTypewriter() {
  if (__opsTypewriterTimer) {
    clearTimeout(__opsTypewriterTimer);
    __opsTypewriterTimer = null;
  }
}

function startOpsTypewriter(lang = getCurrentOpsLang()) {
  stopOpsTypewriter();

  const activeLang = lang === "ko" ? "ko" : "vi";
  const lines = OPS_LINES_BY_LANG[activeLang] || OPS_LINES_BY_LANG.vi;

  const container = document.getElementById("opsTypewriterBox");
  if (!container) return;

  container.setAttribute("data-no-i18n-observe", "1");
  container.innerHTML = "";

  const textSpans = lines.map((lineText, idx) => {
    const row = document.createElement("div");
    let extraClass = "";
    if (lineText === "MỤC TIÊU THIẾT KẾ" || lineText === "설계 목표") {
      extraClass = " ops-type-heading-design";
    } else if (lineText === "MỤC TIÊU HOÀN THIỆN" || lineText === "완료 목표") {
      extraClass = " ops-type-heading-finish";
    } else if (idx === lines.length - 1) {
      extraClass = " ops-type-thanks";
    }

    row.className = "ops-type-line" + extraClass;

    const span = document.createElement("span");
    span.className = "ops-type-text";
    row.appendChild(span);

    container.appendChild(row);
    return span;
  });

  const cursor = document.createElement("span");
  cursor.className = "ops-type-cursor";
  cursor.textContent = "|";

  let lineIdx = 0;
  let charIdx = 0;
  const typingSpeed = 35;
  const linePause = 250;

  function step() {
    const box = document.getElementById("opsTypewriterBox");
    if (!box) {
      stopOpsTypewriter();
      return;
    }

    if (lineIdx >= lines.length) {
      cursor.classList.add("done");
      return;
    }

    const currentLine = lines[lineIdx];
    const currentSpan = textSpans[lineIdx];
    const currentRow = currentSpan.parentElement;

    if (cursor.parentNode !== currentRow) {
      currentRow.appendChild(cursor);
    }

    if (charIdx <= currentLine.length) {
      currentSpan.textContent = currentLine.slice(0, charIdx);
      charIdx++;
      __opsTypewriterTimer = setTimeout(step, typingSpeed);
    } else {
      lineIdx++;
      charIdx = 0;
      __opsTypewriterTimer = setTimeout(step, linePause);
    }
  }

  step();
}

function hookOpsLanguageSwitch() {
  if (window.__opsLangHooked) return;
  window.__opsLangHooked = true;

  const originalSwitchLang = window.switchLanguageGlobal;
  if (typeof originalSwitchLang === "function") {
    window.switchLanguageGlobal = function (lang) {
      originalSwitchLang(lang);
      if (document.getElementById("opsTypewriterBox")) {
        startOpsTypewriter(lang);
      }
    };
  }
}

function openOpsSystemFromHub(activeSubTab = "KẾ HOẠCH SẢN XUẤT") {
  stopOpsTypewriter();
  setDataNavVisible(false);
  hookOpsLanguageSwitch();

  if (activeSubTab === "LOSSTIME") {
    if (window.SR_LOSSTIME && typeof window.SR_LOSSTIME.render === "function") {
      window.SR_LOSSTIME.render("LOSSTIME");
      return;
    }
  }
  if (activeSubTab === "LỊCH LÀM VIỆC") {
    if (typeof openLichLamViecFromOps === "function") {
      openLichLamViecFromOps();
      return;
    }
    if (window.SR_LICHLAMVIEC && typeof window.SR_LICHLAMVIEC.render === "function") {
      window.SR_LICHLAMVIEC.render("LỊCH LÀM VIỆC");
      return;
    }
  }

  const opsTabs = [
    "KẾ HOẠCH SẢN XUẤT",
    "BÁO CÁO SẢN LƯỢNG",
    "LOSSTIME",
    "VẬT LIỆU/KIỂM KÊ",
    "CHẤT LƯỢNG",
    "AUDIT",
    "BẢNG TIN",
    "LỊCH LÀM VIỆC"
  ];
  const tabsHtml = opsTabs.map(t => `
    <button type="button" class="sub-tab-btn ${t === activeSubTab ? "active" : ""}" onclick="stopOpsTypewriter(); openOpsSystemFromHub('${t}')">
      ${t}
    </button>
  `).join("");

  document.getElementById("appMain").innerHTML = `
    <style>
      .ops-typewriter-wrap {
        margin: 16px auto 8px;
        padding: 28px 26px;
        max-width: 880px;
        width: 100%;
        box-sizing: border-box;
        border-radius: 16px;
        background: linear-gradient(180deg, #fffaf5 0%, #fff7ed 100%);
        border: 1.5px solid #fed7aa;
        text-align: center;
        min-height: 260px;
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        gap: 10px;
      }
      .ops-type-line {
        display: block;
        width: 100%;
        white-space: normal;
        word-break: normal;
        overflow-wrap: break-word;
        font-size: 22px;
        font-weight: 800;
        color: #1e293b;
        line-height: 1.55;
        min-height: 29px;
        text-align: center;
      }
      .ops-type-text {
        display: inline;
        white-space: pre-wrap;
      }
      .ops-type-heading-design {
        font-size: 28px;
        font-weight: 1000;
        color: #c2410c;
        margin-top: 2px;
      }
      .ops-type-heading-finish {
        font-size: 28px;
        font-weight: 1000;
        color: #1d4ed8;
        margin-top: 10px;
      }
      .ops-type-thanks {
        font-size: 25px;
        font-weight: 900;
        color: #0f766e;
        margin-top: 6px;
      }
      .ops-type-cursor {
        display: inline;
        margin-left: 2px;
        font-weight: 900;
        color: #ea580c;
        animation: opsBlink 0.8s infinite;
      }
      .ops-type-cursor.done {
        opacity: 0.35;
      }
      @keyframes opsBlink {
        0%, 49% { opacity: 1; }
        50%, 100% { opacity: 0; }
      }
    </style>
    <div class="view-container">
      <div class="view-header">
        <div class="view-title">HỆ THỐNG VẬN HÀNH - ${activeSubTab}</div>
        <button type="button" class="btn btn-ok" onclick="stopOpsTypewriter(); renderHubScreen();">← Quay lại</button>
      </div>
      <div class="sub-tabs-bar">${tabsHtml}</div>
      <div class="new-page-card" style="margin-top:8px;">
        <div id="opsTypewriterBox" class="ops-typewriter-wrap" aria-live="polite"></div>
      </div>
      ${renderBottomLangSwitcher()}
    </div>
  `;

  startOpsTypewriter(getCurrentOpsLang());
}

if (window.SR_APP) {
  window.SR_APP.registerModule("opsSystem", { open: openOpsSystemFromHub });
}

/* =========================================================================
   INTRO-SX-SUB.JS: PHÂN HỆ GIỚI THIỆU SẢN XUẤT SUB (ĐỘC LẬP VỚI INDEX)
   Sau này bạn có thể thêm sơ đồ nhà xưởng, năng lực thiết bị, quy trình...
   trực tiếp tại file này mà không làm phình index.html.
   ========================================================================= */
let __sxSubTypewriterTimer = null;

const SX_SUB_LINES_BY_LANG = {
  vi: [
    "Cám ơn bạn đã quan tâm bộ phận Sản Xuất Sub",
    "Các dữ liệu đang trong quá trình thiết kế hoàn thiện",
    "Chúng tôi sẽ sớm hoàn thiện và ra mắt sớm",
    "Vui lòng quay lại sau",
    "Xin cám ơn !"
  ],
  ko: [
    "SUB 생산 부서에 관심을 가져주셔서 감사합니다",
    "관련 자료는 현재 설계 및 마무리 작업 중입니다",
    "빠른 시일 내에 완료하여 선보이겠습니다",
    "잠시 후에 다시 방문해 주세요",
    "감사합니다 !"
  ]
};

function getCurrentSxSubLang() {
  try {
    const saved = localStorage.getItem("SR_SUB_UI_LANG");
    if (saved === "ko" || saved === "vi") return saved;
  } catch (_) {}
  return document.documentElement.lang === "ko" ? "ko" : "vi";
}

function stopSxSubTypewriter() {
  if (__sxSubTypewriterTimer) {
    clearTimeout(__sxSubTypewriterTimer);
    __sxSubTypewriterTimer = null;
  }
}

function startSxSubTypewriter(lang = getCurrentSxSubLang()) {
  stopSxSubTypewriter();

  const activeLang = lang === "ko" ? "ko" : "vi";
  const lines = SX_SUB_LINES_BY_LANG[activeLang] || SX_SUB_LINES_BY_LANG.vi;

  const container = document.getElementById("sxSubTypewriterBox");
  if (!container) return;

  container.setAttribute("data-no-i18n-observe", "1");
  container.innerHTML = "";

  const textSpans = lines.map((_, idx) => {
    const row = document.createElement("div");
    row.className = "sx-type-line" + (idx === lines.length - 1 ? " sx-type-thanks" : "");

    const span = document.createElement("span");
    span.className = "sx-type-text";
    row.appendChild(span);

    container.appendChild(row);
    return span;
  });

  const cursor = document.createElement("span");
  cursor.className = "sx-type-cursor";
  cursor.textContent = "|";

  let lineIdx = 0;
  let charIdx = 0;
  const typingSpeed = 100;
  const linePause = 320;

  function step() {
    const box = document.getElementById("sxSubTypewriterBox");
    if (!box) {
      stopSxSubTypewriter();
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
      __sxSubTypewriterTimer = setTimeout(step, typingSpeed);
    } else {
      lineIdx++;
      charIdx = 0;
      __sxSubTypewriterTimer = setTimeout(step, linePause);
    }
  }

  step();
}

function hookSxSubLanguageSwitch() {
  if (window.__sxSubLangHooked) return;
  window.__sxSubLangHooked = true;

  const originalSwitchLang = window.switchLanguageGlobal;
  if (typeof originalSwitchLang === "function") {
    window.switchLanguageGlobal = function (lang) {
      originalSwitchLang(lang);
      if (document.getElementById("sxSubTypewriterBox")) {
        startSxSubTypewriter(lang);
      }
    };
  }
}

function openIntroSxSubPage() {
  setDataNavVisible(false);
  hookSxSubLanguageSwitch();

  document.getElementById("appMain").innerHTML = `
    <style>
      .sx-typewriter-wrap {
        margin: 28px auto 16px;
        padding: 32px 24px;
        max-width: 820px;
        width: 100%;
        box-sizing: border-box;
        border-radius: 14px;
        background: linear-gradient(180deg, #f8fafc 0%, #eff6ff 100%);
        border: 1.5px solid #bfdbfe;
        text-align: center;
        min-height: 240px;
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        gap: 10px;
      }
      .sx-type-line {
        display: block;
        width: 100%;
        white-space: normal;
        word-break: normal;
        overflow-wrap: break-word;
        font-size: 25px;
        font-weight: 800;
        color: #1e293b;
        line-height: 1.6;
        min-height: 29px;
        text-align: center;
      }
      .sx-type-text {
        display: inline;
        white-space: pre-wrap;
      }
      .sx-type-line:first-child {
        font-size: 30px;
        font-weight: 1000;
        color: #1d4ed8;
      }
      .sx-type-thanks {
        font-size: 25px;
        font-weight: 800;
        color: #0f766e;
        margin-top: 4px;
      }
      .sx-type-cursor {
        display: inline;
        margin-left: 2px;
        font-weight: 900;
        color: #2563eb;
        animation: sxBlink 0.8s infinite;
      }
      .sx-type-cursor.done {
        opacity: 0.35;
      }
      @keyframes sxBlink {
        0%, 49% { opacity: 1; }
        50%, 100% { opacity: 0; }
      }
    </style>
    <div class="view-container" style="max-width:960px; margin:20px auto; justify-content:center;">
      <div class="new-page-card">
        <div class="new-page-header">
          <div class="new-page-heading">SẢN XUẤT SUB</div>
          <button type="button" class="btn btn-ok" onclick="stopSxSubTypewriter(); renderHubScreen();">← Quay lại</button>
        </div>
        <div id="sxSubTypewriterBox" class="sx-typewriter-wrap" aria-live="polite"></div>
      </div>
      ${renderBottomLangSwitcher()}
    </div>
  `;

  startSxSubTypewriter(getCurrentSxSubLang());
}

if (window.SR_APP) {
  window.SR_APP.registerModule("introSxSub", { open: openIntroSxSubPage });
}

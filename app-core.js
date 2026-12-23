/* =========================================================================
   APP-CORE.JS: TRUNG TÂM ĐIỀU HÀNH, DỮ LIỆU DÙNG CHUNG, AUTH, SYNC & TIỆN ÍCH
   ========================================================================= */
window.SR_APP = {
  modules: {},
  registerModule(name, api) {
    this.modules[name] = api;
  },
  setDataNavVisible(isVisible) {
    setDataNavVisible(isVisible);
  }
};

const EMBEDDED_FALLBACK = {
  ontime: [
    { year: 2026, month: 11, week: 46, date: "2026-11-13", dow: "Fri", plan: 2150000, ok: 2150000, ng: 0, rate: 1, status: "ON" }
  ],
  ckd_pcell: [
    { year: 2026, month: 11, week: 46, date: "2026-11-13", dow: "Fri", plan: 45115, ok: 45115, ng: 0, rate: 1, status: "ON" }
  ],
  ml_svc: [
    { year: 2026, month: 11, week: 46, date: "2026-11-13", dow: "Fri", plan: 32514, ok: 32514, ng: 0, rate: 1, status: "ON" }
  ],
  po_ontime: [],
  po_ckd_pcell: [],
  po_svc: [],
  tieu_chuan_qlsx: {
    so_do: null,
    tieu_chuan: null,
    hien_tai: null
  }
};

let DB = null;
let KPI_DB = null;
let NHAN_LUC_DB = null;
let INTRO_DB = null;
let OPS_DB = null;
let DEXUAT_DB = null;
let HIEU_SUAT_DB = null;
let isServerMode = false;
let viewStack = [];

const AUTH_TOKEN_KEY = "SR_SUB_AUTH_TOKEN";
const ENTRY_MODE_KEY = "SR_SUB_ENTRY_MODE";
const NHAN_LUC_STORAGE_KEY = "SR_SUB_NHAN_LUC_DB";
const INTRO_STORAGE_KEY = "SR_SUB_INTRO_DB";
const OPS_STORAGE_KEY = "SR_SUB_OPS_DB";
const DEXUAT_STORAGE_KEY = "SR_SUB_DEXUAT_DB";
const HIEU_SUAT_STORAGE_KEY = "SR_SUB_HIEU_SUAT_DB";

let CURRENT_USER = null;
let ENTRY_MODE = sessionStorage.getItem(ENTRY_MODE_KEY) || "";
let isEditOldUnlocked = false;

function getAuthToken() {
  return localStorage.getItem(AUTH_TOKEN_KEY) || "";
}

function getAuthHeaders(extra = {}) {
  const token = getAuthToken();
  return token ? { ...extra, Authorization: `Bearer ${token}` } : { ...extra };
}

function isAuthenticatedUser() {
  return Boolean(CURRENT_USER);
}

function hasPerm(permKey) {
  if (!CURRENT_USER) return false;
  if (CURRENT_USER.isSuperAdmin) return true;
  return Boolean(CURRENT_USER.permissions && CURRENT_USER.permissions[permKey]);
}

function showAuthAlert(msg, isSuccess = false) {
  const box = document.getElementById("authModalAlert");
  if (!box) return;
  box.style.display = "block";
  box.style.background = isSuccess ? "#dcfce7" : "#fee2e2";
  box.style.color = isSuccess ? "#15803d" : "#b91c1c";
  box.textContent = msg;
}

function hideAuthAlert() {
  const box = document.getElementById("authModalAlert");
  if (box) box.style.display = "none";
}

async function loadProtectedCodeBundleIfAllowed() {
  const token = getAuthToken();
  if (!token) return false;
  try {
    const resp = await fetch("/api/code-bundle", {
      headers: getAuthHeaders()
    });
    if (!resp.ok) return false;
    const data = await resp.json();
    return Boolean(data && data.ok);
  } catch (_) {
    return false;
  }
}

function selectWelcomeMode() {
  ENTRY_MODE = "user";
  sessionStorage.setItem(ENTRY_MODE_KEY, "user");
  const w = document.getElementById("welcomeOverlay");
  if (w) w.style.display = "none";
  openAuthModal("login");
}

function enforceLoginRequired() {
  const w = document.getElementById("welcomeOverlay");
  if (w) w.style.display = "none";
  if (CURRENT_USER) return true;
  openAuthModal("login");
  return false;
}

function openWelcomeGate() {
  enforceLoginRequired();
}

function openAuthModal(tabName = "login") {
  hideAuthAlert();
  const backdrop = document.getElementById("authModalBackdrop");
  const guestTabs = document.getElementById("authGuestTabs");
  const titleEl = document.getElementById("authModalTitle");

  document.getElementById("formLogin").style.display = "none";
  document.getElementById("formRegister").style.display = "none";
  document.getElementById("formChangePassword").style.display = "none";

  if (tabName === "change_password") {
    guestTabs.style.display = "none";
    titleEl.textContent = "ĐỔI MẬT KHẨU TÀI KHOẢN";
    document.getElementById("formChangePassword").style.display = "block";
  } else {
    guestTabs.style.display = "flex";
    titleEl.textContent = "TÀI KHOẢN USER";
    switchAuthModalTab(tabName);
  }
  backdrop.style.display = "flex";
}

function closeAuthModal() {
  if (!CURRENT_USER) {
    showAuthAlert("Vui lòng đăng nhập tài khoản để tiếp tục sử dụng hệ thống.");
    return;
  }
  document.getElementById("authModalBackdrop").style.display = "none";
  hideAuthAlert();
}

function switchAuthModalTab(tabName) {
  hideAuthAlert();
  const isLogin = tabName === "login";
  document.getElementById("tabBtnLogin").classList.toggle("active", isLogin);
  document.getElementById("tabBtnRegister").classList.toggle("active", !isLogin);
  document.getElementById("formLogin").style.display = isLogin ? "block" : "none";
  document.getElementById("formRegister").style.display = isLogin ? "none" : "block";
}

async function submitLoginForm(e) {
  e.preventDefault();
  hideAuthAlert();
  const username = document.getElementById("loginUsername").value.trim();
  const password = document.getElementById("loginPassword").value;

  try {
    const resp = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password })
    });
    const data = await resp.json();
    if (!resp.ok) {
      showAuthAlert(data.error || "Đăng nhập thất bại.");
      return;
    }

    localStorage.setItem(AUTH_TOKEN_KEY, data.token);
    CURRENT_USER = data.user;
    ENTRY_MODE = "user";
    sessionStorage.setItem(ENTRY_MODE_KEY, "user");
    isEditOldUnlocked = false;

    document.getElementById("loginPassword").value = "";
    closeAuthModal();
    document.getElementById("welcomeOverlay").style.display = "none";
    updateAuthUIState();
    renderHubScreen();
  } catch (err) {
    showAuthAlert("Không kết nối được server để đăng nhập: " + err.message);
  }
}

async function submitRegisterForm(e) {
  e.preventDefault();
  hideAuthAlert();
  const payload = {
    fullName: document.getElementById("regFullName").value.trim(),
    empCode: document.getElementById("regEmpCode").value.trim(),
    department: document.getElementById("regDept").value,
    memberRole: document.getElementById("regMemberRole").value,
    area: document.getElementById("regArea").value,
    username: document.getElementById("regUsername").value.trim(),
    password: document.getElementById("regPassword").value
  };

  try {
    const resp = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await resp.json();
    if (!resp.ok) {
      showAuthAlert(data.error || "Đăng ký tài khoản thất bại.");
      return;
    }
    e.target.reset();
    showAuthAlert(data.message || "Đã gửi yêu cầu tạo tài khoản, vui lòng chờ Admin phê duyệt.", true);
  } catch (err) {
    showAuthAlert("Lỗi kết nối server: " + err.message);
  }
}

async function submitChangePasswordForm(e) {
  e.preventDefault();
  hideAuthAlert();
  const currentPassword = document.getElementById("cpCurrentPass").value;
  const newPassword = document.getElementById("cpNewPass").value;
  const confirmPass = document.getElementById("cpConfirmPass").value;

  if (newPassword !== confirmPass) {
    showAuthAlert("Mật khẩu mới và xác nhận mật khẩu không khớp.");
    return;
  }

  try {
    const resp = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: getAuthHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ currentPassword, newPassword })
    });
    const data = await resp.json();
    if (!resp.ok) {
      showAuthAlert(data.error || "Đổi mật khẩu thất bại.");
      return;
    }
    e.target.reset();
    showAuthAlert(data.message || "Đổi mật khẩu thành công!", true);
  } catch (err) {
    showAuthAlert("Lỗi kết nối server: " + err.message);
  }
}

function logoutUser() {
  const keysToClear = [
    "SR_SUB_AUTH_TOKEN",
    "SR_SUB_OFFLINE_DB",
    "SR_SUB_KPI_DB",
    "SR_SUB_NHAN_LUC_DB",
    "SR_SUB_INTRO_DB",
    "SR_SUB_OPS_DB",
    "SR_SUB_DEXUAT_DB",
    "SR_SUB_HIEU_SUAT_DB"
  ];
  for (const k of keysToClear) localStorage.removeItem(k);
  sessionStorage.removeItem(ENTRY_MODE_KEY);
  ENTRY_MODE = "";
  CURRENT_USER = null;
  updateAuthUIState();
  if (typeof openAuthModal === "function") openAuthModal("login");
}

function updateAuthUIState() {
  const bar = document.getElementById("userSessionBar");
  const navInput = document.getElementById("navTabInput");
  const navAdmin = document.getElementById("navTabAdmin");

  if (CURRENT_USER) {
    if (navInput) navInput.style.display = "";
    if (navAdmin) navAdmin.style.display = CURRENT_USER.isSuperAdmin ? "" : "none";

    const roleBadge = CURRENT_USER.isSuperAdmin
      ? `<span class="user-pill admin-pill">👑 Admin: ${CURRENT_USER.fullName} (${CURRENT_USER.username})</span>`
      : `<span class="user-pill">👤 User: ${CURRENT_USER.fullName} (${CURRENT_USER.username})</span>`;

    bar.innerHTML = `
      ${roleBadge}
      <button type="button" class="mini-auth-btn" onclick="logoutUser()">Đăng xuất</button>
    `;
  } else {
    if (navInput) navInput.style.display = "none";
    if (navAdmin) navAdmin.style.display = "none";
    bar.innerHTML = `
      <button type="button" class="mini-auth-btn" onclick="openAuthModal('login')">Đăng nhập / Tạo tài khoản</button>
    `;
  }
}

async function syncToServer(saveMode = "general", candidateDb = DB, candidateKpi = KPI_DB, candidateHr = NHAN_LUC_DB) {
  if (!isServerMode) return false;
  const resp = await fetch("/api/save", {
    method: "POST",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ db: candidateDb, kpi: candidateKpi, nhanLuc: candidateHr, saveMode })
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.error || "Lưu lên server thất bại");
  }
  return true;
}

/* API lưu/đọc riêng cho mảng Giới thiệu SX Sub (intro_sub.json) */
async function syncIntroToServer(nextIntro = INTRO_DB) {
  INTRO_DB = nextIntro;
  localStorage.setItem(INTRO_STORAGE_KEY, JSON.stringify(INTRO_DB));
  if (!isServerMode) return false;
  const resp = await fetch("/api/intro", {
    method: "POST",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ intro: nextIntro })
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(data.error || "Lưu dữ liệu Giới thiệu SX Sub thất bại");
  return true;
}

/* API lưu/đọc riêng cho mảng Hệ thống vận hành (ops_data.json) */
async function syncOpsToServer(nextOps = OPS_DB) {
  OPS_DB = nextOps;
  localStorage.setItem(OPS_STORAGE_KEY, JSON.stringify(OPS_DB));
  if (!isServerMode) return false;
  const resp = await fetch("/api/ops", {
    method: "POST",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ ops: nextOps })
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(data.error || "Lưu dữ liệu Hệ thống vận hành thất bại");
  return true;
}

/* API lưu/đọc riêng cho tab Cải tiến / Đề xuất (dexuat.json) */
async function syncDexuatToServer(nextDexuat = DEXUAT_DB) {
  DEXUAT_DB = nextDexuat || { version: 1, items: [] };
  localStorage.setItem(DEXUAT_STORAGE_KEY, JSON.stringify(DEXUAT_DB));
  if (!isServerMode) return false;
  const resp = await fetch("/api/dexuat", {
    method: "POST",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ dexuat: DEXUAT_DB })
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(data.error || "Lưu dữ liệu Cải tiến / Đề xuất thất bại");
  return true;
}

async function syncHieuSuatToServer(nextHieuSuat = HIEU_SUAT_DB) {
  const weeks = (nextHieuSuat && nextHieuSuat.weeks) || {};
  const keys = Object.keys(weeks).sort(
    (a, b) => (parseInt(a.replace(/\D+/g, ""), 10) || 0) - (parseInt(b.replace(/\D+/g, ""), 10) || 0)
  );
  HIEU_SUAT_DB = {
    version: Number(nextHieuSuat?.version) || 1,
    latestWeek: nextHieuSuat?.latestWeek || (keys[keys.length - 1] || ""),
    weeks
  };
  localStorage.setItem(HIEU_SUAT_STORAGE_KEY, JSON.stringify(HIEU_SUAT_DB));
  if (!isServerMode) return false;
  const resp = await fetch("/api/hieu-suat", {
    method: "POST",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ hieuSuat: HIEU_SUAT_DB })
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(data.error || "Lưu dữ liệu Hiệu suất Model thất bại");
  return true;
}

function loadKpiFromStorageOrFallback() {
  try {
    const savedKpi = localStorage.getItem("SR_SUB_KPI_DB");
    if (savedKpi) {
      const parsed = JSON.parse(savedKpi);
      if (parsed && parsed.sections) {
        return parsed;
      }
    }
  } catch (e) {}
  return {
    version: 1,
    sections: {
      FRONT: [],
      PRE_FRONT: [],
      BGL_SUB_UB: [],
      OTHER: [],
      SUB: [],
      MOLDING: [],
      G_TOTAL: []
    },
    targets: {
      sub_week: 28,
      total_week: 30,
      next_week_target: "30"
    }
  };
}

function loadNhanLucFromStorage() {
  try {
    const raw = localStorage.getItem(NHAN_LUC_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.records) && parsed.records.length > 0) {
      return parsed;
    }
  } catch (_) {}
  return null;
}

function loadJsonFromLocalStorage(key, fallbackVal) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallbackVal;
  } catch (_) {
    return fallbackVal;
  }
}

let statusClockTimer = null;

function formatLiveDateTime(date = new Date()) {
  const pad = n => String(n).padStart(2, "0");
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  const seconds = pad(date.getSeconds());
  const day = pad(date.getDate());
  const month = pad(date.getMonth() + 1);
  const year = date.getFullYear();
  return `${hours}:${minutes}:${seconds} ${day}/${month}/${year}`;
}

function startLiveStatusBadge(prefixText = "Online") {
  const badge = document.getElementById("connStatus");
  if (!badge) return;

  const renderText = () => {
    badge.textContent = `${prefixText} | ${formatLiveDateTime()}`;
  };

  renderText();
  if (statusClockTimer) clearInterval(statusClockTimer);
  statusClockTimer = setInterval(renderText, 1000);
}

/* =========================================================================
   FORMAT & HELPER DÙNG CHUNG
   ========================================================================= */
function formatPct(rate) {
  if (rate === null || rate === undefined || isNaN(rate)) return "-";
  const pct = rate * 100;
  return Number.isInteger(pct) ? pct.toFixed(0) + "%" : pct.toFixed(2) + "%";
}

function formatNum(n) {
  return Number(n || 0).toLocaleString("en-US");
}

function formatDec(n, digits = 2) {
  const num = Number(n);
  if (isNaN(num)) return "-";
  return num.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function safeNum(val) {
  if (val === null || val === undefined || val === "") return 0;
  if (typeof val === "number") return isFinite(val) ? val : 0;
  const s = String(val).trim();
  if (s.startsWith("#")) return 0;
  const cleaned = s.replace(/,/g, "");
  const n = Number(cleaned);
  return isFinite(n) ? n : 0;
}

function getValidRecords(key) {
  return (DB[key] || []).filter(r => (r.plan || 0) > 0);
}

function getRateClass(rate) {
  if (rate === null || rate === undefined || isNaN(rate)) return "";
  if (rate >= 0.999999) return "val-blue";
  if (rate >= 0.99) return "val-orange";
  return "val-red";
}

function getRateHex(rate) {
  if (rate === null || rate === undefined || isNaN(rate)) return "#334155";
  if (rate >= 0.999999) return "#0284c7";
  if (rate >= 0.99) return "#ea580c";
  return "#dc2626";
}

function pushView(renderFn, state = {}) {
  viewStack.push({ renderFn, state });
  renderFn(state);
}

function popView() {
  if (viewStack.length > 1) {
    viewStack.pop();
    const prev = viewStack[viewStack.length - 1];
    prev.renderFn(prev.state);
  }
}

function setDataNavVisible(isVisible) {
  const nav = document.querySelector("nav.top-tabs");
  if (nav) nav.style.display = isVisible ? "flex" : "none";
}

function renderBottomLangSwitcher() {
  return `
    <div style="margin-top:20px; display:flex; justify-content:center; gap:8px; flex-wrap:wrap;">
      <button type="button" class="mini-auth-btn" onclick="switchLanguageGlobal('vi')">Tiếng Việt (VI)</button>
      <button type="button" class="mini-auth-btn" onclick="switchLanguageGlobal('ko')">한국어 (KO)</button>
    </div>
  `;
}

/* =========================================================================
   TRUNG TÂM ĐIỀU HÀNH (HUB SCREEN & SWITCH TAB)
   ========================================================================= */
function renderHubScreen() {
  setDataNavVisible(false);
  document.getElementById("appMain").innerHTML = `
    <div class="hub-screen">
      <img src="SX sub.jpg" alt="SẢN XUẤT SUB Logo" class="hub-logo-img"
           onerror="if(!this.dataset.fb1){this.dataset.fb1='1';this.src='logo.jpg';}else if(!this.dataset.fb2){this.dataset.fb2='1';this.src='logo.png';}else{this.style.display='none';}" />

      <div class="hub-sub-row">
        <button type="button" class="hub-sub-pill hub-sub-intro-btn" onclick="openIntroSxSubPage()">Giới thiệu</button>
        <button type="button" class="hub-sub-pill hub-sub-meeting-btn" onclick="openMeetingPage()">Meeting</button>
      </div>

      <div class="hub-cards-row">
        <div class="hub-card hub-card-data" onclick="openDataSystemFromHub()">
          <div class="hub-icon-frame">
            <svg width="116" height="116" viewBox="0 0 96 96" fill="none">
              <rect x="10" y="15" width="52" height="38" rx="6" fill="#2563eb" stroke="#1e3a8a" stroke-width="3"/>
              <rect x="16" y="21" width="40" height="24" rx="3" fill="#e0f2fe"/>
              <rect x="22" y="34" width="6" height="8" rx="1.5" fill="#0284c7"/>
              <rect x="32" y="29" width="6" height="13" rx="1.5" fill="#16a34a"/>
              <rect x="42" y="25" width="6" height="17" rx="1.5" fill="#f59e0b"/>
              <path d="M29 53H43L47 62H25L29 53Z" fill="#64748b"/>
              <rect x="52" y="31" width="32" height="44" rx="5" fill="#10b981" stroke="#065f46" stroke-width="3"/>
              <line x1="59" y1="41" x2="77" y2="41" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
              <line x1="59" y1="51" x2="77" y2="51" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
              <line x1="59" y1="61" x2="71" y2="61" stroke="#fde047" stroke-width="3" stroke-linecap="round"/>
              <circle cx="52" cy="39" r="3" fill="#facc15"/>
              <circle cx="52" cy="53" r="3" fill="#facc15"/>
              <circle cx="52" cy="67" r="3" fill="#facc15"/>
            </svg>
          </div>
          <div class="hub-card-label">HỆ THỐNG DỮ LIỆU</div>
        </div>

        <div class="hub-card hub-card-ops" onclick="openOpsSystemFromHub('KẾ HOẠCH SẢN XUẤT')">
          <div class="hub-icon-frame">
            <svg width="116" height="116" viewBox="0 0 96 96" fill="none">
              <circle cx="64" cy="28" r="13" fill="#f59e0b" stroke="#b45309" stroke-width="3"/>
              <circle cx="64" cy="28" r="5" fill="#fff7ed" stroke="#b45309" stroke-width="2.5"/>
              <path d="M64 11V16M64 40V45M47 28H52M76 28H81M52 16L55.5 19.5M72.5 36.5L76 40M76 16L72.5 19.5M55.5 36.5L52 40" stroke="#b45309" stroke-width="3.5" stroke-linecap="round"/>
              <path d="M55 70L80 45M75 40L85 50" stroke="#ef4444" stroke-width="4.5" stroke-linecap="round"/>
              <circle cx="52" cy="73" r="7" fill="#3b82f6" stroke="#1e3a8a" stroke-width="2.5"/>
              <circle cx="31" cy="31" r="10.5" fill="#fde68a" stroke="#92400e" stroke-width="2.5"/>
              <path d="M19 28C19 21.5 24.4 17 31 17C37.6 17 43 21.5 43 28H19Z" fill="#f97316" stroke="#9a3412" stroke-width="2.5"/>
              <circle cx="27.5" cy="31" r="1.6" fill="#1e293b"/>
              <circle cx="34.5" cy="31" r="1.6" fill="#1e293b"/>
              <path d="M28 35.5C29.8 37.3 32.2 37.3 34 35.5" stroke="#9a3412" stroke-width="2" stroke-linecap="round"/>
              <path d="M15 76V57C15 50.5 21.5 46 31 46C40.5 46 47 50.5 47 57V76H15Z" fill="#0284c7" stroke="#0c4a6e" stroke-width="2.5"/>
              <path d="M31 46V76" stroke="#bae6fd" stroke-width="2.5"/>
            </svg>
          </div>
          <div class="hub-card-label">HỆ THỐNG VẬN HÀNH</div>
        </div>
      </div>
      ${renderBottomLangSwitcher()}
    </div>
  `;
}

function openDataSystemFromHub() {
  setDataNavVisible(true);
  switchTab("tab1");
}

function openMeetingPage(initialState = {}) {
  setDataNavVisible(false);
  const mod = window.SR_APP && window.SR_APP.modules && window.SR_APP.modules.meeting;
  if (mod && typeof mod.open === "function") {
    mod.open(initialState);
    return;
  }
  document.getElementById("appMain").innerHTML = `
    <div class="new-page-card">
      <div class="new-page-header">
        <div class="new-page-heading">MEETING</div>
        <button type="button" class="btn btn-cancel" onclick="renderHubScreen()">← Quay lại</button>
      </div>
      <div class="soon-title">Sắp ra mắt</div>
      <div class="soon-desc">Chưa nạp file meeting.js.</div>
    </div>
  `;
}

function openLichLamViecFromOps() {
  if (window.SR_LICHLAMVIEC && typeof window.SR_LICHLAMVIEC.render === "function") {
    window.SR_LICHLAMVIEC.render("LỊCH LÀM VIỆC");
  }
}
function switchTab(tabId) {
  if (!enforceLoginRequired()) return;
  setDataNavVisible(true);
  if (tabId === "tab3" && !CURRENT_USER) {
    openAuthModal("login");
    return;
  }
  if (tabId === "tab_admin" && (!CURRENT_USER || !CURRENT_USER.isSuperAdmin)) {
    return;
  }
  document.querySelectorAll(".tab-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.tab === tabId);
  });
  viewStack = [];
  if (tabId === "tab1") pushView(renderTab1Ranking);
  if (tabId === "tab2") pushView(renderTab2KPI);
  if (tabId === "tab_hr_plan") pushView(renderTabNhanLucKeHoach, { subTab: "tong_quan" });
  if (tabId === "tab_other") pushView(renderTabOther);
  if (tabId === "tab3") pushView(renderTab3Input);
  if (tabId === "tab_admin") pushView(renderTabAdmin);
}

/* =========================================================================
   MENU BÁNH RĂNG (ĐỔI MK / QUÊN MK / QUYỀN TÀI KHOẢN / LỊCH SỬ)
   ========================================================================= */
const DATA_HISTORY_STORAGE_KEY = "SR_SUB_DATA_HISTORY_LOG";

function appendDataHistoryLog(actionType, detail, extra = "") {
  try {
    const raw = localStorage.getItem(DATA_HISTORY_STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const actor = CURRENT_USER
      ? `${CURRENT_USER.fullName || CURRENT_USER.username} (${CURRENT_USER.username})`
      : "Chưa đăng nhập";
    list.unshift({
      time: new Date().toLocaleString("vi-VN"),
      actor,
      actionType,
      detail,
      extra
    });
    localStorage.setItem(DATA_HISTORY_STORAGE_KEY, JSON.stringify(list.slice(0, 200)));
  } catch (_) {}
}

function getDataHistoryLogs() {
  try {
    const raw = localStorage.getItem(DATA_HISTORY_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (_) {
    return [];
  }
}

function toggleGearMenu(event) {
  if (event) event.stopPropagation();
  const dd = document.getElementById("gearDropdown");
  if (!dd) return;
  dd.classList.toggle("open");
}

function closeGearMenu() {
  const dd = document.getElementById("gearDropdown");
  if (dd) dd.classList.remove("open");
}

document.addEventListener("click", function(e) {
  const wrap = document.getElementById("gearMenuWrap");
  if (wrap && !wrap.contains(e.target)) {
    closeGearMenu();
  }
});

function openUtilityModal(title, bodyHtml, maxWidth = "780px") {
  const backdrop = document.getElementById("utilityModalBackdrop");
  const box = document.getElementById("utilityModalBox");
  const titleEl = document.getElementById("utilityModalTitle");
  const bodyEl = document.getElementById("utilityModalBody");
  if (!backdrop || !bodyEl) return;
  if (box) box.style.maxWidth = maxWidth;
  if (titleEl) titleEl.textContent = title;
  bodyEl.innerHTML = bodyHtml;
  backdrop.style.display = "flex";
}

function closeUtilityModal() {
  const backdrop = document.getElementById("utilityModalBackdrop");
  if (backdrop) backdrop.style.display = "none";
}

async function openGearAction(action) {
  closeGearMenu();

  if (action === "change_password") {
    if (!CURRENT_USER) {
      openUtilityModal(
        "🔑 ĐỔI MẬT KHẨU",
        `<div style="padding:12px; background:#fef3c7; color:#92400e; border-radius:8px; font-weight:700;">
          Vui lòng đăng nhập tài khoản User trước khi đổi mật khẩu.
        </div>`
      );
      return;
    }
    openAuthModal("change_password");
    return;
  }

  if (action === "forgot_password") {
    openUtilityModal(
      "❓ QUÊN MẬT KHẨU",
      `
        <div style="text-align:left; line-height:1.65; color:#1e293b; font-size:14px;">
          <p style="margin-bottom:10px;">
            Nếu bạn quên mật khẩu tài khoản hệ thống <b>SX Sub - SR Tech Vina</b>, vui lòng liên hệ quản trị viên hệ thống (<b>Admin</b>) để được cấp lại hoặc đặt lại mật khẩu.
          </p>
          <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:12px; margin-bottom:14px;">
            <div>• <b>Người tạo hệ thống:</b> Mr.Cường SX SUB</div>
            <div>• <b>Tài khoản quản trị:</b> Admin hệ thống SX SUB</div>
            <div>• <b>Thông tin cần cung cấp:</b> Họ và tên, Mã nhân viên, Tên đăng nhập.</div>
          </div>
          <div style="display:flex; justify-content:flex-end; gap:8px;">
            <button type="button" class="btn btn-ok" onclick="closeUtilityModal(); openAuthModal('login');">Quay lại đăng nhập</button>
          </div>
        </div>
      `,
      "540px"
    );
    return;
  }

  if (action === "account_permissions") {
    if (!CURRENT_USER) {
      openUtilityModal(
        "🛡️ QUYỀN CỦA TÀI KHOẢN",
        `
          <div style="text-align:left; font-size:14px; line-height:1.6;">
            <div style="margin-bottom:10px; font-weight:800; color:#b91c1c;">Chế độ hiện tại: Chưa đăng nhập (Bắt buộc đăng nhập)</div>
            <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:12px;">
              <span style="padding:4px 10px; border-radius:6px; background:#f1f5f9; color:#64748b; font-weight:700;">✕ Nhập tay: Không</span>
              <span style="padding:4px 10px; border-radius:6px; background:#f1f5f9; color:#64748b; font-weight:700;">✕ Import Excel mới: Không</span>
              <span style="padding:4px 10px; border-radius:6px; background:#f1f5f9; color:#64748b; font-weight:700;">✕ Sửa dữ liệu cũ: Không</span>
            </div>
            <button type="button" class="btn btn-ok" onclick="closeUtilityModal(); openAuthModal('login');">Đăng nhập / Tạo tài khoản</button>
          </div>
        `,
        "560px"
      );
      return;
    }

    const p = CURRENT_USER.permissions || {};
    const isAdmin = Boolean(CURRENT_USER.isSuperAdmin);
    const tag = (ok, label) => ok
      ? `<span style="padding:5px 10px; border-radius:6px; background:#dcfce7; color:#15803d; font-weight:700; font-size:12px;">✓ ${label}: Được cấp</span>`
      : `<span style="padding:5px 10px; border-radius:6px; background:#f1f5f9; color:#64748b; font-weight:700; font-size:12px;">✕ ${label}: Chưa cấp</span>`;

    openUtilityModal(
      "🛡️ QUYỀN CỦA TÀI KHOẢN",
      `
        <div style="text-align:left; font-size:14px; line-height:1.65;">
          <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:12px; margin-bottom:12px;">
            <div><b>Họ và tên:</b> ${CURRENT_USER.fullName || "-"}</div>
            <div><b>Tên đăng nhập:</b> ${CURRENT_USER.username || "-"}</div>
            <div><b>Mã nhân viên:</b> ${CURRENT_USER.empCode || "-"}</div>
            <div><b>Bộ phận / Thành viên / Khu vực:</b> ${CURRENT_USER.department || "-"} / ${CURRENT_USER.memberRole || "-"} / ${CURRENT_USER.area || "-"}</div>
            <div><b>Vai trò:</b> ${isAdmin ? "👑 Admin (Toàn quyền)" : "👤 User"}</div>
          </div>
          <div style="font-weight:800; margin-bottom:8px; color:#1e3a8a;">Chi tiết quyền thao tác dữ liệu:</div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            ${tag(isAdmin || p.canManualInput, "Nhập tay")}
            ${tag(isAdmin || p.canImportNewExcel, "Import Excel mới")}
            ${tag(isAdmin || p.canEditOldData, "Sửa dữ liệu cũ")}
          </div>
        </div>
      `,
      "600px"
    );
    return;
  }

  if (action === "history") {
    const canClearHistory = Boolean(CURRENT_USER && CURRENT_USER.isSuperAdmin);
    let logs = getDataHistoryLogs();
    if (isServerMode) {
      try {
        const resp = await fetch("/api/history", { headers: getAuthHeaders() });
        if (resp.ok) {
          const data = await resp.json();
          if (Array.isArray(data.logs)) logs = data.logs;
        }
      } catch (_) {}
    }

    const rowsHtml = logs.length === 0
      ? `<tr><td colspan="4" style="padding:16px; color:#64748b;">Chưa có lịch sử thêm/sửa dữ liệu nào được ghi nhận.</td></tr>`
      : logs.map(item => {
          const timeText = item.time ? new Date(item.time).toLocaleString("vi-VN") : "";
          const contentText = item.detail || item.summary || "";
          const extraText = item.extra ? ` <span style="color:#64748b;">(${item.extra})</span>` : "";
          return `
            <tr>
              <td style="white-space:nowrap; font-size:12px;">${timeText}</td>
              <td class="fw-bold" style="font-size:12px;">${item.actor || ""}</td>
              <td style="font-size:12px;"><span style="padding:2px 8px; border-radius:999px; background:#eff6ff; color:#1d4ed8; font-weight:700;">${item.actionType || ""}</span></td>
              <td class="text-left" style="font-size:12px;">${contentText}${extraText}</td>
            </tr>
          `;
        }).join("");

    const adminToolbarHtml = canClearHistory
      ? `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:10px; flex-wrap:wrap;">
          <span style="font-size:12px; color:#15803d; font-weight:700;">👑 Quyền Admin tối thượng: Có thể xóa lịch sử (hệ thống vẫn lưu vết xóa trong Nhật ký Admin).</span>
          <button type="button" class="btn btn-cancel" style="background:#dc2626; padding:6px 12px; font-size:12px;" onclick="clearAllDataHistory()">🗑 Xóa lịch sử</button>
        </div>
      `
      : `
        <div style="margin-bottom:10px; font-size:12px; color:#64748b; font-weight:700;">
          🔒 Chỉ Admin tối thượng mới có quyền xóa lịch sử cập nhật dữ liệu.
        </div>
      `;

    openUtilityModal(
      "📜 LỊCH SỬ THÊM / SỬA DỮ LIỆU",
      `
        <div style="text-align:left;">
          ${adminToolbarHtml}
          <div style="font-size:13px; color:#475569; margin-bottom:10px;">
            Theo dõi các thao tác thêm mới, import Excel và chỉnh sửa dữ liệu trên hệ thống.
          </div>
          <div class="table-wrap" style="max-height:420px; overflow-y:auto;">
            <table class="po-detail-table">
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Người thực hiện</th>
                  <th>Loại thao tác</th>
                  <th>Nội dung thay đổi</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        </div>
      `,
      "820px"
    );
  }
}

async function clearAllDataHistory() {
  if (!CURRENT_USER || !CURRENT_USER.isSuperAdmin) {
    alert("Chỉ Admin tối thượng mới có quyền xóa lịch sử!");
    return;
  }
  const okConfirm = confirm("Bạn có chắc muốn xóa toàn bộ lịch sử cập nhật dữ liệu không? (Hệ thống vẫn lưu vết hành động xóa trong Nhật ký Admin)");
  if (!okConfirm) return;

  try {
    if (isServerMode) {
      const resp = await fetch("/api/history", {
        method: "DELETE",
        headers: getAuthHeaders()
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error || "Không xóa được lịch sử trên server.");
    }
    localStorage.removeItem(DATA_HISTORY_STORAGE_KEY);
    openGearAction("history");
  } catch (err) {
    alert("Lỗi xóa lịch sử: " + err.message);
  }
}
window.clearAllDataHistory = clearAllDataHistory;

/* =========================================================================
   CHẾ ĐỘ TRÌNH CHIẾU BÁO CÁO (SLIDE MODE)
   ========================================================================= */
let SLIDE_MODE_ENABLED = false;
let CURRENT_SLIDE_INDEX = 0;
let SLIDE_RANKING_CAT = "ontime";
let SLIDE_KPI_TYPE = "sub_person";
let SLIDE_HR_SUBTAB = "tong_quan";
let SLIDE_QLSX_BOTTOM = "so_do";

const REPORT_SLIDES = [
  { id: "ranking_table", title: "Slide 1: Ranking SX SUB" },
  { id: "ranking_chart", title: "Slide 2: Biểu đồ Ranking" },
  { id: "kpi_table",     title: "Slide 3: KPI SX SUB" },
  { id: "kpi_chart",     title: "Slide 4: Biểu đồ đường KPI" },
  { id: "hr_plan",       title: "Slide 5: Nhân lực & Kế hoạch" },
  { id: "qlsx_other",    title: "Slide 6: Tiêu chuẩn QLSX" }
];

function togglePresentationMode(forceState = null) {
  SLIDE_MODE_ENABLED = typeof forceState === "boolean" ? forceState : !SLIDE_MODE_ENABLED;
  document.body.classList.toggle("presentation-active", SLIDE_MODE_ENABLED);

  if (SLIDE_MODE_ENABLED) {
    renderPresentationSlide(CURRENT_SLIDE_INDEX);
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  } else {
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    switchTab("tab1");
  }
}

function goToSlide(idx) {
  const total = REPORT_SLIDES.length;
  CURRENT_SLIDE_INDEX = ((idx % total) + total) % total;
  renderPresentationSlide(CURRENT_SLIDE_INDEX);
}

function renderSlideToolbarHtml(activeIdx) {
  const slide = REPORT_SLIDES[activeIdx] || REPORT_SLIDES[0];
  const quickButtons = REPORT_SLIDES.map((s, i) => `
    <button type="button" class="slide-btn" style="${i === activeIdx ? "background:#0284c7; border-color:#38bdf8;" : ""}" onclick="goToSlide(${i})">
      ${i + 1}. ${s.title.replace(/^Slide \d+:\s*/, "")}
    </button>
  `).join("");

  return `
    <div class="slide-toolbar">
      <div class="slide-nav-group">
        <button type="button" class="slide-btn" onclick="goToSlide(${activeIdx - 1})">◀ Trước (←)</button>
        <span class="slide-indicator">${slide.title} (${activeIdx + 1}/${REPORT_SLIDES.length})</span>
        <button type="button" class="slide-btn" onclick="goToSlide(${activeIdx + 1})">Tiếp (→) ▶</button>
      </div>
      <div class="slide-nav-group">${quickButtons}</div>
      <div class="slide-nav-group">
        <button type="button" class="slide-btn" style="background:#dc2626; border-color:#ef4444;" onclick="togglePresentationMode(false)">✕ Thoát chiếu (Esc)</button>
      </div>
    </div>
  `;
}

function renderPresentationSlide(idx) {
  CURRENT_SLIDE_INDEX = idx;
  const target = REPORT_SLIDES[idx] || REPORT_SLIDES[0];

  if (target.id === "ranking_table") {
    renderTab1Ranking();
  } else if (target.id === "ranking_chart") {
    const labelMap = { ontime: "Ontime", ckd_pcell: "ML CKD, Pcell", ml_svc: "ML SVC" };
    viewStack = [];
    pushView(renderCategoryChart, {
      catKey: SLIDE_RANKING_CAT,
      catLabel: labelMap[SLIDE_RANKING_CAT] || "Ontime",
      mode: "overview",
      fromDate: "",
      toDate: ""
    });
  } else if (target.id === "kpi_table") {
    renderTab2KPI();
  } else if (target.id === "kpi_chart") {
    const kpiLabel = SLIDE_KPI_TYPE === "sub_total" ? "Sale Per Son SUB Total" : "Sale Per Son SUB";
    viewStack = [];
    pushView(renderKpiLineChart, {
      kpiType: SLIDE_KPI_TYPE,
      kpiLabel,
      mode: "overview",
      fromDate: "",
      toDate: ""
    });
  } else if (target.id === "hr_plan") {
    viewStack = [];
    pushView(renderTabNhanLucKeHoach, {
      subTab: SLIDE_HR_SUBTAB,
      mode: "overview",
      fromDate: "",
      toDate: "",
      drillView: "default",
      drillFocus: "all",
      selectedIdx: null
    });
  } else if (target.id === "qlsx_other") {
    viewStack = [];
    pushView(renderTabOther, {
      subTab: "tieu_chuan_qlsx",
      bottomMode: SLIDE_QLSX_BOTTOM,
      tcRole: "to_truong"
    });
  }

  const mainEl = document.getElementById("appMain");
  if (mainEl && SLIDE_MODE_ENABLED) {
    mainEl.insertAdjacentHTML("afterbegin", renderSlideToolbarHtml(idx));
    if (typeof window.switchLanguageGlobal === "function" && localStorage.getItem("SR_SUB_UI_LANG") === "ko") {
      window.switchLanguageGlobal("ko");
    }
  }
}

document.addEventListener("keydown", function(e) {
  if (!SLIDE_MODE_ENABLED) return;
  if (e.key === "ArrowRight" || e.key === "PageDown") {
    e.preventDefault();
    goToSlide(CURRENT_SLIDE_INDEX + 1);
  } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
    e.preventDefault();
    goToSlide(CURRENT_SLIDE_INDEX - 1);
  } else if (e.key === "Escape") {
    e.preventDefault();
    togglePresentationMode(false);
  }
});

/* =========================================================================
   HỖ TRỢ ĐA NGÔN NGỮ (VI / KO)
   ========================================================================= */
(function () {
  const STORAGE_KEY = "SR_SUB_UI_LANG";
  let currentLang = localStorage.getItem(STORAGE_KEY) || "vi";
  if (currentLang !== "vi" && currentLang !== "ko") currentLang = "vi";

  const EXACT_KO = {
    "HỆ THỐNG QUẢN LÝ SẢN XUẤT SUB - SR TECH VINA": "SUB 생산관리 시스템 - SR TECH VINA",
    "RANKING SX SUB": "SUB 생산 랭킹",
    "HỆ THỐNG VẬN HÀNH - KẾ HOẠCH SẢN XUẤT": "운영 시스템 - 생산 계획",
    "HỆ THỐNG VẬN HÀNH - BÁO CÁO SẢN LƯỢNG": "운영 시스템 - 생산량 보고",
    "LOSSTIME": "로스 타임",
    "CHI TIẾT LOSSTIME": "로스 타임 상세",
    "HỆ THỐNG VẬN HÀNH - LOSSTIME": "운영 시스템 - 로스 타임",
    "HỆ THỐNG VẬN HÀNH - VẬT LIỆU/KIỂM KÊ": "운영 시스템 - 자재/재고실사",
    "HỆ THỐNG VẬN HÀNH - CHẤT LƯỢNG": "운영 시스템 - 품질",
    "HỆ THỐNG VẬN HÀNH - AUDIT": "운영 시스템 - 감사",
    "HỆ THỐNG VẬN HÀNH - BẢNG TIN": "운영 시스템 - 게시판",
    "KẾ HOẠCH SẢN XUẤT": "생산 계획",
    "BÁO CÁO SẢN LƯỢNG": "생산량 보고",
    "VẬT LIỆU/KIỂM KÊ": "자재/재고실사",
    "CHẤT LƯỢNG": "품질",
    "AUDIT": "감사",
    "BẢNG TIN": "게시판",
    "HỆ THỐNG DỮ LIỆU": "데이터 시스템",
    "HỆ THỐNG VẬN HÀNH": "운영 시스템",
    "SẢN XUẤT SUB": "SUB 생산",
    "Giới thiệu": "소개",
    "Meeting": "회의",
    "Cám ơn bạn đã quan tâm bộ phận Sản Xuất Sub": "SUB 생산 부서에 관심을 가져주셔서 감사합니다",
    "Các dữ liệu đang trong quá trình thiết kế hoàn thiện": "관련 자료는 현재 설계 및 마무리 작업 중입니다",
    "Chúng tôi sẽ sớm hoàn thiện và ra mắt sớm": "빠른 시일 내에 완료하여 선보이겠습니다",
    "Vui lòng quay lại sau": "잠시 후에 다시 방문해 주세요",
    "Xin cám ơn !": "감사합니다 !",
    "MỤC TIÊU THIẾT KẾ": "설계 목표",
    "Thiết kế vận hành online các dữ liệu liên quan kế hoạch sản xuất, báo cáo sản lượng, vật liệu kiểm kê, chất lượng, audit, bảng tin .....": "생산 계획, 생산량 보고, 자재/재고실사, 품질, 감사, 게시판 등과 관련된 데이터를 온라인으로 운영하는 시스템 설계 .....",
    "Các dữ liệu vận hành online, có thể xem trực tiếp trên máy tính và điện thoại, mọi lúc, mọi nơi theo thời gian thực.": "온라인 운영 데이터는 PC와 모바일에서 언제 어디서나 실시간으로 직접 조회 가능",
    "Sản lượng quản lý có thể báo cáo online trên điện thoại từ ngoại line": "관리자는 라인 외부에서도 모바일로 생산량을 온라인 보고 가능",
    "Kế hoạch online": "온라인 계획 관리",
    "Vật liệu sẽ theo dòng chảy PO, từ MM kitting, đến các quá trình trên line, và kết thúc bằng PO close trong SM khi có magazin. Vật liệu sẽ theo PO dòng chảy để biết tồn Stock từng khu vực": "자재는 MM 키팅부터 라인 공정까지의 PO 흐름을 따르며, 매거진이 발생할 경우 SM에서 PO 마감으로 종료. 자재 PO 흐름을 통해 구역별 재고 현황 파악 가능",
    "Tương tự với các dữ liệu khác": "기타 데이터도 동일한 방식으로 구성",
    "LỊCH LÀM VIỆC": "근무 일정",
    "HỆ THỐNG VẬN HÀNH - LỊCH LÀM VIỆC": "운영 시스템 - 근무 일정",
    "MỤC TIÊU HOÀN THIỆN": "완료 목표",
    "Hoàn thành sớm trong năm 2027": "2027년 조기 완료 목표",
    "Chế độ View (Chỉ xem)": "조회 모드 (보기 전용)",
    "Đăng nhập User": "사용자 로그인",
    "Đăng xuất": "로그아웃",
    "← Quay lại": "← 뒤로 가기",
    "Quay lại": "뒤로 가기",
    "tôi sẽ thiết kế sau": "추후 설계 예정입니다",
    "tôi sẽ hoàn thiện sau": "추후 보완 예정입니다",
    "Sớm ra mắt": "곧 출시 예정",
    "Sắp ra mắt": "곧 출시 예정",
    "Chào mừng bạn đến với SẢN XUẤT SUB - SR Tech Vina": "SUB 생산 - SR Tech Vina에 오신 것을 환영합니다",
    "Hệ thống Dữ Liệu và Vận Hành Sản xuất": "생산 데이터 및 운영 시스템",
    "Đăng nhập tài khoản để nhập/cập nhật dữ liệu hoặc đăng ký tài khoản mới": "데이터를 입력/업데이트하거나 새 계정을 등록하려면 로그인하세요",
    "Chế độ chỉ xem dữ liệu giới hạn (không tải lên hoặc tải dữ liệu về)": "제한된 데이터 조회 전용 모드입니다(업로드 또는 다운로드 불가)",
    "Tiếng Việt (VI)": "베트남어 (VI)",
    "KPI SX SUB": "SUB 생산 KPI",
    "NHÂN LỰC/KẾ HOẠCH": "인력/계획",
    "Cải tiến / Đề xuất": "개선 / 제안",
    "OTHER - CẢI TIẾN / ĐỀ XUẤT": "기타 - 개선 / 제안",
    "TỔNG QUAN": "종합",
    "PHÂN BỔ NHÓM NHÂN LỰC": "인력 그룹 배분",
    "NHÂN LỰC SẢN XUẤT": "생산 인력",
    "KẾ HOẠCH": "계획",
    "OTHER": "기타",
    "NHẬP DỮ LIỆU": "데이터 입력",
    "QUẢN TRỊ ADMIN": "관리자",
    "QUẢN TRỊ TÀI KHOẢN & PHÂN QUYỀN (ADMIN)": "계정 및 권한 관리 (ADMIN)",
    "Chỉ Admin tối thượng mới có quyền truy cập quản lý tài khoản.": "최고 관리자만 계정 관리에 접근할 수 있습니다.",
    "Hạng mục": "항목",
    "Mục tiêu": "목표",
    "Tỷ lệ Đạt (Tuần)": "주간 달성률",
    "Tỷ lệ Đạt (Năm)": "연간 달성률",
    "Chế độ xem:": "보기 모드:",
    "NĂM": "연간",
    "THÁNG": "월간",
    "TUẦN": "주간",
    "NGÀY": "일간",
    "Từ ngày:": "시작일:",
    "Đến ngày:": "종료일:",
    "Mốc thời gian": "기간",
    "Click nhanh:": "빠른 보기:",
    "← Về biểu đồ 3 trục tung": "← 3축 그래프로 돌아가기",
    "Biểu đồ % (5 bộ phận)": "% 그래프 (5개 부서)",
    "Biểu đồ Số lượng (OP)": "인원수 그래프 (OP)",
    "Xem bảng dữ liệu chi tiết →": "상세 데이터표 보기 →",
    "Nhân lực (5 bộ phận % → SL → Bảng)": "인력 (5개 부서 % → 인원수 → 표)",
    "Bảng SUM ST đạt": "달성 SUM ST 표",
    "Bảng Sale per son ($)": "인당 매출액 ($) 표",
    "Tổng nhân lực Sub (Trục Y1)": "SUB 총 인원 (Y1축)",
    "SUM ST đạt (Trục Y2)": "달성 SUM ST (Y2축)",
    "Sale per son ($) (Trục Y3)": "인당 매출액 ($) (Y3축)",
    "Y1: Nhân lực": "Y1: 인원",
    "Y2: SUM ST": "Y2: SUM ST",
    "Y3: Sale/person": "Y3: 인당 매출액",
    "Biểu đồ % + Sale per son": "% 그래프 + 인당 매출액",
    "Xem bảng tổng hợp chi tiết →": "상세 요약표 보기 →",
    "EQM, SM, MM": "EQM, SM, MM",
    "Sale per son ($)": "인당 매출액 ($)",
    "SUM ST đạt (Cột)": "달성 SUM ST (막대)",
    "Tỷ lệ nhân lực BP SX (Đường)": "생산부서 인력 비율 (선)",
    "Sale per son ($) (Đường)": "인당 매출액 ($) (선)",
    "Chuẩn BP SX 57%": "생산부서 기준 57%",
    "Tiêu chuẩn BP SX: 57%": "생산부서 기준: 57%",
    "TOTAL Rate hoàn thành kế hoạch (Cột)": "TOTAL 계획 달성률 (막대)",
    "CA A Rate (Đường)": "A조 달성률 (선)",
    "CA B Rate (Đường)": "B조 달성률 (선)",
    "Sơ đồ vận hành QLSX": "생산관리 운영 조직도",
    "Tiêu chuẩn quản lý": "관리 표준",
    "Hiện tại": "현황",
    "Tiêu chuẩn QLSX": "생산관리 기준",
    "Tổ trưởng": "반장",
    "Trưởng ca / Chủ nhiệm": "조장 / 주임",
    "Tiêu chuẩn Line": "라인 표준",
    "TRƯỚC": "개선 전",
    "SAU": "개선 후",
    "TRƯỞNG PHÒNG SX": "생산부장",
    "Phó phòng ca A": "A조 차장",
    "Phó phòng ca B": "B조 차장",
    "Chủ Nhiệm": "주임",
    "Trưởng Ca": "반장",
    "★ Trưởng ca / Chủ Nhiệm ★": "★ 반장 / 주임 ★",
    "✂ Cắt giảm 1 bậc (Chủ nhiệm + Trưởng ca)": "✂ 1단계 축소 (주임 + 반장)",
    "Sửa": "수정",
    "Lưu": "저장",
    "Hủy": "취소",
    "Chọn ngày nhập dữ liệu:": "데이터 입력일 선택:"
  };

  const KO_EXACT_REVERSE = {};
  Object.keys(EXACT_KO).forEach((viStr) => {
    KO_EXACT_REVERSE[EXACT_KO[viStr]] = viStr;
  });

  const DYNAMIC_KO_PATTERNS = [
    { re: /^Kết quả W(\d+)$/i, toKo: (m) => `W${m[1]} 실적`, toVi: (m) => `Kết quả W${m[1]}` },
    { re: /^Tỷ lệ Đạt W(\d+)$/i, toKo: (m) => `W${m[1]} 달성률`, toVi: (m) => `Tỷ lệ Đạt W${m[1]}` },
    { re: /^MỤC TIÊU W(\d+)$/i, toKo: (m) => `W${m[1]} 목표`, toVi: (m) => `MỤC TIÊU W${m[1]}` },
    { re: /^Tỷ lệ Mục tiêu W(\d+)$/i, toKo: (m) => `W${m[1]} 목표 대비율`, toVi: (m) => `Tỷ lệ Mục tiêu W${m[1]}` },
    { re: /^Kết quả năm (\d+)$/i, toKo: (m) => `${m[1]}년 실적`, toVi: (m) => `Kết quả năm ${m[1]}` },
    { re: /^Năm (\d+)$/i, toKo: (m) => `${m[1]}년`, toVi: (m) => `Năm ${m[1]}` },
    { re: /^T(\d{1,2})\/(\d{4})$/i, toKo: (m) => `${m[2]}년 ${Number(m[1])}월`, toVi: (m) => `T${m[1]}/${m[2]}` },
    { re: /^CHI TIẾT TỔNG HỢP - (.+)$/i, toKo: (m) => `종합 상세 - ${m[1]}`, toVi: (m) => `CHI TIẾT TỔNG HỢP - ${m[1]}` },
    { re: /^BIỂU ĐỒ ĐƯỜNG (.+) - (.+)$/i, toKo: (m) => `${m[1]} 추이 그래프 - ${m[2]}`, toVi: (m) => `BIỂU ĐỒ ĐƯỜNG ${m[1]} - ${m[2]}` },
    { re: /^Server Online \| (.+)$/i, toKo: (m) => `서버 온라인 | ${m[1]}`, toVi: (m) => `Server Online | ${m[1]}` },
    { re: /^Online \| (.+)$/i, toKo: (m) => `온라인 | ${m[1]}`, toVi: (m) => `Online | ${m[1]}` },
    { re: /^Đang tải dữ liệu\.\.\.$/i, toKo: () => "데이터 불러오는 중...", toVi: () => "Đang tải dữ liệu..." },
    {
      re: /^HỆ THỐNG VẬN HÀNH\s*-\s*(.+)$/i,
      toKo: (m) => `운영 시스템 - ${EXACT_KO[m[1].trim()] || m[1].trim()}`,
      toVi: (m) => `HỆ THỐNG VẬN HÀNH - ${m[1].trim()}`
    }
  ];
  const textNodeViMap = new WeakMap();
  const attrViMap = new WeakMap();

  function translateString(str, targetLang) {
    if (typeof str !== "string") return str;
    const leading = str.match(/^\s*/)[0];
    const trailing = str.match(/\s*$/)[0];
    const core = str.trim();
    if (!core) return str;

    if (targetLang === "ko") {
      if (EXACT_KO[core]) return leading + EXACT_KO[core] + trailing;
      for (const item of DYNAMIC_KO_PATTERNS) {
        const match = core.match(item.re);
        if (match) return leading + item.toKo(match) + trailing;
      }
      return str;
    } else {
      if (KO_EXACT_REVERSE[core]) return leading + KO_EXACT_REVERSE[core] + trailing;
      for (const item of DYNAMIC_KO_PATTERNS) {
        const match = core.match(item.re);
        if (match) return leading + item.toVi(match) + trailing;
      }
      return str;
    }
  }

  function shouldSkipNode(node) {
    if (!node || !node.parentElement) return true;
    const tag = node.parentElement.tagName;
    if (tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT" || tag === "TEXTAREA") return true;
    if (node.parentElement.closest("#i18nSwitcherBox")) return true;
    if (node.parentElement.closest("[data-no-i18n-observe]")) return true;
    return false;
  }

  function applyLanguageToDOM(targetLang) {
    document.documentElement.lang = targetLang === "ko" ? "ko" : "vi";
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
    let node;
    while ((node = walker.nextNode())) {
      if (shouldSkipNode(node)) continue;
      if (!textNodeViMap.has(node)) {
        textNodeViMap.set(node, node.nodeValue);
      }
      const baseVi = textNodeViMap.get(node);
      const nextVal = targetLang === "ko" ? translateString(baseVi, "ko") : baseVi;
      if (node.nodeValue !== nextVal) {
        node.nodeValue = nextVal;
      }
    }

    const attrs = ["placeholder", "title", "aria-label"];
    document.querySelectorAll("*").forEach((el) => {
      if (el.closest && el.closest("#i18nSwitcherBox")) return;
      attrs.forEach((attr) => {
        if (!el.hasAttribute(attr)) return;
        let mapForEl = attrViMap.get(el);
        if (!mapForEl) {
          mapForEl = {};
          attrViMap.set(el, mapForEl);
        }
        if (!(attr in mapForEl)) {
          mapForEl[attr] = el.getAttribute(attr);
        }
        const baseViAttr = mapForEl[attr];
        const nextAttr = targetLang === "ko" ? translateString(baseViAttr, "ko") : baseViAttr;
        if (el.getAttribute(attr) !== nextAttr) {
          el.setAttribute(attr, nextAttr);
        }
      });
    });

    const btnVi = document.getElementById("i18nTabVi");
    const btnKo = document.getElementById("i18nTabKo");
    if (btnVi && btnKo) {
      const isKo = targetLang === "ko";
      btnVi.classList.toggle("is-active", !isKo);
      btnKo.classList.toggle("is-active", isKo);
      btnVi.setAttribute("aria-selected", String(!isKo));
      btnKo.setAttribute("aria-selected", String(isKo));
    }
  }

  function setLanguage(lang) {
    if (lang !== "vi" && lang !== "ko") return;
    currentLang = lang;
    localStorage.setItem(STORAGE_KEY, lang);
    applyLanguageToDOM(currentLang);
  }

  window.switchLanguageGlobal = setLanguage;

  let scheduled = false;
  const observer = new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      applyLanguageToDOM(currentLang);
    });
  });

  function initI18n() {
    const btnVi = document.getElementById("i18nTabVi");
    const btnKo = document.getElementById("i18nTabKo");
    if (btnVi) btnVi.addEventListener("click", () => setLanguage("vi"));
    if (btnKo) btnKo.addEventListener("click", () => setLanguage("ko"));

    applyLanguageToDOM(currentLang);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initI18n);
  } else {
    initI18n();
  }
})();

/* =========================================================================
   RESPONSIVE BIỂU ĐỒ TRÊN ĐIỆN THOẠI
   ========================================================================= */
(function () {
  function syncMobileChartLayout() {
    const isPortraitPhone = window.innerWidth <= 960 && window.innerHeight >= window.innerWidth;
    const isLandscapePhone = window.innerHeight <= 520 && window.innerWidth > window.innerHeight;

    document.querySelectorAll('.chart-canvas-box').forEach((box) => {
      const barsArea = box.querySelector('.bars-area');
      const xLabels = box.querySelector('.bar-x-labels');
      if (!barsArea) return;

      const cols = Array.from(barsArea.querySelectorAll('.bar-col-wrap'));
      const labels = xLabels ? Array.from(xLabels.querySelectorAll('.bar-x-item')) : [];
      const count = cols.length;

      if (count === 0 || (!isPortraitPhone && !isLandscapePhone)) {
        barsArea.style.justifyContent = '';
        barsArea.style.gap = '';
        barsArea.style.paddingLeft = '';
        barsArea.style.paddingRight = '';
        if (xLabels) {
          xLabels.style.justifyContent = '';
          xLabels.style.gap = '';
          xLabels.style.paddingLeft = '';
          xLabels.style.paddingRight = '';
        }
        cols.forEach((c) => {
          c.style.flex = '';
          c.style.width = '';
          c.style.maxWidth = '';
          const rect = c.querySelector('.bar-rect');
          if (rect) {
            rect.style.width = '';
            rect.style.maxWidth = '';
          }
        });
        labels.forEach((l) => {
          l.style.flex = '';
          l.style.width = '';
          l.style.maxWidth = '';
        });
        return;
      }

      const availWidth = Math.max(220, barsArea.clientWidth - 16);
      const gapPx = isLandscapePhone ? 8 : (count >= 7 ? 4 : (count <= 4 ? 10 : 6));
      const rawColW = Math.floor((availWidth - gapPx * Math.max(0, count - 1)) / count);
      const minColW = isLandscapePhone ? 40 : (count >= 7 ? 26 : 36);
      const colW = isLandscapePhone
        ? Math.max(minColW, Math.min(110, rawColW))
        : Math.max(minColW, Math.min(76, rawColW));
      const rectW = Math.max(16, Math.min(48, colW - 8));

      barsArea.style.justifyContent = isLandscapePhone ? 'space-around' : (count <= 5 ? 'space-around' : 'flex-start');
      barsArea.style.gap = `${gapPx}px`;
      barsArea.style.paddingLeft = '8px';
      barsArea.style.paddingRight = '8px';

      cols.forEach((c) => {
        c.style.flex = `0 0 ${colW}px`;
        c.style.width = `${colW}px`;
        c.style.maxWidth = `${colW}px`;
        const rect = c.querySelector('.bar-rect');
        if (rect) {
          rect.style.width = `${rectW}px`;
          rect.style.maxWidth = `${rectW}px`;
        }
      });

      if (xLabels) {
        xLabels.style.justifyContent = isLandscapePhone ? 'space-around' : (count <= 5 ? 'space-around' : 'flex-start');
        xLabels.style.gap = `${gapPx}px`;
        xLabels.style.paddingLeft = '8px';
        xLabels.style.paddingRight = '8px';
        labels.forEach((l) => {
          l.style.flex = `0 0 ${colW}px`;
          l.style.width = `${colW}px`;
          l.style.maxWidth = `${colW}px`;
        });
      }
    });
  }

  function triggerResponsiveSync() {
    requestAnimationFrame(syncMobileChartLayout);
    setTimeout(syncMobileChartLayout, 180);
  }

  window.addEventListener('resize', triggerResponsiveSync);
  window.addEventListener('orientationchange', triggerResponsiveSync);
  const chartObs = new MutationObserver(triggerResponsiveSync);
  chartObs.observe(document.body, { childList: true, subtree: true });
  setTimeout(syncMobileChartLayout, 100);
})();

/* =========================================================================
   KHỞI ĐỘNG HỆ THỐNG (INIT APP)
   ========================================================================= */
async function initApp() {
  const badge = document.getElementById("connStatus");
  if (window.location.protocol === "file:") {
    loadOfflineMode(badge);
    return;
  }
  try {
    const resp = await fetch("/api/data", { headers: getAuthHeaders() });
    if (!resp.ok) throw new Error("Server offline");
    const payload = await resp.json();
    if (payload.error) throw new Error(payload.error);
    DB = payload.db || JSON.parse(JSON.stringify(EMBEDDED_FALLBACK));
    KPI_DB = payload.kpi || loadKpiFromStorageOrFallback();
    if (payload.nhanLuc && Array.isArray(payload.nhanLuc.records) && payload.nhanLuc.records.length > 0) {
      NHAN_LUC_DB = payload.nhanLuc;
      localStorage.setItem(NHAN_LUC_STORAGE_KEY, JSON.stringify(NHAN_LUC_DB));
    } else {
      NHAN_LUC_DB = null;
      localStorage.removeItem(NHAN_LUC_STORAGE_KEY);
    }

    // Nạp thêm dữ liệu tách biệt cho Giới thiệu SX Sub, Hệ thống vận hành và Cải tiến / Đề xuất
    INTRO_DB = payload.intro || loadJsonFromLocalStorage(INTRO_STORAGE_KEY, { sections: [] });
    OPS_DB = payload.ops || loadJsonFromLocalStorage(OPS_STORAGE_KEY, { plans: [], reports: [] });
    DEXUAT_DB = payload.dexuat || loadJsonFromLocalStorage(DEXUAT_STORAGE_KEY, { version: 1, items: [] });
    HIEU_SUAT_DB = payload.hieuSuat || loadJsonFromLocalStorage(HIEU_SUAT_STORAGE_KEY, { version: 1, latestWeek: "", weeks: {} });

    CURRENT_USER = payload.user || null;
    if (!CURRENT_USER && getAuthToken()) {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }
    localStorage.setItem("SR_SUB_OFFLINE_DB", JSON.stringify(DB));
    localStorage.setItem("SR_SUB_KPI_DB", JSON.stringify(KPI_DB));
    isServerMode = true;
    startLiveStatusBadge("Server Online");
  } catch (e) {
    loadOfflineMode(badge);
    return;
  }
  updateAuthUIState();
  if (CURRENT_USER) {
    const w = document.getElementById("welcomeOverlay");
    if (w) w.style.display = "none";
    renderHubScreen();
  } else {
    enforceLoginRequired();
  }
}

function loadOfflineMode(badge) {
  const saved = localStorage.getItem("SR_SUB_OFFLINE_DB");
  DB = saved ? JSON.parse(saved) : JSON.parse(JSON.stringify(EMBEDDED_FALLBACK));
  KPI_DB = loadKpiFromStorageOrFallback();
  NHAN_LUC_DB = loadNhanLucFromStorage();
  INTRO_DB = loadJsonFromLocalStorage(INTRO_STORAGE_KEY, { sections: [] });
  OPS_DB = loadJsonFromLocalStorage(OPS_STORAGE_KEY, { plans: [], reports: [] });
    DEXUAT_DB = loadJsonFromLocalStorage(DEXUAT_STORAGE_KEY, { version: 1, items: [] });
    HIEU_SUAT_DB = loadJsonFromLocalStorage(HIEU_SUAT_STORAGE_KEY, { version: 1, latestWeek: "", weeks: {} });
    isServerMode = false;
  startLiveStatusBadge("Online");
  updateAuthUIState();
  const w = document.getElementById("welcomeOverlay");
  if (w) w.style.display = "none";
  if (CURRENT_USER) {
    renderHubScreen();
  } else {
    openAuthModal("login");
  }
}

const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const https = require("https");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "25mb" }));

// Hỗ trợ dùng Render Persistent Disk qua biến môi trường DATA_DIR (mặc định là thư mục hiện tại)
const DATA_DIR = process.env.DATA_DIR || __dirname;
const DATA_FILE = path.join(DATA_DIR, "data.json");
const KPI_FILE = path.join(DATA_DIR, "kpi_data.json");
const NHAN_LUC_FILE = path.join(DATA_DIR, "nhan_luc_db.json");
const AUTH_FILE = path.join(DATA_DIR, "users_auth.json");
const HISTORY_FILE = path.join(DATA_DIR, "data_history.json");
const INTRO_FILE = path.join(DATA_DIR, "intro_sub.json");
const OPS_FILE = path.join(DATA_DIR, "ops_data.json");
const DEXUAT_FILE = path.join(DATA_DIR, "dexuat.json");
const HIEU_SUAT_FILE = path.join(DATA_DIR, "hieu_suat_db.json");
const LICHLAMVIEC_FILE = path.join(DATA_DIR, "lichlamviecsave.json");
const LOSSTIME_FILE = path.join(DATA_DIR, "losstime-save.json");
const MEETING_FILE = path.join(DATA_DIR, "meeting-save.json");

// Cấu hình đồng bộ GitHub (đọc từ Render Environment Variables)
const GITHUB_TOKEN = String(process.env.GITHUB_TOKEN || "").trim();
const GITHUB_REPO = String(process.env.GITHUB_REPO || "").trim(); // dạng owner/repo
const GITHUB_BRANCH = String(process.env.GITHUB_BRANCH || "main").trim() || "main";
const GITHUB_PREFIX = String(process.env.GITHUB_PATH_PREFIX || "")
  .trim()
  .replace(/^\/+|\/+$/g, "");

function isGithubSyncEnabled() {
  return Boolean(GITHUB_TOKEN && GITHUB_REPO && GITHUB_REPO.includes("/"));
}

function toRepoPath(fileName) {
  return GITHUB_PREFIX ? `${GITHUB_PREFIX}/${fileName}` : fileName;
}

function githubRequest(method, apiPath, bodyObj = null) {
  return new Promise((resolve, reject) => {
    const payloadStr = bodyObj ? JSON.stringify(bodyObj) : null;
    const options = {
      hostname: "api.github.com",
      path: apiPath,
      method,
      headers: {
        Authorization: `Bearer ${GITHUB_TOKEN}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "sr-tech-vina-render-sync",
        "X-GitHub-Api-Version": "2022-11-28"
      }
    };

    if (payloadStr) {
      options.headers["Content-Type"] = "application/json";
      options.headers["Content-Length"] = Buffer.byteLength(payloadStr, "utf8");
    }

    const req = https.request(options, res => {
      let raw = "";
      res.on("data", chunk => {
        raw += chunk;
      });
      res.on("end", () => {
        let parsed = null;
        try {
          parsed = raw ? JSON.parse(raw) : null;
        } catch (_) {
          parsed = raw;
        }
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve({ status: res.statusCode, data: parsed });
        } else {
          const errMsg =
            (parsed && parsed.message) ||
            (typeof parsed === "string" ? parsed : `HTTP ${res.statusCode}`);
          const err = new Error(`GitHub API ${method} ${apiPath} failed (${res.statusCode}): ${errMsg}`);
          err.statusCode = res.statusCode;
          reject(err);
        }
      });
    });

    req.on("error", err => reject(err));
    if (payloadStr) req.write(payloadStr);
    req.end();
  });
}

async function getGithubFileInfo(repoPath) {
  const encodedPath = repoPath
    .split("/")
    .map(encodeURIComponent)
    .join("/");
  const encodedBranch = encodeURIComponent(GITHUB_BRANCH);
  try {
    const res = await githubRequest(
      "GET",
      `/repos/${GITHUB_REPO}/contents/${encodedPath}?ref=${encodedBranch}`
    );
    return {
      exists: true,
      sha: res.data && res.data.sha ? res.data.sha : null,
      content:
        res.data && res.data.content
          ? Buffer.from(String(res.data.content).replace(/\n/g, ""), "base64").toString("utf8")
          : null
    };
  } catch (err) {
    if (err.statusCode === 404) {
      return { exists: false, sha: null, content: null };
    }
    throw err;
  }
}

const githubFileQueues = new Map();

function enqueueGithubFileSync(fileName, taskFn) {
  const prev = githubFileQueues.get(fileName) || Promise.resolve();
  const next = prev.then(() => taskFn());
  const guarded = next.catch(() => {});
  githubFileQueues.set(fileName, guarded);
  return next;
}

function sleepMs(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function pushJsonFileToGithub(localFilePath, fileName, commitMessage) {
  if (!isGithubSyncEnabled()) {
    return { skipped: true, reason: "Missing GITHUB_TOKEN or GITHUB_REPO" };
  }
  if (!fs.existsSync(localFilePath)) {
    return { skipped: true, reason: "Local file not found" };
  }

  return enqueueGithubFileSync(fileName, async () => {
    const repoPath = toRepoPath(fileName);
    const encodedPath = repoPath
      .split("/")
      .map(encodeURIComponent)
      .join("/");
    const fileText = fs.readFileSync(localFilePath, "utf8");
    const base64Content = Buffer.from(fileText, "utf8").toString("base64");

    const maxAttempts = 5;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const info = await getGithubFileInfo(repoPath);

      // Tránh commit thừa nếu nội dung trên GitHub đã giống hệt file local
      if (info.exists && info.content === fileText) {
        return { ok: true, fileName, skippedUnchanged: true, sha: info.sha };
      }

      const body = {
        message: commitMessage || `Update ${fileName} from web app`,
        content: base64Content,
        branch: GITHUB_BRANCH
      };
      if (info.sha) {
        body.sha = info.sha;
      }

      try {
        const res = await githubRequest(
          "PUT",
          `/repos/${GITHUB_REPO}/contents/${encodedPath}`,
          body
        );
        return {
          ok: true,
          fileName,
          commitSha: res.data && res.data.commit ? res.data.commit.sha : null
        };
      } catch (err) {
        const isConflict = err.statusCode === 409 || err.statusCode === 422;
        if (isConflict && attempt < maxAttempts) {
          await sleepMs(250 * attempt);
          continue;
        }
        throw err;
      }
    }
  });
}

async function syncFilesToGithub(fileSpecs, actorName = "system") {
  if (!isGithubSyncEnabled()) {
    return { synced: false, reason: "GITHUB_TOKEN hoặc GITHUB_REPO chưa cấu hình" };
  }
  const results = [];
  for (const spec of fileSpecs) {
    const res = await pushJsonFileToGithub(
      spec.localPath,
      spec.fileName,
      spec.message || `Update ${spec.fileName} by ${actorName}`
    );
    results.push(res);
  }
  return { synced: true, results };
}

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function writeJsonAtomic(filePath, payload) {
  ensureDir(path.dirname(filePath));
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), "utf8");
  fs.renameSync(tmpPath, filePath);
}

function ensureJsonFile(filePath, defaultObj) {
  if (!fs.existsSync(filePath)) {
    writeJsonAtomic(filePath, defaultObj);
  }
}

// Băm mật khẩu an toàn bằng scrypt + salt
function hashPassword(password, salt = null) {
  const actualSalt = salt || crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(String(password), actualSalt, 64).toString("hex");
  return `${actualSalt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, originalHex] = storedHash.split(":");
  const derivedBuf = crypto.scryptSync(String(password), salt, 64);
  const originalBuf = Buffer.from(originalHex, "hex");
  if (derivedBuf.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, originalBuf);
}

function createDefaultAuthData() {
  const now = new Date().toISOString();
  const adminUser = String(process.env.SUPER_ADMIN_USER || "mr.cuong").trim();
  const adminPass = process.env.SUPER_ADMIN_PASS || crypto.randomBytes(12).toString("hex");
  const supportUser = String(process.env.SUPPORT_USER || "support1").trim();
  const supportPass = process.env.SUPPORT_PASS || crypto.randomBytes(12).toString("hex");

  if (!process.env.SUPER_ADMIN_PASS) {
    console.warn("[AUTH] SUPER_ADMIN_PASS chưa đặt — đã sinh mật khẩu tạm cho lần khởi tạo đầu.");
  }

  return {
    users: [
      {
        id: "u_admin_cuong",
        username: adminUser,
        passwordHash: hashPassword(adminPass),
        fullName: "Mr. Cường",
        empCode: "ADMIN01",
        department: "SX",
        memberRole: "QLSX",
        area: "Other",
        isSuperAdmin: true,
        canViewCode: true,
        status: "approved",
        permissions: { canManualInput: true, canImportNewExcel: true, canEditOldData: true },
        createdAt: now,
        approvedAt: now
      },
      {
        id: "u_support1",
        username: supportUser,
        passwordHash: hashPassword(supportPass),
        fullName: "Support 1",
        empCode: "SUP001",
        department: "SX",
        memberRole: "support",
        area: "Văn Phòng",
        isSuperAdmin: false,
        canViewCode: false,
        status: "approved",
        permissions: { canManualInput: true, canImportNewExcel: true, canEditOldData: false },
        createdAt: now,
        approvedAt: now
      }
    ],
    pendingRequests: [],
    auditLogs: []
  };
}

ensureJsonFile(DATA_FILE, {
  ontime: [],
  ckd_pcell: [],
  ml_svc: [],
  po_ontime: [],
  po_ckd_pcell: [],
  po_svc: []
});

ensureJsonFile(KPI_FILE, {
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
});

ensureJsonFile(NHAN_LUC_FILE, {
  version: 1,
  sheetName: "",
  records: []
});

ensureJsonFile(AUTH_FILE, createDefaultAuthData());
ensureJsonFile(HISTORY_FILE, []);
ensureJsonFile(INTRO_FILE, { version: 1, sections: [] });
ensureJsonFile(OPS_FILE, { version: 1, plans: [], reports: [], inventory: [], quality: [], audit: [], news: [] });
ensureJsonFile(DEXUAT_FILE, { version: 1, items: [] });
ensureJsonFile(HIEU_SUAT_FILE, { version: 1, latestWeek: "", weeks: {} });
ensureJsonFile(LICHLAMVIEC_FILE, { version: 1, updatedAt: null, records: [], notes: {} });
ensureJsonFile(LOSSTIME_FILE, { version: 1, updatedAt: null, records: [] });
ensureJsonFile(MEETING_FILE, {
  version: 1,
  updatedAt: null,
  latestWeek: "",
  sessions: [],
  simulation: { simEffDelta: 3, simHeadcountDelta: 0, simLossRecovery: 50, note: "" }
});

app.get("/api/losstime", (req, res) => {
  try {
    const data = fs.existsSync(LOSSTIME_FILE)
      ? readJson(LOSSTIME_FILE)
      : { version: 1, updatedAt: null, records: [] };
    return res.json({ data });
  } catch (err) {
    return res.status(500).json({ error: "Không đọc được losstime-save.json: " + err.message });
  }
});

app.post("/api/losstime", async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user) return res.status(401).json({ error: "Vui lòng đăng nhập tài khoản User." });
    const payload = req.body && req.body.data;
    if (!payload || typeof payload !== "object") {
      return res.status(400).json({ error: "Dữ liệu LOSSTIME không hợp lệ." });
    }
    const normalized = {
      version: Number(payload.version) || 1,
      updatedAt: new Date().toISOString(),
      records: Array.isArray(payload.records) ? payload.records : []
    };
    await enqueueFileWrite(async () => {
      writeJsonAtomic(LOSSTIME_FILE, normalized);
      const auth = readAuthDb();
      appendAuditLog(auth, user.username, "SAVE_LOSSTIME", `Lưu losstime-save.json (${normalized.records.length} dòng)`);
      writeJsonAtomic(AUTH_FILE, auth);
    });
    try {
      await syncFilesToGithub(
        [{ localPath: LOSSTIME_FILE, fileName: "losstime-save.json", message: `Update losstime-save.json (${user.username})` }],
        user.username
      );
    } catch (ghErr) {
      console.error("[GitHub Sync Warning - /api/losstime]:", ghErr.message);
    }
    return res.json({ ok: true, data: normalized });
  } catch (err) {
    return res.status(500).json({ error: "Lỗi lưu losstime-save.json: " + err.message });
  }
});

app.get("/api/meeting", (req, res) => {
  try {
    const data = fs.existsSync(MEETING_FILE)
      ? readJson(MEETING_FILE)
      : { version: 1, updatedAt: null, latestWeek: "", sessions: [], simulation: { simEffDelta: 3, simHeadcountDelta: 0, simLossRecovery: 50, note: "" } };
    return res.json({ data });
  } catch (err) {
    return res.status(500).json({ error: "Không đọc được meeting-save.json: " + err.message });
  }
});

app.post("/api/meeting", async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user) return res.status(401).json({ error: "Vui lòng đăng nhập tài khoản User." });
    const payload = req.body && (req.body.data || req.body.meeting);
    if (!payload || typeof payload !== "object") {
      return res.status(400).json({ error: "Dữ liệu Meeting không hợp lệ." });
    }
    const normalized = {
      version: Number(payload.version) || 1,
      updatedAt: new Date().toISOString(),
      latestWeek: String(payload.latestWeek || ""),
      sessions: Array.isArray(payload.sessions) ? payload.sessions : [],
      simulation: {
        simEffDelta: Number(payload.simulation?.simEffDelta ?? 3) || 0,
        simHeadcountDelta: Number(payload.simulation?.simHeadcountDelta ?? 0) || 0,
        simLossRecovery: Number(payload.simulation?.simLossRecovery ?? 50) || 0,
        note: String(payload.simulation?.note || "")
      }
    };
    await enqueueFileWrite(async () => {
      writeJsonAtomic(MEETING_FILE, normalized);
      const auth = readAuthDb();
      appendAuditLog(auth, user.username, "SAVE_MEETING", `Lưu meeting-save.json (${normalized.sessions.length} phiên)`);
      writeJsonAtomic(AUTH_FILE, auth);
    });
    try {
      await syncFilesToGithub(
        [{ localPath: MEETING_FILE, fileName: "meeting-save.json", message: `Update meeting-save.json (${user.username})` }],
        user.username
      );
    } catch (ghErr) {
      console.error("[GitHub Sync Warning - /api/meeting]:", ghErr.message);
    }
    return res.json({ ok: true, data: normalized });
  } catch (err) {
    return res.status(500).json({ error: "Lỗi lưu meeting-save.json: " + err.message });
  }
});

app.get("/api/lichlamviec", (req, res) => {
  try {
    const data = fs.existsSync(LICHLAMVIEC_FILE)
      ? readJson(LICHLAMVIEC_FILE)
      : { version: 1, updatedAt: null, records: [], notes: {} };
    return res.json({ data });
  } catch (err) {
    return res.status(500).json({ error: "Không đọc được lichlamviecsave.json: " + err.message });
  }
});

app.post("/api/lichlamviec", async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user) return res.status(401).json({ error: "Vui lòng đăng nhập tài khoản User." });
    const payload = req.body && req.body.data;
    if (!payload || typeof payload !== "object") {
      return res.status(400).json({ error: "Dữ liệu Lịch làm việc không hợp lệ." });
    }
    const normalized = {
      version: Number(payload.version) || 1,
      updatedAt: new Date().toISOString(),
      records: Array.isArray(payload.records) ? payload.records : [],
      notes: payload.notes && typeof payload.notes === "object" ? payload.notes : {}
    };
    await enqueueFileWrite(async () => {
      writeJsonAtomic(LICHLAMVIEC_FILE, normalized);
      const auth = readAuthDb();
      appendAuditLog(auth, user.username, "SAVE_LICHLAMVIEC", `Lưu lichlamviecsave.json (${normalized.records.length} dòng)`);
      writeJsonAtomic(AUTH_FILE, auth);
    });
    try {
      await syncFilesToGithub(
        [{ localPath: LICHLAMVIEC_FILE, fileName: "lichlamviecsave.json", message: `Update lichlamviecsave.json (${user.username})` }],
        user.username
      );
    } catch (ghErr) {
      console.error("[GitHub Sync Warning - /api/lichlamviec]:", ghErr.message);
    }
    return res.json({ ok: true, data: normalized });
  } catch (err) {
    return res.status(500).json({ error: "Lỗi lưu lichlamviecsave.json: " + err.message });
  }
});

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function readAuthDb() {
  const auth = readJson(AUTH_FILE);
  auth.users = Array.isArray(auth.users) ? auth.users : [];
  auth.pendingRequests = Array.isArray(auth.pendingRequests) ? auth.pendingRequests : [];
  auth.auditLogs = Array.isArray(auth.auditLogs) ? auth.auditLogs : [];

  const hasAdmin = auth.users.some(u => u.username.toLowerCase() === "mr.cuong");
  const hasSupport1 = auth.users.some(u => u.username.toLowerCase() === "support1");
  if (!hasAdmin || !hasSupport1) {
    const defaults = createDefaultAuthData();
    if (!hasAdmin) auth.users.unshift(defaults.users[0]);
    if (!hasSupport1) auth.users.push(defaults.users[1]);
    writeJsonAtomic(AUTH_FILE, auth);
  }
  return auth;
}

// Quản lý phiên đăng nhập qua Bearer token
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const sessions = new Map();

function issueToken(user) {
  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, {
    userId: user.id,
    expiresAt: Date.now() + SESSION_TTL_MS
  });
  return token;
}

function getAuthenticatedUser(req) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) return null;
  const sess = sessions.get(token);
  if (!sess || sess.expiresAt < Date.now()) {
    if (sess) sessions.delete(token);
    return null;
  }
  const auth = readAuthDb();
  const user = auth.users.find(u => u.id === sess.userId && u.status === "approved");
  return user || null;
}

function sanitizeUser(user) {
  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    empCode: user.empCode,
    department: user.department,
    memberRole: user.memberRole,
    area: user.area,
    isSuperAdmin: Boolean(user.isSuperAdmin),
    status: user.status,
    permissions: {
      canManualInput: Boolean(user.permissions?.canManualInput),
      canImportNewExcel: Boolean(user.permissions?.canImportNewExcel),
      canEditOldData: Boolean(user.permissions?.canEditOldData)
    },
    createdAt: user.createdAt,
    approvedAt: user.approvedAt || null
  };
}

function appendAuditLog(auth, actor, action, detail) {
  auth.auditLogs.unshift({
    id: "log_" + crypto.randomBytes(6).toString("hex"),
    time: new Date().toISOString(),
    actor: actor || "system",
    action,
    detail
  });
  if (auth.auditLogs.length > 200) {
    auth.auditLogs = auth.auditLogs.slice(0, 200);
  }
}

function detectOldDataModification(oldDb, newDb, oldKpi, newKpi) {
  const conflicts = [];

  if (newDb && typeof newDb === "object" && oldDb && typeof oldDb === "object") {
    const rankingKeys = ["ontime", "ckd_pcell", "ml_svc"];
    for (const k of rankingKeys) {
      const oldList = Array.isArray(oldDb[k]) ? oldDb[k] : [];
      const newList = Array.isArray(newDb[k]) ? newDb[k] : [];
      const oldByDate = new Map();
      for (const r of oldList) {
        if (r && r.date) oldByDate.set(String(r.date), r);
      }
      for (const nr of newList) {
        if (!nr || !nr.date) continue;
        const prev = oldByDate.get(String(nr.date));
        if (prev) {
          const prevPlan = Number(prev.plan ?? 0);
          const prevOk = Number(prev.ok ?? 0);
          const prevNg = Number(prev.ng ?? (prevPlan - prevOk));
          const nextPlan = Number(nr.plan ?? 0);
          const nextOk = Number(nr.ok ?? 0);
          const nextNg = Number(nr.ng ?? (nextPlan - nextOk));
          if (prevPlan !== nextPlan || prevOk !== nextOk || prevNg !== nextNg) {
            conflicts.push(`${k} ngày ${nr.date} (Plan ${prevPlan}->${nextPlan}, OK ${prevOk}->${nextOk})`);
          }
        }
      }
    }

    const poKeys = ["po_ontime", "po_ckd_pcell", "po_svc"];
    for (const pk of poKeys) {
      const oldPo = Array.isArray(oldDb[pk]) ? oldDb[pk] : [];
      const newPo = Array.isArray(newDb[pk]) ? newDb[pk] : [];
      if (oldPo.length > 0 && JSON.stringify(oldPo) !== JSON.stringify(newPo)) {
        const newSet = new Set(newPo.map(x => JSON.stringify(x)));
        const hasRemovedOrModifiedOld = oldPo.some(x => !newSet.has(JSON.stringify(x)));
        if (hasRemovedOrModifiedOld && newPo.length <= oldPo.length) {
          conflicts.push(`Dữ liệu cũ trong ${pk} bị thay đổi`);
        }
      }
    }
  }

  if (newKpi && typeof newKpi === "object" && oldKpi && typeof oldKpi === "object") {
    const oldSecs = oldKpi.sections || {};
    const newSecs = newKpi.sections || {};
    for (const secKey of Object.keys(newSecs)) {
      const oldArr = Array.isArray(oldSecs[secKey]) ? oldSecs[secKey] : [];
      const newArr = Array.isArray(newSecs[secKey]) ? newSecs[secKey] : [];
      const makeKey = item => `${item.colType || ""}|${item.date || ""}|${item.label || ""}`;
      const oldMap = new Map();
      for (const it of oldArr) {
        if (it) oldMap.set(makeKey(it), it);
      }
      for (const nit of newArr) {
        if (!nit) continue;
        const key = makeKey(nit);
        const prev = oldMap.get(key);
        if (prev && key !== "||") {
          const diffSp = Math.abs(Number(prev.salesPerson ?? 0) - Number(nit.salesPerson ?? 0)) > 1e-6;
          const diffLabor = Math.abs(Number(prev.labor ?? 0) - Number(nit.labor ?? 0)) > 1e-6;
          const diffQty = Math.abs(Number(prev.qty ?? 0) - Number(nit.qty ?? 0)) > 1e-6;
          if (diffSp || diffLabor || diffQty) {
            conflicts.push(`KPI [${secKey}] mốc ${nit.label || nit.date} bị sửa dữ liệu cũ`);
          }
        }
      }
    }
  }

  return conflicts;
}

let fileWriteQueue = Promise.resolve();

function enqueueFileWrite(taskFn) {
  const run = fileWriteQueue.then(() => taskFn());
  fileWriteQueue = run.catch(() => {});
  return run;
}

function mergeByDateArray(diskArr = [], incomingArr = []) {
  const merged = Array.isArray(diskArr) ? [...diskArr] : [];
  if (!Array.isArray(incomingArr)) return merged;

  for (const item of incomingArr) {
    if (!item || !item.date) continue;
    const idx = merged.findIndex(r => r && r.date === item.date);
    if (idx >= 0) {
      merged[idx] = { ...merged[idx], ...item };
    } else {
      merged.push(item);
    }
  }
  return merged;
}

function mergeManualDb(diskDb = {}, incomingDb = {}) {
  const out = { ...diskDb };
  for (const key of ["ontime", "ckd_pcell", "ml_svc"]) {
    out[key] = mergeByDateArray(diskDb[key], incomingDb[key]);
  }
  return out;
}

function mergeManualKpi(diskKpi = {}, incomingKpi = {}) {
  const diskTargets = diskKpi.targets || {};
  const incTargets = incomingKpi.targets || {};
  const diskWeekly = diskTargets.weekly_targets || {};
  const incWeekly = incTargets.weekly_targets || {};

  const out = {
    version: diskKpi.version || incomingKpi.version || 1,
    sections: { ...(diskKpi.sections || {}) },
    targets: {
      ...diskTargets,
      ...incTargets,
      weekly_targets: {
        SUB: { ...(diskWeekly.SUB || {}), ...(incWeekly.SUB || {}) },
        G_TOTAL: { ...(diskWeekly.G_TOTAL || {}), ...(incWeekly.G_TOTAL || {}) }
      }
    }
  };

  const incomingSections = incomingKpi.sections || {};
  for (const secKey of Object.keys(incomingSections)) {
    const diskSec = Array.isArray(out.sections[secKey]) ? [...out.sections[secKey]] : [];
    const incSec = Array.isArray(incomingSections[secKey]) ? incomingSections[secKey] : [];

    for (const item of incSec) {
      if (!item) continue;
      if (item.colType === "day" && item.date) {
        const idx = diskSec.findIndex(r => r && r.colType === "day" && r.date === item.date);
        if (idx >= 0) diskSec[idx] = { ...diskSec[idx], ...item };
        else diskSec.push(item);
      }
    }
    out.sections[secKey] = diskSec;
  }
  return out;
}

// --- AUTH & USER MANAGEMENT APIs ---

const loginAttempts = new Map();
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 10;

function checkLoginRateLimit(ipKey) {
  const now = Date.now();
  const entry = loginAttempts.get(ipKey);
  if (!entry || entry.resetAt < now) {
    loginAttempts.set(ipKey, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_LOGIN_ATTEMPTS) return false;
  entry.count += 1;
  return true;
}

app.post("/api/auth/login", (req, res) => {
  try {
    const ipKey = req.ip || req.socket?.remoteAddress || "unknown";
    if (!checkLoginRateLimit(ipKey)) {
      return res.status(429).json({ error: "Quá nhiều lần đăng nhập sai. Vui lòng thử lại sau 15 phút." });
    }
    const { username, password } = req.body || {};
    const cleanUser = String(username || "").trim().toLowerCase();
    const rawPass = String(password || "");
    if (!cleanUser || !rawPass) {
      return res.status(400).json({ error: "Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu." });
    }

    const auth = readAuthDb();
    const pendingMatch = auth.pendingRequests.find(
      p => p.username.toLowerCase() === cleanUser && p.status === "pending"
    );
    if (pendingMatch) {
      return res.status(403).json({
        error: "Tài khoản của bạn đang chờ Admin tối thượng (mr.cuong) phê duyệt."
      });
    }

    const user = auth.users.find(u => u.username.toLowerCase() === cleanUser);
    if (!user || !verifyPassword(rawPass, user.passwordHash)) {
      return res.status(401).json({ error: "Tên đăng nhập hoặc mật khẩu không chính xác." });
    }

    if (user.status !== "approved") {
      return res.status(403).json({ error: "Tài khoản chưa được kích hoạt hoặc đã bị từ chối." });
    }

    const token = issueToken(user);
    appendAuditLog(auth, user.username, "LOGIN", `Đăng nhập thành công (${user.fullName})`);
    writeJsonAtomic(AUTH_FILE, auth);

    return res.json({
      token,
      user: sanitizeUser(user)
    });
  } catch (err) {
    return res.status(500).json({ error: "Lỗi đăng nhập: " + err.message });
  }
});

app.post("/api/auth/register", async (req, res) => {
  try {
    const {
      fullName,
      empCode,
      department,
      memberRole,
      area,
      username,
      password
    } = req.body || {};

    const cleanFullName = String(fullName || "").trim();
    const cleanEmpCode = String(empCode || "").trim();
    const cleanDept = String(department || "").trim();
    const cleanRole = String(memberRole || "").trim();
    const cleanArea = String(area || "").trim();
    const cleanUsername = String(username || "").trim();
    const rawPassword = String(password || "");

    if (!cleanFullName || !cleanEmpCode || !cleanDept || !cleanRole || !cleanArea || !cleanUsername || !rawPassword) {
      return res.status(400).json({
        error: "Vui lòng điền đầy đủ: Họ và tên, Mã nhân viên, Bộ phận, Thành viên, Khu vực, Tên đăng nhập và Mật khẩu."
      });
    }

    if (rawPassword.length < 6) {
      return res.status(400).json({ error: "Mật khẩu phải có ít nhất 6 ký tự." });
    }

    const validDepts = ["SX", "QC", "EQM", "SM", "MM", "Other"];
    const validRoles = ["QLSX", "support", "Plan", "khác"];
    const validAreas = ["Front 1", "Rear", "Molding", "DMC", "BRK", "Pre Front", "Văn Phòng", "Other"];

    if (!validDepts.includes(cleanDept) || !validRoles.includes(cleanRole) || !validAreas.includes(cleanArea)) {
      return res.status(400).json({ error: "Lựa chọn Bộ phận, Thành viên hoặc Khu vực không hợp lệ." });
    }

    const auth = readAuthDb();
    const lowerUser = cleanUsername.toLowerCase();
    const existsInUsers = auth.users.some(u => u.username.toLowerCase() === lowerUser);
    const existsInPending = auth.pendingRequests.some(
      p => p.username.toLowerCase() === lowerUser && p.status === "pending"
    );

    if (existsInUsers || existsInPending) {
      return res.status(409).json({ error: "Tên đăng nhập này đã tồn tại hoặc đang chờ duyệt." });
    }

    const reqItem = {
      id: "req_" + crypto.randomBytes(6).toString("hex"),
      fullName: cleanFullName,
      empCode: cleanEmpCode,
      department: cleanDept,
      memberRole: cleanRole,
      area: cleanArea,
      username: cleanUsername,
      passwordHash: hashPassword(rawPassword),
      status: "pending",
      requestedPermissions: {
        canManualInput: false,
        canImportNewExcel: false,
        canEditOldData: false
      },
      createdAt: new Date().toISOString()
    };

    auth.pendingRequests.unshift(reqItem);
    appendAuditLog(auth, cleanUsername, "REGISTER_REQUEST", `Gửi yêu cầu tạo tài khoản (${cleanFullName} - ${cleanEmpCode})`);
    writeJsonAtomic(AUTH_FILE, auth);

    try {
      await syncFilesToGithub(
        [{ localPath: AUTH_FILE, fileName: "users_auth.json", message: `Register request: ${cleanUsername}` }],
        cleanUsername
      );
    } catch (ghErr) {
      console.error("[GitHub Sync Warning - register]:", ghErr.message);
    }

    return res.json({
      ok: true,
      message: "Đã gửi yêu cầu tạo tài khoản. Vui lòng chờ Admin tối thượng (mr.cuong) phê duyệt."
    });
  } catch (err) {
    return res.status(500).json({ error: "Lỗi đăng ký tài khoản: " + err.message });
  }
});

app.post("/api/auth/change-password", async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user) {
      return res.status(401).json({ error: "Vui lòng đăng nhập tài khoản User trước khi đổi mật khẩu." });
    }

    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: "Vui lòng nhập mật khẩu hiện tại và mật khẩu mới." });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ error: "Mật khẩu mới phải có ít nhất 6 ký tự." });
    }

    const auth = readAuthDb();
    const target = auth.users.find(u => u.id === user.id);
    if (!target || !verifyPassword(String(currentPassword), target.passwordHash)) {
      return res.status(400).json({ error: "Mật khẩu hiện tại không đúng." });
    }

    target.passwordHash = hashPassword(String(newPassword));
    target.passwordUpdatedAt = new Date().toISOString();
    appendAuditLog(auth, target.username, "CHANGE_PASSWORD", "Đã đổi mật khẩu tài khoản");
    writeJsonAtomic(AUTH_FILE, auth);

    try {
      await syncFilesToGithub(
        [{ localPath: AUTH_FILE, fileName: "users_auth.json", message: `Change password: ${target.username}` }],
        target.username
      );
    } catch (ghErr) {
      console.error("[GitHub Sync Warning - change-password]:", ghErr.message);
    }

    return res.json({ ok: true, message: "Đổi mật khẩu thành công!" });
  } catch (err) {
    return res.status(500).json({ error: "Lỗi đổi mật khẩu: " + err.message });
  }
});

app.get("/api/auth/users", (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user || !user.isSuperAdmin) {
    return res.status(403).json({ error: "Chỉ Admin tối thượng mới có quyền truy cập quản lý tài khoản." });
  }
  const auth = readAuthDb();
  return res.json({
    users: auth.users.map(sanitizeUser),
    pendingRequests: auth.pendingRequests.filter(p => p.status === "pending").map(p => ({
      id: p.id,
      fullName: p.fullName,
      empCode: p.empCode,
      department: p.department,
      memberRole: p.memberRole,
      area: p.area,
      username: p.username,
      status: p.status,
      createdAt: p.createdAt
    })),
    auditLogs: auth.auditLogs.slice(0, 50)
  });
});

app.post("/api/auth/approve", async (req, res) => {
  try {
    const actor = getAuthenticatedUser(req);
    if (!actor || !actor.isSuperAdmin) {
      return res.status(403).json({ error: "Chỉ Admin tối thượng mới có quyền phê duyệt tài khoản." });
    }

    const { requestId, action, permissions } = req.body || {};
    const auth = readAuthDb();
    const reqIndex = auth.pendingRequests.findIndex(p => p.id === requestId && p.status === "pending");
    if (reqIndex === -1) {
      return res.status(404).json({ error: "Không tìm thấy yêu cầu đăng ký đang chờ duyệt." });
    }

    const reqItem = auth.pendingRequests[reqIndex];
    if (action === "reject") {
      reqItem.status = "rejected";
      reqItem.reviewedAt = new Date().toISOString();
      reqItem.reviewedBy = actor.username;
      appendAuditLog(auth, actor.username, "REJECT_USER", `Từ chối tài khoản ${reqItem.username}`);
      writeJsonAtomic(AUTH_FILE, auth);

      try {
        await syncFilesToGithub(
          [{ localPath: AUTH_FILE, fileName: "users_auth.json", message: `Reject user ${reqItem.username}` }],
          actor.username
        );
      } catch (ghErr) {
        console.error("[GitHub Sync Warning - reject]:", ghErr.message);
      }

      return res.json({ ok: true, message: `Đã từ chối tài khoản ${reqItem.username}.` });
    }

    if (action === "approve") {
      const perms = {
        canManualInput: Boolean(permissions?.canManualInput),
        canImportNewExcel: Boolean(permissions?.canImportNewExcel),
        canEditOldData: Boolean(permissions?.canEditOldData)
      };

      const newUser = {
        id: "u_" + crypto.randomBytes(6).toString("hex"),
        username: reqItem.username,
        passwordHash: reqItem.passwordHash,
        fullName: reqItem.fullName,
        empCode: reqItem.empCode,
        department: reqItem.department,
        memberRole: reqItem.memberRole,
        area: reqItem.area,
        isSuperAdmin: false,
        status: "approved",
        permissions: perms,
        createdAt: reqItem.createdAt,
        approvedAt: new Date().toISOString()
      };

      auth.users.push(newUser);
      reqItem.status = "approved";
      reqItem.reviewedAt = new Date().toISOString();
      reqItem.reviewedBy = actor.username;

      appendAuditLog(
        auth,
        actor.username,
        "APPROVE_USER",
        `Duyệt tài khoản ${newUser.username} với quyền: ${JSON.stringify(perms)}`
      );
      writeJsonAtomic(AUTH_FILE, auth);

      try {
        await syncFilesToGithub(
          [{ localPath: AUTH_FILE, fileName: "users_auth.json", message: `Approve user ${newUser.username}` }],
          actor.username
        );
      } catch (ghErr) {
        console.error("[GitHub Sync Warning - approve]:", ghErr.message);
      }

      return res.json({ ok: true, message: `Đã phê duyệt tài khoản ${newUser.username}.`, user: sanitizeUser(newUser) });
    }

    return res.status(400).json({ error: "Hành động phê duyệt không hợp lệ." });
  } catch (err) {
    return res.status(500).json({ error: "Lỗi phê duyệt tài khoản: " + err.message });
  }
});

app.post("/api/auth/permissions", async (req, res) => {
  try {
    const actor = getAuthenticatedUser(req);
    if (!actor || !actor.isSuperAdmin) {
      return res.status(403).json({ error: "Chỉ Admin tối thượng mới có quyền cập nhật quyền người dùng." });
    }

    const { userId, permissions } = req.body || {};
    const auth = readAuthDb();
    const target = auth.users.find(u => u.id === userId);
    if (!target) {
      return res.status(404).json({ error: "Không tìm thấy người dùng." });
    }
    if (target.isSuperAdmin) {
      return res.status(400).json({ error: "Không thể hạ quyền của Admin tối thượng." });
    }

    target.permissions = {
      canManualInput: Boolean(permissions?.canManualInput),
      canImportNewExcel: Boolean(permissions?.canImportNewExcel),
      canEditOldData: Boolean(permissions?.canEditOldData)
    };

    appendAuditLog(
      auth,
      actor.username,
      "UPDATE_PERMISSIONS",
      `Cập nhật quyền cho ${target.username}: ${JSON.stringify(target.permissions)}`
    );
    writeJsonAtomic(AUTH_FILE, auth);

    try {
      await syncFilesToGithub(
        [{ localPath: AUTH_FILE, fileName: "users_auth.json", message: `Update permissions for ${target.username}` }],
        actor.username
      );
    } catch (ghErr) {
      console.error("[GitHub Sync Warning - permissions]:", ghErr.message);
    }

    return res.json({ ok: true, user: sanitizeUser(target) });
  } catch (err) {
    return res.status(500).json({ error: "Lỗi cập nhật quyền: " + err.message });
  }
});

// --- DATA APIs ---

app.get("/api/data", (req, res) => {
  try {
    const db = readJson(DATA_FILE);
    const kpi = readJson(KPI_FILE);
    const nhanLuc = fs.existsSync(NHAN_LUC_FILE) ? readJson(NHAN_LUC_FILE) : null;
    const intro = fs.existsSync(INTRO_FILE) ? readJson(INTRO_FILE) : { version: 1, sections: [] };
    const ops = fs.existsSync(OPS_FILE) ? readJson(OPS_FILE) : { version: 1, plans: [], reports: [], inventory: [], quality: [], audit: [], news: [] };
    const dexuat = fs.existsSync(DEXUAT_FILE) ? readJson(DEXUAT_FILE) : { version: 1, items: [] };
    const hieuSuat = fs.existsSync(HIEU_SUAT_FILE) ? readJson(HIEU_SUAT_FILE) : { version: 1, latestWeek: "", weeks: {} };
    const currentUser = getAuthenticatedUser(req);
    res.json({
      db,
      kpi,
      nhanLuc,
      intro,
      ops,
      dexuat,
      hieuSuat,
      user: currentUser ? sanitizeUser(currentUser) : null
    });
  } catch (err) {
    res.status(500).json({ error: "Không đọc được file dữ liệu: " + err.message });
  }
});

app.post("/api/save", async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user) {
      return res.status(401).json({
        error: "Chế độ View chỉ được xem. Vui lòng đăng nhập tài khoản User để lưu dữ liệu."
      });
    }

    const { db, kpi, nhanLuc, saveMode } = req.body || {};
    const perms = user.permissions || {};

    if (!user.isSuperAdmin) {
      if (saveMode === "manual" && !perms.canManualInput) {
        return res.status(403).json({
          error: "Tài khoản của bạn chưa được cấp quyền nhập dữ liệu manual."
        });
      }
      if ((saveMode === "excel" || saveMode === "import") && !perms.canImportNewExcel && !perms.canEditOldData) {
        return res.status(403).json({
          error: "Tài khoản của bạn chưa được cấp quyền nhập dữ liệu từ file Excel."
        });
      }
    }

    let permissionDeniedMsg = null;

    await enqueueFileWrite(async () => {
      const currentDiskDb = readJson(DATA_FILE);
      const currentDiskKpi = readJson(KPI_FILE);

      if (!user.isSuperAdmin) {
        const modifiedItems = detectOldDataModification(currentDiskDb, db, currentDiskKpi, kpi);
        if (modifiedItems.length > 0 && !perms.canEditOldData) {
          permissionDeniedMsg =
            "Phát hiện file/thao tác làm thay đổi dữ liệu cũ! Tài khoản của bạn chỉ được phép nhập nội dung mới, chưa được cấp quyền sửa dữ liệu cũ. Chi tiết: " +
            modifiedItems.slice(0, 5).join("; ");
          return;
        }
      }

      const finalDb = (db && typeof db === "object")
        ? ((saveMode === "manual" || saveMode === "excel") ? mergeManualDb(currentDiskDb, db) : db)
        : currentDiskDb;

      const finalKpi = (kpi && typeof kpi === "object")
        ? ((saveMode === "manual" || saveMode === "excel") ? mergeManualKpi(currentDiskKpi, kpi) : kpi)
        : currentDiskKpi;

      const currentDiskHr = fs.existsSync(NHAN_LUC_FILE) ? readJson(NHAN_LUC_FILE) : null;
      const finalNhanLuc = (nhanLuc && typeof nhanLuc === "object" && Array.isArray(nhanLuc.records) && nhanLuc.records.length > 0)
        ? nhanLuc
        : currentDiskHr;

      writeJsonAtomic(DATA_FILE, finalDb);
      writeJsonAtomic(KPI_FILE, finalKpi);
      if (finalNhanLuc) {
        writeJsonAtomic(NHAN_LUC_FILE, finalNhanLuc);
      }

      const auth = readAuthDb();
      appendAuditLog(auth, user.username, "SAVE_DATA", `Lưu dữ liệu (${saveMode || "general"})`);
      writeJsonAtomic(AUTH_FILE, auth);
    });

    if (permissionDeniedMsg) {
      return res.status(403).json({ error: permissionDeniedMsg });
    }

    const savedAt = new Date().toISOString();
    let githubSync = { synced: false };
    try {
      const filesToSync = [
        { localPath: DATA_FILE, fileName: "data.json", message: `Update data.json from web app (${user.username})` },
        { localPath: KPI_FILE, fileName: "kpi_data.json", message: `Update kpi_data.json from web app (${user.username})` }
      ];
      if (fs.existsSync(NHAN_LUC_FILE)) {
        filesToSync.push({
          localPath: NHAN_LUC_FILE,
          fileName: "nhan_luc_db.json",
          message: `Update nhan_luc_db.json from web app (${user.username})`
        });
      }
      githubSync = await syncFilesToGithub(filesToSync, user.username);
      console.log("[GitHub Sync] Đã đẩy dữ liệu lên GitHub thành công.");
    } catch (ghErr) {
      console.error("[GitHub Sync Error - /api/save]:", ghErr.message);
      githubSync = { synced: false, error: ghErr.message };
    }

    res.json({ ok: true, savedAt, githubSync });
  } catch (err) {
    res.status(500).json({ error: "Lỗi lưu dữ liệu: " + err.message });
  }
});

app.get("/api/history", (req, res) => {
  try {
    const logs = readJson(HISTORY_FILE);
    res.json({ logs: Array.isArray(logs) ? logs.slice(0, 300) : [] });
  } catch (err) {
    res.status(500).json({ error: "Không đọc được lịch sử dữ liệu: " + err.message });
  }
});

app.delete("/api/history", async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user) {
      return res.status(401).json({ error: "Vui lòng đăng nhập tài khoản." });
    }
    if (!user.isSuperAdmin) {
      return res.status(403).json({
        error: "Chỉ Admin tối thượng mới có quyền xóa lịch sử cập nhật dữ liệu!"
      });
    }

    const oldLogs = readJson(HISTORY_FILE);
    const removedCount = Array.isArray(oldLogs) ? oldLogs.length : 0;
    writeJsonAtomic(HISTORY_FILE, []);

    const auth = readAuthDb();
    appendAuditLog(
      auth,
      user.username,
      "CLEAR_DATA_HISTORY",
      `Xóa toàn bộ lịch sử cập nhật dữ liệu (${removedCount} bản ghi)`
    );
    writeJsonAtomic(AUTH_FILE, auth);

    try {
      await syncFilesToGithub(
        [{ localPath: HISTORY_FILE, fileName: "data_history.json", message: `Clear data_history.json by ${user.username}` }],
        user.username
      );
    } catch (ghErr) {
      console.error("[GitHub Sync Warning - delete history]:", ghErr.message);
    }

    return res.json({ ok: true, removedCount });
  } catch (err) {
    return res.status(500).json({ error: "Lỗi xóa lịch sử dữ liệu: " + err.message });
  }
});

app.post("/api/history", async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user) {
      return res.status(401).json({ error: "Vui lòng đăng nhập tài khoản User." });
    }
    const { actionType, summary, detail, time } = req.body || {};
    if (!summary) {
      return res.status(400).json({ error: "Thiếu nội dung tóm tắt lịch sử." });
    }

    const logs = readJson(HISTORY_FILE);
    const list = Array.isArray(logs) ? logs : [];
    list.unshift({
      id: "hist_" + crypto.randomBytes(6).toString("hex"),
      time: time || new Date().toISOString(),
      actor: `${user.fullName} (${user.username})`,
      actionType: String(actionType || "UPDATE"),
      summary: String(summary),
      detail: String(detail || "")
    });
    writeJsonAtomic(HISTORY_FILE, list.slice(0, 300));

    try {
      await syncFilesToGithub(
        [{ localPath: HISTORY_FILE, fileName: "data_history.json", message: `Update data_history.json (${user.username})` }],
        user.username
      );
    } catch (ghErr) {
      console.error("[GitHub Sync Warning - post history]:", ghErr.message);
    }

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "Lỗi ghi lịch sử dữ liệu: " + err.message });
  }
});

app.post("/api/auth/forgot-password", async (req, res) => {
  try {
    const { username, empCode, note } = req.body || {};
    const cleanUser = String(username || "").trim();
    const cleanEmp = String(empCode || "").trim();
    if (!cleanUser || !cleanEmp) {
      return res.status(400).json({ error: "Vui lòng nhập Tên đăng nhập và Mã nhân viên." });
    }

    const auth = readAuthDb();
    appendAuditLog(
      auth,
      cleanUser,
      "FORGOT_PASSWORD_REQUEST",
      `Yêu cầu quên mật khẩu (Mã NV: ${cleanEmp})${note ? " - Ghi chú: " + String(note).trim() : ""}`
    );
    writeJsonAtomic(AUTH_FILE, auth);

    try {
      await syncFilesToGithub(
        [{ localPath: AUTH_FILE, fileName: "users_auth.json", message: `Forgot password request: ${cleanUser}` }],
        cleanUser
      );
    } catch (ghErr) {
      console.error("[GitHub Sync Warning - forgot-password]:", ghErr.message);
    }

    return res.json({
      ok: true,
      message: "Đã ghi nhận yêu cầu quên mật khẩu. Vui lòng liên hệ Admin tối thượng (mr.cuong) để đặt lại mật khẩu."
    });
  } catch (err) {
    return res.status(500).json({ error: "Lỗi gửi yêu cầu quên mật khẩu: " + err.message });
  }
});


// --- INTRO SX SUB & OPS SYSTEM SEPARATE DATA APIs ---
app.get("/api/intro", (req, res) => {
  try {
    return res.json({ intro: readJson(INTRO_FILE) });
  } catch (err) {
    return res.status(500).json({ error: "Không đọc được dữ liệu Giới thiệu SX Sub: " + err.message });
  }
});

app.post("/api/intro", async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user) return res.status(401).json({ error: "Vui lòng đăng nhập tài khoản User." });
    const { intro } = req.body || {};
    if (!intro || typeof intro !== "object") return res.status(400).json({ error: "Dữ liệu không hợp lệ." });
    writeJsonAtomic(INTRO_FILE, intro);
    try {
      await syncFilesToGithub([{ localPath: INTRO_FILE, fileName: "intro_sub.json", message: `Update intro_sub.json (${user.username})` }], user.username);
    } catch (ghErr) {
      console.error("[GitHub Sync Warning - /api/intro]:", ghErr.message);
    }
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: "Lỗi lưu dữ liệu Giới thiệu SX Sub: " + err.message });
  }
});

app.get("/api/ops", (req, res) => {
  try {
    return res.json({ ops: readJson(OPS_FILE) });
  } catch (err) {
    return res.status(500).json({ error: "Không đọc được dữ liệu Hệ thống vận hành: " + err.message });
  }
});

app.post("/api/ops", async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user) return res.status(401).json({ error: "Vui lòng đăng nhập tài khoản User." });
    const { ops } = req.body || {};
    if (!ops || typeof ops !== "object") return res.status(400).json({ error: "Dữ liệu không hợp lệ." });
    writeJsonAtomic(OPS_FILE, ops);
    try {
      await syncFilesToGithub([{ localPath: OPS_FILE, fileName: "ops_data.json", message: `Update ops_data.json (${user.username})` }], user.username);
    } catch (ghErr) {
      console.error("[GitHub Sync Warning - /api/ops]:", ghErr.message);
    }
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: "Lỗi lưu dữ liệu Hệ thống vận hành: " + err.message });
  }
});

app.get("/api/dexuat", (req, res) => {
  try {
    const dexuat = fs.existsSync(DEXUAT_FILE) ? readJson(DEXUAT_FILE) : { version: 1, items: [] };
    return res.json({ dexuat });
  } catch (err) {
    return res.status(500).json({ error: "Không đọc được dữ liệu Cải tiến / Đề xuất: " + err.message });
  }
});

app.post("/api/dexuat", async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user) {
      return res.status(401).json({ error: "Vui lòng đăng nhập tài khoản User." });
    }
    const { dexuat } = req.body || {};
    if (!dexuat || typeof dexuat !== "object" || !Array.isArray(dexuat.items)) {
      return res.status(400).json({ error: "Dữ liệu Cải tiến / Đề xuất không hợp lệ." });
    }

    await enqueueFileWrite(async () => {
      writeJsonAtomic(DEXUAT_FILE, {
        version: dexuat.version || 1,
        items: dexuat.items
      });

      const auth = readAuthDb();
      appendAuditLog(
        auth,
        user.username,
        "SAVE_DEXUAT",
        `Cập nhật Cải tiến / Đề xuất (dexuat.json, tổng ${dexuat.items.length} mục)`
      );
      writeJsonAtomic(AUTH_FILE, auth);
    });

    let githubSync = { synced: false };
    try {
      githubSync = await syncFilesToGithub(
        [{ localPath: DEXUAT_FILE, fileName: "dexuat.json", message: `Update dexuat.json (${user.username})` }],
        user.username
      );
    } catch (ghErr) {
      console.error("[GitHub Sync Warning - /api/dexuat]:", ghErr.message);
      githubSync = { synced: false, error: ghErr.message };
    }

    return res.json({ ok: true, githubSync });
  } catch (err) {
    return res.status(500).json({ error: "Lỗi lưu dữ liệu Cải tiến / Đề xuất: " + err.message });
  }
});

app.get("/api/hieu-suat", (req, res) => {
  try {
    const hieuSuat = fs.existsSync(HIEU_SUAT_FILE)
      ? readJson(HIEU_SUAT_FILE)
      : { version: 1, latestWeek: "", weeks: {} };
    return res.json({ hieuSuat });
  } catch (err) {
    return res.status(500).json({ error: "Không đọc được dữ liệu Hiệu suất Model: " + err.message });
  }
});

app.post("/api/hieu-suat", async (req, res) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user) return res.status(401).json({ error: "Vui lòng đăng nhập tài khoản User." });
    const payload = req.body && req.body.hieuSuat;
    if (!payload || typeof payload !== "object") {
      return res.status(400).json({ error: "Dữ liệu Hiệu suất Model không hợp lệ." });
    }
    const weeks = payload.weeks && typeof payload.weeks === "object" ? payload.weeks : {};
    const keys = Object.keys(weeks).sort(
      (a, b) => (parseInt(a.replace(/\D+/g, ""), 10) || 0) - (parseInt(b.replace(/\D+/g, ""), 10) || 0)
    );
    const normalized = {
      version: Number(payload.version) || 1,
      latestWeek: payload.latestWeek || (keys[keys.length - 1] || ""),
      weeks
    };
    await enqueueFileWrite(async () => {
      writeJsonAtomic(HIEU_SUAT_FILE, normalized);
      const auth = readAuthDb();
      appendAuditLog(auth, user.username, "SAVE_HIEU_SUAT", `Lưu hieu_suat_db.json (${keys.length} tuần)`);
      writeJsonAtomic(AUTH_FILE, auth);
    });
    try {
      await syncFilesToGithub(
        [{ localPath: HIEU_SUAT_FILE, fileName: "hieu_suat_db.json", message: `Update hieu_suat_db.json (${user.username})` }],
        user.username
      );
    } catch (ghErr) {
      console.error("[GitHub Sync Warning - /api/hieu-suat]:", ghErr.message);
    }
    return res.json({ ok: true, hieuSuat: normalized });
  } catch (err) {
    return res.status(500).json({ error: "Lỗi lưu hieu_suat_db.json: " + err.message });
  }
});

// Chỉ phục vụ logo công khai (nếu cần), KHÔNG mở static toàn bộ __dirname
// Chặn truy cập trực tiếp các file JSON dữ liệu/tài khoản
app.get(/^\/(users_auth|data|kpi_data|nhan_luc_db|data_history|intro_sub|ops_data|dexuat|hieu_suat_db|lichlamviecsave|losstime-save|meeting-save)\.json$/i, (req, res) => {
  return res.status(403).json({ error: "Không cho phép truy cập trực tiếp file dữ liệu." });
});

app.get("/api/code-bundle", (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) {
    return res.status(401).json({ error: "Chưa đăng nhập." });
  }
  return res.json({ ok: true, role: user.isSuperAdmin ? "admin" : "user" });
});

app.use(express.static(__dirname, {
  index: false
}));

app.get("*", (req, res) => {
  return res.sendFile(path.join(__dirname, "index.html"));
});
app.listen(PORT, () => {
  console.log(`SR TECH VINA server running at http://localhost:${PORT}`);
  console.log(`Data directory: ${DATA_DIR}`);
  console.log(`GitHub sync: ${isGithubSyncEnabled() ? `ENABLED (${GITHUB_REPO}@${GITHUB_BRANCH})` : "DISABLED"}`);
});

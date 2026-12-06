const FIREBASE_SDK_URLS = {
  app: "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js",
  auth: "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js",
  firestore: "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js",
};

const CANONICAL_COLORS = [
  "#FFFFFF",
  "#FFD1DC",
  "#FFD700",
  "#B5EAD7",
  "#AEC6CF",
  "#E6CCFF",
];

const PRIORITY_META = {
  2: { label: "Cao", badgeText: "● Cao", shareText: "🔴 Cao", className: "priority-2" },
  1: { label: "Trung bình", badgeText: "● Trung bình", shareText: "🟠 Trung bình", className: "priority-1" },
  0: { label: "Thấp", badgeText: "● Thấp", shareText: "🟢 Thấp", className: "priority-0" },
};

const STORAGE_KEYS = {
  theme: "notekeeper_theme",
  demoState: "notekeeper_demo_state_v1",
};

const state = {
  mode: "demo", // "auth" | "verify" | "cloud" | "demo"
  view: "active", // "active" | "trash"
  authTab: "login", // "login" | "signup" | "reset"
  searchQuery: "",
  priorityFilter: "all",
  sortBy: "priority",
  activeNotes: [],
  trashNotes: [],
  activeLoaded: false,
  trashLoaded: false,
  firebaseAvailable: false,
  firebaseReady: false,
  firebaseInitError: null,
  projectId: null,
  user: null,
  editingNoteId: null,
  editorOriginal: null,
  editorColor: "#FFFFFF",
  confirmAction: null,
};

let firebaseSdk = null;
let firebaseApp = null;
let firebaseAuth = null;
let firebaseDb = null;
let unsubActive = null;
let unsubTrash = null;

const el = {};

function cacheElements() {
  const ids = [
    "connectionStatusPill",
    "connectionStatusText",
    "switchToFirebaseBtn",
    "accountBtn",
    "accountBtnLabel",
    "logoutBtn",
    "themeToggleBtn",
    "themeIconSun",
    "themeIconMoon",
    "globalAlertBanner",
    "globalAlertTitle",
    "globalAlertMessage",
    "globalAlertLink",
    "globalAlertCloseBtn",
    "authSection",
    "configMissingNotice",
    "authForm",
    "authEmail",
    "authPasswordGroup",
    "authPassword",
    "togglePasswordBtn",
    "passwordHint",
    "authFeedback",
    "authSubmitBtn",
    "enterDemoBtn",
    "verifySection",
    "verifyUserEmail",
    "verifyFeedback",
    "resendVerifyBtn",
    "recheckVerifyBtn",
    "verifyDemoBtn",
    "workspaceSection",
    "demoBanner",
    "resetDemoBtn",
    "demoSetupGuideBtn",
    "tabActive",
    "tabTrash",
    "activeCount",
    "trashCount",
    "newNoteBtn",
    "searchInput",
    "clearSearchBtn",
    "priorityFilter",
    "sortSelectWrap",
    "sortSelect",
    "notesLoading",
    "notesGrid",
    "emptyState",
    "emptyTitle",
    "emptyDesc",
    "emptyActionBtn",
    "noteModal",
    "noteModalCard",
    "noteModalTitle",
    "closeNoteModalBtn",
    "noteForm",
    "noteTitleInput",
    "titleCharCount",
    "colorPicker",
    "notePrioritySelect",
    "noteContentInput",
    "contentCharCount",
    "noteFormError",
    "noteEditMeta",
    "cancelNoteBtn",
    "saveNoteBtn",
    "confirmModal",
    "confirmModalTitle",
    "confirmModalMessage",
    "confirmCancelBtn",
    "confirmOkBtn",
    "accountModal",
    "closeAccountModalBtn",
    "closeAccountFooterBtn",
    "accEmail",
    "accVerified",
    "accCreated",
    "accProject",
    "accUid",
    "accountFeedback",
    "sendPasswordResetFromAccountBtn",
    "setupHelpModal",
    "closeSetupHelpBtn",
    "closeSetupHelpFooterBtn",
    "toastContainer",
  ];
  for (const id of ids) {
    el[id] = document.getElementById(id);
  }
}

/* ---------- Pure Helpers ---------- */

function isValidFirebaseConfig(cfg) {
  if (!cfg || typeof cfg !== "object") return false;
  return ["apiKey", "authDomain", "projectId"].every((key) => {
    const value = cfg[key];
    return typeof value === "string" && value.trim().length > 0 && !value.trim().startsWith("YOUR_");
  });
}

function formatNoteDate(dateObj) {
  const pad = (n) => String(n).padStart(2, "0");
  const d = pad(dateObj.getDate());
  const m = pad(dateObj.getMonth() + 1);
  const y = dateObj.getFullYear();
  const hh = pad(dateObj.getHours());
  const mm = pad(dateObj.getMinutes());
  return `${d}/${m}/${y} ${hh}:${mm}`;
}

function parseNoteDate(dateStr) {
  if (typeof dateStr !== "string") return 0;
  const match = dateStr.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?$/);
  if (!match) return 0;
  const day = Number(match[1]);
  const month = Number(match[2]) - 1;
  const year = Number(match[3]);
  const hour = Number(match[4] || "0");
  const minute = Number(match[5] || "0");
  const ts = new Date(year, month, day, hour, minute).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

function normalizeColor(rawColor) {
  if (typeof rawColor !== "string") return "#FFFFFF";
  const upper = rawColor.trim().toUpperCase();
  if (/^#[0-9A-F]{6}$/.test(upper)) return upper;
  return "#FFFFFF";
}

function normalizePriority(rawPriority) {
  const parsed = Number.parseInt(String(rawPriority ?? 0), 10);
  if (parsed === 2 || parsed === 1 || parsed === 0) return parsed;
  return 0;
}

function isLightHex(hex) {
  const clean = normalizeColor(hex).slice(1);
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62;
}

function formatShareText(note) {
  const pInfo = PRIORITY_META[normalizePriority(note.priority)];
  const lines = [
    `📝 ${note.title || ""}`,
    "─────────────────",
    `${note.content || ""}`,
    "─────────────────",
    `⚡ Ưu tiên: ${pInfo.shareText}`,
  ];
  if (note.date) lines.push(`📅 ${note.date}`);
  return lines.join("\n");
}

function extractFirebaseConsoleUrl(message) {
  if (typeof message !== "string") return null;
  const match = message.match(/https:\/\/console\.firebase\.google\.com\/[^\s)"']+/);
  return match ? match[0] : null;
}

function translateAuthError(error) {
  const code = error?.code || "";
  switch (code) {
    case "auth/invalid-email":
      return "Địa chỉ email không hợp lệ.";
    case "auth/user-disabled":
      return "Tài khoản này đã bị vô hiệu hóa.";
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "Email hoặc mật khẩu không chính xác.";
    case "auth/email-already-in-use":
      return "Email này đã được đăng ký trước đó.";
    case "auth/weak-password":
      return "Mật khẩu quá yếu. Vui lòng chọn mật khẩu ít nhất 7 ký tự.";
    case "auth/too-many-requests":
      return "Bạn thao tác quá nhiều lần. Vui lòng thử lại sau ít phút.";
    case "auth/network-request-failed":
      return "Lỗi kết nối mạng khi liên hệ Firebase Authentication.";
    case "auth/unauthorized-domain":
      return "Tên miền hiện tại chưa được cấp phép trong Firebase Auth (Authorized domains). Hãy kiểm tra localhost / 127.0.0.1 trong Firebase Console.";
    case "auth/api-key-not-valid":
    case "auth/invalid-api-key":
      return "API key Firebase không hợp lệ hoặc bị giới hạn cho Android app only.";
    default:
      return error?.message || "Thao tác xác thực thất bại. Vui lòng thử lại.";
  }
}

/* ---------- Theme ---------- */

function applyTheme(theme) {
  const resolved = theme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", resolved);
  localStorage.setItem(STORAGE_KEYS.theme, resolved);
  if (el.themeIconSun && el.themeIconMoon) {
    el.themeIconSun.classList.toggle("hidden", resolved !== "dark");
    el.themeIconMoon.classList.toggle("hidden", resolved === "dark");
  }
}

function initTheme() {
  const saved = localStorage.getItem(STORAGE_KEYS.theme);
  if (saved === "dark" || saved === "light") {
    applyTheme(saved);
    return;
  }
  const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  applyTheme(prefersDark ? "dark" : "light");
}

/* ---------- Feedback & Alerts ---------- */

function showToast(message, variant = "default") {
  const toast = document.createElement("div");
  toast.className = `toast${variant === "success" ? " is-success" : variant === "error" ? " is-error" : ""}`;

  const span = document.createElement("span");
  span.textContent = message;

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "toast-close";
  closeBtn.setAttribute("aria-label", "Đóng");
  closeBtn.textContent = "×";
  closeBtn.addEventListener("click", () => toast.remove());

  toast.append(span, closeBtn);
  el.toastContainer.appendChild(toast);

  window.setTimeout(() => {
    if (toast.isConnected) toast.remove();
  }, 4200);
}

function setFeedback(element, message, type = "") {
  if (!message) {
    element.classList.add("hidden");
    element.classList.remove("is-error", "is-success");
    element.textContent = "";
    return;
  }
  element.textContent = message;
  element.classList.remove("hidden", "is-error", "is-success");
  if (type === "error") element.classList.add("is-error");
  if (type === "success") element.classList.add("is-success");
}

function showGlobalAlert({ title, message, linkUrl = null, linkLabel = "Mở Firebase Console", isError = false }) {
  el.globalAlertTitle.textContent = title;
  el.globalAlertMessage.textContent = message;
  el.globalAlertBanner.classList.toggle("is-error", Boolean(isError));

  if (linkUrl && linkUrl.startsWith("https://console.firebase.google.com/")) {
    el.globalAlertLink.href = linkUrl;
    el.globalAlertLink.textContent = linkLabel;
    el.globalAlertLink.classList.remove("hidden");
  } else {
    el.globalAlertLink.classList.add("hidden");
    el.globalAlertLink.removeAttribute("href");
  }
  el.globalAlertBanner.classList.remove("hidden");
}

function hideGlobalAlert() {
  el.globalAlertBanner.classList.add("hidden");
}

function handleFirestoreError(error, actionContext = "đồng bộ dữ liệu") {
  const code = error?.code || "";
  const projectSuffix = state.projectId ? `/project/${encodeURIComponent(state.projectId)}` : "";

  if (code === "permission-denied") {
    showGlobalAlert({
      title: "Firestore từ chối quyền truy cập (permission-denied)",
      message: `Không thể ${actionContext}. Hãy kiểm tra xem bạn đã deploy file firestore.rules lên Firebase Console chưa (và tài khoản đã xác minh email chưa nếu rule có yêu cầu email_verified).`,
      linkUrl: `https://console.firebase.google.com${projectSuffix}/firestore/rules`,
      linkLabel: "Kiểm tra Firestore Rules trên Firebase Console",
      isError: true,
    });
    showToast("Lỗi phân quyền Firestore (permission-denied).", "error");
    return;
  }

  if (code === "failed-precondition") {
    const consoleUrl =
      extractFirebaseConsoleUrl(error?.message) ||
      `https://console.firebase.google.com${projectSuffix}/firestore/indexes`;
    showGlobalAlert({
      title: "Firestore yêu cầu Index (failed-precondition)",
      message: `Truy vấn khi ${actionContext} cần chỉ mục Firestore hoặc trạng thái dữ liệu chưa sẵn sàng.`,
      linkUrl: consoleUrl,
      linkLabel: "Mở trang Firestore Indexes trên Firebase Console",
      isError: true,
    });
    showToast("Firestore báo lỗi failed-precondition (thiếu index).", "error");
    return;
  }

  showToast(`Lỗi khi ${actionContext}: ${error?.message || "Không xác định"}`, "error");
}

/* ---------- Demo LocalStorage Store ---------- */

function createSeedDemoData() {
  const now = formatNoteDate(new Date());
  return {
    active: [
      {
        id: "demo-1",
        title: "Chào mừng đến với NoteKeeper Web Companion",
        content:
          "Bạn đang dùng NoteKeeper ở chế độ lưu cục bộ (không cần đăng nhập).\n- Thử tạo, sửa, đổi màu nền hoặc lọc theo mức ưu tiên.\n- Khi muốn đồng bộ với app Android, bấm \"Đồng bộ Firebase\" ở góc trên.",
        date: now,
        color: "#AEC6CF",
        priority: 2,
      },
      {
        id: "demo-2",
        title: "Kiểm tra cấu hình Firestore Rules",
        content:
          "Trước khi dùng thật:\n1. Bật Email/Password trong Firebase Authentication.\n2. Kiểm thử và deploy firestore.rules lên Firebase Console.\n3. Chạy python scripts/sync_firebase_web_config.py.",
        date: now,
        color: "#FFD700",
        priority: 1,
      },
      {
        id: "demo-3",
        title: "Ý tưởng ghi chú nhanh",
        content:
          "Hỗ trợ 6 màu pastel giống NoteKeeper Android, xóa tạm vào Thùng rác bằng writeBatch nguyên tử và khôi phục chỉ với một chạm.",
        date: now,
        color: "#B5EAD7",
        priority: 0,
      },
    ],
    trash: [
      {
        id: "demo-trash-1",
        title: "Ghi chú mẫu trong Thùng rác",
        content: "Bạn có thể khôi phục ghi chú này về danh sách chính hoặc xóa vĩnh viễn.",
        date: now,
        deletedDate: now,
        color: "#FFD1DC",
        priority: 0,
      },
    ],
  };
}

function loadDemoStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.demoState);
    if (!raw) {
      const seed = createSeedDemoData();
      saveDemoStore(seed);
      return seed;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.active) || !Array.isArray(parsed.trash)) {
      throw new Error("Invalid demo state");
    }
    return parsed;
  } catch {
    const seed = createSeedDemoData();
    saveDemoStore(seed);
    return seed;
  }
}

function saveDemoStore(store) {
  localStorage.setItem(STORAGE_KEYS.demoState, JSON.stringify(store));
}

function syncStateFromDemoStore() {
  const store = loadDemoStore();
  state.activeNotes = store.active.map((n) => ({
    ...n,
    color: normalizeColor(n.color),
    priority: normalizePriority(n.priority),
  }));
  state.trashNotes = store.trash.map((n) => ({
    ...n,
    color: normalizeColor(n.color),
    priority: normalizePriority(n.priority),
  }));
  state.activeLoaded = true;
  state.trashLoaded = true;
}

/* ---------- Firestore Listeners ---------- */

function stopFirestoreListeners() {
  if (typeof unsubActive === "function") {
    unsubActive();
    unsubActive = null;
  }
  if (typeof unsubTrash === "function") {
    unsubTrash();
    unsubTrash = null;
  }
}

function startFirestoreListeners(uid) {
  stopFirestoreListeners();
  if (!firebaseDb || !firebaseSdk) return;

  const { collection, query, orderBy, onSnapshot } = firebaseSdk.firestore;
  state.activeLoaded = false;
  state.trashLoaded = false;
  renderWorkspace();

  const activeQuery = query(
    collection(firebaseDb, "notes", uid, "mynotes"),
    orderBy("priority", "desc")
  );
  unsubActive = onSnapshot(
    activeQuery,
    (snapshot) => {
      state.activeNotes = snapshot.docs.map((docSnap) => {
        const data = docSnap.data() || {};
        return {
          id: docSnap.id,
          title: typeof data.title === "string" ? data.title : "",
          content: typeof data.content === "string" ? data.content : "",
          date: typeof data.date === "string" ? data.date : "",
          color: normalizeColor(data.color),
          priority: normalizePriority(data.priority),
        };
      });
      state.activeLoaded = true;
      renderWorkspace();
    },
    (error) => {
      state.activeLoaded = true;
      renderWorkspace();
      handleFirestoreError(error, "tải danh sách ghi chú");
    }
  );

  const trashQuery = query(
    collection(firebaseDb, "notes", uid, "trash"),
    orderBy("deletedDate", "desc")
  );
  unsubTrash = onSnapshot(
    trashQuery,
    (snapshot) => {
      state.trashNotes = snapshot.docs.map((docSnap) => {
        const data = docSnap.data() || {};
        return {
          id: docSnap.id,
          title: typeof data.title === "string" ? data.title : "",
          content: typeof data.content === "string" ? data.content : "",
          date: typeof data.date === "string" ? data.date : "",
          deletedDate: typeof data.deletedDate === "string" ? data.deletedDate : "",
          color: normalizeColor(data.color),
          priority: normalizePriority(data.priority),
        };
      });
      state.trashLoaded = true;
      renderWorkspace();
    },
    (error) => {
      state.trashLoaded = true;
      renderWorkspace();
      handleFirestoreError(error, "tải thùng rác");
    }
  );
}

/* ---------- CRUD Operations ---------- */

async function saveNote({ title, content, color, priority }) {
  const nowStr = formatNoteDate(new Date());
  const cleanPayload = {
    title: title.slice(0, 500),
    content: content.slice(0, 50000),
    date: nowStr,
    color: normalizeColor(color),
    priority: normalizePriority(priority),
  };

  if (state.mode === "demo") {
    const store = loadDemoStore();
    if (state.editingNoteId) {
      store.active = store.active.map((n) =>
        n.id === state.editingNoteId ? { id: n.id, ...cleanPayload } : n
      );
      showToast("Đã cập nhật ghi chú.", "success");
    } else {
      const id = `demo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      store.active.unshift({ id, ...cleanPayload });
      showToast("Đã tạo ghi chú mới.", "success");
    }
    saveDemoStore(store);
    syncStateFromDemoStore();
    renderWorkspace();
    return;
  }

  if (!firebaseDb || !firebaseSdk || !state.user) return;
  const { collection, doc, addDoc, updateDoc } = firebaseSdk.firestore;
  const uid = state.user.uid;

  if (state.editingNoteId) {
    await updateDoc(doc(firebaseDb, "notes", uid, "mynotes", state.editingNoteId), cleanPayload);
    showToast("Đã cập nhật ghi chú.", "success");
  } else {
    await addDoc(collection(firebaseDb, "notes", uid, "mynotes"), cleanPayload);
    showToast("Đã tạo ghi chú thành công!", "success");
  }
}

async function moveToTrash(note) {
  const deletedDate = formatNoteDate(new Date());
  const trashPayload = {
    title: String(note.title ?? "").slice(0, 500),
    content: String(note.content ?? "").slice(0, 50000),
    date: String(note.date || deletedDate).slice(0, 64),
    color: normalizeColor(note.color),
    priority: normalizePriority(note.priority),
    deletedDate,
  };

  if (state.mode === "demo") {
    const store = loadDemoStore();
    store.active = store.active.filter((n) => n.id !== note.id);
    store.trash.unshift({ id: note.id, ...trashPayload });
    saveDemoStore(store);
    syncStateFromDemoStore();
    renderWorkspace();
    showToast("Đã chuyển ghi chú vào thùng rác.", "success");
    return;
  }

  if (!firebaseDb || !firebaseSdk || !state.user) return;
  const { doc, writeBatch } = firebaseSdk.firestore;
  const uid = state.user.uid;

  const batch = writeBatch(firebaseDb);
  batch.set(doc(firebaseDb, "notes", uid, "trash", note.id), trashPayload);
  batch.delete(doc(firebaseDb, "notes", uid, "mynotes", note.id));
  await batch.commit();
  showToast("Đã chuyển vào thùng rác.", "success");
}

async function restoreNote(note) {
  const restoreDate = formatNoteDate(new Date());
  const activePayload = {
    title: String(note.title ?? "").slice(0, 500),
    content: String(note.content ?? "").slice(0, 50000),
    date: restoreDate,
    color: normalizeColor(note.color),
    priority: normalizePriority(note.priority),
  };

  if (state.mode === "demo") {
    const store = loadDemoStore();
    store.trash = store.trash.filter((n) => n.id !== note.id);
    store.active.unshift({ id: note.id, ...activePayload });
    saveDemoStore(store);
    syncStateFromDemoStore();
    renderWorkspace();
    showToast("Đã khôi phục ghi chú.", "success");
    return;
  }

  if (!firebaseDb || !firebaseSdk || !state.user) return;
  const { doc, writeBatch } = firebaseSdk.firestore;
  const uid = state.user.uid;

  const batch = writeBatch(firebaseDb);
  batch.set(doc(firebaseDb, "notes", uid, "mynotes", note.id), activePayload);
  batch.delete(doc(firebaseDb, "notes", uid, "trash", note.id));
  await batch.commit();
  showToast("Đã khôi phục ghi chú.", "success");
}

async function deleteNotePermanently(note) {
  if (state.mode === "demo") {
    const store = loadDemoStore();
    store.trash = store.trash.filter((n) => n.id !== note.id);
    saveDemoStore(store);
    syncStateFromDemoStore();
    renderWorkspace();
    showToast("Đã xóa vĩnh viễn ghi chú.", "success");
    return;
  }

  if (!firebaseDb || !firebaseSdk || !state.user) return;
  const { doc, deleteDoc } = firebaseSdk.firestore;
  await deleteDoc(doc(firebaseDb, "notes", state.user.uid, "trash", note.id));
  showToast("Đã xóa vĩnh viễn ghi chú.", "success");
}

/* ---------- Filtering & Sorting ---------- */

function getFilteredAndSortedNotes() {
  const source = state.view === "trash" ? state.trashNotes : state.activeNotes;
  const queryText = state.searchQuery.trim().toLowerCase();
  const priorityFilter = state.priorityFilter;

  const filtered = source.filter((note) => {
    if (priorityFilter !== "all" && normalizePriority(note.priority) !== Number(priorityFilter)) {
      return false;
    }
    if (!queryText) return true;
    const titleMatch = (note.title || "").toLowerCase().includes(queryText);
    const contentMatch = (note.content || "").toLowerCase().includes(queryText);
    return titleMatch || contentMatch;
  });

  const sorted = [...filtered];
  if (state.view === "trash") {
    sorted.sort((a, b) => parseNoteDate(b.deletedDate) - parseNoteDate(a.deletedDate));
    return sorted;
  }

  if (state.sortBy === "newest") {
    sorted.sort((a, b) => {
      const diff = parseNoteDate(b.date) - parseNoteDate(a.date);
      if (diff !== 0) return diff;
      return normalizePriority(b.priority) - normalizePriority(a.priority);
    });
  } else if (state.sortBy === "title") {
    sorted.sort((a, b) => {
      const cmp = (a.title || "").localeCompare(b.title || "", "vi", { sensitivity: "base" });
      if (cmp !== 0) return cmp;
      return normalizePriority(b.priority) - normalizePriority(a.priority);
    });
  } else {
    sorted.sort((a, b) => {
      const pDiff = normalizePriority(b.priority) - normalizePriority(a.priority);
      if (pDiff !== 0) return pDiff;
      const cmp = (a.title || "").localeCompare(b.title || "", "vi", { sensitivity: "base" });
      if (cmp !== 0) return cmp;
      return parseNoteDate(b.date) - parseNoteDate(a.date);
    });
  }

  return sorted;
}

/* ---------- Rendering ---------- */

function updateConnectionStatus() {
  const pill = el.connectionStatusPill;
  pill.classList.remove("status-cloud", "status-demo", "status-warning", "status-neutral");

  if (state.mode === "cloud" && state.user) {
    pill.classList.add("status-cloud");
    el.connectionStatusText.textContent = state.projectId
      ? `Firebase Cloud (${state.projectId})`
      : "Firebase Cloud";
    el.switchToFirebaseBtn.classList.add("hidden");
    el.accountBtn.classList.remove("hidden");
    el.accountBtnLabel.textContent = state.user.email || "Tài khoản";
    el.logoutBtn.classList.remove("hidden");
    return;
  }

  if (state.mode === "demo") {
    pill.classList.add("status-demo");
    el.connectionStatusText.textContent = "Lưu cục bộ (LocalStorage)";
    el.switchToFirebaseBtn.classList.remove("hidden");
    el.switchToFirebaseBtn.textContent = state.firebaseReady ? "Đồng bộ Firebase" : "Kết nối Firebase";
    el.accountBtn.classList.add("hidden");
    el.logoutBtn.classList.add("hidden");
    return;
  }

  if (state.mode === "verify" && state.user) {
    pill.classList.add("status-warning");
    el.connectionStatusText.textContent = "Chờ xác minh email";
    el.switchToFirebaseBtn.classList.add("hidden");
    el.accountBtn.classList.add("hidden");
    el.logoutBtn.classList.remove("hidden");
    return;
  }

  pill.classList.add("status-neutral");
  if (state.firebaseReady) {
    el.connectionStatusText.textContent = `Firebase sẵn sàng (${state.projectId})`;
  } else if (state.firebaseAvailable && state.firebaseInitError) {
    el.connectionStatusText.textContent = "Chế độ ngoại tuyến";
  } else {
    el.connectionStatusText.textContent = "Chưa cấu hình Firebase";
  }
  el.switchToFirebaseBtn.classList.add("hidden");
  el.accountBtn.classList.add("hidden");
  el.logoutBtn.classList.add("hidden");
}

function updateAppScreen() {
  updateConnectionStatus();

  el.authSection.classList.toggle("hidden", state.mode !== "auth");
  el.verifySection.classList.toggle("hidden", state.mode !== "verify");
  el.workspaceSection.classList.toggle("hidden", state.mode !== "cloud" && state.mode !== "demo");

  if (state.mode === "verify" && state.user) {
    el.verifyUserEmail.textContent = state.user.email || "";
  }

  if (state.mode === "cloud" || state.mode === "demo") {
    renderWorkspace();
  }
}

function renderAuthFormState() {
  const mode = state.authTab;
  document.querySelectorAll(".auth-tab").forEach((btn) => {
    const active = btn.dataset.authMode === mode;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", active ? "true" : "false");
  });

  const isReset = mode === "reset";
  const isSignup = mode === "signup";

  el.authPasswordGroup.classList.toggle("hidden", isReset);
  el.authPassword.required = !isReset;
  el.authPassword.autocomplete = isSignup ? "new-password" : "current-password";
  el.passwordHint.classList.toggle("hidden", !isSignup);

  if (isReset) {
    el.authSubmitBtn.textContent = "Gửi email khôi phục mật khẩu";
  } else if (isSignup) {
    el.authSubmitBtn.textContent = "Đăng ký & gửi email xác minh";
  } else {
    el.authSubmitBtn.textContent = "Đăng nhập Firebase";
  }

  const showNotice = !state.firebaseReady;
  el.configMissingNotice.classList.toggle("hidden", !showNotice);
  if (state.firebaseAvailable && state.firebaseInitError) {
    el.configMissingNotice.querySelector("strong").textContent = "Không thể tải Firebase SDK";
    el.configMissingNotice.querySelector("p").textContent =
      "Không kết nối được tới máy chủ Firebase JS SDK (offline hoặc bị chặn mạng). Bạn vẫn có thể sử dụng đầy đủ Demo Mode ngay bên trái.";
  }

  el.authEmail.disabled = !state.firebaseReady;
  el.authPassword.disabled = !state.firebaseReady;
  el.authSubmitBtn.disabled = !state.firebaseReady;
  setFeedback(el.authFeedback, "");
}

function buildNoteCard(note) {
  const card = document.createElement("article");
  card.className = "note-card";
  card.tabIndex = 0;

  const colorHex = normalizeColor(note.color);
  card.dataset.noteColor = colorHex;

  if (!CANONICAL_COLORS.includes(colorHex) && document.documentElement.getAttribute("data-theme") !== "dark") {
    card.style.setProperty("--card-bg", colorHex);
    card.style.setProperty("--card-ink", isLightHex(colorHex) ? "#111827" : "#f8fafc");
    card.style.setProperty("--card-muted", isLightHex(colorHex) ? "#334155" : "#e2e8f0");
  }

  const head = document.createElement("div");
  head.className = "note-card-head";

  const titleEl = document.createElement("h3");
  titleEl.className = "note-title";
  titleEl.textContent = note.title || "(Không có tiêu đề)";

  const colorDot = document.createElement("span");
  colorDot.className = "note-color-dot";
  colorDot.style.backgroundColor = colorHex;
  colorDot.title = `Màu thẻ: ${colorHex}`;

  head.append(titleEl, colorDot);

  const contentEl = document.createElement("p");
  contentEl.className = "note-content";
  contentEl.textContent = note.content || "";

  const meta = document.createElement("div");
  meta.className = "note-meta";

  const pInfo = PRIORITY_META[normalizePriority(note.priority)];
  const priorityBadge = document.createElement("span");
  priorityBadge.className = `priority-badge ${pInfo.className}`;
  priorityBadge.textContent = pInfo.badgeText;

  const dateEl = document.createElement("span");
  dateEl.className = "note-date";
  dateEl.textContent =
    state.view === "trash"
      ? `Đã xóa: ${note.deletedDate || note.date || ""}`
      : note.date || "";

  meta.append(priorityBadge, dateEl);

  const actions = document.createElement("div");
  actions.className = "note-actions";

  if (state.view === "active") {
    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "card-action-btn";
    editBtn.textContent = "Sửa";
    editBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      openNoteModal(note);
    });

    const shareBtn = document.createElement("button");
    shareBtn.type = "button";
    shareBtn.className = "card-action-btn";
    shareBtn.textContent = "Chia sẻ";
    shareBtn.addEventListener("click", async (ev) => {
      ev.stopPropagation();
      await shareNote(note);
    });

    const trashBtn = document.createElement("button");
    trashBtn.type = "button";
    trashBtn.className = "card-action-btn is-danger";
    trashBtn.textContent = "Xóa";
    trashBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      requestConfirm({
        title: "Chuyển vào thùng rác?",
        message: `"${note.title || "Ghi chú"}" sẽ được chuyển vào Thùng rác (có thể khôi phục lại).`,
        confirmLabel: "Chuyển vào thùng rác",
        onConfirm: async () => {
          try {
            await moveToTrash(note);
          } catch (err) {
            handleFirestoreError(err, "chuyển ghi chú vào thùng rác");
          }
        },
      });
    });

    actions.append(editBtn, shareBtn, trashBtn);

    card.addEventListener("click", () => openNoteModal(note));
    card.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        openNoteModal(note);
      }
    });
  } else {
    const restoreBtn = document.createElement("button");
    restoreBtn.type = "button";
    restoreBtn.className = "card-action-btn";
    restoreBtn.textContent = "Khôi phục";
    restoreBtn.addEventListener("click", async (ev) => {
      ev.stopPropagation();
      try {
        await restoreNote(note);
      } catch (err) {
        handleFirestoreError(err, "khôi phục ghi chú");
      }
    });

    const permDeleteBtn = document.createElement("button");
    permDeleteBtn.type = "button";
    permDeleteBtn.className = "card-action-btn is-danger";
    permDeleteBtn.textContent = "Xóa vĩnh viễn";
    permDeleteBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      requestConfirm({
        title: "Xóa vĩnh viễn?",
        message: `"${note.title || "Ghi chú"}" sẽ bị xóa vĩnh viễn và không thể khôi phục.`,
        confirmLabel: "Xóa vĩnh viễn",
        onConfirm: async () => {
          try {
            await deleteNotePermanently(note);
          } catch (err) {
            handleFirestoreError(err, "xóa vĩnh viễn ghi chú");
          }
        },
      });
    });

    actions.append(restoreBtn, permDeleteBtn);
  }

  card.append(head, contentEl, meta, actions);
  return card;
}

function renderWorkspace() {
  const isDemo = state.mode === "demo";
  el.demoBanner.classList.toggle("hidden", !isDemo);
  el.demoSetupGuideBtn.classList.toggle("hidden", state.firebaseReady);

  el.activeCount.textContent = String(state.activeNotes.length);
  el.trashCount.textContent = String(state.trashNotes.length);

  el.tabActive.classList.toggle("is-active", state.view === "active");
  el.tabActive.setAttribute("aria-selected", state.view === "active" ? "true" : "false");
  el.tabTrash.classList.toggle("is-active", state.view === "trash");
  el.tabTrash.setAttribute("aria-selected", state.view === "trash" ? "true" : "false");

  el.newNoteBtn.classList.toggle("hidden", state.view === "trash");
  el.sortSelectWrap.classList.toggle("hidden", state.view === "trash");
  el.clearSearchBtn.classList.toggle("hidden", state.searchQuery.length === 0);

  const isLoading =
    state.mode === "cloud" &&
    ((state.view === "active" && !state.activeLoaded) ||
      (state.view === "trash" && !state.trashLoaded));
  el.notesLoading.classList.toggle("hidden", !isLoading);

  const items = getFilteredAndSortedNotes();
  el.notesGrid.replaceChildren();

  if (!isLoading && items.length === 0) {
    el.notesGrid.classList.add("hidden");
    el.emptyState.classList.remove("hidden");
    const hasFilter = state.searchQuery.trim().length > 0 || state.priorityFilter !== "all";

    if (hasFilter) {
      el.emptyTitle.textContent = "Không tìm thấy ghi chú phù hợp";
      el.emptyDesc.textContent = "Thử thay đổi từ khóa tìm kiếm hoặc đặt lại bộ lọc ưu tiên.";
      el.emptyActionBtn.textContent = "Xóa bộ lọc";
      el.emptyActionBtn.classList.remove("hidden");
      el.emptyActionBtn.onclick = () => {
        state.searchQuery = "";
        state.priorityFilter = "all";
        el.searchInput.value = "";
        el.priorityFilter.value = "all";
        renderWorkspace();
      };
    } else if (state.view === "trash") {
      el.emptyTitle.textContent = "Thùng rác đang trống";
      el.emptyDesc.textContent = "Các ghi chú bị xóa tạm sẽ xuất hiện tại đây để bạn khôi phục khi cần.";
      el.emptyActionBtn.classList.add("hidden");
    } else {
      el.emptyTitle.textContent = "Chưa có ghi chú nào";
      el.emptyDesc.textContent = "Bấm nút \"Tạo ghi chú\" để bắt đầu lưu ghi chú của bạn.";
      el.emptyActionBtn.textContent = "Tạo ghi chú đầu tiên";
      el.emptyActionBtn.classList.remove("hidden");
      el.emptyActionBtn.onclick = () => openNoteModal(null);
    }
    return;
  }

  el.emptyState.classList.add("hidden");
  el.notesGrid.classList.remove("hidden");

  const fragment = document.createDocumentFragment();
  for (const note of items) {
    fragment.appendChild(buildNoteCard(note));
  }
  el.notesGrid.appendChild(fragment);
}

/* ---------- Note Modal & Unsaved Changes Guard ---------- */

function setEditorColor(colorHex) {
  const normalized = normalizeColor(colorHex);
  state.editorColor = normalized;
  el.noteModalCard.dataset.noteColor = normalized;

  if (!CANONICAL_COLORS.includes(normalized) && document.documentElement.getAttribute("data-theme") !== "dark") {
    el.noteModalCard.style.setProperty("--card-bg", normalized);
  } else {
    el.noteModalCard.style.removeProperty("--card-bg");
  }

  el.colorPicker.querySelectorAll(".color-swatch").forEach((btn) => {
    const selected = btn.dataset.color === normalized;
    btn.classList.toggle("is-selected", selected);
    btn.setAttribute("aria-checked", selected ? "true" : "false");
  });
}

function updateCharCounters() {
  el.titleCharCount.textContent = `${el.noteTitleInput.value.length}/500`;
  el.contentCharCount.textContent = `${el.noteContentInput.value.length}/50000`;
}

function openNoteModal(note = null) {
  state.editingNoteId = note ? note.id : null;
  const initialTitle = note ? note.title || "" : "";
  const initialContent = note ? note.content || "" : "";
  const initialColor = note ? normalizeColor(note.color) : "#FFFFFF";
  const initialPriority = note ? normalizePriority(note.priority) : 0;

  state.editorOriginal = {
    title: initialTitle.trim(),
    content: initialContent.trim(),
    color: initialColor,
    priority: initialPriority,
  };

  el.noteModalTitle.textContent = note ? "Chỉnh sửa ghi chú" : "Tạo ghi chú mới";
  el.noteTitleInput.value = initialTitle;
  el.noteContentInput.value = initialContent;
  el.notePrioritySelect.value = String(initialPriority);
  el.noteEditMeta.textContent = note?.date ? `Cập nhật lần cuối: ${note.date}` : "";
  setEditorColor(initialColor);
  updateCharCounters();
  setFeedback(el.noteFormError, "");

  el.noteModal.classList.remove("hidden");
  el.noteTitleInput.focus();
}

function hasUnsavedEditorChanges() {
  if (!state.editorOriginal) return false;
  return (
    el.noteTitleInput.value.trim() !== state.editorOriginal.title ||
    el.noteContentInput.value.trim() !== state.editorOriginal.content ||
    state.editorColor !== state.editorOriginal.color ||
    normalizePriority(el.notePrioritySelect.value) !== state.editorOriginal.priority
  );
}

function closeNoteModal(force = false) {
  if (!force && hasUnsavedEditorChanges()) {
    requestConfirm({
      title: "Bỏ thay đổi chưa lưu?",
      message: "Bạn có nội dung chưa lưu trong ghi chú. Bạn có chắc muốn đóng không?",
      confirmLabel: "Bỏ thay đổi",
      onConfirm: () => closeNoteModal(true),
    });
    return;
  }
  el.noteModal.classList.add("hidden");
  state.editingNoteId = null;
  state.editorOriginal = null;
}

/* ---------- Confirm Modal ---------- */

function requestConfirm({ title, message, confirmLabel = "Xác nhận", onConfirm }) {
  el.confirmModalTitle.textContent = title;
  el.confirmModalMessage.textContent = message;
  el.confirmOkBtn.textContent = confirmLabel;
  state.confirmAction = onConfirm;
  el.confirmModal.classList.remove("hidden");
  el.confirmOkBtn.focus();
}

function closeConfirmModal() {
  el.confirmModal.classList.add("hidden");
  state.confirmAction = null;
}

/* ---------- Share ---------- */

async function shareNote(note) {
  const shareText = formatShareText(note);
  if (navigator.share) {
    try {
      await navigator.share({
        title: note.title || "Ghi chú NoteKeeper",
        text: shareText,
      });
      return;
    } catch (err) {
      if (err?.name === "AbortError") return;
    }
  }

  try {
    await navigator.clipboard.writeText(shareText);
    showToast("Đã sao chép nội dung ghi chú để chia sẻ.", "success");
  } catch {
    showToast("Trình duyệt không cho phép truy cập clipboard.", "error");
  }
}

/* ---------- Account Info Modal ---------- */

function openAccountModal() {
  if (!state.user) return;
  el.accEmail.textContent = state.user.email || "-";
  el.accVerified.textContent = state.user.emailVerified ? "Đã xác minh" : "Chưa xác minh";
  const creationTime = state.user.metadata?.creationTime;
  if (creationTime) {
    const dt = new Date(creationTime);
    el.accCreated.textContent = Number.isNaN(dt.getTime())
      ? creationTime
      : `${String(dt.getDate()).padStart(2, "0")}/${String(dt.getMonth() + 1).padStart(2, "0")}/${dt.getFullYear()}`;
  } else {
    el.accCreated.textContent = "Không rõ";
  }
  el.accProject.textContent = state.projectId || "-";
  el.accUid.textContent = state.user.uid || "-";
  setFeedback(el.accountFeedback, "");
  el.accountModal.classList.remove("hidden");
}

/* ---------- Mode Switching ---------- */

function enterDemoMode() {
  stopFirestoreListeners();
  state.mode = "demo";
  state.view = "active";
  syncStateFromDemoStore();
  updateAppScreen();
}

function leaveDemoForAuth() {
  if (!state.firebaseReady) {
    el.setupHelpModal.classList.remove("hidden");
    return;
  }
  if (state.user) {
    if (state.user.emailVerified) {
      state.mode = "cloud";
      state.view = "active";
      updateAppScreen();
      startFirestoreListeners(state.user.uid);
    } else {
      state.mode = "verify";
      updateAppScreen();
    }
    return;
  }
  state.mode = "auth";
  updateAppScreen();
  renderAuthFormState();
}

/* ---------- Firebase Initialization & Auth Handlers ---------- */

async function initFirebase() {
  const cfg = window.__NOTEKEEPER_FIREBASE_CONFIG__;
  state.firebaseAvailable = isValidFirebaseConfig(cfg);
  state.projectId = state.firebaseAvailable ? cfg.projectId.trim() : null;

  if (!state.firebaseAvailable) {
    state.firebaseReady = false;
    updateAppScreen();
    renderAuthFormState();
    return;
  }

  try {
    const [appMod, authMod, firestoreMod] = await Promise.all([
      import(FIREBASE_SDK_URLS.app),
      import(FIREBASE_SDK_URLS.auth),
      import(FIREBASE_SDK_URLS.firestore),
    ]);

    firebaseSdk = {
      app: appMod,
      auth: authMod,
      firestore: firestoreMod,
    };
    firebaseApp = appMod.initializeApp(cfg);
    firebaseAuth = authMod.getAuth(firebaseApp);
    firebaseDb = firestoreMod.getFirestore(firebaseApp);
    state.firebaseReady = true;

    authMod.onAuthStateChanged(firebaseAuth, (user) => {
      state.user = user || null;
      hideGlobalAlert();

      if (!user) {
        stopFirestoreListeners();
        if (state.mode === "cloud" || state.mode === "verify") {
          state.mode = "demo";
        }
        if (state.mode === "demo") {
          syncStateFromDemoStore();
        } else {
          state.activeNotes = [];
          state.trashNotes = [];
        }
        updateAppScreen();
        renderAuthFormState();
        return;
      }

      if (!user.emailVerified) {
        stopFirestoreListeners();
        if (state.mode !== "demo") {
          state.mode = "verify";
          setFeedback(el.verifyFeedback, "");
        }
        updateAppScreen();
        return;
      }

      state.mode = "cloud";
      state.view = "active";
      updateAppScreen();
      startFirestoreListeners(user.uid);
    });
  } catch (err) {
    state.firebaseReady = false;
    state.firebaseInitError = err;
    updateAppScreen();
    renderAuthFormState();
  }
}

async function handleAuthSubmit(event) {
  event.preventDefault();
  if (!state.firebaseReady || !firebaseAuth || !firebaseSdk) return;

  const email = el.authEmail.value.trim();
  const password = el.authPassword.value;
  const authMod = firebaseSdk.auth;

  if (!email) {
    setFeedback(el.authFeedback, "Vui lòng nhập email.", "error");
    return;
  }

  if (state.authTab !== "reset" && !password) {
    setFeedback(el.authFeedback, "Vui lòng nhập mật khẩu.", "error");
    return;
  }

  if (state.authTab === "signup" && password.length < 7) {
    setFeedback(el.authFeedback, "Mật khẩu đăng ký phải có ít nhất 7 ký tự.", "error");
    return;
  }

  el.authSubmitBtn.disabled = true;
  setFeedback(el.authFeedback, "Đang xử lý...");

  try {
    if (state.authTab === "login") {
      const cred = await authMod.signInWithEmailAndPassword(firebaseAuth, email, password);
      if (!cred.user.emailVerified) {
        setFeedback(
          el.authFeedback,
          "Email chưa xác minh. Đã chuyển sang màn hình hướng dẫn xác minh.",
          "error"
        );
      } else {
        showToast("Đăng nhập thành công!", "success");
      }
    } else if (state.authTab === "signup") {
      const cred = await authMod.createUserWithEmailAndPassword(firebaseAuth, email, password);
      await authMod.sendEmailVerification(cred.user);
      setFeedback(
        el.verifyFeedback,
        "Đăng ký thành công! Email xác minh đã được gửi tới hộp thư của bạn.",
        "success"
      );
      showToast("Đã tạo tài khoản và gửi email xác minh.", "success");
    } else {
      await authMod.sendPasswordResetEmail(firebaseAuth, email);
      setFeedback(
        el.authFeedback,
        "Đã gửi email đặt lại mật khẩu. Vui lòng kiểm tra hộp thư (kể cả mục Spam).",
        "success"
      );
    }
  } catch (err) {
    setFeedback(el.authFeedback, translateAuthError(err), "error");
  } finally {
    el.authSubmitBtn.disabled = !state.firebaseReady;
  }
}

/* ---------- Event Wiring ---------- */

function bindEvents() {
  el.themeToggleBtn.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
    if (state.mode === "cloud" || state.mode === "demo") {
      renderWorkspace();
    }
  });

  el.globalAlertCloseBtn.addEventListener("click", hideGlobalAlert);

  document.querySelectorAll(".auth-tab").forEach((tabBtn) => {
    tabBtn.addEventListener("click", () => {
      state.authTab = tabBtn.dataset.authMode;
      renderAuthFormState();
    });
  });

  el.togglePasswordBtn.addEventListener("click", () => {
    const isHidden = el.authPassword.type === "password";
    el.authPassword.type = isHidden ? "text" : "password";
    el.togglePasswordBtn.textContent = isHidden ? "Ẩn" : "Hiện";
  });

  el.authForm.addEventListener("submit", handleAuthSubmit);
  el.enterDemoBtn.addEventListener("click", enterDemoMode);
  el.verifyDemoBtn.addEventListener("click", enterDemoMode);
  el.switchToFirebaseBtn.addEventListener("click", leaveDemoForAuth);
  el.demoSetupGuideBtn.addEventListener("click", () => {
    el.setupHelpModal.classList.remove("hidden");
  });

  el.resetDemoBtn.addEventListener("click", () => {
    requestConfirm({
      title: "Khôi phục dữ liệu mẫu Demo?",
      message: "Các ghi chú thử nghiệm hiện tại trong LocalStorage sẽ được đặt lại về dữ liệu mẫu ban đầu.",
      confirmLabel: "Khôi phục",
      onConfirm: () => {
        saveDemoStore(createSeedDemoData());
        syncStateFromDemoStore();
        renderWorkspace();
        showToast("Đã khôi phục dữ liệu Demo mẫu.", "success");
      },
    });
  });

  el.resendVerifyBtn.addEventListener("click", async () => {
    if (!firebaseAuth?.currentUser || !firebaseSdk) return;
    el.resendVerifyBtn.disabled = true;
    try {
      await firebaseSdk.auth.sendEmailVerification(firebaseAuth.currentUser);
      setFeedback(
        el.verifyFeedback,
        "Đã gửi lại email xác minh. Vui lòng kiểm tra hộp thư của bạn.",
        "success"
      );
    } catch (err) {
      setFeedback(el.verifyFeedback, translateAuthError(err), "error");
    } finally {
      el.resendVerifyBtn.disabled = false;
    }
  });

  el.recheckVerifyBtn.addEventListener("click", async () => {
    if (!firebaseAuth?.currentUser) return;
    el.recheckVerifyBtn.disabled = true;
    try {
      await firebaseAuth.currentUser.reload();
      const refreshed = firebaseAuth.currentUser;
      state.user = refreshed;
      if (refreshed?.emailVerified) {
        state.mode = "cloud";
        state.view = "active";
        updateAppScreen();
        startFirestoreListeners(refreshed.uid);
        showToast("Email đã xác minh! Đang đồng bộ ghi chú.", "success");
      } else {
        setFeedback(
          el.verifyFeedback,
          "Firebase vẫn ghi nhận email chưa xác minh. Hãy bấm liên kết trong email rồi thử lại.",
          "error"
        );
      }
    } catch (err) {
      setFeedback(el.verifyFeedback, translateAuthError(err), "error");
    } finally {
      el.recheckVerifyBtn.disabled = false;
    }
  });

  el.logoutBtn.addEventListener("click", async () => {
    if (!firebaseAuth || !firebaseSdk) return;
    stopFirestoreListeners();
    await firebaseSdk.auth.signOut(firebaseAuth);
    state.mode = "demo";
    state.user = null;
    syncStateFromDemoStore();
    updateAppScreen();
    renderAuthFormState();
    showToast("Đã đăng xuất Firebase — chuyển về chế độ lưu cục bộ.");
  });

  el.tabActive.addEventListener("click", () => {
    state.view = "active";
    renderWorkspace();
  });
  el.tabTrash.addEventListener("click", () => {
    state.view = "trash";
    renderWorkspace();
  });

  el.newNoteBtn.addEventListener("click", () => openNoteModal(null));

  el.searchInput.addEventListener("input", () => {
    state.searchQuery = el.searchInput.value;
    renderWorkspace();
  });

  el.clearSearchBtn.addEventListener("click", () => {
    state.searchQuery = "";
    el.searchInput.value = "";
    renderWorkspace();
    el.searchInput.focus();
  });

  el.priorityFilter.addEventListener("change", () => {
    state.priorityFilter = el.priorityFilter.value;
    renderWorkspace();
  });

  el.sortSelect.addEventListener("change", () => {
    state.sortBy = el.sortSelect.value;
    renderWorkspace();
  });

  el.colorPicker.addEventListener("click", (ev) => {
    const swatch = ev.target.closest(".color-swatch");
    if (!swatch) return;
    setEditorColor(swatch.dataset.color);
  });

  el.noteTitleInput.addEventListener("input", updateCharCounters);
  el.noteContentInput.addEventListener("input", updateCharCounters);

  el.noteForm.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const title = el.noteTitleInput.value.trim();
    const content = el.noteContentInput.value.trim();
    const priority = normalizePriority(el.notePrioritySelect.value);

    if (!title || !content) {
      setFeedback(el.noteFormError, "Vui lòng điền đầy đủ tiêu đề và nội dung.", "error");
      return;
    }

    el.saveNoteBtn.disabled = true;
    try {
      await saveNote({
        title,
        content,
        color: state.editorColor,
        priority,
      });
      closeNoteModal(true);
    } catch (err) {
      handleFirestoreError(err, "lưu ghi chú");
      setFeedback(el.noteFormError, "Không thể lưu ghi chú. Vui lòng kiểm tra thông báo lỗi.", "error");
    } finally {
      el.saveNoteBtn.disabled = false;
    }
  });

  el.noteContentInput.addEventListener("keydown", (ev) => {
    if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter") {
      ev.preventDefault();
      el.noteForm.requestSubmit();
    }
  });

  el.closeNoteModalBtn.addEventListener("click", () => closeNoteModal(false));
  el.cancelNoteBtn.addEventListener("click", () => closeNoteModal(false));
  el.noteModal.addEventListener("click", (ev) => {
    if (ev.target === el.noteModal) closeNoteModal(false);
  });

  el.confirmCancelBtn.addEventListener("click", closeConfirmModal);
  el.confirmModal.addEventListener("click", (ev) => {
    if (ev.target === el.confirmModal) closeConfirmModal();
  });
  el.confirmOkBtn.addEventListener("click", async () => {
    const action = state.confirmAction;
    closeConfirmModal();
    if (typeof action === "function") {
      await action();
    }
  });

  el.accountBtn.addEventListener("click", openAccountModal);
  el.closeAccountModalBtn.addEventListener("click", () => el.accountModal.classList.add("hidden"));
  el.closeAccountFooterBtn.addEventListener("click", () => el.accountModal.classList.add("hidden"));
  el.accountModal.addEventListener("click", (ev) => {
    if (ev.target === el.accountModal) el.accountModal.classList.add("hidden");
  });

  el.sendPasswordResetFromAccountBtn.addEventListener("click", async () => {
    if (!state.user?.email || !firebaseAuth || !firebaseSdk) return;
    el.sendPasswordResetFromAccountBtn.disabled = true;
    try {
      await firebaseSdk.auth.sendPasswordResetEmail(firebaseAuth, state.user.email);
      setFeedback(el.accountFeedback, "Email đổi mật khẩu đã được gửi!", "success");
    } catch (err) {
      setFeedback(el.accountFeedback, translateAuthError(err), "error");
    } finally {
      el.sendPasswordResetFromAccountBtn.disabled = false;
    }
  });

  el.closeSetupHelpBtn.addEventListener("click", () => el.setupHelpModal.classList.add("hidden"));
  el.closeSetupHelpFooterBtn.addEventListener("click", () => el.setupHelpModal.classList.add("hidden"));
  el.setupHelpModal.addEventListener("click", (ev) => {
    if (ev.target === el.setupHelpModal) el.setupHelpModal.classList.add("hidden");
  });

  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Escape") return;
    if (!el.confirmModal.classList.contains("hidden")) {
      closeConfirmModal();
    } else if (!el.noteModal.classList.contains("hidden")) {
      closeNoteModal(false);
    } else if (!el.accountModal.classList.contains("hidden")) {
      el.accountModal.classList.add("hidden");
    } else if (!el.setupHelpModal.classList.contains("hidden")) {
      el.setupHelpModal.classList.add("hidden");
    }
  });
}

function bootstrap() {
  cacheElements();
  initTheme();
  bindEvents();
  syncStateFromDemoStore();
  updateAppScreen();
  renderAuthFormState();
  initFirebase();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootstrap);
} else {
  bootstrap();
}

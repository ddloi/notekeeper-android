# 📱🌐 NoteKeeper — Native Android & Web Companion Notes Suite

<p align="center">
  <img src="https://img.shields.io/badge/Android-Kotlin_2.2.10-3DDC84?style=for-the-badge&logo=android&logoColor=white" />
  <img src="https://img.shields.io/badge/Web_Companion-HTML%20%2F%20CSS%20%2F%20ESM-2563EB?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Firebase_BoM-34.9.0-FFCA28?style=for-the-badge&logo=firebase&logoColor=black" />
  <img src="https://img.shields.io/badge/Firebase_Web_SDK-11.10.0-FFCA28?style=for-the-badge&logo=firebase&logoColor=black" />
  <img src="https://img.shields.io/badge/Min_SDK-24-brightgreen?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Target_SDK-36-blue?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Developer-ddloi-58A6FF?style=for-the-badge&logo=github&logoColor=white" />
</p>

<p align="center">
  A cross-platform note-taking suite featuring a <strong>Native Android (Kotlin)</strong> client and a <strong>Web Companion</strong> client synchronized directly through <strong>Firebase Authentication</strong> and <strong>Cloud Firestore</strong>, engineered by <strong>Đặng Đại Lợi (<a href="https://github.com/ddloi">@ddloi</a>)</strong>.
</p>

---

## 📸 Visual Concept Preview

<p align="center">
  <img src="docs/notekeeper_preview.jpg" alt="NoteKeeper Concept UI Preview" width="95%" />
  <br/>
  <em>Figure 1: Concept UI showcase mockup for the Android client. Note: the Android implementation uses Activity-based XML screens (light pastel note cards, ActionBar search, color picker, priority spinner, and soft-delete Trash bin), while the Web Companion adds responsive Dark/Light mode, atomic Trash batch operations, chronological date sorting, and offline Demo Mode.</em>
</p>

---

## 🌟 Suite Overview & Features

NoteKeeper consists of two compatible clients sharing the exact same Firestore data model (`notes/{uid}/mynotes/{docId}` and `notes/{uid}/trash/{docId}`):

| Capability | Android Native (`app/`) | Web Companion (`web/`) |
| :--- | :--- | :--- |
| **Firebase Auth** | Email/Password sign-in (`MainActivity.kt`), sign-up with email verification (`SignUp.kt`), password reset (`ForgotPassword.kt`, `information_noteactivity.kt`) | Firebase JS SDK v11.10.0 ESM Auth: sign-in, sign-up with `sendEmailVerification`, password reset, `emailVerified` gate with resend/recheck, account info modal |
| **Notes Feed & CRUD** | 2-column `StaggeredGridLayoutManager` (`noteActivity.kt`), create (`createnote.kt`), edit (`editnote.kt`) | Responsive grid with real-time `onSnapshot`, modal create/edit with unsaved-changes guard, keyboard shortcut (`Ctrl/Cmd + Enter`) |
| **Colors & Priority** | 6 pastel colors (`#FFFFFF`, `#FFD1DC`, `#FFD700`, `#B5EAD7`, `#AEC6CF`, `#E6CCFF`) & 3 priority levels (`0 = Thấp`, `1 = Trung bình`, `2 = Cao`) | Identical 6 hex colors & 3 priority levels (high-contrast Light pastel cards + glare-free Dark mode card surfaces) |
| **Search & Sorting** | Client-side `SearchView` filtering; fixed query `priority DESC, title ASC` | Instant client-side search (with proper empty-search state), priority filter, and selectable sorting (Priority, Newest chronological `dd/MM/yyyy HH:mm`, Title A–Z) |
| **Share Note** | Android `ACTION_SEND` plain-text share sheet | Web Share API (`navigator.share`) with clipboard fallback using matching plain-text formatting |
| **Recycle Bin (Trash)** | Soft delete to `notes/{uid}/trash` (`deletedDate` `"dd/MM/yyyy HH:mm"`), restore, or permanent delete (`TrashActivity.kt`) | Atomic `writeBatch` move-to-trash and restore (creating target + deleting source in one batch), chronological Trash sorting, permanent delete |
| **Offline / No-Login Mode** | Firestore Android SDK default local cache | Opens directly into the full notes workspace with **no login required** (persisted automatically via browser `LocalStorage`), with optional **"Đồng bộ Firebase"** toggle in the top bar |

---

## 🏗️ Architecture & Project Structure

> [!NOTE]
> The Android app follows an **Activity-centric Android architecture** (XML layouts + `AppCompatActivity` controllers calling `FirebaseAuth`, `FirebaseFirestore`, and `FirestoreRecyclerAdapter` directly; no MVP/MVVM/Repository layer yet). The Web Companion uses zero-dependency static HTML/CSS/ESM JavaScript served by a Python stdlib local server (`web_server.py`).

### Verified Android Build & Dependency Versions

| Component | Version / Configuration | Source |
| :--- | :--- | :--- |
| **Gradle Wrapper** | `9.3.1` | `gradle/wrapper/gradle-wrapper.properties` |
| **Android Gradle Plugin (AGP)** | `9.1.0` | `gradle/libs.versions.toml` |
| **Kotlin** | `2.2.10` (`android.builtInKotlin=false`) | `gradle/libs.versions.toml`, `gradle.properties` |
| **Google Services Plugin** | `4.4.4` | `build.gradle.kts` |
| **Android SDK** | `compileSdk = 36`, `targetSdk = 36`, `minSdk = 24` | `app/build.gradle.kts` |
| **JVM Bytecode Target** | `JavaVersion.VERSION_11` / `jvmTarget = "11"` (Gradle 9 / AGP 9 requires **JDK 17+** to build) | `app/build.gradle.kts` |
| **Firebase BoM (Android)** | `34.9.0` active in `app/build.gradle.kts` (`34.10.0` declared unused in `gradle/libs.versions.toml`) | `app/build.gradle.kts`, `gradle/libs.versions.toml` |
| **Firebase Libraries (Android)** | `firebase-auth`, `firebase-firestore`, `firebase-ui-firestore:8.0.2` | `app/build.gradle.kts` |
| **AndroidX / Material** | `core-ktx 1.17.0`, `appcompat 1.7.1`, `material 1.13.0`, `activity 1.12.4`, `constraintlayout 2.2.1`, `recyclerview 1.4.0` | `gradle/libs.versions.toml` |
| **Web Companion Runtime** | Python 3 stdlib (`http.server`, `ThreadingTCPServer`) + Firebase Web SDK `11.10.0` ESM | `web_server.py`, `web/app.js` |

### Repository Layout

```text
NoteApp/
├── firestore.rules                            # Sample owner-only rules (chưa deploy / chưa kiểm thử)
├── web_server.py                              # Local stdlib static server (127.0.0.1:8772, path traversal protection)
├── scripts/
│   └── sync_firebase_web_config.py            # Generates gitignored web/firebase-config.local.js from app/google-services.json
├── web/
│   ├── index.html                             # Web Companion entry HTML
│   ├── styles.css                             # Light/Dark responsive styles & NoteKeeper card palettes
│   ├── app.js                                 # Firebase Auth/Firestore ESM sync + atomic writeBatch + Demo Mode
│   └── firebase-config.example.js             # Safe placeholder config template (committed)
├── tests/
│   └── test_web_companion.py                  # unittest suite for config sync, HTTP server, traversal protection & JS checks
├── build.gradle.kts                           # Root Gradle plugins (AGP, Kotlin, Google Services)
├── gradle/libs.versions.toml                  # Version catalog
└── app/
    ├── build.gradle.kts                       # Module build config (SDK 24..36, viewBinding enabled)
    └── src/
        ├── main/
        │   ├── AndroidManifest.xml            # Activity declarations & themes
        │   ├── java/com/example/noteapp/
        │   │   ├── MainActivity.kt            # Login screen & session check
        │   │   ├── SignUp.kt                  # Registration & email verification
        │   │   ├── ForgotPassword.kt          # Password reset flow
        │   │   ├── noteActivity.kt            # Main notes grid, search, share & move-to-trash
        │   │   ├── createnote.kt              # Create note screen
        │   │   ├── editnote.kt              # Edit note screen & unsaved-changes prompt
        │   │   ├── TrashActivity.kt           # Trash bin: restore or permanent delete
        │   │   ├── information_noteactivity.kt# Account info & password reset trigger
        │   │   └── firebasemodel.kt           # Firestore note data model
        │   └── res/                           # XML layouts, menus, drawables, values & values-night
        ├── test/java/com/example/noteapp/
        │   └── ExampleUnitTest.kt             # Default Android template unit test only
        └── androidTest/java/com/example/noteapp/
            └── ExampleInstrumentedTest.kt     # Default Android template instrumented test only
```

---

## 🚀 Getting Started

### 1. Clone the Repository & Configure Firebase

```bash
git clone https://github.com/ddloi/notekeeper-android.git
cd notekeeper-android
```

1. Create a project in [Firebase Console](https://console.firebase.google.com/).
2. Register an Android app with package name **`com.example.noteapp`** (or update `applicationId` and `namespace` in `app/build.gradle.kts`).
3. Download **`google-services.json`** and place it at `app/google-services.json`.
   - ⚠️ **Never commit `app/google-services.json`, `web/firebase-config.local.js`, `local.properties`, or `*.jks`/`*.keystore` files** (excluded in `.gitignore`).
4. In Firebase Console → **Authentication → Sign-in method**, enable **Email/Password**.
5. In Firebase Console → **Firestore Database**, create a database in **Production mode**.
6. Create the **Composite Index** required by Android `noteActivity.kt` on subcollection `mynotes`:
   - Collection ID: `mynotes` (Collection scope)
   - Fields: `priority` (**Descending**), `title` (**Ascending**)
   - *(Note: the Web Companion queries `orderBy('priority', 'desc')` and sorts secondary fields on the client so it works even before creating this composite index.)*
7. Apply Firestore Security Rules using the sample file [`firestore.rules`](firestore.rules):
   - Covers user-scoped paths `/notes/{userId}/mynotes/{noteId}` and `/notes/{userId}/trash/{noteId}`.
   - ⚠️ **Status:** [`firestore.rules`](firestore.rules) is a **sample file — chưa deploy / chưa kiểm thử trên emulator** (not yet deployed to Firebase and not yet tested on Firebase Local Emulator Suite). Review, test in Firebase Emulator/Rules Playground, and deploy via `firebase deploy --only firestore:rules` or Firebase Console before production use.

---

### 2. Run the Web Companion (Python 3 stdlib, No `pip install` Needed)

#### Option A: Start immediately without login (LocalStorage)

```bash
python web_server.py
```

- `web_server.py` binds to `http://127.0.0.1:8772/` (supports `--port <PORT>` and `--no-browser`) and serves files strictly inside `web/` with path-traversal protection.
- Opening `http://127.0.0.1:8772/` launches directly into the full notes workspace with **no login required** — notes and Trash state persist automatically in browser `LocalStorage`.

#### Option B: Enable optional Firebase Cloud sync (`app/google-services.json`)

```bash
python scripts/sync_firebase_web_config.py
python web_server.py
```

- `scripts/sync_firebase_web_config.py` reads `app/google-services.json` locally and writes `web/firebase-config.local.js` (gitignored, served with `Cache-Control: no-store`, and never printed to console).
- Whenever you want to sync notes in real time with the Android app, click **"Đồng bộ Firebase"** in the top bar to sign in or register.

#### Run Web Companion Tests

```bash
python -m unittest discover -s tests -v
```

---

### 3. Build & Run the Android App

- **Prerequisites:** Android Studio supporting AGP `9.1.0` & Gradle `9.3.1`, **JDK 17+**, Android SDK Platform `36`.
1. Open the repository in Android Studio and sync Gradle (`local.properties` will be generated automatically with `sdk.dir`).
2. Connect an Android device or start an emulator (API 24+), then run the `app` configuration (`Shift + F10`).

---

## ⚠️ Audited Limitations & Known Issues (Android App)

A static source audit of the Android codebase (no local JDK/Android SDK available in the audit environment, so Gradle build/lint/tests were not executed) identified the following known gaps in `app/`:

- **Security & Auth Guards:**
  - `MainActivity.kt` redirects immediately when `currentUser != null` without re-checking `isEmailVerified` on cold start; `SignUp.kt` does not call `signOut()` if `sendEmailVerification()` fails.
  - `noteActivity.kt`, `editnote.kt`, and `TrashActivity.kt` use unsafe `FirebaseAuth.getInstance().currentUser!!` assertions (crash risk if session is null), and `editnote.kt` does not guard against an empty `noteId`.
  - Password inputs in `activity_main.xml` and `activity_sign_up.xml` lack `android:inputType="textPassword"`.
  - `moveToTrash` (`noteActivity.kt`) and `restoreNote` (`TrashActivity.kt`) perform two separate Firestore writes instead of an atomic `WriteBatch`, risking duplicate or orphaned notes on partial failure (already fixed via `writeBatch` in the Web Companion).
  - `allowBackup="true"` in `AndroidManifest.xml` uses default template `backup_rules.xml` / `data_extraction_rules.xml`.
- **Correctness & UI:**
  - Client-side search in `noteActivity.kt` recreates `FirestoreRecyclerAdapter` on every keystroke and sets non-matching cards to `View.GONE` (`LayoutParams(0, 0)`), so `emptyState` does not appear when search returns zero matches.
  - `date` and `deletedDate` are persisted as `"dd/MM/yyyy HH:mm"` strings; `TrashActivity.kt` sorts by `deletedDate` lexicographically rather than chronologically.
  - `activity_note.xml` and `activity_trash.xml` hardcode fixed dp dimensions on `RecyclerView`; `values-night/themes.xml` uses `Theme.Material3.DayNight.NoActionBar`, hiding the `supportActionBar` (and search/trash/logout menu) in dark mode.
- **Dependencies, Deprecation & Testing:**
  - `app/build.gradle.kts` hardcodes `firebase-bom:34.9.0` while `gradle/libs.versions.toml` defines unused `firebaseBom = "34.10.0"`, uses deprecated `kotlinOptions { jvmTarget = "11" }`, and enables `viewBinding = true` while all Activities still use `findViewById`.
  - `createnote.kt` and `editnote.kt` override deprecated `onBackPressed()`.
  - Missing features in Android app: user-selectable sorting (priority vs. date), explicit offline cache configuration, and timed Trash auto-expiration.
  - **Android test coverage:** Only template tests exist (`ExampleUnitTest.kt`, `ExampleInstrumentedTest.kt`); no unit tests for Kotlin note/auth logic or instrumented UI tests exist yet (automated tests currently cover the Web Companion & config tooling in `tests/test_web_companion.py`).

---

## 👨‍💻 Author & Contact

- **Developer:** Đặng Đại Lợi
- **GitHub:** [@ddloi](https://github.com/ddloi)
- **Email:** [dangdailoi732006@gmail.com](mailto:dangdailoi732006@gmail.com)
- **LinkedIn:** [ddloi](https://www.linkedin.com/in/ddloi)
- **Institution:** HUFLIT (Ho Chi Minh City University of Foreign Languages & Information Technology)

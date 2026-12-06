# 📱 NoteKeeper — Native Android Notes Application

<p align="center">
  <img src="https://img.shields.io/badge/Platform-Android-3DDC84?style=for-the-badge&logo=android&logoColor=white" />
  <img src="https://img.shields.io/badge/Language-Kotlin_2.2.10-7F52FF?style=for-the-badge&logo=kotlin&logoColor=white" />
  <img src="https://img.shields.io/badge/Firebase_BoM-34.9.0-FFCA28?style=for-the-badge&logo=firebase&logoColor=black" />
  <img src="https://img.shields.io/badge/Min_SDK-24-brightgreen?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Target_SDK-36-blue?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Developer-ddloi-58A6FF?style=for-the-badge&logo=github&logoColor=white" />
</p>

<p align="center">
  A native Android note-taking application built with Kotlin, XML Views, Firebase Authentication, and Cloud Firestore, engineered by <strong>Đặng Đại Lợi (<a href="https://github.com/ddloi">@ddloi</a>)</strong>.
</p>

---

## 📸 Visual Concept Preview

<p align="center">
  <img src="docs/notekeeper_preview.jpg" alt="NoteKeeper Concept UI Preview" width="95%" />
  <br/>
  <em>Figure 1: Concept UI showcase mockup. Note: the current implementation uses Activity-based XML screens (light pastel note cards, ActionBar search, color picker, priority spinner, and soft-delete Trash bin) rather than bottom tabs, checklists, or Markdown formatting.</em>
</p>

---

## 🌟 Current Features

| Feature | Current Implementation |
| :--- | :--- |
| **Email/Password Auth** | Sign up with email verification (`SignUp.kt`), sign in (`MainActivity.kt`), and password reset (`ForgotPassword.kt`, `information_noteactivity.kt`) via `FirebaseAuth` |
| **Notes Grid & CRUD** | 2-column `StaggeredGridLayoutManager` feed (`noteActivity.kt`) with create (`createnote.kt`) and edit (`editnote.kt`) screens synced to Cloud Firestore |
| **Color & Priority** | 6 card background colors (`#FFFFFF`, `#FFD1DC`, `#FFD700`, `#B5EAD7`, `#AEC6CF`, `#E6CCFF`) and 3 priority levels (`0 = Thấp`, `1 = Trung bình`, `2 = Cao`) |
| **Client-Side Search** | ActionBar `SearchView` in `noteActivity.kt` filtering notes by `title` and `content` on the client |
| **Share Note** | Android `ACTION_SEND` plain-text share sheet from the card overflow menu (`noteActivity.kt`) |
| **Recycle Bin (Trash)** | Soft deletion from `notes/{uid}/mynotes` to `notes/{uid}/trash`, with manual restore or permanent delete in `TrashActivity.kt` |
| **Offline Cache** | Relies on Firestore Android SDK default local persistence (no custom `PersistentCacheSettings` configured yet) |

---

## 🏗️ Actual Architecture & Tech Stack

> [!NOTE]
> The current codebase follows an **Activity-centric Android architecture** (XML layouts + `AppCompatActivity` controllers calling `FirebaseAuth`, `FirebaseFirestore`, and `FirestoreRecyclerAdapter` directly). There is **no MVP Presenter, MVVM ViewModel, or Repository layer** implemented yet.

### Verified Build & Dependency Versions

| Component | Version / Configuration | Source |
| :--- | :--- | :--- |
| **Gradle Wrapper** | `9.3.1` | `gradle/wrapper/gradle-wrapper.properties` |
| **Android Gradle Plugin (AGP)** | `9.1.0` | `gradle/libs.versions.toml` |
| **Kotlin** | `2.2.10` (`android.builtInKotlin=false`) | `gradle/libs.versions.toml`, `gradle.properties` |
| **Google Services Plugin** | `4.4.4` | `build.gradle.kts` |
| **Android SDK** | `compileSdk = 36`, `targetSdk = 36`, `minSdk = 24` | `app/build.gradle.kts` |
| **JVM Bytecode Target** | `JavaVersion.VERSION_11` / `jvmTarget = "11"` (Gradle 9 / AGP 9 requires **JDK 17+** to build) | `app/build.gradle.kts` |
| **Firebase BoM** | `34.9.0` active in `app/build.gradle.kts` (`34.10.0` declared unused in `gradle/libs.versions.toml`) | `app/build.gradle.kts`, `gradle/libs.versions.toml` |
| **Firebase Libraries** | `firebase-auth`, `firebase-firestore`, `firebase-ui-firestore:8.0.2` | `app/build.gradle.kts` |
| **AndroidX / Material** | `core-ktx 1.17.0`, `appcompat 1.7.1`, `material 1.13.0`, `activity 1.12.4`, `constraintlayout 2.2.1`, `recyclerview 1.4.0` | `gradle/libs.versions.toml` |

### Project Structure

```text
NoteApp/
├── firestore.rules                            # Sample owner-only rules (chưa deploy / chưa kiểm thử)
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
        │   │   ├── editnote.kt                # Edit note screen & unsaved-changes prompt
        │   │   ├── TrashActivity.kt           # Trash bin: restore or permanent delete
        │   │   ├── information_noteactivity.kt# Account info & password reset trigger
        │   │   └── firebasemodel.kt           # Firestore note data model
        │   └── res/
        │       ├── layout/                    # 9 XML layouts (activities + note card item)
        │       ├── menu/                      # ActionBar menu & note item popup menu
        │       ├── drawable/                  # Icons, button & badge drawables
        │       ├── values/ & values-night/    # Colors, strings, styles, Material 3 themes
        │       └── xml/                       # Backup & data extraction rules
        ├── test/java/com/example/noteapp/
        │   └── ExampleUnitTest.kt             # Default template unit test only
        └── androidTest/java/com/example/noteapp/
            └── ExampleInstrumentedTest.kt     # Default template instrumented test only
```

---

## 🚀 Getting Started (Own Firebase Setup)

### Prerequisites
- **Android Studio** (supporting AGP `9.1.0` & Gradle `9.3.1`)
- **JDK 17+** (required by Gradle 9.x / AGP 9.x)
- Android SDK Platform `36`
- A personal **Google Firebase** project

### 1. Clone the Repository
```bash
git clone https://github.com/ddloi/notekeeper-android.git
cd notekeeper-android
```

### 2. Configure Your Own Firebase Project
1. Create a project in [Firebase Console](https://console.firebase.google.com/).
2. Register an Android app with package name **`com.example.noteapp`** (or update `applicationId` and `namespace` in `app/build.gradle.kts` if using your own package).
3. Download **`google-services.json`** and place it at `app/google-services.json`.
   - ⚠️ **Never commit `app/google-services.json`, `local.properties`, or `*.jks`/`*.keystore` files** (already excluded in `.gitignore`).
4. In Firebase Console → **Authentication → Sign-in method**, enable **Email/Password**.
5. In Firebase Console → **Firestore Database**, create a database in **Production mode**.
6. Create the **Composite Index** required by `noteActivity.kt` on collection group/subcollection `mynotes`:
   - Collection ID: `mynotes` (Collection scope)
   - Fields: `priority` (**Descending**), `title` (**Ascending**)
7. Apply Firestore Security Rules using the sample file [`firestore.rules`](firestore.rules):
   - Covers user-scoped paths:
     - `/notes/{userId}/mynotes/{noteId}`
     - `/notes/{userId}/trash/{noteId}`
   - ⚠️ **Status:** [`firestore.rules`](firestore.rules) is a **sample file — chưa deploy / chưa kiểm thử trên emulator** (not yet deployed to Firebase and not yet tested on Firebase Local Emulator Suite). Review, test in Firebase Emulator/Rules Playground, and deploy via `firebase deploy --only firestore:rules` or Firebase Console before production use.

### 3. Build & Run
1. Open the project in Android Studio and sync Gradle (`local.properties` will be generated automatically with `sdk.dir`).
2. Connect a physical Android device or start an emulator (API 24+), then run the `app` configuration (`Shift + F10`).

---

## ⚠️ Audited Limitations & Known Issues

A static source audit (no local JDK/Android SDK available in the audit environment, so Gradle build/lint/tests were not executed) identified the following known gaps:

- **Security & Auth Guards:**
  - `MainActivity.kt` redirects immediately when `currentUser != null` without re-checking `isEmailVerified` on cold start; `SignUp.kt` does not call `signOut()` if `sendEmailVerification()` fails.
  - `noteActivity.kt`, `editnote.kt`, and `TrashActivity.kt` use unsafe `FirebaseAuth.getInstance().currentUser!!` assertions (crash risk if session is null), and `editnote.kt` does not guard against an empty `noteId`.
  - Password inputs in `activity_main.xml` and `activity_sign_up.xml` lack `android:inputType="textPassword"`.
  - `moveToTrash` (`noteActivity.kt`) and `restoreNote` (`TrashActivity.kt`) perform two separate Firestore writes instead of an atomic `WriteBatch`, risking duplicate or orphaned notes on partial failure.
  - `allowBackup="true"` in `AndroidManifest.xml` uses default template `backup_rules.xml` / `data_extraction_rules.xml`.
- **Correctness & UI:**
  - Client-side search in `noteActivity.kt` recreates `FirestoreRecyclerAdapter` on every keystroke and sets non-matching cards to `View.GONE` (`LayoutParams(0, 0)`), so `emptyState` does not appear when search returns zero matches.
  - `date` and `deletedDate` are persisted as `"dd/MM/yyyy HH:mm"` strings; `TrashActivity.kt` sorts by `deletedDate` lexicographically rather than chronologically.
  - `activity_note.xml` and `activity_trash.xml` hardcode fixed dp dimensions on `RecyclerView`; `values-night/themes.xml` uses `Theme.Material3.DayNight.NoActionBar`, hiding the `supportActionBar` (and search/trash/logout menu) in dark mode.
- **Dependencies, Deprecation & Testing:**
  - `app/build.gradle.kts` hardcodes `firebase-bom:34.9.0` while `gradle/libs.versions.toml` defines unused `firebaseBom = "34.10.0"`, uses deprecated `kotlinOptions { jvmTarget = "11" }`, and enables `viewBinding = true` while all Activities still use `findViewById`.
  - `createnote.kt` and `editnote.kt` override deprecated `onBackPressed()`.
  - Missing features from roadmap: user-selectable sorting (priority vs. date), explicit offline cache configuration, and timed Trash auto-expiration.
  - **Test coverage:** Only template tests exist (`ExampleUnitTest.kt`, `ExampleInstrumentedTest.kt`); no unit tests for note/auth logic or instrumented UI tests exist yet.

---

## 👨‍💻 Author & Contact

- **Developer:** Đặng Đại Lợi
- **GitHub:** [@ddloi](https://github.com/ddloi)
- **Email:** [dangdailoi732006@gmail.com](mailto:dangdailoi732006@gmail.com)
- **LinkedIn:** [ddloi](https://www.linkedin.com/in/ddloi)
- **Institution:** HUFLIT (Ho Chi Minh City University of Foreign Languages & Information Technology)

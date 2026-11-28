#!/usr/bin/env node
/**
 * DSC VIT Bhopal — Legacy dataEngine / Appwrite → Firestore migration guard tests.
 *
 * Static checks (no network) that protect the migration from regressing:
 * 1. No source file depends on the removed Appwrite client.
 * 2. Admin/public modules use the Firestore data layer (dataEngine only as offline fallback).
 * 3. Firestore rules for the new finance ledger and settings collections.
 * 4. Admin modals render through a portal (Event Management typing bug).
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.resolve(root, rel), "utf-8");

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(path.resolve(root, dir), { withFileTypes: true })) {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(rel));
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(rel);
  }
  return out;
}

describe("1. Appwrite removal", () => {
  test("No source file imports the Appwrite SDK or the removed src/lib/appwrite client", () => {
    assert.equal(fs.existsSync(path.resolve(root, "src/lib/appwrite.ts")), false);
    const offenders = walk("src").filter((f) => /from ["'](appwrite|@\/lib\/appwrite|\.\/appwrite)["']/.test(read(f)));
    assert.deepEqual(offenders, []);
  });
});

describe("2. Firestore data layer usage", () => {
  const firestoreBacked = {
    "src/components/finance/FinanceSectionView.tsx": "@/lib/firebase/finance",
    "src/components/admin/DatabaseBackupView.tsx": "@/lib/firebase/backup",
    "src/components/admin/AdminDashboardOverview.tsx": "@/lib/firebase/finance",
    "src/components/faculty/FacultyOversightView.tsx": "@/lib/firebase/registrations",
    "src/components/site/TopAnnouncementBanner.tsx": "@/lib/firebase/settings",
    "src/components/sections/JoinSection.tsx": "@/lib/firebase/recruitment",
    "src/components/hiring/HiringPortal.tsx": "@/lib/firebase/recruitment",
    "src/components/hiring/HiringAdminView.tsx": "@/lib/firebase/settings",
    "src/components/admin/RegistrationsAdminView.tsx": "@/lib/firebase/registrations",
    "src/components/registration/RegistrationPortal.tsx": "@/lib/payments/razorpay",
  };

  for (const [file, mod] of Object.entries(firestoreBacked)) {
    test(`${path.basename(file)} uses ${mod}`, () => {
      assert(read(file).includes(`from "${mod}"`), `${file} must import ${mod}`);
    });
  }

  test("Views no longer write settings/finance/backups through dataEngine directly", () => {
    const forbidden = /dataEngine\.(updateSystemSettings|getSystemSettings|addFinanceTransaction|deleteFinanceTransaction|restoreDatabaseBackup|exportFullDatabaseBackup|createRegistration)\(/;
    const offenders = walk("src/components").filter((f) => forbidden.test(read(f)));
    assert.deepEqual(offenders, []);
  });

  test("Announcement banner reads Firestore settings, not stale localStorage keys", () => {
    const banner = read("src/components/site/TopAnnouncementBanner.tsx");
    assert(!banner.includes("localStorage"));
    assert(banner.includes("getSystemSettings"));
  });
});

describe("3. Firestore rules", () => {
  const rules = read("firestore.rules");
  const block = (name, next) => rules.split(`match /${name}/`)[1].split(next)[0];

  test("finance_transactions: read by Super Admin & Faculty, create/delete Super Admin, no updates", () => {
    const fin = block("finance_transactions", "match /system_settings/");
    assert(fin.includes("allow read: if isSuperAdmin() || isFaculty();"));
    assert(fin.includes("allow create: if isSuperAdmin()"));
    assert(fin.includes("request.resource.data.amount > 0"));
    assert(fin.includes("allow update: if false;"));
    assert(fin.includes("allow delete: if isSuperAdmin();"));
  });

  test("system_settings: public read, Super Admin write", () => {
    const st = rules.split("match /system_settings/")[1];
    assert(st.includes("allow read: if true;"));
    assert(st.includes("allow write: if isSuperAdmin();"));
  });

  test("Team leads may set registrationFee on their drafts", () => {
    assert(block("events", "match /registrations/").includes("'registrationFee'"));
  });
});

describe("4. Admin modal rendering (Event Management input bug)", () => {
  for (const file of [
    "src/components/events/EventsAdminView.tsx",
    "src/components/admin/RegistrationsAdminView.tsx",
    "src/components/finance/FinanceSectionView.tsx",
    "src/components/hiring/HiringAdminView.tsx",
  ]) {
    test(`${path.basename(file)} renders overlays via ModalPortal with Lenis scroll prevention`, () => {
      const src = read(file);
      assert(src.includes("<ModalPortal>"), "overlay must escape the transformed .animate-fadeIn tab wrapper");
      assert(src.includes("data-lenis-prevent"), "overlay must opt out of Lenis wheel hijacking");
      assert(!/<div className="fixed inset-0 z-50/.test(src), "no in-place fixed overlays left");
    });
  }

  test("Event form keeps numeric inputs as strings so they can be cleared and retyped", () => {
    const src = read("src/components/events/EventsAdminView.tsx");
    assert(src.includes('useState<string>("100")'));
    assert(!src.includes("setFormMaxCapacity(Number(e.target.value))"));
  });
});

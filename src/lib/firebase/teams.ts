/**
 * DSC VIT Bhopal — Club Teams & Domains Firestore Service
 *
 * Single source of truth for all club teams/domains across:
 * - Public Members Roster (/members)
 * - Public Recruitment Portal (/hiring)
 * - Centralized Event Management (domainScope)
 * - Admin RBAC (team_lead scoping)
 */

import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { getFirebaseFirestore, FIRESTORE_COLLECTIONS } from "./firestore";
import { isFirebaseConfigured } from "./config";
import { logActivity, type ActivityActor } from "./activity";
import type { ClubTeam, DomainQuestion } from "@/types/models";

const LOCAL_TEAMS_KEY = "dsc_club_teams_v1";

function slugifyTeam(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out = {} as Record<string, unknown>;
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as T;
}

export const DEFAULT_CLUB_TEAMS: Omit<ClubTeam, "createdAt" | "updatedAt">[] = [
  {
    id: "panel",
    slug: "panel",
    name: "Panel",
    shortCode: "PNL",
    description: "Executive Board, Faculty Coordination & Club Leadership.",
    skills: ["Leadership", "Strategy", "Governance", "Operations"],
    isRecruitable: false,
    isActive: true,
    displayOrder: 1,
    questions: [],
  },
  {
    id: "software-dev-team",
    slug: "software-dev-team",
    name: "Software Dev Team",
    shortCode: "SDE",
    description: "Full-stack web platforms, club infrastructure, APIs, and developer tools.",
    skills: ["React", "TypeScript", "Node.js", "Firebase", "REST APIs"],
    isRecruitable: true,
    isActive: true,
    displayOrder: 2,
    questions: [
      {
        id: "sde_q1",
        label: "Link to your best web/software project or GitHub repository",
        type: "url",
        placeholder: "https://github.com/...",
        required: true,
      },
      {
        id: "sde_q2",
        label: "Which frontend/backend stack are you most comfortable building with?",
        type: "textarea",
        placeholder: "React, TypeScript, Next.js, Node.js, PostgreSQL...",
        required: true,
      },
    ],
  },
  {
    id: "technical-team",
    slug: "technical-team",
    name: "Technical Team",
    shortCode: "TECH",
    description: "Machine learning, data science pipelines, workshops, and technical bootcamps.",
    skills: ["Python", "PyTorch", "Scikit-Learn", "Data Analysis", "LLMs"],
    isRecruitable: true,
    isActive: true,
    displayOrder: 3,
    questions: [
      {
        id: "tech_q1",
        label: "Share a Kaggle notebook, ML project, or technical blog you've worked on",
        type: "url",
        placeholder: "https://github.com/... or https://kaggle.com/...",
        required: true,
      },
      {
        id: "tech_q2",
        label: "What data science or AI topic would you love to teach in a club workshop?",
        type: "textarea",
        placeholder: "Transformers, Computer Vision, RAG pipelines...",
        required: true,
      },
    ],
  },
  {
    id: "event-management-team",
    slug: "event-management-team",
    name: "Event Management Team",
    shortCode: "EVT",
    description: "Campus hackathons, logistics, scheduling, speaker coordination, and operations.",
    skills: ["Event Ops", "Logistics", "Scheduling", "Hospitality", "Crisis Handling"],
    isRecruitable: true,
    isActive: true,
    displayOrder: 4,
    questions: [
      {
        id: "evt_q1",
        label: "Describe an event or hackathon you have organized or volunteered for",
        type: "textarea",
        placeholder: "Role, scale of attendees, and how you handled logistics...",
        required: true,
      },
    ],
  },
  {
    id: "design-team",
    slug: "design-team",
    name: "Design Team",
    shortCode: "DSN",
    description: "UI/UX design systems, event posters, branding, and visual identity.",
    skills: ["Figma", "Illustrator", "Photoshop", "UI/UX", "Motion Graphics"],
    isRecruitable: true,
    isActive: true,
    displayOrder: 5,
    questions: [
      {
        id: "dsn_q1",
        label: "Share your Behance, Dribbble, Figma, or Drive portfolio link",
        type: "url",
        placeholder: "https://behance.net/... or https://drive.google.com/...",
        required: true,
      },
      {
        id: "dsn_q2",
        label: "Which design tools do you use regularly?",
        type: "text",
        placeholder: "Figma, Photoshop, After Effects...",
        required: true,
      },
    ],
  },
  {
    id: "content-team",
    slug: "content-team",
    name: "Content Team",
    shortCode: "CNT",
    description: "Technical writing, editorial newsletters, documentation, and event copy.",
    skills: ["Technical Writing", "Editorial", "Copywriting", "Storytelling"],
    isRecruitable: true,
    isActive: true,
    displayOrder: 6,
    questions: [
      {
        id: "cnt_q1",
        label: "Link to an article, Medium post, or writing sample",
        type: "url",
        placeholder: "https://medium.com/...",
        required: false,
      },
      {
        id: "cnt_q2",
        label: "Write a 2-3 line promotional hook for a 36-hour AI Hackathon at VIT Bhopal",
        type: "textarea",
        placeholder: "Your hook...",
        required: true,
      },
    ],
  },
  {
    id: "pr-outreach-team",
    slug: "pr-outreach-team",
    name: "PR & Outreach Team",
    shortCode: "PR",
    description: "Sponsorships, industry partnerships, speaker outreach, and external relations.",
    skills: ["Sponsorships", "Cold Outreach", "Partnerships", "Public Speaking"],
    isRecruitable: true,
    isActive: true,
    displayOrder: 7,
    questions: [
      {
        id: "pr_q1",
        label: "How would you pitch a tech company to sponsor our flagship hackathon?",
        type: "textarea",
        placeholder: "Outline your outreach strategy and value proposition...",
        required: true,
      },
    ],
  },
  {
    id: "hr-team",
    slug: "hr-team",
    name: "HR Team",
    shortCode: "HR",
    description: "Member onboarding, internal coordination, attendance, and club culture.",
    skills: ["People Ops", "Onboarding", "Communication", "Conflict Resolution"],
    isRecruitable: true,
    isActive: true,
    displayOrder: 8,
    questions: [
      {
        id: "hr_q1",
        label: "How do you keep a large student team engaged and accountable?",
        type: "textarea",
        placeholder: "Share your approach...",
        required: true,
      },
    ],
  },
  {
    id: "social-media-team",
    slug: "social-media-team",
    name: "Social Media Team",
    shortCode: "SMM",
    description: "Instagram, LinkedIn, X/Twitter growth, reels, campaigns, and community buzz.",
    skills: ["Reels & Video", "Instagram/LinkedIn", "Campaigns", "Analytics"],
    isRecruitable: true,
    isActive: true,
    displayOrder: 9,
    questions: [
      {
        id: "smm_q1",
        label: "Share any page, reel, or campaign you have managed or created",
        type: "url",
        placeholder: "https://instagram.com/...",
        required: false,
      },
      {
        id: "smm_q2",
        label: "Pitch a 15-second reel idea to announce DSC VITB's next bootcamp",
        type: "textarea",
        placeholder: "Hook, visuals, audio, CTA...",
        required: true,
      },
    ],
  },
  {
    id: "photography-team",
    slug: "photography-team",
    name: "Photography Team",
    shortCode: "PHT",
    description: "Event photography, videography, aftermovies, and campus media archive.",
    skills: ["Photography", "Videography", "Lightroom", "Premiere Pro"],
    isRecruitable: true,
    isActive: true,
    displayOrder: 10,
    questions: [
      {
        id: "pht_q1",
        label: "Share a Google Drive / Instagram link to your photography or video work",
        type: "url",
        placeholder: "https://drive.google.com/...",
        required: true,
      },
    ],
  },
];

function getLocalTeams(): ClubTeam[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LOCAL_TEAMS_KEY);
    if (raw) return JSON.parse(raw) as ClubTeam[];
  } catch {
    // ignore
  }
  const now = new Date().toISOString();
  const seeded = DEFAULT_CLUB_TEAMS.map((t) => ({ ...t, createdAt: now, updatedAt: now }));
  try {
    localStorage.setItem(LOCAL_TEAMS_KEY, JSON.stringify(seeded));
  } catch {
    // ignore
  }
  return seeded;
}

function saveLocalTeams(teams: ClubTeam[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(LOCAL_TEAMS_KEY, JSON.stringify(teams));
}

/**
 * Fetches all teams ordered by displayOrder.
 * Returns DEFAULT_CLUB_TEAMS as fallback if Firestore collection is empty or offline.
 */
export async function getClubTeams(options?: {
  activeOnly?: boolean;
  recruitableOnly?: boolean;
}): Promise<ClubTeam[]> {
  let teams: ClubTeam[] = [];

  if (!isFirebaseConfigured()) {
    teams = getLocalTeams();
  } else {
    const db = getFirebaseFirestore();
    if (!db) {
      teams = getLocalTeams();
    } else {
      const q = query(
        collection(db, FIRESTORE_COLLECTIONS.TEAMS),
        orderBy("displayOrder", "asc")
      );
      const snap = await getDocs(q);
      if (snap.empty) {
        const now = new Date().toISOString();
        teams = DEFAULT_CLUB_TEAMS.map((t) => ({ ...t, createdAt: now, updatedAt: now }));
      } else {
        teams = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ClubTeam);
      }
    }
  }

  return teams
    .filter((t) => (options?.activeOnly ? t.isActive !== false : true))
    .filter((t) => (options?.recruitableOnly ? t.isRecruitable !== false : true))
    .sort((a, b) => (a.displayOrder ?? 100) - (b.displayOrder ?? 100));
}

export async function isTeamsCollectionSeeded(): Promise<boolean> {
  if (!isFirebaseConfigured()) return true;
  const db = getFirebaseFirestore();
  if (!db) return false;
  const snap = await getDocs(collection(db, FIRESTORE_COLLECTIONS.TEAMS));
  return !snap.empty;
}

export async function seedDefaultClubTeams(actor?: ActivityActor): Promise<number> {
  const now = new Date().toISOString();
  if (!isFirebaseConfigured()) {
    const seeded = DEFAULT_CLUB_TEAMS.map((t) => ({ ...t, createdAt: now, updatedAt: now }));
    saveLocalTeams(seeded);
    return seeded.length;
  }

  const db = getFirebaseFirestore();
  if (!db) throw new Error("Firestore not initialized.");

  const batch = writeBatch(db);
  for (const t of DEFAULT_CLUB_TEAMS) {
    const ref = doc(db, FIRESTORE_COLLECTIONS.TEAMS, t.id);
    batch.set(ref, { ...t, createdAt: now, updatedAt: now }, { merge: true });
  }
  await batch.commit();

  if (actor) {
    await logActivity(
      actor,
      "SEED_TEAMS",
      "Teams",
      `Seeded ${DEFAULT_CLUB_TEAMS.length} default club teams into Firestore.`
    );
  }
  return DEFAULT_CLUB_TEAMS.length;
}

export interface UpsertTeamInput {
  id?: string;
  name: string;
  shortCode?: string;
  description: string;
  skills: string[];
  isRecruitable: boolean;
  isActive: boolean;
  displayOrder: number;
  questions: DomainQuestion[];
}

export async function saveClubTeam(
  input: UpsertTeamInput,
  actor: ActivityActor
): Promise<ClubTeam> {
  const now = new Date().toISOString();
  const slug = slugifyTeam(input.name);
  const id = input.id || slug || `team_${Date.now()}`;

  const record: ClubTeam = stripUndefined({
    id,
    slug,
    name: input.name.trim(),
    shortCode: input.shortCode?.trim() || undefined,
    description: input.description.trim(),
    skills: input.skills.filter(Boolean),
    isRecruitable: input.isRecruitable,
    isActive: input.isActive,
    displayOrder: Number(input.displayOrder) || 10,
    questions: input.questions || [],
    createdAt: now,
    updatedAt: now,
  });

  if (!isFirebaseConfigured()) {
    const existing = getLocalTeams();
    const idx = existing.findIndex((t) => t.id === id);
    const existingItem = existing[idx];
    if (idx >= 0 && existingItem) {
      existing[idx] = { ...existingItem, ...record, createdAt: existingItem.createdAt };
    } else {
      existing.push(record);
    }
    saveLocalTeams(existing);
    return record;
  }

  const db = getFirebaseFirestore();
  if (!db) throw new Error("Firestore not initialized.");

  await setDoc(doc(db, FIRESTORE_COLLECTIONS.TEAMS, id), record, { merge: true });
  await logActivity(
    actor,
    input.id ? "UPDATE_TEAM" : "CREATE_TEAM",
    "Teams",
    `${input.id ? "Updated" : "Created"} team "${record.name}".`,
    id
  );
  return record;
}

export async function toggleClubTeamField(
  teamId: string,
  patch: Partial<Pick<ClubTeam, "isActive" | "isRecruitable">>,
  actor: ActivityActor
): Promise<void> {
  const updatedAt = new Date().toISOString();
  if (!isFirebaseConfigured()) {
    const list = getLocalTeams().map((t) =>
      t.id === teamId ? { ...t, ...patch, updatedAt } : t
    );
    saveLocalTeams(list);
    return;
  }
  const db = getFirebaseFirestore();
  if (!db) throw new Error("Firestore not initialized.");
  await updateDoc(doc(db, FIRESTORE_COLLECTIONS.TEAMS, teamId), { ...patch, updatedAt });
  await logActivity(
    actor,
    "UPDATE_TEAM",
    "Teams",
    `Updated team ${teamId}: ${JSON.stringify(patch)}`,
    teamId
  );
}

export async function deleteClubTeam(teamId: string, actor: ActivityActor): Promise<void> {
  if (!isFirebaseConfigured()) {
    saveLocalTeams(getLocalTeams().filter((t) => t.id !== teamId));
    return;
  }
  const db = getFirebaseFirestore();
  if (!db) throw new Error("Firestore not initialized.");
  await deleteDoc(doc(db, FIRESTORE_COLLECTIONS.TEAMS, teamId));
  await logActivity(actor, "DELETE_TEAM", "Teams", `Deleted team ${teamId}`, teamId);
}

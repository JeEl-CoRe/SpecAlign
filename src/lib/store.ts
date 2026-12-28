import { promises as fs } from "fs";
import path from "path";
import {
  CreateProjectInputSchema,
  PatchProjectInputSchema,
  ProjectSchema,
  type CreateProjectInput,
  type PatchProjectInput,
  type Project,
} from "@/lib/schema";
import { SAMPLE_CLIENT_REQUESTS } from "@/lib/samples";
import { generateId } from "@/lib/utils";

interface StoreFileShape {
  version: 1;
  projects: Project[];
}

const PRIMARY_DIR = path.join(process.cwd(), ".data");
const PRIMARY_FILE = path.join(PRIMARY_DIR, "store.json");
const FALLBACK_FILE = "/tmp/briefready-store.json";

let memoryProjects: Project[] | null = null;
let activeStoreFile: string | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function buildSeedProjects(): Project[] {
  const sample = SAMPLE_CLIENT_REQUESTS[2]; // Artisan Bakery & Catering
  const now = new Date(Date.now() - 1000 * 60 * 18).toISOString();

  return [
    {
      id: "proj_demo_bakery",
      freelancerId: sample.recommendedFreelancerId,
      clientName: sample.clientName,
      projectName: "Flour & Ember Bakery Website",
      createdAt: now,
      updatedAt: now,
      status: "submitted",
      rawRequest: sample.rawRequest,
      referenceImages: [],
      briefAnalysis: null,
      clarificationQuestions: [],
      checklist: [],
      revisionLog: [
        {
          id: "evt_seed_1",
          timestamp: now,
          actor: "client",
          summary:
            "Submitted initial project request for Flour & Ember Bakery Website.",
        },
      ],
      prototypeCanvas: null,
    },
  ];
}

function inferProjectName(rawRequest: string, explicitName?: string): string {
  if (explicitName && explicitName.trim().length > 0) {
    return explicitName.trim().slice(0, 120);
  }
  const firstSentence = rawRequest
    .replace(/\s+/g, " ")
    .split(/[.!?\n]/)[0]
    ?.trim();
  if (!firstSentence) return "Untitled Client Project";
  const cleaned = firstSentence
    .replace(/^(hi|hello|hey)\s+[^,!.:]+[,!.:]?\s*/i, "")
    .trim();
  const title = cleaned || firstSentence;
  return title.length > 64 ? `${title.slice(0, 61).trim()}...` : title;
}

async function resolveStoreFile(): Promise<string | null> {
  if (activeStoreFile) return activeStoreFile;

  try {
    await fs.mkdir(PRIMARY_DIR, { recursive: true });
    const probeFile = path.join(PRIMARY_DIR, ".write-test");
    await fs.writeFile(probeFile, "ok", "utf8");
    await fs.unlink(probeFile);
    activeStoreFile = PRIMARY_FILE;
    return activeStoreFile;
  } catch {
    try {
      await fs.writeFile("/tmp/.briefready-write-test", "ok", "utf8");
      await fs.unlink("/tmp/.briefready-write-test");
      activeStoreFile = FALLBACK_FILE;
      return activeStoreFile;
    } catch {
      return null;
    }
  }
}

async function persistProjects(projects: Project[]): Promise<void> {
  const file = await resolveStoreFile();
  if (!file) return;

  const payload: StoreFileShape = { version: 1, projects };
  const tmpFile = `${file}.${Date.now()}.tmp`;

  writeQueue = writeQueue
    .then(async () => {
      await fs.writeFile(tmpFile, JSON.stringify(payload, null, 2), "utf8");
      await fs.rename(tmpFile, file);
    })
    .catch(async () => {
      // Best-effort cleanup if rename fails
      try {
        await fs.unlink(tmpFile);
      } catch {
        // Ignore cleanup errors
      }
    });

  await writeQueue;
}

async function loadProjects(): Promise<Project[]> {
  if (memoryProjects) {
    return memoryProjects;
  }

  const file = await resolveStoreFile();
  if (file) {
    try {
      const raw = await fs.readFile(file, "utf8");
      const parsed = JSON.parse(raw) as Partial<StoreFileShape>;
      if (Array.isArray(parsed.projects)) {
        const valid = parsed.projects
          .map((item) => ProjectSchema.safeParse(item))
          .filter((res): res is { success: true; data: Project } => res.success)
          .map((res) => res.data);
        memoryProjects = valid;
        return memoryProjects;
      }
    } catch {
      // File missing or corrupt — initialize with seed projects below
    }
  }

  memoryProjects = buildSeedProjects();
  await persistProjects(memoryProjects);
  return memoryProjects;
}

export async function listProjects(freelancerId?: string): Promise<Project[]> {
  const projects = await loadProjects();
  const filtered = freelancerId
    ? projects.filter((p) => p.freelancerId === freelancerId)
    : projects;
  return [...filtered].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export async function getProjectById(id: string): Promise<Project | null> {
  const projects = await loadProjects();
  return projects.find((p) => p.id === id) ?? null;
}

export async function createProject(rawInput: CreateProjectInput): Promise<Project> {
  const input = CreateProjectInputSchema.parse(rawInput);
  const projects = await loadProjects();
  const now = new Date().toISOString();
  const projectName = inferProjectName(input.rawRequest, input.projectName);

  const project: Project = ProjectSchema.parse({
    id: generateId("proj"),
    freelancerId: input.freelancerId,
    clientName: input.clientName,
    projectName,
    createdAt: now,
    updatedAt: now,
    status: "submitted",
    rawRequest: input.rawRequest,
    referenceImages: input.referenceImages.map((img) => ({
      id: img.id ?? generateId("img"),
      name: img.name,
      mimeType: img.mimeType,
      dataUrl: img.dataUrl,
      width: img.width,
      height: img.height,
      sizeBytes: img.sizeBytes,
      aiObservations: [],
    })),
    briefAnalysis: null,
    clarificationQuestions: [],
    checklist: [],
    revisionLog: [
      {
        id: generateId("evt"),
        timestamp: now,
        actor: "client",
        summary: `Submitted project request "${projectName}"${
          input.referenceImages.length > 0
            ? ` with ${input.referenceImages.length} reference image${
                input.referenceImages.length === 1 ? "" : "s"
              }`
            : ""
        }.`,
      },
    ],
    prototypeCanvas: null,
  });

  memoryProjects = [project, ...projects];
  await persistProjects(memoryProjects);
  return project;
}

export async function updateProject(
  id: string,
  rawPatch: PatchProjectInput
): Promise<Project | null> {
  const patch = PatchProjectInputSchema.parse(rawPatch);
  const projects = await loadProjects();
  const idx = projects.findIndex((p) => p.id === id);
  if (idx === -1) return null;

  const existing = projects[idx];
  const now = new Date().toISOString();

  const nextLog = patch.logEvent
    ? [
        ...existing.revisionLog,
        {
          id: generateId("evt"),
          timestamp: now,
          actor: patch.logEvent.actor,
          summary: patch.logEvent.summary,
        },
      ]
    : existing.revisionLog;

  const updated: Project = ProjectSchema.parse({
    ...existing,
    ...(patch.status !== undefined ? { status: patch.status } : {}),
    ...(patch.projectName !== undefined ? { projectName: patch.projectName } : {}),
    ...(patch.rawRequest !== undefined ? { rawRequest: patch.rawRequest } : {}),
    ...(patch.referenceImages !== undefined
      ? { referenceImages: patch.referenceImages }
      : {}),
    ...(patch.briefAnalysis !== undefined
      ? { briefAnalysis: patch.briefAnalysis }
      : {}),
    ...(patch.clarificationQuestions !== undefined
      ? { clarificationQuestions: patch.clarificationQuestions }
      : {}),
    ...(patch.checklist !== undefined ? { checklist: patch.checklist } : {}),
    ...(patch.prototypeCanvas !== undefined
      ? { prototypeCanvas: patch.prototypeCanvas }
      : {}),
    revisionLog: nextLog,
    updatedAt: now,
  });

  const nextProjects = [...projects];
  nextProjects[idx] = updated;
  memoryProjects = nextProjects;
  await persistProjects(memoryProjects);
  return updated;
}

export async function deleteProject(id: string): Promise<boolean> {
  const projects = await loadProjects();
  const nextProjects = projects.filter((p) => p.id !== id);
  if (nextProjects.length === projects.length) return false;
  memoryProjects = nextProjects;
  await persistProjects(memoryProjects);
  return true;
}

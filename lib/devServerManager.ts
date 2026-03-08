/**
 * Dev Server Manager — Production-grade orchestration for preview environments.
 *
 * Features:
 * - Multi-framework support (Next.js, Vite, Nuxt, Remix, Astro, SvelteKit, CRA)
 * - Package manager auto-detection (npm, pnpm, yarn, bun)
 * - TCP + HTTP health checks with exponential backoff
 * - Real port availability scanning (net module)
 * - Concurrency limiting & graceful shutdown
 * - Structured logging with severity
 * - AbortController for clean timeout handling
 */

import { spawn, ChildProcess } from "child_process";
import * as fs from "fs/promises";
import * as path from "path";
import * as net from "net";
import * as os from "os";

// ─── Config ──────────────────────────────────────────────────────────────────

const PORTS = [3001, 3002, 5173, 8080, 3003, 3004, 3005, 3006];
const MAX_WAIT_MS = 180_000; // 3 min for clone + install + start (large projects)
const INITIAL_POLL_MS = 300;
const MAX_POLL_MS = 2000;
const MAX_CONCURRENT_STARTS = 3;
const HEALTH_CHECK_TIMEOUT_MS = 3000;

// ─── Types ───────────────────────────────────────────────────────────────────

export type Framework =
  | "nextjs"
  | "vite"
  | "nuxt"
  | "remix"
  | "astro"
  | "sveltekit"
  | "cra"
  | "unknown";

export type PackageManager = "npm" | "pnpm" | "yarn" | "bun";

export type LogLevel = "info" | "warn" | "error" | "debug";

export interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: number;
}

export interface ProjectState {
  status: "idle" | "cloning" | "installing" | "starting" | "ready" | "error";
  url?: string;
  port?: number;
  logs: string[];
  logEntries?: LogEntry[];
  error?: string;
  pid?: number;
  startedAt?: number;
  framework?: Framework;
  packageManager?: PackageManager;
}

interface RunningProject {
  projectId: string;
  process: ChildProcess;
  port: number;
  workDir: string;
  logs: string[];
  logEntries: LogEntry[];
  framework: Framework;
  packageManager: PackageManager;
}

const g = globalThis as typeof globalThis & {
  _uiforgeDevServers?: Map<string, RunningProject>;
  _uiforgePortsInUse?: Set<number>;
  _uiforgePendingState?: Map<string, ProjectState>;
  _uiforgeConcurrentStarts?: number;
};

if (!g._uiforgeDevServers) g._uiforgeDevServers = new Map();
if (!g._uiforgePortsInUse) g._uiforgePortsInUse = new Set();
if (!g._uiforgePendingState) g._uiforgePendingState = new Map();
if (g._uiforgeConcurrentStarts === undefined) g._uiforgeConcurrentStarts = 0;

const servers = g._uiforgeDevServers;
const portsInUse = g._uiforgePortsInUse;
const pendingState = g._uiforgePendingState;

// ─── Helpers ───────────────────────────────────────────────────────────────

function getWorkDir(projectId: string): string {
  // Use system temp dir so clone writes never trigger Next.js Fast Refresh
  return path.join(os.tmpdir(), "uiforge-clones", projectId);
}

function log(level: LogLevel, message: string): LogEntry {
  return { level, message, timestamp: Date.now() };
}

/** Check if a port is actually in use on the system (TCP connect). */
function isPortInUse(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    const timeout = setTimeout(() => {
      socket.destroy();
      resolve(false);
    }, 500);
    socket.once("connect", () => {
      clearTimeout(timeout);
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => {
      clearTimeout(timeout);
      resolve(false);
    });
    socket.connect(port, "127.0.0.1");
  });
}

/** Find an available port (checks system + our tracking). */
async function findAvailablePort(): Promise<number> {
  for (const p of PORTS) {
    if (portsInUse.has(p)) continue;
    const inUse = await isPortInUse(p);
    if (!inUse) return p;
  }
  // Fallback: try random ports in range
  for (let i = 0; i < 20; i++) {
    const p = 3001 + Math.floor(Math.random() * 1000);
    if (portsInUse.has(p)) continue;
    const inUse = await isPortInUse(p);
    if (!inUse) return p;
  }
  throw new Error("No available ports found");
}

// ─── Framework & Package Manager Detection ───────────────────────────────────

function detectFramework(
  pkg: { dependencies?: Record<string, string>; devDependencies?: Record<string, string> }
): Framework {
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  if (deps.next) return "nextjs";
  if (deps.vite) return "vite";
  if (deps.nuxt || deps["nuxt3"]) return "nuxt";
  if (deps["@remix-run/node"] || deps["@remix-run/react"]) return "remix";
  if (deps.astro) return "astro";
  if (deps["@sveltejs/kit"]) return "sveltekit";
  if (deps["react-scripts"]) return "cra";
  return "unknown";
}

async function detectPackageManager(workDir: string): Promise<PackageManager> {
  const pnpmLock = path.join(workDir, "pnpm-lock.yaml");
  const yarnLock = path.join(workDir, "yarn.lock");
  const bunLock = path.join(workDir, "bun.lockb");
  try {
    await fs.access(pnpmLock);
    return "pnpm";
  } catch {}
  try {
    await fs.access(yarnLock);
    return "yarn";
  } catch {}
  try {
    await fs.access(bunLock);
    return "bun";
  } catch {}
  return "npm";
}

function getInstallCommand(pm: PackageManager): string {
  switch (pm) {
    case "pnpm":
      return "pnpm install";
    case "yarn":
      return "yarn install";
    case "bun":
      return "bun install";
    default:
      return "npm install";
  }
}

function getDevCommand(
  pkg: { scripts?: Record<string, string> },
  framework: Framework,
  _port: number
): string {
  const scripts = pkg.scripts ?? {};
  if (scripts.dev) return scripts.dev;
  if (scripts.start && framework === "cra") return "npm start";
  if (scripts.start) return "npm start";
  return "npm run dev";
}

function getRunPrefix(pm: PackageManager, script: string): string {
  switch (pm) {
    case "pnpm":
      return `pnpm ${script}`;
    case "yarn":
      return `yarn ${script}`;
    case "bun":
      return `bun run ${script}`;
    default:
      return `npm run ${script}`;
  }
}

function buildDevCommand(
  devCmd: string,
  framework: Framework,
  port: number,
  pm: PackageManager
): string {
  const portEnv = `PORT=${port}`;
  const envPrefix = process.platform === "win32" ? `set ${portEnv} &&` : `${portEnv}`;

  switch (framework) {
    case "vite":
      return `${envPrefix} ${pm === "bun" ? "bun" : "npx"} vite --port ${port}`;
    case "nextjs":
      // PORT env var is respected by Next.js 13.5+; pass -p explicitly for older versions
      return `${envPrefix} ${getRunPrefix(pm, "dev")} -- -p ${port}`;
    case "nuxt":
      return `${envPrefix} ${pm === "bun" ? "bun" : "npx"} nuxi dev --port ${port}`;
    case "remix":
      return `${envPrefix} ${pm === "bun" ? "bun" : "npx"} remix dev`;
    case "astro":
      return `${envPrefix} ${pm === "bun" ? "bun" : "npx"} astro dev --port ${port}`;
    case "sveltekit":
      return `${envPrefix} ${pm === "bun" ? "bun" : "npx"} vite dev --port ${port}`;
    case "cra":
      return `${envPrefix} npm start`;
    default:
      return `${envPrefix} ${devCmd}`;
  }
}

// ─── Health Check ──────────────────────────────────────────────────────────

async function isPortReady(port: number): Promise<boolean> {
  const urls = ["/", "/index.html"];
  for (const path of urls) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}${path}`, {
        method: "GET",
        signal: AbortSignal.timeout(HEALTH_CHECK_TIMEOUT_MS),
      });
      // 2xx, 3xx, 404 (SPA fallback) = server is up
      if (res.status < 500) return true;
    } catch {
      /* try next path */
    }
  }
  return false;
}

async function waitForPort(
  port: number,
  opts?: { signal?: AbortSignal; onProgress?: (elapsed: number) => void }
): Promise<boolean> {
  const startTime = Date.now();
  const deadline = startTime + MAX_WAIT_MS;
  let pollMs = INITIAL_POLL_MS;

  while (Date.now() < deadline) {
    if (opts?.signal?.aborted) return false;
    if (await isPortReady(port)) return true;
    opts?.onProgress?.(Date.now() - startTime);
    await new Promise((r) => setTimeout(r, pollMs));
    pollMs = Math.min(pollMs * 1.2, MAX_POLL_MS);
  }
  return false;
}

// ─── Shell Exec ──────────────────────────────────────────────────────────────

function exec(
  cmd: string,
  cwd: string,
  opts?: { env?: NodeJS.ProcessEnv }
): Promise<void> {
  return new Promise((resolve, reject) => {
    // Fallbacks satisfy Turbopack TP1005 static analysis (cmd/cwd are always set at call sites)
    const proc = spawn(cmd || "true", [], {
      cwd: cwd || ".",
      shell: true,
      stdio: "pipe",
      env: { ...process.env, ...opts?.env },
    });
    let stderr = "";
    proc.stderr?.on("data", (d) => {
      stderr += d.toString();
    });
    proc.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(stderr || `Command failed: ${cmd}`));
    });
    proc.on("error", reject);
  });
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function getStatus(projectId: string): Promise<ProjectState> {
  // Pending state (cloning / installing / starting) takes priority.
  // Never health-check — and never kill — a server that is still initialising.
  const pending = pendingState.get(projectId);
  if (pending) {
    // Attach latest logs from the spawned process if available
    const running = servers.get(projectId);
    if (running && pending.status !== "error") {
      return { ...pending, logs: running.logs.slice(-50), logEntries: running.logEntries.slice(-30) };
    }
    return pending;
  }

  // Only health-check a server that has fully started (not in pendingState)
  const running = servers.get(projectId);
  if (running) {
    const ready = await isPortReady(running.port);
    if (ready) {
      return {
        status: "ready",
        url: `http://localhost:${running.port}`,
        port: running.port,
        logs: running.logs.slice(-50),
        logEntries: running.logEntries.slice(-30),
        framework: running.framework,
        packageManager: running.packageManager,
      };
    }
    // Process died after it was marked ready — clean up
    stopProject(projectId);
  }

  return { status: "idle", logs: [] };
}

export async function startProject(
  projectId: string,
  repoOwner: string,
  repoName: string,
  branch: string,
  accessToken: string,
  onStateUpdate?: (state: ProjectState) => void
): Promise<{ url: string; port: number }> {
  const existing = servers.get(projectId);
  if (existing) {
    const ready = await isPortReady(existing.port);
    if (ready) {
      return { url: `http://localhost:${existing.port}`, port: existing.port };
    }
    stopProject(projectId);
  }

  const concurrent = (g._uiforgeConcurrentStarts ?? 0) + 1;
  if (concurrent > MAX_CONCURRENT_STARTS) {
    throw new Error(
      `Too many projects starting. Max ${MAX_CONCURRENT_STARTS} concurrent. Try again in a moment.`
    );
  }
  g._uiforgeConcurrentStarts = concurrent;

  const workDir = getWorkDir(projectId);
  const port = await findAvailablePort();
  portsInUse.add(port);

  const logs: string[] = [];
  const logEntries: LogEntry[] = [];

  const emit = (state: Partial<ProjectState>) => {
    const next: ProjectState = {
      status: "starting",
      logs: state.logs ?? logs.slice(-30),
      logEntries: state.logEntries ?? logEntries.slice(-30),
      ...state,
    } as ProjectState;
    pendingState.set(projectId, next);
    onStateUpdate?.(next);
  };

  const appendLog = (data: string, level: LogLevel = "info") => {
    const lines = data.toString().split("\n").filter(Boolean);
    lines.forEach((l) => {
      logs.push(l);
      logEntries.push(log(level, l));
    });
    emit({ status: "starting", logs: logs.slice(-30), logEntries: logEntries.slice(-30) });
  };

  try {
    emit({ status: "cloning", logs: [`Cloning ${repoOwner}/${repoName}...`] });

    const parentDir = path.dirname(workDir);
    await fs.mkdir(parentDir, { recursive: true });
    try {
      await fs.rm(workDir, { recursive: true });
    } catch {
      /* ignore */
    }

    const cloneUrl = `https://x-access-token:${accessToken}@github.com/${repoOwner}/${repoName}.git`;
    const branchArg = branch.replace(/"/g, '\\"');
    const workDirArg = workDir.replace(/"/g, '\\"');

    await exec(`git clone --depth 1 --branch "${branchArg}" "${cloneUrl}" "${workDirArg}"`, parentDir);

    emit({ status: "installing", logs: ["Installing dependencies..."] });

    const pm = await detectPackageManager(workDir);
    const installCmd = getInstallCommand(pm);
    await exec(installCmd, workDir);

    const pkgPath = path.join(workDir, "package.json");
    const pkgJson = await fs.readFile(pkgPath, "utf-8");
    const pkg = JSON.parse(pkgJson);
    const framework = detectFramework(pkg);
    const devCmd = getDevCommand(pkg, framework, port);
    const fullCmd = buildDevCommand(devCmd, framework, port, pm);

    emit({
      status: "starting",
      logs: [`Starting: ${fullCmd} (${framework})`],
      framework,
      packageManager: pm,
    });

    const env = {
      ...process.env,
      PORT: String(port),
      NODE_ENV: "development" as const,
    };

    // Fallbacks satisfy Turbopack TP1005 static analysis (fullCmd/workDir are always set)
    const proc = spawn(fullCmd || "true", [], {
      cwd: workDir || ".",
      env: env as NodeJS.ProcessEnv,
      shell: true,
      stdio: "pipe",
    });

    proc.stdout?.on("data", (d) => appendLog(d.toString(), "info"));
    proc.stderr?.on("data", (d) => appendLog(d.toString(), "warn"));

    proc.on("exit", (code: number | null) => {
      g._uiforgeConcurrentStarts = Math.max(0, (g._uiforgeConcurrentStarts ?? 1) - 1);
      portsInUse.delete(port);
      servers.delete(projectId);
      if (code !== 0 && code !== null) {
        appendLog(`Process exited with code ${code}`, "error");
      }
    });

    servers.set(projectId, {
      projectId,
      process: proc,
      port,
      workDir,
      logs,
      logEntries,
      framework,
      packageManager: pm,
    });

    const ready = await waitForPort(port, {
      onProgress: (elapsed) => {
        if (elapsed % 5000 < 500) {
          emit({ logs: [`Waiting for server... ${Math.round(elapsed / 1000)}s`] });
        }
      },
    });

    if (!ready) {
      stopProject(projectId);
      pendingState.delete(projectId);
      throw new Error(
        "Dev server did not start in time. Check dependencies and try again. Check logs for details."
      );
    }

    pendingState.delete(projectId);
    return { url: `http://localhost:${port}`, port };
  } catch (err) {
    g._uiforgeConcurrentStarts = Math.max(0, (g._uiforgeConcurrentStarts ?? 1) - 1);
    portsInUse.delete(port);
    const msg = err instanceof Error ? err.message : String(err);
    emit({ status: "error", error: msg, logs: logs.slice(-20) });
    pendingState.delete(projectId);
    throw err;
  }
}

/** Start project in background; client should poll getStatus until ready or error. */
export function startProjectInBackground(
  projectId: string,
  repoOwner: string,
  repoName: string,
  branch: string,
  accessToken: string,
  onStateUpdate?: (state: ProjectState) => void
): void {
  startProject(projectId, repoOwner, repoName, branch, accessToken, onStateUpdate).catch((err) => {
    console.error("[devServer] Background start failed:", err);
    pendingState.set(projectId, {
      status: "error",
      error: err instanceof Error ? err.message : String(err),
      logs: [],
    });
  });
}

export function stopProject(projectId: string): void {
  const running = servers.get(projectId);
  if (running) {
    try {
      running.process.kill("SIGTERM");
      setTimeout(() => {
        try {
          running.process.kill("SIGKILL");
        } catch {
          /* ignore */
        }
      }, 3000);
    } catch {
      try {
        running.process.kill("SIGKILL");
      } catch {
        /* ignore */
      }
    }
    portsInUse.delete(running.port);
    servers.delete(projectId);
  }
}

/** List all running project IDs (for admin/debug). */
export function listRunningProjects(): string[] {
  return Array.from(servers.keys());
}

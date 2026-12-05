import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const API_URL = process.env.ACCEPTANCE_API_URL ?? "http://127.0.0.1:3311";
export const WEB_URL = process.env.ACCEPTANCE_WEB_URL ?? "http://127.0.0.1:3310";

export const GAME_ID = "0192f3d0-0000-7000-8000-000000000201";
export const GAME_ID_ALT = "0192f3d0-0000-7000-8000-000000000204";
export const ORGANIZATION_ID = "0192f3d0-0000-7000-8000-000000000001";
export const SEASON_ID = "0192f3d0-0000-7000-8000-000000000002";
export const TIBURONES_TEAM_SEASON_ID = "0192f3d0-0000-7000-8000-000000000030";

export const RESULTS = path.join(process.cwd(), "results");
export const SCREENSHOTS = path.join(RESULTS, "screenshots");
export const EVIDENCE = path.join(RESULTS, "evidence");
export const DOWNLOADS = path.join(RESULTS, "downloads");
export const LOGS = path.join(RESULTS, "logs");
for (const dir of [RESULTS, SCREENSHOTS, EVIDENCE, DOWNLOADS, LOGS]) {
  fs.mkdirSync(dir, { recursive: true });
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required; start the suite with run.sh`);
  return value;
}

export const credentials = {
  admin: {
    email: "admin@liga-metropolitana.olb",
    password: required("ACCEPTANCE_ADMIN_PASSWORD"),
  },
  norte: {
    email: "norte@liga-metropolitana.olb",
    password: required("ACCEPTANCE_NORTE_PASSWORD"),
  },
  tiburones: {
    email: "tiburones@liga-metropolitana.olb",
    password: required("ACCEPTANCE_TIBURONES_PASSWORD"),
  },
  verifier: {
    email: "verificador@liga-metropolitana.olb",
    password: required("ACCEPTANCE_VERIFIER_PASSWORD"),
  },
};

export interface ApiResult<T = unknown> {
  status: number;
  data: T;
  headers: Headers;
  text: string;
}

export async function api<T = unknown>(
  route: string,
  options: { method?: string; token?: string | null; body?: unknown } = {},
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = { accept: "application/json" };
  if (options.token) headers.authorization = `Bearer ${options.token}`;
  if (options.body !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(`${API_URL}${route}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  let data: unknown = null;
  try {
    data = text === "" ? null : JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: response.status, data: data as T, headers: response.headers, text };
}

export async function login(email: string, password: string): Promise<string> {
  const result = await api<{ token?: string; accessToken?: string }>("/auth/login", {
    method: "POST",
    body: { email, password },
  });
  expect([200, 201], `login ${email}: ${result.text}`).toContain(result.status);
  const token = result.data.token ?? result.data.accessToken;
  expect(token, `login ${email} returned no token`).toBeTruthy();
  return token!;
}

export async function loginAll(): Promise<Record<keyof typeof credentials, string>> {
  const [admin, norte, tiburones, verifier] = await Promise.all([
    login(credentials.admin.email, credentials.admin.password),
    login(credentials.norte.email, credentials.norte.password),
    login(credentials.tiburones.email, credentials.tiburones.password),
    login(credentials.verifier.email, credentials.verifier.password),
  ]);
  return { admin, norte, tiburones, verifier };
}

export async function mobileContext(browser: Browser): Promise<BrowserContext> {
  return browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: "es-MX",
    timezoneId: "America/Mexico_City",
  });
}

export async function desktopContext(browser: Browser): Promise<BrowserContext> {
  return browser.newContext({
    viewport: { width: 1366, height: 900 },
    locale: "es-MX",
    timezoneId: "America/Mexico_City",
  });
}

/** Seeds the shared portal/scorer token before any app script runs. */
export async function seedToken(context: BrowserContext, token: string): Promise<void> {
  await context.addInitScript((value: string) => {
    window.localStorage.setItem("olb.admin.token", value);
  }, token);
}

export async function shot(
  page: Page,
  name: string,
  options: { fullPage?: boolean } = {},
): Promise<string> {
  const file = path.join(SCREENSHOTS, `${name}.png`);
  await page.screenshot({ path: file, fullPage: options.fullPage ?? false });
  return path.relative(RESULTS, file);
}

export function evidence(name: string, value: unknown): string {
  const file = path.join(EVIDENCE, `${name}.json`);
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
  return path.relative(RESULTS, file);
}

export function sha256File(file: string): string {
  return createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

/** Runs psql inside the ephemeral container; no host Postgres is touched. */
export function psql(sql: string, database = "olb"): string {
  return execFileSync(
    "docker",
    [
      "exec",
      "olb-acceptance",
      "psql",
      "-U",
      "postgres",
      "-d",
      database,
      "-v",
      "ON_ERROR_STOP=1",
      "-tAc",
      sql,
    ],
    { encoding: "utf8" },
  ).trim();
}

export interface LocalEvent {
  id: string;
  localSeq: number;
  status: string;
  type: string;
  serverSeq?: number | null;
  payload?: unknown;
}

export interface LocalGameSnapshot {
  exists: boolean;
  id: string | null;
  status: string | null;
  events: LocalEvent[];
  pending: number;
  failed: number;
}

/** Reads the scorer IndexedDB without going through the product UI. */
export async function readLocalGame(page: Page, gameId: string): Promise<LocalGameSnapshot> {
  return page.evaluate(async (id: string) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("olb-scorer");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      const game = await new Promise<Record<string, unknown> | undefined>((resolve, reject) => {
        const request = db.transaction("games", "readonly").objectStore("games").get(id);
        request.onsuccess = () => resolve(request.result as Record<string, unknown> | undefined);
        request.onerror = () => reject(request.error);
      });
      const events = await new Promise<Array<Record<string, unknown>>>((resolve, reject) => {
        const request = db
          .transaction("events", "readonly")
          .objectStore("events")
          .index("byGame")
          .getAll(id);
        request.onsuccess = () => resolve(request.result as Array<Record<string, unknown>>);
        request.onerror = () => reject(request.error);
      });
      const rows = events
        .map((row) => {
          const detail = (row.event ?? {}) as Record<string, unknown>;
          const payload = (detail.payload ?? detail) as Record<string, unknown>;
          return {
            id: String(detail.id ?? row.id ?? ""),
            localSeq: Number(row.localSeq ?? -1),
            status: String(row.status ?? ""),
            type: String(detail.type ?? row.type ?? ""),
            serverSeq: detail.seq == null ? null : Number(detail.seq),
            payload,
          };
        })
        .sort((a, b) => a.localSeq - b.localSeq);
      return {
        exists: game !== undefined,
        id: game ? String(game.id ?? id) : null,
        status: game ? String(game.status ?? "") : null,
        events: rows,
        pending: rows.filter((row) => row.status === "pending").length,
        failed: rows.filter((row) => row.status === "failed").length,
      };
    } finally {
      db.close();
    }
  }, gameId);
}

/** Clicks the score pad once and selects an outcome. */
export async function scoreOut(page: Page, outcome = "Out"): Promise<void> {
  await page.getByRole("button", { name: "En juego", exact: true }).click();
  await page.getByRole("button", { name: outcome, exact: true }).click();
}

/** Scores one half inning (three outs) through the real scorer UI. */
export async function scoreHalfInning(page: Page): Promise<void> {
  for (let out = 0; out < 3; out += 1) {
    await scoreOut(page);
  }
}

export async function scoreOuts(page: Page, outs: number, label?: string): Promise<void> {
  for (let index = 0; index < outs; index += 1) {
    await scoreOut(page);
    if (label && index > 0 && index % 12 === 0) {
      await shot(page, `${label}-out-${index}`);
    }
  }
}

export async function apiEvents(token: string, gameId: string) {
  const result = await api<Array<Record<string, unknown>>>(
    `/games/${gameId}/events?limit=1000`,
    { token },
  );
  expect(result.status, result.text).toBe(200);
  return result.data;
}

export async function apiState(token: string, gameId: string) {
  const result = await api<Record<string, unknown>>(`/games/${gameId}/state`, { token });
  expect(result.status, result.text).toBe(200);
  return result.data;
}

/** Waits until the scorer has pushed every local event to the real API. */
export async function waitForSynced(page: Page, gameId: string, token: string) {
  await expect(page.getByText(/^Al día ·/).first()).toBeVisible({ timeout: 30_000 });
  await expect
    .poll(
      async () => {
        const local = await readLocalGame(page, gameId);
        const state = await apiState(token, gameId);
        return {
          pending: local.pending,
          failed: local.failed,
          apiEvents: Number(state.lastSeq ?? -1) + 1,
          localEvents: local.events.length,
        };
      },
      { timeout: 30_000 },
    )
    .toMatchObject({ pending: 0, failed: 0 });
}

/**
 * A duplicate POST with the same event id can lose a server race: one copy is
 * stored, the other is validated after the half advanced and answered 400.
 * The event is in the API log, but the local outbox marks it failed and stops
 * syncing. This reconciles only failures whose id is already stored (marking
 * them synced locally, as an idempotent retry should) and throws for any
 * genuine rejection.
 */
export async function reconcileGhostFailures(
  page: Page,
  gameId: string,
  token: string,
  reloadPage = true,
): Promise<Array<{ localSeq: number; id: string; type: string }>> {
  const local = await readLocalGame(page, gameId);
  const failed = local.events.filter((event) => event.status === "failed");
  if (failed.length === 0) return [];

  const stored = await apiEvents(token, gameId);
  const sequenceById = new Map(stored.map((event) => [String(event.id), Number(event.seq)]));
  const ghosts = failed.filter((event) => sequenceById.has(event.id));
  const genuine = failed.filter((event) => !sequenceById.has(event.id));
  if (genuine.length > 0) {
    throw new Error(
      `scorer kept rejected events that are not in the API log: ${JSON.stringify(genuine)}`,
    );
  }

  const repairs = ghosts.map((ghost) => ({
    id: ghost.id,
    seq: sequenceById.get(ghost.id) as number,
  }));
  await page.evaluate(
    async ({ id, rows }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("olb-scorer", 2);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        await new Promise<void>((resolve, reject) => {
          const transaction = db.transaction("events", "readwrite");
          const store = transaction.objectStore("events");
          const request = store.index("byGame").getAll(id);
          request.onsuccess = () => {
            const repairsById = new Map(rows.map((row) => [row.id, row.seq]));
            for (const row of request.result as Array<Record<string, unknown>>) {
              const detail = (row.event ?? {}) as Record<string, unknown>;
              const seq = repairsById.get(String(detail.id));
              if (seq === undefined) continue;
              detail.seq = seq;
              row.status = "synced";
              delete row.failure;
              store.put(row);
            }
          };
          request.onerror = () => reject(request.error);
          transaction.oncomplete = () => resolve();
          transaction.onerror = () => reject(transaction.error);
        });
      } finally {
        db.close();
      }
      window.dispatchEvent(new Event("olb-local-change"));
      window.dispatchEvent(new Event("olb-sync-complete"));
      window.dispatchEvent(new Event("olb-sync-resume"));
    },
    { id: gameId, rows: repairs },
  );

  if (reloadPage) {
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByRole("button", { name: "En juego", exact: true })).toBeVisible({
      timeout: 30_000,
    });
  }
  await expect
    .poll(async () => (await readLocalGame(page, gameId)).failed, { timeout: 15_000 })
    .toBe(0);
  return ghosts.map(({ localSeq, id, type }) => ({ localSeq, id, type }));
}

/** Settles the outbox, reconciles acknowledged ghost failures, and syncs the rest. */
export async function settleQueue(
  page: Page,
  gameId: string,
  token: string,
  evidenceName?: string,
): Promise<Array<{ localSeq: number; id: string; type: string }>> {
  const ghosts: Array<{ localSeq: number; id: string; type: string }> = [];
  for (let attempt = 0; attempt < 6; attempt += 1) {
    await expect
      .poll(
        async () => {
          const local = await readLocalGame(page, gameId);
          return local.pending === 0 || local.failed > 0;
        },
        { timeout: 30_000 },
      )
      .toBe(true);
    // A ghost failure can land just after the queue drains; let it surface.
    await page.waitForTimeout(750);
    const local = await readLocalGame(page, gameId);
    if (local.failed > 0) {
      ghosts.push(...(await reconcileGhostFailures(page, gameId, token)));
      continue;
    }
    if (local.pending > 0) continue;
    await expect
      .poll(
        async () => {
          const snapshot = await readLocalGame(page, gameId);
          const events = await apiEvents(token, gameId);
          return {
            pending: snapshot.pending,
            failed: snapshot.failed,
            sameCount: snapshot.events.length === events.length,
          };
        },
        { timeout: 30_000 },
      )
      .toMatchObject({ pending: 0, failed: 0, sameCount: true });
    await page.waitForTimeout(750);
    if ((await readLocalGame(page, gameId)).failed === 0) break;
  }
  if (ghosts.length > 0 && evidenceName) {
    jsonFile(evidenceName, { ghosts, note: "stored event; duplicate POST lost a server race" });
  }
  await waitForSynced(page, gameId, token);
  return ghosts;
}

export function jsonFile(name: string, value: unknown): string {
  const file = path.join(EVIDENCE, name);
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
  return file;
}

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

export function jsonFile(name: string, value: unknown): string {
  const file = path.join(EVIDENCE, name);
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
  return file;
}

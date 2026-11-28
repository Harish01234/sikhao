"use client";

import { Scorm12API, Scorm2004API } from "scorm-again";

import type { ScormPackageVersion } from "@/lib/scorm-manifest";
import type { ScormProgressInput } from "@/zodschemas/scorm-progress-schema";

type ScormApi = Scorm12API | Scorm2004API;

type ScormWindow = Window & {
  API?: Scorm12API;
  API_1484_11?: Scorm2004API;
};

function scormWindow(): ScormWindow | null {
  if (typeof window === "undefined") {
    return null;
  }

  return window;
}

function record(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  return value as Record<string, unknown>;
}

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function scoreOf(value: unknown) {
  const number = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : null;

  if (number === null || !Number.isFinite(number) || number < 0 || number > 999.99) {
    return null;
  }

  return Math.round(number * 100) / 100;
}

function progressBody(version: ScormPackageVersion, commit: unknown): ScormProgressInput {
  const cmi = record(record(commit)?.cmi) ?? {};

  if (version === "v1_2") {
    const core = record(cmi.core) ?? {};
    const score = record(core.score);
    const status = text(core.lesson_status).trim() || "not attempted";

    return {
      completionStatus: status.slice(0, 32),
      score: scoreOf(score?.raw),
      location: text(core.lesson_location).slice(0, 1000) || null,
      suspendData: text(cmi.suspend_data).slice(0, 64000),
    };
  }

  const score = record(cmi.score);
  const success = text(cmi.success_status).trim();
  const completion = text(cmi.completion_status).trim() || "not attempted";
  const status = success === "passed" || success === "failed" ? success : completion;

  return {
    completionStatus: status.slice(0, 32),
    score: scoreOf(score?.raw),
    location: text(cmi.location).slice(0, 1000) || null,
    suspendData: text(cmi.suspend_data).slice(0, 64000),
  };
}

function resumeCmi(version: ScormPackageVersion, progress: ScormProgressInput) {
  if (version === "v1_2") {
    const core: Record<string, unknown> = {
      lesson_status: progress.completionStatus,
    };

    if (progress.location) {
      core.lesson_location = progress.location;
    }

    if (progress.score !== null) {
      core.score = { raw: String(progress.score) };
    }

    return {
      core,
      suspend_data: progress.suspendData,
    };
  }

  const cmi: Record<string, unknown> = {
    completion_status: progress.completionStatus,
    suspend_data: progress.suspendData,
  };

  if (progress.location) {
    cmi.location = progress.location;
  }

  if (progress.score !== null) {
    cmi.score = { raw: String(progress.score) };
  }

  return cmi;
}

export function attachScormApi(version: ScormPackageVersion, lessonId: string): ScormApi | null {
  const page = scormWindow();

  if (!page) {
    return null;
  }

  detachScormApi();

  const settings = {
    autocommit: true,
    autocommitSeconds: 10,
    lmsCommitUrl: `/api/scorm-progress/${encodeURIComponent(lessonId)}`,
    requestHandler: (commit: unknown) => progressBody(version, commit),
  };

  if (version === "v1_2") {
    const api = new Scorm12API(settings);
    page.API = api;
    return api;
  }

  const api = new Scorm2004API(settings);
  page.API_1484_11 = api;
  return api;
}

export function restoreScormProgress(api: ScormApi, version: ScormPackageVersion, progress: ScormProgressInput) {
  api.loadFromJSON(resumeCmi(version, progress));
}

export function detachScormApi() {
  const page = scormWindow();

  if (!page) {
    return;
  }

  delete page.API;
  delete page.API_1484_11;
}

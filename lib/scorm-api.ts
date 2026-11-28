"use client";

import { Scorm12API, Scorm2004API } from "scorm-again";

import type { ScormPackageVersion } from "@/lib/scorm-manifest";

type ScormApi = Scorm12API | Scorm2004API;

type ScormWindow = Window & {
  API?: Scorm12API;
  API_1484_11?: Scorm2004API;
};

const settings = {
  autocommit: false,
  lmsCommitUrl: false,
};

function scormWindow(): ScormWindow | null {
  if (typeof window === "undefined") {
    return null;
  }

  return window;
}

export function attachScormApi(version: ScormPackageVersion): ScormApi | null {
  const page = scormWindow();

  if (!page) {
    return null;
  }

  detachScormApi();

  if (version === "v1_2") {
    const api = new Scorm12API(settings);
    page.API = api;
    return api;
  }

  const api = new Scorm2004API(settings);
  page.API_1484_11 = api;
  return api;
}

export function detachScormApi() {
  const page = scormWindow();

  if (!page) {
    return;
  }

  delete page.API;
  delete page.API_1484_11;
}

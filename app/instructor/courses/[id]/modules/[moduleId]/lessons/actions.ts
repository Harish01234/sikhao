"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getAuthSession } from "@/lib/auth-redirect";
import {
  SCORM_MAX_FILES,
  SCORM_SIGN_BATCH,
  scormContentType,
  scormFileKey,
  scormFolder,
  scormPackagePath,
  videoKey,
} from "@/lib/lesson-files";
import { readScormManifest } from "@/lib/scorm-manifest";
import {
  createUploadUrl,
  deleteKeys,
  deleteObject,
  listKeys,
  objectExists,
  objectHead,
  readObject,
} from "@/lib/storage";
import { prisma } from "@/src/lib/prisma";
import { lessonSchema } from "@/zodschemas/lesson-schema";

async function ownedModule(courseId: string, moduleId: string) {
  const session = await getAuthSession();

  if (session?.user.role !== "instructor") {
    return { error: "Only an instructor can change a lesson." };
  }

  const course = await prisma.course.findFirst({
    where: { id: courseId, instructorId: session.user.id },
  });

  if (!course) {
    return { error: "That course was not found." };
  }

  const module = await prisma.module.findFirst({
    where: { id: moduleId, courseId: course.id },
  });

  if (!module) {
    return { error: "That module was not found." };
  }

  return { course, module };
}

async function ownedLesson(courseId: string, moduleId: string, lessonId: string) {
  const owned = await ownedModule(courseId, moduleId);

  if ("error" in owned) {
    return { ok: false as const, error: owned.error };
  }

  const lesson = await prisma.lesson.findFirst({
    where: { id: lessonId, moduleId: owned.module.id },
    include: { video: true, scorm: true },
  });

  if (!lesson) {
    return { ok: false as const, error: "That lesson was not found." };
  }

  return { ok: true as const, course: owned.course, module: owned.module, lesson };
}

async function nextLessonPosition(moduleId: string) {
  const latest = await prisma.lesson.findFirst({
    where: { moduleId },
    orderBy: { position: "desc" },
    select: { position: true },
  });

  return (latest?.position ?? 0) + 1;
}

function lessonsPath(courseId: string, moduleId: string) {
  return `/instructor/courses/${courseId}/modules/${moduleId}/lessons`;
}

export async function createLesson(courseId: string, moduleId: string, values: unknown) {
  const owned = await ownedModule(courseId, moduleId);

  if ("error" in owned) {
    return { error: owned.error };
  }

  const parsed = lessonSchema.safeParse(values);

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form." };
  }

  const lesson = await prisma.lesson.create({
    data: {
      title: parsed.data.title,
      type: parsed.data.type,
      moduleId: owned.module.id,
      position: await nextLessonPosition(owned.module.id),
    },
  });

  revalidatePath(lessonsPath(owned.course.id, owned.module.id));
  return { lessonId: lesson.id };
}

export async function updateLesson(
  courseId: string,
  moduleId: string,
  lessonId: string,
  values: unknown,
) {
  const owned = await ownedLesson(courseId, moduleId, lessonId);

  if (!owned.ok) {
    return { error: owned.error };
  }

  const parsed = lessonSchema.safeParse(values);

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form." };
  }

  await prisma.lesson.update({
    where: { id: owned.lesson.id },
    data: {
      title: parsed.data.title,
      type: parsed.data.type,
    },
  });

  revalidatePath(lessonsPath(owned.course.id, owned.module.id));
  return { ok: true };
}

export async function prepareVideoUpload(courseId: string, moduleId: string, lessonId: string) {
  const owned = await ownedLesson(courseId, moduleId, lessonId);

  if (!owned.ok) {
    return { error: owned.error };
  }

  if (owned.lesson.type !== "video") {
    return { error: "That lesson is not a video." };
  }

  return createUploadUrl(videoKey(owned.lesson.id), "video/mp4");
}

export async function saveVideoLesson(
  courseId: string,
  moduleId: string,
  lessonId: string,
  length: unknown,
) {
  const owned = await ownedLesson(courseId, moduleId, lessonId);

  if (!owned.ok) {
    return { error: owned.error };
  }

  if (owned.lesson.type !== "video") {
    return { error: "That lesson is not a video." };
  }

  const parsed = z.number().int().min(0).safeParse(length);

  if (!parsed.success) {
    return { error: "That video has no length." };
  }

  const key = videoKey(owned.lesson.id);

  if (!(await objectExists(key))) {
    return { error: "Upload the video first." };
  }

  await prisma.videoLesson.upsert({
    where: { lessonId: owned.lesson.id },
    create: {
      lessonId: owned.lesson.id,
      videoUrl: key,
      length: parsed.data,
    },
    update: {
      videoUrl: key,
      length: parsed.data,
    },
  });

  if (owned.lesson.scorm) {
    await prisma.scormLesson.delete({ where: { lessonId: owned.lesson.id } });
    await deleteKeys(await listKeys(scormFolder(owned.lesson.id)));
  }

  revalidatePath(lessonsPath(owned.course.id, owned.module.id));
  return { ok: true };
}

const scormUploadPaths = z.array(z.string().min(1).max(1024)).min(1).max(SCORM_SIGN_BATCH);
const scormPackagePaths = z.array(z.string().min(1).max(1024)).min(1).max(SCORM_MAX_FILES);

type ScormUploadLinks = {
  uploads: { path: string; url: string; contentType: string }[];
};

type ScormLessonSave = {
  ok: true;
  folder: string;
  entryPoint: string;
  fileCount: number;
};

export async function prepareScormFileUploads(
  courseId: string,
  moduleId: string,
  lessonId: string,
  paths: unknown,
): Promise<ScormUploadLinks | { error: string }> {
  const owned = await ownedLesson(courseId, moduleId, lessonId);

  if (!owned.ok) {
    return { error: owned.error ?? "That lesson was not found." };
  }

  if (owned.lesson.type !== "scorm") {
    return { error: "That lesson is not SCORM." };
  }

  const parsed = scormUploadPaths.safeParse(paths);

  if (!parsed.success) {
    return { error: "The SCORM package could not be prepared." };
  }

  const uploads = [];
  const seen = new Set<string>();

  for (const raw of parsed.data) {
    const path = scormPackagePath(raw);

    if (!path || path !== raw || seen.has(path)) {
      return { error: "That file path is not allowed." };
    }

    seen.add(path);

    const contentType = scormContentType(path);
    const upload = await createUploadUrl(scormFileKey(owned.lesson.id, path), contentType, 60 * 60);
    uploads.push({ path, url: upload.url, contentType });
  }

  return { uploads };
}

export async function saveScormLesson(
  courseId: string,
  moduleId: string,
  lessonId: string,
  paths: unknown,
): Promise<ScormLessonSave | { error: string }> {
  const owned = await ownedLesson(courseId, moduleId, lessonId);

  if (!owned.ok) {
    return { error: owned.error ?? "That lesson was not found." };
  }

  if (owned.lesson.type !== "scorm") {
    return { error: "That lesson is not SCORM." };
  }

  const parsed = scormPackagePaths.safeParse(paths);

  if (!parsed.success) {
    return { error: "The SCORM package could not be saved." };
  }

  const accepted = acceptedScormPaths(parsed.data);

  if ("error" in accepted) {
    return { error: accepted.error };
  }

  try {
    const stored = await readStoredScormPackage(owned.lesson.id, accepted.paths);

    await prisma.scormLesson.upsert({
      where: { lessonId: owned.lesson.id },
      create: {
        lessonId: owned.lesson.id,
        packageUrl: stored.packageUrl,
        entryPoint: stored.entryPoint,
        scormVersion: stored.scormVersion,
      },
      update: {
        packageUrl: stored.packageUrl,
        entryPoint: stored.entryPoint,
        scormVersion: stored.scormVersion,
      },
    });

    if (owned.lesson.video) {
      await prisma.videoLesson.delete({ where: { lessonId: owned.lesson.id } });
      await deleteObject(videoKey(owned.lesson.id));
    }

    const uploaded = new Set(accepted.paths.map((path) => scormFileKey(owned.lesson.id, path)));
    const existing = await listKeys(stored.packageUrl);
    await deleteKeys(existing.filter((key) => !uploaded.has(key)));

    revalidatePath(lessonsPath(owned.course.id, owned.module.id));
    return {
      ok: true as const,
      folder: stored.packageUrl,
      entryPoint: stored.entryPoint,
      fileCount: accepted.paths.length,
    };
  } catch (error) {
    return { error: scormError(error) };
  }
}

export async function deleteLesson(courseId: string, moduleId: string, lessonId: string) {
  const owned = await ownedLesson(courseId, moduleId, lessonId);

  if (!owned.ok) {
    return { error: owned.error };
  }

  try {
    await deleteObject(videoKey(owned.lesson.id));
    await deleteKeys(await listKeys(scormFolder(owned.lesson.id)));
  } catch {
    return { error: "The lesson file could not be removed." };
  }

  await prisma.lesson.delete({
    where: { id: owned.lesson.id },
  });

  revalidatePath(lessonsPath(owned.course.id, owned.module.id));
  return { ok: true };
}

function acceptedScormPaths(paths: string[]): { paths: string[] } | { error: string } {
  const accepted: string[] = [];
  const seen = new Set<string>();

  for (const raw of paths) {
    const path = scormPackagePath(raw);

    if (!path || path !== raw || seen.has(path)) {
      return { error: "That file path is not allowed." };
    }

    seen.add(path);
    accepted.push(path);
  }

  return { paths: accepted };
}

async function readStoredScormPackage(lessonId: string, paths: string[]) {
  const manifestPath = paths
    .filter((path) => path.split("/").pop()?.toLowerCase() === "imsmanifest.xml")
    .sort((a, b) => a.length - b.length)[0];

  if (!manifestPath) {
    throw new Error("The SCORM package has no manifest.");
  }

  const manifestKey = scormFileKey(lessonId, manifestPath);
  const head = await objectHead(manifestKey);

  if (!head || head.size > 1024 * 1024) {
    throw new Error("The SCORM package has no manifest.");
  }

  const manifest = readScormManifest((await readObject(manifestKey)).toString("utf8"));
  const slash = manifestPath.lastIndexOf("/");
  const directory = slash === -1 ? "" : manifestPath.slice(0, slash);
  const entryPoint = directory ? `${directory}/${manifest.entryPoint}` : manifest.entryPoint;

  if (!paths.includes(entryPoint) || !(await objectExists(scormFileKey(lessonId, entryPoint)))) {
    throw new Error("The SCORM package has no start file.");
  }

  return {
    packageUrl: scormFolder(lessonId),
    entryPoint,
    scormVersion: manifest.scormVersion,
  };
}

function scormError(error: unknown) {
  if (error instanceof Error && /^(The SCORM|Upload the SCORM|That file path)/.test(error.message)) {
    return error.message;
  }

  return "The SCORM package could not be saved.";
}

import { NextResponse } from "next/server";

import { findEnrolledScormLesson } from "@/lib/scorm-access";
import { scormFileKey } from "@/lib/lesson-files";
import { createPlaybackUrl, objectHead, readObject } from "@/lib/storage";

const proxyLimit = 4 * 1024 * 1024;

function cleanPath(path: string) {
  return path.replaceAll("\\", "/").replace(/^\/+/, "");
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ lessonId: string; path: string[] }> },
) {
  const { lessonId, path } = await context.params;
  const lesson = await findEnrolledScormLesson(lessonId);

  if (!lesson) {
    return new NextResponse(null, { status: 404 });
  }

  const relative = cleanPath(path.join("/"));
  let key: string;

  try {
    key = scormFileKey(lesson.lessonId, relative);
  } catch {
    return new NextResponse(null, { status: 404 });
  }

  const head = await objectHead(key);

  if (!head) {
    return new NextResponse(null, { status: 404 });
  }

  const isStartFile = cleanPath(relative) === cleanPath(lesson.entryPoint);

  if (!isStartFile && head.size > proxyLimit) {
    const url = await createPlaybackUrl(key);
    return NextResponse.redirect(url, 302);
  }

  try {
    const bytes = await readObject(key);

    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": head.contentType,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "That file was not found.") {
      return new NextResponse(null, { status: 404 });
    }

    throw error;
  }
}

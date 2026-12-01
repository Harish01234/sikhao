import { NextResponse } from "next/server";

import { refreshEnrollment } from "@/lib/refresh-enrollment";
import { findEnrolledScormLesson } from "@/lib/scorm-access";
import { prisma } from "@/src/lib/prisma";
import { scormProgressSchema } from "@/zodschemas/scorm-progress-schema";

function saved(result: boolean) {
  return NextResponse.json({ result, errorCode: result ? 0 : 101 }, { status: result ? 200 : 400 });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ lessonId: string }> },
) {
  const { lessonId } = await context.params;
  const lesson = await findEnrolledScormLesson(lessonId);

  if (!lesson) {
    return NextResponse.json({ result: false, errorCode: 101 }, { status: 404 });
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return saved(false);
  }

  const parsed = scormProgressSchema.safeParse(body);

  if (!parsed.success) {
    return saved(false);
  }

  const isCompleted = parsed.data.completionStatus === "completed" || parsed.data.completionStatus === "passed";

  const progress = await prisma.lessonProgress.upsert({
    where: {
      userId_lessonId: {
        userId: lesson.userId,
        lessonId: lesson.lessonId,
      },
    },
    create: {
      userId: lesson.userId,
      lessonId: lesson.lessonId,
      isCompleted,
    },
    update: {
      isCompleted,
    },
    select: { id: true },
  });

  await prisma.scormProgress.upsert({
    where: { lessonProgressId: progress.id },
    create: {
      lessonProgressId: progress.id,
      completionStatus: parsed.data.completionStatus,
      score: parsed.data.score,
      location: parsed.data.location,
      suspendData: parsed.data.suspendData,
    },
    update: {
      completionStatus: parsed.data.completionStatus,
      score: parsed.data.score,
      location: parsed.data.location,
      suspendData: parsed.data.suspendData,
    },
  });

  await refreshEnrollment(lesson.userId, lesson.lessonId);

  return saved(true);
}

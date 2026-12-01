"use server";

import { revalidatePath } from "next/cache";

import { getAuthSession } from "@/lib/auth-redirect";
import { refreshEnrollment } from "@/lib/refresh-enrollment";
import { prisma } from "@/src/lib/prisma";

export async function markVideoComplete(courseId: string, lessonId: string) {
  const session = await getAuthSession();

  if (session?.user.role !== "learner" || !courseId || !lessonId) {
    return;
  }

  const lesson = await prisma.lesson.findFirst({
    where: {
      id: lessonId,
      type: "video",
      module: { courseId },
    },
    select: { id: true },
  });

  if (!lesson) {
    return;
  }

  const enrollment = await prisma.courseEnrollment.findUnique({
    where: {
      learnerId_courseId: {
        learnerId: session.user.id,
        courseId,
      },
    },
    select: { status: true },
  });

  if (!enrollment || (enrollment.status !== "active" && enrollment.status !== "completed")) {
    return;
  }

  await prisma.lessonProgress.upsert({
    where: {
      userId_lessonId: {
        userId: session.user.id,
        lessonId: lesson.id,
      },
    },
    create: {
      userId: session.user.id,
      lessonId: lesson.id,
      isCompleted: true,
    },
    update: {
      isCompleted: true,
    },
  });

  await refreshEnrollment(session.user.id, lesson.id);
  revalidatePath(`/learner/courses/${courseId}`);
  revalidatePath(`/learner/courses/${courseId}/lessons/${lessonId}`);
  revalidatePath("/learner/dashboard");
}

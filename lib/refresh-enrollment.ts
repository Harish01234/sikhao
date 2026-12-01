import { revalidatePath } from "next/cache";

import { prisma } from "@/src/lib/prisma";

export async function refreshEnrollment(userId: string, lessonId: string) {
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    select: { module: { select: { courseId: true } } },
  });

  if (!lesson) {
    return;
  }

  const courseId = lesson.module.courseId;
  const enrollment = await prisma.courseEnrollment.findUnique({
    where: {
      learnerId_courseId: {
        learnerId: userId,
        courseId,
      },
    },
    select: { id: true, status: true },
  });

  if (!enrollment || enrollment.status === "cancelled") {
    return;
  }

  const total = await prisma.lesson.count({
    where: { module: { courseId } },
  });
  const done = await prisma.lessonProgress.count({
    where: {
      userId,
      isCompleted: true,
      lesson: { module: { courseId } },
    },
  });
  const status = total > 0 && done === total ? "completed" : "active";

  if (enrollment.status !== status) {
    await prisma.courseEnrollment.update({
      where: { id: enrollment.id },
      data: { status },
    });
  }

  revalidatePath(`/learner/courses/${courseId}`);
  revalidatePath("/learner/dashboard");
}

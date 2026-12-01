import { getAuthSession } from "@/lib/auth-redirect";
import { prisma } from "@/src/lib/prisma";

export async function findEnrolledScormLesson(lessonId: string) {
  const session = await getAuthSession();

  if (session?.user.role !== "learner" || !lessonId) {
    return null;
  }

  const lesson = await prisma.lesson.findFirst({
    where: { id: lessonId, type: "scorm" },
    select: {
      id: true,
      module: { select: { courseId: true } },
      scorm: { select: { entryPoint: true } },
    },
  });

  if (!lesson?.scorm) {
    return null;
  }

  const enrollment = await prisma.courseEnrollment.findUnique({
    where: {
      learnerId_courseId: {
        learnerId: session.user.id,
        courseId: lesson.module.courseId,
      },
    },
    select: { status: true },
  });

  if (!enrollment || (enrollment.status !== "active" && enrollment.status !== "completed")) {
    return null;
  }

  return {
    userId: session.user.id,
    lessonId: lesson.id,
    entryPoint: lesson.scorm.entryPoint,
  };
}

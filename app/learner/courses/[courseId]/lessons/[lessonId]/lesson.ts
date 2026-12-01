import { getAuthSession } from "@/lib/auth-redirect"
import { createPlaybackUrl } from "@/lib/storage"
import { prisma } from "@/src/lib/prisma"
import type { ScormPackageVersion } from "@/lib/scorm-manifest"
import type { ScormProgressInput } from "@/zodschemas/scorm-progress-schema"

export type MyVideoLesson = {
  title: string
  type: "video"
  playbackUrl: string | null
  isCompleted: boolean
}

export type MyScormLesson = {
  title: string
  type: "scorm"
  entryPoint: string | null
  scormVersion: ScormPackageVersion | null
  progress: ScormProgressInput | null
}

export async function getMyLesson(
  courseId: string,
  lessonId: string,
): Promise<MyVideoLesson | MyScormLesson | null> {
  const session = await getAuthSession()

  if (session?.user.role !== "learner" || !courseId || !lessonId) {
    return null
  }

  const enrollment = await prisma.courseEnrollment.findUnique({
    where: {
      learnerId_courseId: {
        learnerId: session.user.id,
        courseId,
      },
    },
    select: { status: true },
  })

  if (!enrollment || (enrollment.status !== "active" && enrollment.status !== "completed")) {
    return null
  }

  const lesson = await prisma.lesson.findFirst({
    where: {
      id: lessonId,
      module: { courseId },
    },
    select: {
      title: true,
      type: true,
      video: { select: { videoUrl: true } },
      scorm: { select: { entryPoint: true, scormVersion: true } },
      progress: {
        where: { userId: session.user.id },
        take: 1,
        select: {
          isCompleted: true,
          scormProgress: {
            select: {
              completionStatus: true,
              score: true,
              location: true,
              suspendData: true,
            },
          },
        },
      },
    },
  })

  if (!lesson) {
    return null
  }

  if (lesson.type === "scorm") {
    const saved = lesson.progress[0]?.scormProgress

    return {
      title: lesson.title,
      type: "scorm",
      entryPoint: lesson.scorm?.entryPoint ?? null,
      scormVersion: lesson.scorm?.scormVersion ?? null,
      progress: saved
        ? {
            completionStatus: saved.completionStatus,
            score: saved.score === null ? null : Number(saved.score),
            location: saved.location,
            suspendData: saved.suspendData,
          }
        : null,
    }
  }

  const isCompleted = lesson.progress[0]?.isCompleted ?? false

  if (!lesson.video) {
    return { title: lesson.title, type: "video", playbackUrl: null, isCompleted }
  }

  const playbackUrl = await createPlaybackUrl(lesson.video.videoUrl)

  return { title: lesson.title, type: "video", playbackUrl, isCompleted }
}

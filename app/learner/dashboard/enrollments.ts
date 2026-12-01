import { getAuthSession } from "@/lib/auth-redirect"
import { prisma } from "@/src/lib/prisma"

export type EnrolledCourse = {
  id: string
  title: string
  description: string
  instructorName: string
  price: number
  status: "active" | "completed"
  lessonCount: number
  completedLessonCount: number
}

export type CourseLesson = {
  id: string
  title: string
  type: "video" | "scorm"
  isCompleted: boolean
}

export type CourseModule = {
  id: string
  title: string
  isCompleted: boolean
  lessons: CourseLesson[]
}

export type MyCourse = EnrolledCourse & {
  modules: CourseModule[]
}

export async function listMyCourses(): Promise<EnrolledCourse[]> {
  const session = await getAuthSession()

  if (session?.user.role !== "learner") {
    return []
  }

  const rows = await prisma.courseEnrollment.findMany({
    where: {
      learnerId: session.user.id,
      status: { in: ["active", "completed"] },
    },
    orderBy: { createdAt: "desc" },
    select: {
      status: true,
      price: true,
      course: {
        select: {
          id: true,
          title: true,
          description: true,
          instructor: { select: { name: true } },
          modules: {
            select: {
              lessons: {
                select: {
                  progress: {
                    where: { userId: session.user.id, isCompleted: true },
                    select: { id: true },
                  },
                },
              },
            },
          },
        },
      },
    },
  })

  return rows.map((row) => {
    const lessons = row.course.modules.flatMap((module) => module.lessons)

    return {
      id: row.course.id,
      title: row.course.title,
      description: row.course.description ?? "",
      instructorName: row.course.instructor.name,
      price: Number(row.price),
      status: row.status === "completed" ? "completed" : "active",
      lessonCount: lessons.length,
      completedLessonCount: lessons.filter((lesson) => lesson.progress.length > 0).length,
    }
  })
}

export async function getMyCourse(courseId: string): Promise<MyCourse | null> {
  const session = await getAuthSession()

  if (session?.user.role !== "learner" || !courseId) {
    return null
  }

  const row = await prisma.courseEnrollment.findUnique({
    where: {
      learnerId_courseId: {
        learnerId: session.user.id,
        courseId,
      },
    },
    select: {
      status: true,
      price: true,
      course: {
        select: {
          id: true,
          title: true,
          description: true,
          instructor: { select: { name: true } },
          modules: {
            orderBy: { position: "asc" },
            select: {
              id: true,
              title: true,
              lessons: {
                orderBy: { position: "asc" },
                select: {
                  id: true,
                  title: true,
                  type: true,
                  progress: {
                    where: { userId: session.user.id },
                    take: 1,
                    select: { isCompleted: true },
                  },
                },
              },
            },
          },
        },
      },
    },
  })

  if (!row || (row.status !== "active" && row.status !== "completed")) {
    return null
  }

  const modules = row.course.modules.map((module) => {
    const lessons = module.lessons.map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      type: lesson.type,
      isCompleted: lesson.progress[0]?.isCompleted ?? false,
    }))

    return {
      id: module.id,
      title: module.title,
      isCompleted: lessons.length > 0 && lessons.every((lesson) => lesson.isCompleted),
      lessons,
    }
  })
  const lessons = modules.flatMap((module) => module.lessons)

  return {
    id: row.course.id,
    title: row.course.title,
    description: row.course.description ?? "",
    instructorName: row.course.instructor.name,
    price: Number(row.price),
    status: row.status,
    lessonCount: lessons.length,
    completedLessonCount: lessons.filter((lesson) => lesson.isCompleted).length,
    modules,
  }
}

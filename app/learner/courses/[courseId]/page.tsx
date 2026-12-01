import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowLeft, Play } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { cn } from "@/lib/utils"

import { getMyCourse } from "../../dashboard/enrollments"

export const instant = false

export default async function LearnerCoursePage({
  params,
}: {
  params: Promise<{ courseId: string }>
}) {
  const { courseId } = await params
  const course = await getMyCourse(courseId)

  if (!course) {
    redirect("/learner/dashboard")
  }

  const lessonCount = course.modules.reduce(
    (total, module) => total + module.lessons.length,
    0,
  )

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-10">
      <div className="flex flex-col gap-5">
        <Link
          href="/learner/dashboard"
          className={cn(buttonVariants({ variant: "outline" }), "h-11 w-fit")}
        >
          <ArrowLeft />
          Back to my courses
        </Link>
        <div className="flex flex-col gap-2">
          <Badge
            variant="outline"
            className={cn(
              "h-5 px-2 text-xs",
              course.status === "completed"
                ? "border-primary/30 bg-primary/10 text-primary"
                : "border-border bg-muted text-muted-foreground",
            )}
          >
            {course.status === "completed" ? "Completed" : "In progress"}
          </Badge>
          <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground">
            {course.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {course.instructorName}
            {" · "}
            {course.modules.length}{" "}
            {course.modules.length === 1 ? "module" : "modules"}
            {" · "}
            {lessonCount} {lessonCount === 1 ? "lesson" : "lessons"}
          </p>
          <p className="max-w-2xl pt-1 text-sm leading-6 text-muted-foreground">
            {course.description || "No description yet"}
          </p>
        </div>
      </div>
      {course.modules.length === 0 ? (
        <Card className="rounded-2xl border border-border bg-card shadow-md ring-0">
          <Empty className="border-0 py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Play />
              </EmptyMedia>
              <EmptyTitle className="text-lg text-foreground">No modules yet</EmptyTitle>
              <EmptyDescription>This course has no lessons yet.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </Card>
      ) : (
        <div className="flex flex-col gap-6">
          {course.modules.map((module, index) => (
            <Card
              key={module.id}
              className="gap-0 overflow-hidden rounded-2xl border border-border bg-card py-0 shadow-md ring-0"
            >
              <CardHeader className="border-b border-border py-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-muted-foreground">
                      Module {index + 1}
                    </p>
                    <CardTitle className="text-lg font-semibold text-balance text-foreground">
                      {module.title}
                    </CardTitle>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant="outline"
                      className={cn(
                        "h-5 px-2 text-xs",
                        module.isCompleted
                          ? "border-primary/30 bg-primary/10 text-primary"
                          : "border-border bg-muted text-muted-foreground",
                      )}
                    >
                      {module.isCompleted ? "Completed" : "In progress"}
                    </Badge>
                    <p className="text-sm text-muted-foreground">
                      {module.lessons.length}{" "}
                      {module.lessons.length === 1 ? "lesson" : "lessons"}
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="px-0">
                {module.lessons.length === 0 ? (
                  <p className="px-4 py-4 text-sm text-muted-foreground">No lessons yet.</p>
                ) : (
                  <div className="divide-y divide-border">
                    {module.lessons.map((lesson, lessonIndex) => (
                      <div
                        key={lesson.id}
                        className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center"
                      >
                        <div className="flex min-w-0 items-start gap-3 sm:flex-1 sm:items-center">
                          <span className="w-5 shrink-0 pt-0.5 text-sm text-muted-foreground sm:pt-0">
                            {lessonIndex + 1}
                          </span>
                          <div className="flex min-w-0 flex-1 flex-col gap-2">
                            <p className="text-sm font-medium text-balance text-foreground">
                              {lesson.title}
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge
                                variant="outline"
                                className={cn(
                                  "h-5 px-2 text-xs",
                                  lesson.isCompleted
                                    ? "border-primary/30 bg-primary/10 text-primary"
                                    : "border-border bg-muted text-muted-foreground",
                                )}
                              >
                                {lesson.isCompleted ? "Completed" : "In progress"}
                              </Badge>
                              <Badge
                                variant="outline"
                                className="h-5 border-border bg-muted px-2 text-xs text-muted-foreground"
                              >
                                {lesson.type === "video" ? "Video" : "SCORM"}
                              </Badge>
                            </div>
                          </div>
                        </div>
                        <Link
                          href={`/learner/courses/${course.id}/lessons/${lesson.id}`}
                          className={cn(
                            buttonVariants(),
                            "h-11 w-full bg-primary text-primary-foreground shadow-none hover:bg-primary/90 sm:w-auto",
                          )}
                        >
                          <Play className="size-4 fill-current" />
                          Open lesson
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

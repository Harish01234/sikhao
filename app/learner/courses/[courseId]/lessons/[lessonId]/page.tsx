import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowLeft } from "lucide-react"

import { Button, buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { cn } from "@/lib/utils"

import { markVideoComplete } from "./actions"
import { getMyLesson } from "./lesson"
import { ScormPlayer } from "./scorm-player"
import { VideoPlayer } from "./video-player"

export const instant = false

export default async function LearnerLessonPage({
  params,
}: {
  params: Promise<{ courseId: string; lessonId: string }>
}) {
  const { courseId, lessonId } = await params
  const lesson = await getMyLesson(courseId, lessonId)

  if (!lesson) {
    redirect(`/learner/courses/${courseId}`)
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <Link
        href={`/learner/courses/${courseId}`}
        className={cn(buttonVariants({ variant: "outline" }), "h-11 w-fit")}
      >
        <ArrowLeft />
        Back to course
      </Link>
      <h1 className="font-heading text-3xl font-bold tracking-tight text-balance text-foreground">
        {lesson.title}
      </h1>
      {lesson.type === "scorm" ? (
        lesson.entryPoint && lesson.scormVersion ? (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">
              Progress is saved as you use the lesson.
            </p>
            <ScormPlayer
              lessonId={lessonId}
              title={lesson.title}
              entryPoint={lesson.entryPoint}
              version={lesson.scormVersion}
              progress={lesson.progress}
            />
          </div>
        ) : (
          <Card className="rounded-2xl border border-border bg-card shadow-md ring-0">
            <CardHeader>
              <CardTitle>SCORM</CardTitle>
              <CardDescription>The SCORM package is not ready yet.</CardDescription>
            </CardHeader>
          </Card>
        )
      ) : lesson.playbackUrl ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            Watch the video, then use Mark as completed.
          </p>
          <VideoPlayer url={lesson.playbackUrl} title={lesson.title} />
          <form action={markVideoComplete.bind(null, courseId, lessonId)}>
            <Button type="submit" className="h-11" disabled={lesson.isCompleted}>
              {lesson.isCompleted ? "Completed" : "Mark as completed"}
            </Button>
          </form>
        </div>
      ) : (
        <Card className="rounded-2xl border border-border bg-card shadow-md ring-0">
          <CardHeader>
            <CardTitle>Video</CardTitle>
            <CardDescription>This video is not ready yet.</CardDescription>
          </CardHeader>
        </Card>
      )}
    </div>
  )
}

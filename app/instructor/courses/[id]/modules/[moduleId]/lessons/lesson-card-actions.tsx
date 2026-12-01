"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

import { deleteLesson } from "./actions";

export function LessonCardActions({
  courseId,
  moduleId,
  lessonId,
  title,
}: {
  courseId: string;
  moduleId: string;
  lessonId: string;
  title: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [open, setOpen] = useState(false);

  async function onDelete() {
    setOpen(false);
    setError(null);
    setPending(true);

    const result = await deleteLesson(courseId, moduleId, lessonId);

    if (result && "error" in result && result.error) {
      setError(result.error);
      toast.add({ title: result.error, type: "error" });
      setPending(false);
      return;
    }

    toast.add({ title: "Lesson deleted.", type: "success" });
    router.refresh();
  }

  return (
    <div className="flex w-full flex-col items-stretch gap-2 sm:w-auto sm:items-end">
      <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
        <Link
          href={`/instructor/courses/${courseId}/modules/${moduleId}/lessons/${lessonId}/edit`}
          aria-label={`Edit ${title}`}
          className={cn(buttonVariants({ variant: "outline" }), "h-11 w-full sm:w-auto")}
        >
          <Pencil />
          Edit
        </Link>
        <AlertDialog open={open} onOpenChange={setOpen}>
          <Button
            type="button"
            variant="outline"
            aria-label={`Delete ${title}`}
            disabled={pending}
            onClick={() => setOpen(true)}
            className="h-11 w-full text-foreground transition-colors duration-150 hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive sm:w-auto"
          >
            <Trash2 />
            Delete
          </Button>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this lesson?</AlertDialogTitle>
              <AlertDialogDescription>{title} will be removed.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
              <AlertDialogAction variant="destructive" disabled={pending} onClick={onDelete}>
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Pencil, Trash2 } from "lucide-react";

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

import { deleteModule } from "./actions";

export function ModuleCardActions({
  courseId,
  moduleId,
  title,
}: {
  courseId: string;
  moduleId: string;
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

    const result = await deleteModule(courseId, moduleId);

    if (result && "error" in result && result.error) {
      setError(result.error);
      toast.add({ title: result.error, type: "error" });
      setPending(false);
      return;
    }

    toast.add({ title: "Module deleted.", type: "success" });
    router.refresh();
  }

  return (
    <div className="flex flex-col items-stretch gap-2 sm:items-end">
      <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
        <Link
          href={`/instructor/courses/${courseId}/modules/${moduleId}/lessons`}
          className={cn(
            buttonVariants(),
            "h-11 w-full bg-primary hover:bg-primary hover:brightness-125 sm:w-auto",
          )}
        >
          Lessons
          <ArrowRight />
        </Link>
        <Link
          href={`/instructor/courses/${courseId}/modules/${moduleId}/edit`}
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
              <AlertDialogTitle>Delete this module?</AlertDialogTitle>
              <AlertDialogDescription>
                {title} and its lessons will be removed.
              </AlertDialogDescription>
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

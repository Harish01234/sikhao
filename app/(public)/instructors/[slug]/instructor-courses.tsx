"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { enrollInCourse } from "@/app/(public)/course/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";

const cardClass =
  "gap-0 overflow-hidden rounded-2xl border border-border bg-card pt-0 shadow-lg ring-0 transition-all duration-150 hover:-translate-y-0.5 hover:border-primary/60 md:h-full";

export function InstructorCourses({
  courses,
}: {
  courses: { id: string; title: string; description: string; price: number }[];
}) {
  const router = useRouter();
  const [enrollingId, setEnrollingId] = useState<string | null>(null);

  async function onEnroll(courseId: string) {
    setEnrollingId(courseId);
    const result = await enrollInCourse({ courseId });

    if (!result.ok) {
      toast.add({ title: result.error, type: "error" });
      setEnrollingId(null);
      return;
    }

    toast.add({ title: "Enrolled.", type: "success" });
    router.push("/learner/dashboard");
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-heading text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
        Courses
      </h2>
      {courses.length === 0 ? (
        <Card className={cardClass}>
          <CardContent className="py-8">
            <p className="text-sm text-muted-foreground">No courses yet.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {courses.map((course) => {
            const initial = course.title.trim().charAt(0).toUpperCase() || "?";

            return (
              <Card key={course.id} className={cardClass}>
                <div className="relative flex h-36 items-center justify-center bg-primary/10">
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,color-mix(in_oklab,var(--primary),transparent_45%),transparent_72%)]" />
                  <span className="relative flex size-14 items-center justify-center rounded-full bg-primary text-2xl font-semibold text-primary-foreground shadow-lg">
                    {initial}
                  </span>
                  <Badge
                    className={
                      course.price === 0
                        ? "absolute top-3 right-3 bg-background text-foreground"
                        : "absolute top-3 right-3 shadow-[0_0_24px_color-mix(in_oklab,var(--primary),white_20%)]"
                    }
                  >
                    {coursePrice(course.price)}
                  </Badge>
                </div>
                <CardHeader className="pt-4">
                  <CardTitle className="line-clamp-2 min-h-14 text-lg font-semibold text-foreground">
                    {course.title}
                  </CardTitle>
                </CardHeader>
                <CardContent className="pb-0">
                  <p className="line-clamp-3 min-h-[4.5rem] text-sm leading-6 text-muted-foreground">
                    {course.description || "No description yet."}
                  </p>
                </CardContent>
                <div className="mt-auto border-t border-border p-4">
                  <Button
                    type="button"
                    className="h-11 w-full bg-primary hover:bg-primary hover:brightness-125"
                    disabled={enrollingId === course.id}
                    onClick={() => onEnroll(course.id)}
                  >
                    {enrollingId === course.id ? (
                      <>
                        <Spinner />
                        Enrolling...
                      </>
                    ) : (
                      "Enroll"
                    )}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}

function coursePrice(price: number) {
  if (!Number.isFinite(price) || price === 0) {
    return "Free";
  }

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(price);
}

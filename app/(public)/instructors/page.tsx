import Link from "next/link";

import { listPublicInstructors } from "./[slug]/actions";
import { Footer } from "../footer";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const instant = false;

const cardClass =
  "gap-0 overflow-hidden rounded-2xl border border-border bg-card pt-0 shadow-lg ring-0 transition-all duration-150 hover:-translate-y-0.5 hover:border-primary/60 md:h-full";

export default async function InstructorsPage() {
  const instructors = await listPublicInstructors();

  return (
    <main className="flex flex-1 flex-col bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-10">
        <div className="flex flex-col gap-2">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            People
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground">
              Instructors
            </h1>
            <p className="text-sm text-muted-foreground">
              {instructors.length === 1 ? "1 instructor" : `${instructors.length} instructors`}
            </p>
          </div>
        </div>
        {instructors.length === 0 ? (
          <Card className={cardClass}>
            <CardHeader className="py-8">
              <CardTitle>No instructors yet</CardTitle>
              <p className="text-sm text-muted-foreground">
                Public instructor profiles will show up here.
              </p>
            </CardHeader>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {instructors.map((instructor) => {
              const initial = instructor.name.trim().charAt(0).toUpperCase() || "?";

              return (
                <Card key={instructor.slug} className={cardClass}>
                  <div className="relative flex h-40 items-end justify-center bg-primary/10 pb-0">
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,color-mix(in_oklab,var(--primary),transparent_55%),transparent_70%)]" />
                    <Avatar className="relative size-24 translate-y-8 shadow-lg ring-4 ring-card">
                      {instructor.imageUrl ? <AvatarImage src={instructor.imageUrl} alt="" /> : null}
                      <AvatarFallback className="bg-primary text-2xl text-primary-foreground">
                        {initial}
                      </AvatarFallback>
                    </Avatar>
                  </div>
                  <CardHeader className="items-center pt-12 text-center">
                    <CardTitle className="line-clamp-1 text-lg font-semibold text-foreground">
                      {instructor.name}
                    </CardTitle>
                    <p className="line-clamp-2 min-h-10 text-sm text-muted-foreground">
                      {instructor.headline || "Instructor on Sikhao"}
                    </p>
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col items-center gap-4 pb-4">
                    {instructor.expertise.length > 0 ? (
                      <div className="flex flex-wrap justify-center gap-2">
                        {instructor.expertise.map((item) => (
                          <Badge key={item} variant="secondary" className="h-7 px-3 text-sm">
                            {item}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        {instructor.experienceYears
                          ? `${instructor.experienceYears} ${instructor.experienceYears === 1 ? "year" : "years"} of experience`
                          : "Teaches on Sikhao"}
                      </p>
                    )}
                    <Link
                      href={`/instructors/${instructor.slug}`}
                      className={cn(
                        buttonVariants(),
                        "mt-auto h-11 w-full bg-primary hover:bg-primary hover:brightness-125",
                      )}
                    >
                      View profile
                    </Link>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
      <Footer />
    </main>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight } from "lucide-react";

import { getInstructorProfile } from "./actions";
import { InstructorCourses } from "./instructor-courses";
import { Footer } from "../../footer";
import { VideoPlayer } from "@/app/learner/courses/[courseId]/lessons/[lessonId]/video-player";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const instant = false;

const cardClass = "rounded-2xl border border-border bg-card shadow-lg ring-0";

export default async function InstructorPublicProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const profile = await getInstructorProfile(slug);

  if (!profile) {
    redirect("/");
  }

  const initial = profile.name.trim().charAt(0).toUpperCase() || "?";
  const links = [
    { label: "Website", href: profile.website },
    { label: "LinkedIn", href: profile.linkedin },
    { label: "GitHub", href: profile.github },
    { label: "YouTube", href: profile.youtube },
    { label: "X", href: profile.twitter },
  ].filter((item): item is { label: string; href: string } => Boolean(item.href));
  const hasTopics = profile.expertise.length > 0 || profile.languages.length > 0;

  return (
    <main className="flex flex-1 flex-col bg-background text-foreground">
      <section className="border-b border-border bg-primary/10">
        <div className="mx-auto flex w-full max-w-5xl flex-col items-center gap-6 px-4 py-8 text-center sm:py-12 md:flex-row md:items-center md:gap-8 md:text-left">
          <Avatar className="size-28 shadow-lg ring-4 ring-background sm:size-32 md:size-36">
            {profile.imageUrl ? <AvatarImage src={profile.imageUrl} alt="" /> : null}
            <AvatarFallback className="bg-primary text-3xl text-primary-foreground sm:text-4xl">
              {initial}
            </AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-1 flex-col items-center gap-3 md:items-start">
            <div className="flex flex-wrap items-center justify-center gap-2 md:justify-start">
              <Badge>Instructor</Badge>
              {profile.experienceYears ? (
                <Badge variant="secondary" className="h-7 px-3 text-sm">
                  {profile.experienceYears}{" "}
                  {profile.experienceYears === 1 ? "year" : "years"} of experience
                </Badge>
              ) : null}
            </div>
            <h1 className="font-heading text-3xl font-bold tracking-tight text-balance text-foreground sm:text-4xl md:text-5xl">
              {profile.name}
            </h1>
            {profile.headline ? (
              <p className="max-w-2xl text-base text-muted-foreground sm:text-lg">{profile.headline}</p>
            ) : null}
          </div>
          {profile.isOwner ? (
            <Link
              href="/instructor/profile"
              className={cn(
                buttonVariants(),
                "h-11 w-full max-w-xs bg-primary hover:bg-primary hover:brightness-125 md:w-auto md:self-center",
              )}
            >
              Edit profile
            </Link>
          ) : null}
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:gap-8 sm:py-12">
        {hasTopics ? (
          <div
            className={cn(
              "grid grid-cols-1 gap-4",
              profile.expertise.length > 0 && profile.languages.length > 0 && "sm:grid-cols-2",
            )}
          >
            {profile.expertise.length > 0 ? (
              <Card className={cardClass}>
                <CardHeader>
                  <CardTitle>Expertise</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {profile.expertise.map((item) => (
                      <Badge key={item} className="h-7 px-3 text-sm">
                        {item}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ) : null}
            {profile.languages.length > 0 ? (
              <Card className={cardClass}>
                <CardHeader>
                  <CardTitle>Languages</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {profile.languages.map((item) => (
                      <Badge key={item} variant="outline" className="h-7 px-3 text-sm">
                        {item}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ) : null}
          </div>
        ) : null}

        <InstructorCourses courses={profile.courses} />

        {profile.bio ? (
          <Card className={cardClass}>
            <CardHeader>
              <CardTitle className="text-xl sm:text-2xl">About</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="max-w-3xl text-base leading-7 whitespace-pre-line text-foreground">{profile.bio}</p>
            </CardContent>
          </Card>
        ) : null}

        {profile.videoUrl ? (
          <section className="flex flex-col gap-3">
            <h2 className="font-heading text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              Introduction
            </h2>
            <VideoPlayer url={profile.videoUrl} title={`${profile.name} intro`} />
          </section>
        ) : null}

        {links.length > 0 ? (
          <section className="flex flex-col gap-3">
            <h2 className="font-heading text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              Links
            </h2>
            <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-3">
              {links.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noreferrer"
                  className={cn(buttonVariants({ variant: "outline" }), "h-11 w-full justify-between")}
                >
                  {item.label}
                  <ArrowUpRight />
                </a>
              ))}
            </div>
          </section>
        ) : null}
      </div>
      <Footer />
    </main>
  );
}

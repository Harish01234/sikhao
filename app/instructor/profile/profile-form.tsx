"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useForm, useFormContext } from "react-hook-form";

import {
  prepareIntroVideoUpload,
  prepareProfileImageUpload,
  saveInstructorProfile,
  saveIntroVideo,
  saveProfileImage,
} from "@/app/(public)/instructors/[slug]/actions";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { instructorProfileFormSchema, type InstructorProfileInput } from "@/zodschemas/instructor-profile-schema";

const fieldClass =
  "h-11 rounded-lg bg-input/30 transition-colors duration-150 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/50 aria-invalid:border-destructive";

const imageTypes: Record<string, string> = {
  "image/jpeg": "image/jpeg",
  "image/png": "image/png",
  "image/webp": "image/webp",
};

type ProfileValues = {
  slug: string;
  headline: string | null;
  bio: string | null;
  expertise: string[];
  languages: string[];
  experienceYears: number | null;
  website: string | null;
  linkedin: string | null;
  github: string | null;
  youtube: string | null;
  twitter: string | null;
  isPublic: boolean;
};

export function ProfileForm({
  name,
  imageUrl,
  videoUrl,
  profile,
}: {
  name: string;
  imageUrl: string | null;
  videoUrl: string | null;
  profile: ProfileValues | null;
}) {
  const router = useRouter();
  const imageRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<"idle" | "saving" | "uploading">("idle");
  const form = useForm<InstructorProfileInput>({
    resolver: zodResolver(instructorProfileFormSchema),
    defaultValues: {
      headline: profile?.headline ?? "",
      bio: profile?.bio ?? "",
      expertise: profile?.expertise.join(", ") ?? "",
      languages: profile?.languages.join(", ") ?? "",
      experienceYears: profile?.experienceYears ?? null,
      website: profile?.website ?? "",
      linkedin: profile?.linkedin ?? "",
      github: profile?.github ?? "",
      youtube: profile?.youtube ?? "",
      twitter: profile?.twitter ?? "",
      isPublic: profile?.isPublic ?? true,
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    const image = imageRef.current?.files?.[0];
    const video = videoRef.current?.files?.[0];
    form.clearErrors("root");

    if (image && !imageTypes[image.type]) {
      report("Choose a JPG, PNG, or WebP photo.");
      return;
    }

    if (video && !video.name.toLowerCase().endsWith(".mp4")) {
      report("Choose an MP4 video.");
      return;
    }

    setPhase("saving");

    try {
      const saved = await saveInstructorProfile(values);

      if ("error" in saved) {
        report(saved.error);
        return;
      }

      if (image) {
        setPhase("uploading");
        const upload = await prepareProfileImageUpload(image.type);

        if ("error" in upload) {
          report(upload.error);
          return;
        }

        await putFile(upload.url, image, image.type);
        const stored = await saveProfileImage();

        if ("error" in stored) {
          report(stored.error);
          return;
        }
      }

      if (video) {
        setPhase("uploading");
        const upload = await prepareIntroVideoUpload();

        if ("error" in upload) {
          report(upload.error);
          return;
        }

        await putFile(upload.url, video, "video/mp4");
        const stored = await saveIntroVideo();

        if ("error" in stored) {
          report(stored.error);
          return;
        }
      }

      if (imageRef.current) {
        imageRef.current.value = "";
      }

      if (videoRef.current) {
        videoRef.current.value = "";
      }

      toast.add({ title: "Profile saved.", type: "success" });
      router.refresh();
    } catch {
      report("The profile could not be saved.");
    } finally {
      setPhase("idle");
    }
  });

  function report(message: string) {
    form.setError("root", { message });
    toast.add({ title: message, type: "error" });
    setPhase("idle");
  }

  const initial = name.trim().charAt(0).toUpperCase() || "?";

  return (
    <Card className="w-full rounded-2xl border border-border bg-card shadow-lg ring-0">
      <CardHeader>
        <CardTitle>Your profile</CardTitle>
        <CardDescription>
          This is what learners see when they open your public page.
        </CardDescription>
      </CardHeader>
      <Form {...form}>
        <form onSubmit={onSubmit}>
          <CardContent className="flex flex-col gap-6">
            <div className="flex items-center gap-4">
              <Avatar className="size-16">
                {imageUrl ? <AvatarImage src={imageUrl} alt="" /> : null}
                <AvatarFallback className="bg-primary text-lg text-primary-foreground">
                  {initial}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate font-medium text-foreground">{name}</p>
                {profile?.slug ? (
                  <Link
                    href={`/instructors/${profile.slug}`}
                    className="text-sm text-primary underline-offset-4 hover:underline"
                  >
                    /instructors/{profile.slug}
                  </Link>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Save once to get your public link.
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="profile-photo">Profile photo</Label>
              <Input
                ref={imageRef}
                id="profile-photo"
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                disabled={phase !== "idle"}
                className={fieldClass}
              />
              <p className="text-sm text-muted-foreground">JPG, PNG, or WebP. Saving replaces the current photo.</p>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="profile-video">Intro video</Label>
              <Input
                ref={videoRef}
                id="profile-video"
                type="file"
                accept=".mp4,video/mp4"
                disabled={phase !== "idle"}
                className={fieldClass}
              />
              <p className="text-sm text-muted-foreground">
                {videoUrl ? "An intro video is saved. Choose a new MP4 to replace it." : "Optional MP4."}
              </p>
            </div>
            <FormField
              control={form.control}
              name="headline"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Headline</FormLabel>
                  <FormControl>
                    <Input className={fieldClass} placeholder="What you teach" {...field} value={field.value ?? ""} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="bio"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Bio</FormLabel>
                  <FormControl>
                    <Textarea
                      className="min-h-28 rounded-lg bg-input/30"
                      placeholder="A short introduction"
                      {...field}
                      value={field.value ?? ""}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="expertise"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Expertise</FormLabel>
                  <FormControl>
                    <Input className={fieldClass} placeholder="Yoga, Anatomy" {...field} />
                  </FormControl>
                  <FormDescription>Separate topics with commas.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="languages"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Languages</FormLabel>
                  <FormControl>
                    <Input className={fieldClass} placeholder="English, Hindi" {...field} />
                  </FormControl>
                  <FormDescription>Separate languages with commas.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="experienceYears"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Years of experience</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min="0"
                      step="1"
                      className={fieldClass}
                      name={field.name}
                      ref={field.ref}
                      value={typeof field.value === "number" && !Number.isNaN(field.value) ? field.value : ""}
                      onBlur={field.onBlur}
                      onChange={(event) =>
                        field.onChange(event.target.value === "" ? null : event.target.valueAsNumber)
                      }
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <LinkField name="website" label="Website" placeholder="https://example.com" />
            <LinkField name="linkedin" label="LinkedIn" placeholder="https://www.linkedin.com/in/name" />
            <LinkField name="github" label="GitHub" placeholder="https://github.com/name" />
            <LinkField name="youtube" label="YouTube" placeholder="https://www.youtube.com/@name" />
            <LinkField name="twitter" label="X" placeholder="https://x.com/name" />
            <FormField
              control={form.control}
              name="isPublic"
              render={({ field }) => (
                <FormItem>
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex flex-col gap-1">
                      <FormLabel>Public profile</FormLabel>
                      <FormDescription>Anyone with the link can open it.</FormDescription>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
            {form.formState.errors.root?.message ? (
              <p className="text-sm text-destructive">{form.formState.errors.root.message}</p>
            ) : null}
          </CardContent>
          <CardFooter className="justify-end border-t-0 bg-transparent">
            <Button type="submit" className="h-11 w-full sm:w-auto" disabled={phase !== "idle"}>
              {phase !== "idle" ? <Spinner /> : null}
              {phase === "uploading" ? "Uploading..." : phase === "saving" ? "Saving..." : "Save profile"}
            </Button>
          </CardFooter>
        </form>
      </Form>
    </Card>
  );
}

function LinkField({
  name,
  label,
  placeholder,
}: {
  name: "website" | "linkedin" | "github" | "youtube" | "twitter";
  label: string;
  placeholder: string;
}) {
  const form = useFormContext<InstructorProfileInput>();

  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input className={fieldClass} placeholder={placeholder} {...field} value={field.value ?? ""} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function putFile(url: string, file: File, contentType: string) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
        return;
      }

      reject(new Error("The file could not be uploaded."));
    };
    xhr.onerror = () => {
      reject(new Error("The file could not be uploaded."));
    };
    xhr.send(file);
  });
}

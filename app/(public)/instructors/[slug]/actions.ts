"use server";

import { revalidatePath } from "next/cache";

import { getAuthSession } from "@/lib/auth-redirect";
import { profileImageKey, profileImageUrl, profileVideoKey } from "@/lib/instructor-files";
import { generateSlug } from "@/lib/instructor-slug";
import { createPlaybackUrl, createUploadUrl, objectExists } from "@/lib/storage";
import { prisma } from "@/src/lib/prisma";
import { instructorProfileSchema } from "@/zodschemas/instructor-profile-schema";

const imageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

type ActionError = { error: string };

async function instructorSession() {
  const session = await getAuthSession();

  if (!session || session.user.role !== "instructor") {
    return {
      ok: false as const,
      error: "Only an instructor can change a profile.",
    };
  }

  return { ok: true as const, session };
}

function isSlugTaken(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2002"
  );
}

export async function listPublicInstructors() {
  const profiles = await prisma.instructorProfile.findMany({
    where: { isPublic: true },
    orderBy: { user: { name: "asc" } },
    select: {
      slug: true,
      headline: true,
      expertise: true,
      experienceYears: true,
      user: { select: { name: true, image: true } },
    },
  });

  return Promise.all(
    profiles.map(async (profile) => ({
      slug: profile.slug,
      name: profile.user.name,
      headline: profile.headline,
      expertise: profile.expertise.slice(0, 3),
      experienceYears: profile.experienceYears,
      imageUrl: await profileImageUrl(profile.user.image),
    })),
  );
}

export async function getInstructorProfile(slug: string) {
  const profile = await prisma.instructorProfile.findUnique({
    where: { slug },
    include: {
      user: {
        select: { id: true, name: true, image: true },
      },
    },
  });

  if (!profile) {
    return null;
  }

  const session = await getAuthSession();
  const isOwner = session?.user.id === profile.userId;

  if (!profile.isPublic && !isOwner) {
    return null;
  }

  return {
    slug: profile.slug,
    name: profile.user.name,
    headline: profile.headline,
    bio: profile.bio,
    expertise: profile.expertise,
    languages: profile.languages,
    experienceYears: profile.experienceYears,
    website: profile.website,
    linkedin: profile.linkedin,
    github: profile.github,
    youtube: profile.youtube,
    twitter: profile.twitter,
    isPublic: profile.isPublic,
    isOwner,
    imageUrl: await profileImageUrl(profile.user.image),
    videoUrl: profile.introVideoUrl ? await createPlaybackUrl(profile.introVideoUrl) : null,
    courses: await instructorCourses(profile.userId),
  };
}

async function instructorCourses(instructorId: string) {
  const courses = await prisma.course.findMany({
    where: { instructorId },
    orderBy: { title: "asc" },
    select: {
      id: true,
      title: true,
      description: true,
      price: true,
    },
  });

  return courses.map((course) => ({
    id: course.id,
    title: course.title,
    description: course.description ?? "",
    price: Number(course.price),
  }));
}

export async function getMyInstructorProfile() {
  const owned = await instructorSession();

  if (!owned.ok) {
    return null;
  }

  const profile = await prisma.instructorProfile.findUnique({
    where: { userId: owned.session.user.id },
  });

  return {
    name: owned.session.user.name,
    imageUrl: await profileImageUrl(owned.session.user.image ?? null),
    videoUrl: profile?.introVideoUrl ? await createPlaybackUrl(profile.introVideoUrl) : null,
    profile,
  };
}

export async function resolveProfileImage(image: string | null) {
  return profileImageUrl(image);
}

export async function saveInstructorProfile(
  values: unknown,
): Promise<{ ok: true; slug: string } | ActionError> {
  const owned = await instructorSession();

  if (!owned.ok) {
    return { error: owned.error };
  }

  const parsed = instructorProfileSchema.safeParse(values);

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form." };
  }

  const data = {
    headline: parsed.data.headline,
    bio: parsed.data.bio,
    expertise: parsed.data.expertise,
    languages: parsed.data.languages,
    experienceYears: parsed.data.experienceYears,
    website: parsed.data.website,
    linkedin: parsed.data.linkedin,
    github: parsed.data.github,
    youtube: parsed.data.youtube,
    twitter: parsed.data.twitter,
    isPublic: parsed.data.isPublic,
  };

  const existing = await prisma.instructorProfile.findUnique({
    where: { userId: owned.session.user.id },
    select: { id: true, slug: true },
  });

  if (existing) {
    await prisma.instructorProfile.update({
      where: { id: existing.id },
      data,
    });
    revalidatePath(`/instructors/${existing.slug}`);
    revalidatePath("/instructor/profile");
    return { ok: true as const, slug: existing.slug };
  }

  let slug = generateSlug(owned.session.user.name);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await prisma.instructorProfile.create({
        data: {
          userId: owned.session.user.id,
          slug,
          ...data,
        },
      });
      revalidatePath(`/instructors/${slug}`);
      revalidatePath("/instructor/profile");
      return { ok: true as const, slug };
    } catch (error) {
      if (!isSlugTaken(error) || attempt === 2) {
        throw error;
      }

      slug = generateSlug(owned.session.user.name);
    }
  }

  return { error: "The profile could not be saved." };
}

export async function prepareProfileImageUpload(
  contentType: unknown,
): Promise<{ url: string; key: string } | ActionError> {
  const owned = await instructorSession();

  if (!owned.ok) {
    return { error: owned.error };
  }

  if (typeof contentType !== "string" || !imageTypes.has(contentType)) {
    return { error: "Choose a JPG, PNG, or WebP photo." };
  }

  return createUploadUrl(profileImageKey(owned.session.user.id), contentType);
}

export async function saveProfileImage(): Promise<{ ok: true } | ActionError> {
  const owned = await instructorSession();

  if (!owned.ok) {
    return { error: owned.error };
  }

  const key = profileImageKey(owned.session.user.id);

  if (!(await objectExists(key))) {
    return { error: "The photo could not be uploaded." };
  }

  await prisma.user.update({
    where: { id: owned.session.user.id },
    data: { image: key },
  });

  const profile = await prisma.instructorProfile.findUnique({
    where: { userId: owned.session.user.id },
    select: { slug: true },
  });

  if (profile) {
    revalidatePath(`/instructors/${profile.slug}`);
  }

  revalidatePath("/instructor/profile");
  return { ok: true as const };
}

export async function prepareIntroVideoUpload(): Promise<
  { url: string; key: string } | ActionError
> {
  const owned = await instructorSession();

  if (!owned.ok) {
    return { error: owned.error };
  }

  const profile = await prisma.instructorProfile.findUnique({
    where: { userId: owned.session.user.id },
    select: { id: true },
  });

  if (!profile) {
    return { error: "Save your profile before adding a video." };
  }

  return createUploadUrl(profileVideoKey(owned.session.user.id), "video/mp4");
}

export async function saveIntroVideo(): Promise<{ ok: true } | ActionError> {
  const owned = await instructorSession();

  if (!owned.ok) {
    return { error: owned.error };
  }

  const key = profileVideoKey(owned.session.user.id);

  if (!(await objectExists(key))) {
    return { error: "The video could not be uploaded." };
  }

  const profile = await prisma.instructorProfile.update({
    where: { userId: owned.session.user.id },
    data: { introVideoUrl: key },
    select: { slug: true },
  });

  revalidatePath(`/instructors/${profile.slug}`);
  revalidatePath("/instructor/profile");
  return { ok: true as const };
}

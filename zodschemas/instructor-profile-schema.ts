import { z } from "zod";

function optionalLink(label: string) {
  return z
    .string()
    .trim()
    .refine(
      (value) => value === "" || /^https?:\/\//i.test(value),
      `Use a full http or https link for ${label}.`,
    );
}

function wordList(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function emptyToNull(value: string) {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

export const instructorProfileFormSchema = z.object({
  headline: z.string(),
  bio: z.string(),
  expertise: z.string(),
  languages: z.string(),
  experienceYears: z
    .number()
    .int()
    .min(0, "Years cannot be negative.")
    .nullable(),
  website: optionalLink("website"),
  linkedin: optionalLink("LinkedIn"),
  github: optionalLink("GitHub"),
  youtube: optionalLink("YouTube"),
  twitter: optionalLink("X"),
  isPublic: z.boolean(),
});

export const instructorProfileSchema = instructorProfileFormSchema.transform((value) => ({
  headline: emptyToNull(value.headline),
  bio: emptyToNull(value.bio),
  expertise: wordList(value.expertise),
  languages: wordList(value.languages),
  experienceYears:
    typeof value.experienceYears === "number" && !Number.isNaN(value.experienceYears)
      ? value.experienceYears
      : null,
  website: emptyToNull(value.website),
  linkedin: emptyToNull(value.linkedin),
  github: emptyToNull(value.github),
  youtube: emptyToNull(value.youtube),
  twitter: emptyToNull(value.twitter),
  isPublic: value.isPublic,
}));

export type InstructorProfileInput = z.input<typeof instructorProfileFormSchema>;
export type InstructorProfileValues = z.output<typeof instructorProfileSchema>;

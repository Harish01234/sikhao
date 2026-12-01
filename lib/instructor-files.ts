import { createPlaybackUrl } from "@/lib/storage";

function userId(id: string) {
  const clean = id.trim();

  if (!clean || clean.includes("/") || clean.includes("\\") || clean.includes("..")) {
    throw new Error("That user id is not allowed.");
  }

  return clean;
}

export function profileImageKey(id: string) {
  return `profile/${userId(id)}/image`;
}

export function profileVideoKey(id: string) {
  return `profile/${userId(id)}/video`;
}

export async function profileImageUrl(image: string | null) {
  if (!image) {
    return null;
  }

  if (image.startsWith("http://") || image.startsWith("https://")) {
    return image;
  }

  if (image.startsWith("profile/")) {
    return createPlaybackUrl(image);
  }

  return image;
}

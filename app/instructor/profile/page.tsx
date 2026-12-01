import { ProfileForm } from "./profile-form";
import { getMyInstructorProfile } from "@/app/(public)/instructors/[slug]/actions";

export const instant = false;

export default async function InstructorProfilePage() {
  const mine = await getMyInstructorProfile();

  if (!mine) {
    return null;
  }

  return (
    <div className="bg-background px-4 py-10 text-foreground">
      <div className="mx-auto w-full max-w-xl">
        <ProfileForm
          name={mine.name}
          imageUrl={mine.imageUrl}
          videoUrl={mine.videoUrl}
          profile={mine.profile}
        />
      </div>
    </div>
  );
}

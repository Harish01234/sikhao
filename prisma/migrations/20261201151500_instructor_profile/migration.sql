-- CreateTable
CREATE TABLE "instructor_profile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "headline" TEXT,
    "bio" TEXT,
    "introVideoUrl" TEXT,
    "expertise" TEXT[],
    "languages" TEXT[],
    "experienceYears" INTEGER,
    "website" TEXT,
    "linkedin" TEXT,
    "github" TEXT,
    "youtube" TEXT,
    "twitter" TEXT,
    "isPublic" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "instructor_profile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "instructor_profile_userId_key" ON "instructor_profile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "instructor_profile_slug_key" ON "instructor_profile"("slug");

-- AddForeignKey
ALTER TABLE "instructor_profile" ADD CONSTRAINT "instructor_profile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

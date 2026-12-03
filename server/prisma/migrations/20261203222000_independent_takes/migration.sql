-- Recordings retain their original position if a marker moves or is removed.
ALTER TABLE "PracticeTake" ADD COLUMN "userId" TEXT, ADD COLUMN "songId" TEXT, ADD COLUMN "bar" INTEGER, ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
UPDATE "PracticeTake" k SET "userId"=t."userId", "songId"=t."songId", "bar"=t.bar, "createdAt"=t."createdAt" FROM "PracticeTrace" t WHERE t.id=k."traceId";
ALTER TABLE "PracticeTake" DROP COLUMN "traceId", ALTER COLUMN "userId" SET NOT NULL, ALTER COLUMN "songId" SET NOT NULL, ALTER COLUMN "bar" SET NOT NULL,
 ADD CONSTRAINT "PracticeTake_songId_fkey" FOREIGN KEY ("songId") REFERENCES "Song"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 ADD CONSTRAINT "PracticeTake_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "PracticeTake_songId_userId_idx" ON "PracticeTake"("songId","userId");

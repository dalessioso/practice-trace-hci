-- CreateEnum
CREATE TYPE "Instrument" AS ENUM ('GUITAR', 'BASS', 'DRUMS', 'KEYS', 'OTHER');

-- CreateEnum
CREATE TYPE "BandRole" AS ENUM ('OWNER', 'MEMBER');

-- CreateEnum
CREATE TYPE "Difficulty" AS ENUM ('TIMING', 'NOTES', 'ENTRANCE', 'TRANSITION');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Band" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "inviteCode" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Band_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BandMember" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "bandId" TEXT NOT NULL,
    "instrument" "Instrument" NOT NULL DEFAULT 'OTHER',
    "role" "BandRole" NOT NULL DEFAULT 'MEMBER',
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BandMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Song" (
    "id" TEXT NOT NULL,
    "bandId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "bpm" INTEGER NOT NULL,
    "timeSignature" TEXT NOT NULL DEFAULT '4/4',
    "barCount" INTEGER NOT NULL,
    "durationSec" INTEGER NOT NULL,
    "midiFileUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Song_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Track" (
    "id" TEXT NOT NULL,
    "songId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "instrument" "Instrument" NOT NULL,
    "notes" JSONB NOT NULL DEFAULT '[]',
    "order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Track_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Section" (
    "id" TEXT NOT NULL,
    "songId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "startBar" INTEGER NOT NULL,
    "endBar" INTEGER NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Section_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Cue" (
    "id" TEXT NOT NULL,
    "songId" TEXT NOT NULL,
    "bar" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Cue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Arrangement" (
    "id" TEXT NOT NULL,
    "songId" TEXT NOT NULL,
    "current" JSONB NOT NULL DEFAULT '{}',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Arrangement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ArrangementVersion" (
    "id" TEXT NOT NULL,
    "arrangementId" TEXT NOT NULL,
    "snapshot" JSONB NOT NULL,
    "label" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ArrangementVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PracticeTrace" (
    "id" TEXT NOT NULL,
    "songId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "bar" INTEGER NOT NULL,
    "beat" INTEGER NOT NULL,
    "difficulty" "Difficulty",
    "note" TEXT,
    "isShared" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PracticeTrace_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoopQueue" (
    "id" TEXT NOT NULL,
    "bandId" TEXT NOT NULL,
    "songId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoopQueue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoopQueueItem" (
    "id" TEXT NOT NULL,
    "queueId" TEXT NOT NULL,
    "startBar" INTEGER NOT NULL,
    "endBar" INTEGER NOT NULL,
    "tempoPercent" INTEGER NOT NULL DEFAULT 100,
    "repetitions" INTEGER NOT NULL DEFAULT 4,
    "order" INTEGER NOT NULL DEFAULT 0,
    "label" TEXT,

    CONSTRAINT "LoopQueueItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Band_inviteCode_key" ON "Band"("inviteCode");

-- CreateIndex
CREATE INDEX "BandMember_bandId_idx" ON "BandMember"("bandId");

-- CreateIndex
CREATE INDEX "BandMember_userId_idx" ON "BandMember"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "BandMember_userId_bandId_key" ON "BandMember"("userId", "bandId");

-- CreateIndex
CREATE INDEX "Song_bandId_idx" ON "Song"("bandId");

-- CreateIndex
CREATE INDEX "Track_songId_idx" ON "Track"("songId");

-- CreateIndex
CREATE INDEX "Section_songId_idx" ON "Section"("songId");

-- CreateIndex
CREATE INDEX "Cue_songId_idx" ON "Cue"("songId");

-- CreateIndex
CREATE INDEX "Cue_authorId_idx" ON "Cue"("authorId");

-- CreateIndex
CREATE UNIQUE INDEX "Arrangement_songId_key" ON "Arrangement"("songId");

-- CreateIndex
CREATE INDEX "ArrangementVersion_arrangementId_idx" ON "ArrangementVersion"("arrangementId");

-- CreateIndex
CREATE INDEX "ArrangementVersion_authorId_idx" ON "ArrangementVersion"("authorId");

-- CreateIndex
CREATE INDEX "PracticeTrace_songId_isShared_idx" ON "PracticeTrace"("songId", "isShared");

-- CreateIndex
CREATE INDEX "PracticeTrace_songId_userId_idx" ON "PracticeTrace"("songId", "userId");

-- CreateIndex
CREATE INDEX "PracticeTrace_userId_idx" ON "PracticeTrace"("userId");

-- CreateIndex
CREATE INDEX "LoopQueue_songId_idx" ON "LoopQueue"("songId");

-- CreateIndex
CREATE UNIQUE INDEX "LoopQueue_bandId_songId_key" ON "LoopQueue"("bandId", "songId");

-- CreateIndex
CREATE INDEX "LoopQueueItem_queueId_idx" ON "LoopQueueItem"("queueId");

-- AddForeignKey
ALTER TABLE "BandMember" ADD CONSTRAINT "BandMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BandMember" ADD CONSTRAINT "BandMember_bandId_fkey" FOREIGN KEY ("bandId") REFERENCES "Band"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Song" ADD CONSTRAINT "Song_bandId_fkey" FOREIGN KEY ("bandId") REFERENCES "Band"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Track" ADD CONSTRAINT "Track_songId_fkey" FOREIGN KEY ("songId") REFERENCES "Song"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Section" ADD CONSTRAINT "Section_songId_fkey" FOREIGN KEY ("songId") REFERENCES "Song"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cue" ADD CONSTRAINT "Cue_songId_fkey" FOREIGN KEY ("songId") REFERENCES "Song"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cue" ADD CONSTRAINT "Cue_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Arrangement" ADD CONSTRAINT "Arrangement_songId_fkey" FOREIGN KEY ("songId") REFERENCES "Song"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArrangementVersion" ADD CONSTRAINT "ArrangementVersion_arrangementId_fkey" FOREIGN KEY ("arrangementId") REFERENCES "Arrangement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArrangementVersion" ADD CONSTRAINT "ArrangementVersion_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PracticeTrace" ADD CONSTRAINT "PracticeTrace_songId_fkey" FOREIGN KEY ("songId") REFERENCES "Song"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PracticeTrace" ADD CONSTRAINT "PracticeTrace_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoopQueue" ADD CONSTRAINT "LoopQueue_bandId_fkey" FOREIGN KEY ("bandId") REFERENCES "Band"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoopQueue" ADD CONSTRAINT "LoopQueue_songId_fkey" FOREIGN KEY ("songId") REFERENCES "Song"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoopQueueItem" ADD CONSTRAINT "LoopQueueItem_queueId_fkey" FOREIGN KEY ("queueId") REFERENCES "LoopQueue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

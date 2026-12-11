-- AlterTable
ALTER TABLE "FamilyTree" ADD COLUMN     "joinToken" TEXT;

-- AlterTable
ALTER TABLE "TreeCollaborator" ADD COLUMN     "viaJoinLink" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE UNIQUE INDEX "FamilyTree_joinToken_key" ON "FamilyTree"("joinToken");

/*
  Warnings:

  - You are about to drop the column `userId` on the `ChangeHistory` table. All the data in the column will be lost.
  - You are about to drop the column `authorId` on the `Comment` table. All the data in the column will be lost.
  - You are about to drop the column `processorId` on the `VpnRequest` table. All the data in the column will be lost.
  - You are about to drop the column `requesterId` on the `VpnRequest` table. All the data in the column will be lost.
  - You are about to drop the `User` table. If the table is not empty, all the data it contains will be lost.
  - Added the required column `userName` to the `ChangeHistory` table without a default value. This is not possible if the table is not empty.
  - Added the required column `authorName` to the `Comment` table without a default value. This is not possible if the table is not empty.
  - Added the required column `requesterAccount` to the `VpnRequest` table without a default value. This is not possible if the table is not empty.
  - Added the required column `requesterName` to the `VpnRequest` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "ChangeHistory" DROP CONSTRAINT "ChangeHistory_userId_fkey";

-- DropForeignKey
ALTER TABLE "Comment" DROP CONSTRAINT "Comment_authorId_fkey";

-- DropForeignKey
ALTER TABLE "VpnRequest" DROP CONSTRAINT "VpnRequest_processorId_fkey";

-- DropForeignKey
ALTER TABLE "VpnRequest" DROP CONSTRAINT "VpnRequest_requesterId_fkey";

-- AlterTable
ALTER TABLE "ChangeHistory" DROP COLUMN "userId",
ADD COLUMN     "userName" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "Comment" DROP COLUMN "authorId",
ADD COLUMN     "authorName" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "VpnRequest" DROP COLUMN "processorId",
DROP COLUMN "requesterId",
ADD COLUMN     "processorName" TEXT,
ADD COLUMN     "requesterAccount" TEXT NOT NULL,
ADD COLUMN     "requesterName" TEXT NOT NULL;

-- DropTable
DROP TABLE "User";

-- DropEnum
DROP TYPE "Role";

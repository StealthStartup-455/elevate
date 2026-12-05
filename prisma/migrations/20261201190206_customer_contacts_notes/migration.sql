-- AlterTable
ALTER TABLE "Climber" ADD COLUMN     "emergencyContactName" TEXT,
ADD COLUMN     "emergencyContactPhone" TEXT,
ADD COLUMN     "staffNotes" TEXT NOT NULL DEFAULT '';

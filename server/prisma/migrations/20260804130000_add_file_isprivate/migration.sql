-- AlterTable: FamilyFile 加 isPrivate（0=家庭共享, 1=仅上传人可见）
ALTER TABLE "family_files" ADD COLUMN "isPrivate" INTEGER NOT NULL DEFAULT 0;

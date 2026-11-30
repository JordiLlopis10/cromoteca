-- Portadas de álbum, vista vertical de los cromos y fotos de referencia de jugadores.

-- AlterTable
ALTER TABLE "collections" ADD COLUMN "cover_image_url" TEXT,
ADD COLUMN "cover_thumbnail_url" TEXT;

-- AlterTable
ALTER TABLE "cards" ADD COLUMN "preview_url" TEXT;

-- CreateTable
CREATE TABLE "player_photos" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name_key" VARCHAR(100) NOT NULL,
    "player_name" VARCHAR(100) NOT NULL,
    "status" VARCHAR(10) NOT NULL,
    "image_url" TEXT,
    "source" VARCHAR(20),
    "source_url" TEXT,
    "author" VARCHAR(200),
    "license" VARCHAR(50),
    "license_url" TEXT,
    "fetched_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "player_photos_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "chk_player_photos_status" CHECK ("status" IN ('found', 'not_found'))
);

-- CreateIndex
CREATE UNIQUE INDEX "player_photos_name_key_key" ON "player_photos"("name_key");

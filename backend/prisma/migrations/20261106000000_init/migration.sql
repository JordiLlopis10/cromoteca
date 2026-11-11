-- Búsqueda parcial eficiente sobre nombres de jugadores y equipos (ILIKE '%texto%').
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255),
    "auth_provider" VARCHAR(50) NOT NULL,
    "google_id" VARCHAR(255),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "collections" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" VARCHAR(100) NOT NULL,
    "publisher" VARCHAR(50) NOT NULL,
    "season" INTEGER NOT NULL,
    "total_sequence_numbers" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "collections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cards" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "collection_id" UUID NOT NULL,
    "player_name" VARCHAR(100) NOT NULL,
    "team" VARCHAR(50) NOT NULL,
    "season" INTEGER NOT NULL,
    "collection_name" VARCHAR(100) NOT NULL,
    "acquisition_source" VARCHAR(20) NOT NULL,
    "purchase_price" DECIMAL(10,2),
    "pack_cost" DECIMAL(10,2),
    "currency" VARCHAR(3) NOT NULL DEFAULT 'EUR',
    "sequence_number" INTEGER,
    "image_url" TEXT,
    "thumbnail_url" TEXT,
    "optimized_url" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "cards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "price_history" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "card_id" UUID NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "source" VARCHAR(20) NOT NULL,
    "listing_type" VARCHAR(20) NOT NULL,
    "listing_url" TEXT,
    "recorded_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "price_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wishlist_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "collection_id" UUID NOT NULL,
    "sequence_number" INTEGER NOT NULL,
    "priority" VARCHAR(10) NOT NULL DEFAULT 'medium',
    "status" VARCHAR(10) NOT NULL DEFAULT 'wanted',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wishlist_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "failed_login_attempts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" VARCHAR(255) NOT NULL,
    "attempted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip_address" VARCHAR(45),

    CONSTRAINT "failed_login_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_google_id_key" ON "users"("google_id");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_hash_key" ON "sessions"("token_hash");

-- CreateIndex
CREATE INDEX "idx_sessions_user_id" ON "sessions"("user_id");

-- CreateIndex
CREATE INDEX "idx_sessions_expires_at" ON "sessions"("expires_at");

-- CreateIndex
CREATE INDEX "idx_collections_season" ON "collections"("season");

-- CreateIndex
CREATE INDEX "idx_collections_publisher" ON "collections"("publisher");

-- CreateIndex
CREATE UNIQUE INDEX "collections_name_season_key" ON "collections"("name", "season");

-- CreateIndex
CREATE INDEX "idx_cards_user_created" ON "cards"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_cards_collection_id" ON "cards"("collection_id");

-- CreateIndex
CREATE INDEX "idx_cards_user_collection" ON "cards"("user_id", "collection_id");

-- CreateIndex
CREATE INDEX "idx_cards_player_name" ON "cards"("user_id", "player_name");

-- CreateIndex
CREATE INDEX "idx_cards_team" ON "cards"("user_id", "team");

-- CreateIndex
CREATE INDEX "idx_cards_season" ON "cards"("user_id", "season");

-- CreateIndex
CREATE INDEX "idx_cards_collection_name" ON "cards"("user_id", "collection_name");

-- CreateIndex
CREATE INDEX "idx_cards_sequence" ON "cards"("collection_id", "sequence_number");

-- CreateIndex
CREATE INDEX "idx_cards_player_name_trgm" ON "cards" USING GIN ("player_name" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "idx_cards_team_trgm" ON "cards" USING GIN ("team" gin_trgm_ops);

-- CreateIndex
CREATE UNIQUE INDEX "cards_user_id_collection_id_sequence_number_key" ON "cards"("user_id", "collection_id", "sequence_number");

-- CreateIndex
CREATE INDEX "idx_price_history_card_date" ON "price_history"("card_id", "recorded_at" DESC);

-- CreateIndex
CREATE INDEX "idx_price_history_recorded_at" ON "price_history"("recorded_at");

-- CreateIndex
CREATE INDEX "idx_wishlist_user_priority" ON "wishlist_items"("user_id", "priority");

-- CreateIndex
CREATE INDEX "idx_wishlist_collection" ON "wishlist_items"("collection_id", "sequence_number");

-- CreateIndex
CREATE UNIQUE INDEX "wishlist_items_user_id_collection_id_sequence_number_key" ON "wishlist_items"("user_id", "collection_id", "sequence_number");

-- CreateIndex
CREATE INDEX "idx_failed_attempts_email" ON "failed_login_attempts"("email", "attempted_at");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cards" ADD CONSTRAINT "cards_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cards" ADD CONSTRAINT "cards_collection_id_fkey" FOREIGN KEY ("collection_id") REFERENCES "collections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_history" ADD CONSTRAINT "price_history_card_id_fkey" FOREIGN KEY ("card_id") REFERENCES "cards"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wishlist_items" ADD CONSTRAINT "wishlist_items_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wishlist_items" ADD CONSTRAINT "wishlist_items_collection_id_fkey" FOREIGN KEY ("collection_id") REFERENCES "collections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Restricciones CHECK: Prisma no las expresa en el esquema.
ALTER TABLE "users" ADD CONSTRAINT "users_auth_provider_check" CHECK (
  ("auth_provider" = 'local' AND "password_hash" IS NOT NULL) OR
  ("auth_provider" = 'google' AND "google_id" IS NOT NULL)
);

ALTER TABLE "sessions" ADD CONSTRAINT "sessions_expiry_check" CHECK ("expires_at" > "created_at");

ALTER TABLE "collections" ADD CONSTRAINT "collections_season_check" CHECK ("season" >= 1900 AND "season" <= 2100);
ALTER TABLE "collections" ADD CONSTRAINT "collections_total_check" CHECK ("total_sequence_numbers" > 0);

ALTER TABLE "cards" ADD CONSTRAINT "cards_acquisition_source_check" CHECK ("acquisition_source" IN ('purchased', 'pack_opening'));
ALTER TABLE "cards" ADD CONSTRAINT "cards_purchase_price_check" CHECK ("purchase_price" IS NULL OR ("purchase_price" >= 0.01 AND "purchase_price" <= 999999.99));
-- 0.00 es válido: un sobre sin coste indicado se guarda como 0.00 (Req 6.4).
ALTER TABLE "cards" ADD CONSTRAINT "cards_pack_cost_check" CHECK ("pack_cost" IS NULL OR ("pack_cost" >= 0 AND "pack_cost" <= 999999.99));
ALTER TABLE "cards" ADD CONSTRAINT "cards_season_check" CHECK ("season" >= 1900 AND "season" <= 2100);
ALTER TABLE "cards" ADD CONSTRAINT "cards_sequence_number_check" CHECK ("sequence_number" IS NULL OR "sequence_number" > 0);
ALTER TABLE "cards" ADD CONSTRAINT "cards_acquisition_cost_check" CHECK (
  ("acquisition_source" = 'purchased' AND "purchase_price" IS NOT NULL) OR
  ("acquisition_source" = 'pack_opening' AND "pack_cost" IS NOT NULL)
);

ALTER TABLE "price_history" ADD CONSTRAINT "price_history_source_check" CHECK ("source" IN ('ebay', 'wallapop', 'vinted', 'mock'));
ALTER TABLE "price_history" ADD CONSTRAINT "price_history_listing_type_check" CHECK ("listing_type" IN ('sale', 'listing'));
ALTER TABLE "price_history" ADD CONSTRAINT "price_history_amount_check" CHECK ("amount" > 0);

ALTER TABLE "wishlist_items" ADD CONSTRAINT "wishlist_items_priority_check" CHECK ("priority" IN ('low', 'medium', 'high'));
ALTER TABLE "wishlist_items" ADD CONSTRAINT "wishlist_items_status_check" CHECK ("status" IN ('wanted', 'needed'));
ALTER TABLE "wishlist_items" ADD CONSTRAINT "wishlist_items_sequence_number_check" CHECK ("sequence_number" > 0);

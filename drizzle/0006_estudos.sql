CREATE TABLE "estudo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"nome" text NOT NULL,
	"desenho" text,
	"cor" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "materia" ADD COLUMN "estudo_id" uuid;--> statement-breakpoint
ALTER TABLE "material" ADD COLUMN "estudo_id" uuid;--> statement-breakpoint
-- o que já existe não se perde: cada matéria, e cada PDF à espera, vira um estudo com o mesmo id
INSERT INTO "estudo" ("id", "user_id", "nome", "desenho", "cor", "criado_em") SELECT "id", "user_id", "nome", "desenho", "cor", "criada_em" FROM "materia" ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "estudo" ("id", "user_id", "nome", "criado_em") SELECT "id", "user_id", left("titulo", 120), "criado_em" FROM "material" ON CONFLICT DO NOTHING;--> statement-breakpoint
UPDATE "materia" SET "estudo_id" = "id";--> statement-breakpoint
UPDATE "material" SET "estudo_id" = "id";--> statement-breakpoint
ALTER TABLE "materia" ALTER COLUMN "estudo_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "material" ALTER COLUMN "estudo_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "material" ADD COLUMN "aprovadas" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "estudo" ADD CONSTRAINT "estudo_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "estudo_user_id_index" ON "estudo" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "materia" ADD CONSTRAINT "materia_estudo_id_estudo_id_fk" FOREIGN KEY ("estudo_id") REFERENCES "public"."estudo"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "material" ADD CONSTRAINT "material_estudo_id_estudo_id_fk" FOREIGN KEY ("estudo_id") REFERENCES "public"."estudo"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "materia_estudo_id_index" ON "materia" USING btree ("estudo_id");--> statement-breakpoint
CREATE INDEX "material_estudo_id_index" ON "material" USING btree ("estudo_id");
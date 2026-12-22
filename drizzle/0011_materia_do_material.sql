ALTER TABLE "materia" ADD COLUMN "topicos" jsonb;--> statement-breakpoint
ALTER TABLE "material" ADD COLUMN "materia_id" uuid;--> statement-breakpoint
ALTER TABLE "material" ADD CONSTRAINT "material_materia_id_materia_id_fk" FOREIGN KEY ("materia_id") REFERENCES "public"."materia"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- os resumos já enviados com o nome da matéria entram nela
UPDATE "material" m SET "materia_id" = x."id" FROM "materia" x WHERE x."estudo_id" = m."estudo_id" AND m."titulo" ~* '^resumo\s*[-–—:]' AND lower(btrim(regexp_replace(m."titulo", '^resumo\s*[-–—:]\s*', '', 'i'))) = lower(btrim(x."nome"));

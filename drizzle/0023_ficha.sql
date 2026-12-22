CREATE TABLE "ficha" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"materia_id" uuid NOT NULL,
	"frente" text NOT NULL,
	"verso" text NOT NULL,
	"intervalo" integer NOT NULL,
	"volta" date NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ficha" ADD CONSTRAINT "ficha_materia_id_materia_id_fk" FOREIGN KEY ("materia_id") REFERENCES "public"."materia"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ficha_materia_id_index" ON "ficha" USING btree ("materia_id");
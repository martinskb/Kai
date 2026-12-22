CREATE TABLE "rotina" (
	"user_id" text PRIMARY KEY NOT NULL,
	"semana" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "estudo" ADD COLUMN "prova" date;--> statement-breakpoint
ALTER TABLE "estudo" ADD COLUMN "fora_do_cronograma" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "rotina" ADD CONSTRAINT "rotina_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
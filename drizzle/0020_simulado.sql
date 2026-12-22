CREATE TABLE "simulado" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"estudo_id" uuid NOT NULL,
	"minutos" integer NOT NULL,
	"anulam" integer NOT NULL,
	"questoes" jsonb NOT NULL,
	"respostas" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"comecou_em" timestamp with time zone DEFAULT now() NOT NULL,
	"terminou_em" timestamp with time zone,
	"resultado" jsonb
);
--> statement-breakpoint
ALTER TABLE "estudo" ADD COLUMN "regras" jsonb;--> statement-breakpoint
ALTER TABLE "simulado" ADD CONSTRAINT "simulado_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "simulado" ADD CONSTRAINT "simulado_estudo_id_estudo_id_fk" FOREIGN KEY ("estudo_id") REFERENCES "public"."estudo"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "simulado_user_id_index" ON "simulado" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "simulado_estudo_id_index" ON "simulado" USING btree ("estudo_id");
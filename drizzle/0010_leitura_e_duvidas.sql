CREATE TABLE "conteudo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"materia_id" uuid NOT NULL,
	"titulo" text NOT NULL,
	"texto" text DEFAULT '' NOT NULL,
	"endereco" text,
	"origem" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "duvida" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"estudo_id" uuid NOT NULL,
	"chave" text NOT NULL,
	"pergunta" text NOT NULL,
	"resposta" text NOT NULL,
	"fontes" jsonb NOT NULL,
	"criada_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "conteudo" ADD CONSTRAINT "conteudo_materia_id_materia_id_fk" FOREIGN KEY ("materia_id") REFERENCES "public"."materia"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "duvida" ADD CONSTRAINT "duvida_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "duvida" ADD CONSTRAINT "duvida_estudo_id_estudo_id_fk" FOREIGN KEY ("estudo_id") REFERENCES "public"."estudo"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "conteudo_materia_id_index" ON "conteudo" USING btree ("materia_id");--> statement-breakpoint
CREATE INDEX "conteudo_busca" ON "conteudo" USING gin (to_tsvector('portuguese', translate(lower("texto"), 'áàâãäéèêëíìîïóòôõöúùûüçºª°', 'aaaaaeeeeiiiiooooouuuuc   ')));--> statement-breakpoint
CREATE INDEX "duvida_user_id_estudo_id_index" ON "duvida" USING btree ("user_id","estudo_id");--> statement-breakpoint
CREATE INDEX "pagina_busca" ON "pagina" USING gin (to_tsvector('portuguese', translate(lower("texto"), 'áàâãäéèêëíìîïóòôõöúùûüçºª°', 'aaaaaeeeeiiiiooooouuuuc   ')));
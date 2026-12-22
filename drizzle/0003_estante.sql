CREATE TABLE "capa" (
	"livro_id" uuid PRIMARY KEY NOT NULL,
	"versao" uuid NOT NULL,
	"imagem" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "leitura" (
	"id" uuid PRIMARY KEY NOT NULL,
	"livro_id" uuid NOT NULL,
	"minutos" integer NOT NULL,
	"de" integer NOT NULL,
	"ate" integer NOT NULL,
	"lida_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "livro" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"nome" text NOT NULL,
	"autor" text,
	"editora" text,
	"resumo" text,
	"situacao" text DEFAULT 'quero' NOT NULL,
	"unidade" text DEFAULT 'paginas' NOT NULL,
	"atual" integer DEFAULT 0 NOT NULL,
	"total" integer,
	"mexido_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "capa" ADD CONSTRAINT "capa_livro_id_livro_id_fk" FOREIGN KEY ("livro_id") REFERENCES "public"."livro"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leitura" ADD CONSTRAINT "leitura_livro_id_livro_id_fk" FOREIGN KEY ("livro_id") REFERENCES "public"."livro"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "livro" ADD CONSTRAINT "livro_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "leitura_livro_id_index" ON "leitura" USING btree ("livro_id");--> statement-breakpoint
CREATE INDEX "livro_user_id_index" ON "livro" USING btree ("user_id");
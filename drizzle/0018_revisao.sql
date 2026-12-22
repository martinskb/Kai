CREATE TABLE "revisao" (
	"questao_id" uuid PRIMARY KEY NOT NULL,
	"intervalo" integer NOT NULL,
	"volta" date NOT NULL
);
--> statement-breakpoint
ALTER TABLE "revisao" ADD CONSTRAINT "revisao_questao_id_questao_id_fk" FOREIGN KEY ("questao_id") REFERENCES "public"."questao"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
INSERT INTO "revisao" ("questao_id", "intervalo", "volta")
SELECT "questao_id", 1, (now() at time zone 'America/Sao_Paulo')::date FROM (
  SELECT DISTINCT ON (t."questao_id") t."questao_id", t."resposta", q."gabarito" FROM "tentativa" t
  JOIN "questao" q ON q."id" = t."questao_id" JOIN "materia" m ON m."id" = q."materia_id" AND m."user_id" = t."user_id"
  ORDER BY t."questao_id", t."respondida_em" DESC
) ultimas WHERE "resposta" IS DISTINCT FROM "gabarito";

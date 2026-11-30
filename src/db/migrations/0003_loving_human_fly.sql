CREATE TYPE "public"."tag_category" AS ENUM('topic', 'source_type', 'importance');--> statement-breakpoint
CREATE TABLE "node_tags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"node_id" uuid NOT NULL,
	"label" text NOT NULL,
	"category" "tag_category" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "node_tags_node_id_label_unique" UNIQUE("node_id","label")
);
--> statement-breakpoint
ALTER TABLE "edges" ADD COLUMN "reviewed_by" text;--> statement-breakpoint
ALTER TABLE "edges" ADD COLUMN "reviewed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "node_tags" ADD CONSTRAINT "node_tags_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "node_tags" ADD CONSTRAINT "node_tags_node_id_nodes_id_fk" FOREIGN KEY ("node_id") REFERENCES "public"."nodes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "node_tags_workspace_id_category_idx" ON "node_tags" USING btree ("workspace_id","category");
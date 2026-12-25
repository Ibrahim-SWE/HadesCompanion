CREATE TABLE `entries` (
	`release` text NOT NULL,
	`game` integer NOT NULL,
	`section` text NOT NULL,
	`slug` text NOT NULL,
	`position` integer NOT NULL,
	`payload` text NOT NULL,
	`source` text NOT NULL,
	PRIMARY KEY(`release`, `game`, `section`, `slug`),
	FOREIGN KEY (`release`) REFERENCES `releases`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "game_number" CHECK("entries"."game" in (1, 2)),
	CONSTRAINT "valid_record" CHECK(json_valid("entries"."payload") and json_type("entries"."payload")='object'),
	CONSTRAINT "has_source" CHECK(length(trim("entries"."source"))>0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `entry_position` ON `entries` (`release`,`game`,`section`,`position`);--> statement-breakpoint
CREATE TABLE `releases` (
	`id` text PRIMARY KEY NOT NULL,
	`created` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`published` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `single_published_release` ON `releases` (`published`) WHERE "releases"."published" = 1;
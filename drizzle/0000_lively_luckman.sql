CREATE TABLE `documents` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`updated` integer NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`cover` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX `by_owner` ON `documents` (`owner`);--> statement-breakpoint
CREATE TABLE `grants` (
	`doc` text NOT NULL,
	`person` text NOT NULL,
	`role` text NOT NULL,
	PRIMARY KEY(`doc`, `person`),
	FOREIGN KEY (`doc`) REFERENCES `documents`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `by_person` ON `grants` (`person`);
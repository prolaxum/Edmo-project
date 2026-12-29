CREATE TABLE `launches` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace` text NOT NULL,
	`revision` integer NOT NULL,
	`title` text NOT NULL,
	`program` text NOT NULL,
	`payload` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `launches_by_workspace` ON `launches` (`workspace`,`revision`);
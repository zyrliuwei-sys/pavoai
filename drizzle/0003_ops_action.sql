CREATE TABLE `ops_action` (
	`id` text PRIMARY KEY NOT NULL,
	`visitor_id` text NOT NULL,
	`kind` text NOT NULL,
	`path` text NOT NULL,
	`detail` text NOT NULL,
	`active_seconds` integer,
	`scroll_percent` integer,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_ops_action_visitor` ON `ops_action` (`visitor_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_ops_action_created` ON `ops_action` (`created_at`);
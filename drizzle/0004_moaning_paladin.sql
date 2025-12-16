CREATE TABLE `retry_config` (
	`id` int AUTO_INCREMENT NOT NULL,
	`maxRetries` int NOT NULL DEFAULT 3,
	`retryIntervalMinutes` int NOT NULL DEFAULT 5,
	`notifyOnFailure` tinyint NOT NULL DEFAULT 1,
	`enabled` tinyint NOT NULL DEFAULT 1,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `retry_config_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `deliveries` MODIFY COLUMN `status` enum('pending','sent','failed','retrying') NOT NULL DEFAULT 'pending';--> statement-breakpoint
ALTER TABLE `deliveries` ADD `retryCount` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `deliveries` ADD `maxRetries` int DEFAULT 3 NOT NULL;--> statement-breakpoint
ALTER TABLE `deliveries` ADD `nextRetryAt` timestamp;--> statement-breakpoint
ALTER TABLE `deliveries` ADD `lastRetryAt` timestamp;
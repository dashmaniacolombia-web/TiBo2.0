CREATE TABLE `scheduled_batches` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`scheduled_date` timestamp NOT NULL,
	`status` enum('pending','processing','completed','failed','cancelled') NOT NULL DEFAULT 'pending',
	`excel_file_name` varchar(255),
	`pdf_count` int DEFAULT 0,
	`use_simulation` tinyint NOT NULL DEFAULT 1,
	`whatsapp_config` text,
	`executed_at` timestamp,
	`success_count` int DEFAULT 0,
	`failed_count` int DEFAULT 0,
	`error_message` text,
	`created_by` int NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `scheduled_batches_id` PRIMARY KEY(`id`)
);

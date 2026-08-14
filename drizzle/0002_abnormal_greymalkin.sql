CREATE TABLE `logo_generation_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`requestId` varchar(128) NOT NULL,
	`status` enum('processing','cancelled','completed','failed') NOT NULL DEFAULT 'processing',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `logo_generation_requests_id` PRIMARY KEY(`id`),
	CONSTRAINT `logo_generation_requests_user_request_uq` UNIQUE(`userId`,`requestId`)
);
--> statement-breakpoint
CREATE TABLE `style_combos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`name` varchar(32) NOT NULL,
	`presetIds` text NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `style_combos_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `logo_generation_requests_user_status_idx` ON `logo_generation_requests` (`userId`,`status`);--> statement-breakpoint
CREATE INDEX `style_combos_user_created_idx` ON `style_combos` (`userId`,`createdAt`);
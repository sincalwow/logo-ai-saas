CREATE TABLE `logo_generations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`requestId` varchar(32) NOT NULL,
	`brandName` varchar(120) NOT NULL,
	`industry` varchar(120) NOT NULL,
	`style` varchar(80) NOT NULL,
	`colorPalette` varchar(160) NOT NULL,
	`description` text NOT NULL,
	`expandedPrompt` text NOT NULL,
	`variant` varchar(80) NOT NULL,
	`imageUrl` varchar(1024) NOT NULL,
	`isSaved` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `logo_generations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `logo_generations_user_created_idx` ON `logo_generations` (`userId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `logo_generations_request_idx` ON `logo_generations` (`requestId`);
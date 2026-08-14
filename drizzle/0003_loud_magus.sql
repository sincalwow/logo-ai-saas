ALTER TABLE `style_combos` ADD `shareToken` varchar(64);--> statement-breakpoint
ALTER TABLE `style_combos` ADD `shareActive` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `style_combos` ADD CONSTRAINT `style_combos_share_token_uq` UNIQUE(`shareToken`);
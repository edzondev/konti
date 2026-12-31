CREATE TABLE `ai_usage` (
	`user_id` text NOT NULL,
	`month` text NOT NULL,
	`reads` integer NOT NULL,
	PRIMARY KEY(`user_id`, `month`)
);
--> statement-breakpoint
CREATE TABLE `monthly_sends` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`month` text NOT NULL,
	`sent_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `profile` (
	`user_id` text PRIMARY KEY NOT NULL,
	`accountant_email` text,
	`plan` text DEFAULT 'free' NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `documents` ADD `issuer_ruc` text;--> statement-breakpoint
ALTER TABLE `documents` ADD `buyer_doc` text;--> statement-breakpoint
ALTER TABLE `documents` ADD `currency` text;--> statement-breakpoint
ALTER TABLE `documents` ADD `total_cents` integer;--> statement-breakpoint
ALTER TABLE `documents` ADD `igv_cents` integer;--> statement-breakpoint
CREATE INDEX `documents_user_number_idx` ON `documents` (`user_id`,`issuer_ruc`,`document_number`);--> statement-breakpoint
-- Amounts were always stored with two decimals ("1234.50"). An IGV above the total is cleared on boletas.
UPDATE `documents` SET
	`issuer_ruc` = `issuer_tax_id`,
	`buyer_doc` = `client_tax_id`,
	`currency` = `currency_code`,
	`total_cents` = CAST(replace(`total_amount`, '.', '') AS INTEGER),
	`igv_cents` = CASE
		WHEN `document_type` = 'boleta' AND CAST(replace(`igv_amount`, '.', '') AS INTEGER) > CAST(replace(`total_amount`, '.', '') AS INTEGER) THEN NULL
		ELSE CAST(replace(`igv_amount`, '.', '') AS INTEGER)
	END,
	`extraction_source` = CASE `extraction_source` WHEN 'ocr' THEN 'ai' ELSE `extraction_source` END,
	`duplicate_of_id` = CASE WHEN `confirmed` THEN NULL ELSE `duplicate_of_id` END;
--> statement-breakpoint
INSERT INTO `ai_usage` (`user_id`, `month`, `reads`) SELECT 'anonymous', `month`, `pages` FROM `ocr_usage`;

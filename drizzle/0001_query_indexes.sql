CREATE INDEX `appointments_groomer_id_ends_at_idx` ON `appointments` (`groomer_id`,`ends_at`);--> statement-breakpoint
CREATE INDEX `groomer_schedules_groomer_id_weekday_idx` ON `groomer_schedules` (`groomer_id`,`weekday`);--> statement-breakpoint
CREATE INDEX `groomer_service_areas_neighborhood_idx` ON `groomer_service_areas` (`neighborhood`,`groomer_id`);
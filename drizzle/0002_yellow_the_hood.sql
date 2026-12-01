CREATE TABLE `yearly_goals` (
	`year` integer PRIMARY KEY NOT NULL,
	`target` integer NOT NULL,
	CONSTRAINT "yearly_goals_target_check" CHECK("yearly_goals"."target" > 0)
);

CREATE SCHEMA IF NOT EXISTS stocktwin;
CREATE TABLE IF NOT EXISTS stocktwin.india_weekly (
    revision text, region text, category text, week_start date,
    records integer, units integer, mean_stock double precision, promo_share double precision,
    mean_delivered double precision, mean_days double precision, mean_price double precision,
    PRIMARY KEY(revision,region,category,week_start)
);
CREATE TABLE IF NOT EXISTS stocktwin.india_runs (
    revision text PRIMARY KEY, report jsonb NOT NULL
);

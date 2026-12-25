CREATE SCHEMA IF NOT EXISTS stocktwin;
REVOKE ALL ON SCHEMA stocktwin FROM PUBLIC;

CREATE TABLE IF NOT EXISTS stocktwin.datasets (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    owner_id uuid,
    created_at timestamptz NOT NULL DEFAULT now(),
    snapshot jsonb NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS single_demo ON stocktwin.datasets ((1)) WHERE owner_id IS NULL;
CREATE INDEX IF NOT EXISTS latest_plan ON stocktwin.datasets (owner_id, id DESC);

CREATE TABLE IF NOT EXISTS stocktwin.daily (
    dataset_id bigint REFERENCES stocktwin.datasets ON DELETE CASCADE,
    date date NOT NULL,
    depot text NOT NULL,
    retailer text NOT NULL,
    product text NOT NULL,
    units_sold integer NOT NULL CHECK (units_sold >= 0),
    closing_stock integer NOT NULL CHECK (closing_stock >= 0),
    receipts integer NOT NULL CHECK (receipts >= 0),
    batch_expiry date NOT NULL,
    lead_days integer NOT NULL CHECK (lead_days > 0),
    unit_cost numeric(12,2) NOT NULL,
    price numeric(12,2) NOT NULL,
    PRIMARY KEY (dataset_id, retailer, product, date)
);
CREATE OR REPLACE VIEW stocktwin.retailers AS SELECT DISTINCT dataset_id, depot, retailer FROM stocktwin.daily;
CREATE OR REPLACE VIEW stocktwin.products AS SELECT DISTINCT dataset_id, product FROM stocktwin.daily;

ALTER TABLE stocktwin.daily ADD COLUMN IF NOT EXISTS discount_pct numeric(5,2) CHECK (discount_pct BETWEEN 0 AND 100);
ALTER TABLE stocktwin.daily ADD COLUMN IF NOT EXISTS actual_lead_days integer CHECK (actual_lead_days BETWEEN 0 AND 365);
ALTER TABLE stocktwin.daily ADD COLUMN IF NOT EXISTS pin_code text;
ALTER TABLE stocktwin.daily ADD COLUMN IF NOT EXISTS population_density integer;
ALTER TABLE stocktwin.daily ADD COLUMN IF NOT EXISTS promo_days integer CHECK (promo_days BETWEEN 0 AND 14);

CREATE TABLE IF NOT EXISTS stocktwin.uci_daily (
    day date NOT NULL, sku text NOT NULL, product text NOT NULL,
    units integer NOT NULL CHECK (units >= 0), PRIMARY KEY(day,sku)
);

ALTER TABLE stocktwin.daily ADD COLUMN IF NOT EXISTS supplier_id text;
ALTER TABLE stocktwin.daily ADD COLUMN IF NOT EXISTS ordered_on date;
ALTER TABLE stocktwin.daily ADD COLUMN IF NOT EXISTS promised_on date;

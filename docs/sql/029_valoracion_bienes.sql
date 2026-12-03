begin;
alter table finanza_core.material_assets
 add column market_value_cop bigint check (market_value_cop between 1 and 9000000000000),
 add column market_valued_at timestamptz,
 add column market_sources jsonb not null default '[]'::jsonb check (jsonb_typeof(market_sources) = 'array');
commit;

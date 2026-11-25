-- Fase 03: candidata exclusiva para finanza-dev; revisar antes de aplicar.
-- No crea movimientos ni altera saldos existentes.
begin;
create table finanza_core.onboarding_preferences (
 user_id uuid primary key default auth.uid() references auth.users(id) on delete restrict,
 primary_profile text not null default 'Finanzas personales' check (primary_profile in ('Estudiante','Empleado','Pensionado','Trabajador independiente','Emprendedor','Comerciante','Empresario','Finanzas personales')),
 secondary_profiles text[] not null default '{}' check (secondary_profiles <@ array['Estudiante','Empleado','Pensionado','Trabajador independiente','Emprendedor','Comerciante','Empresario','Finanzas personales']::text[]),
 goals text[] not null default '{}' check (goals <@ array['Organizar mi dinero','Controlar mis gastos','Ahorrar','Salir de deudas','Cumplir mis sueños','Aumentar mis ventas','Administrar mi negocio','Construir mi patrimonio','Crear un fondo de emergencia','Planificar mi jubilación','Mejorar mis hábitos financieros','Aprender sobre finanzas']::text[]),
 income_frequencies text[] not null default '{}' check (income_frequencies <@ array['Diariamente','Semanalmente','Quincenalmente','Mensualmente','Por trabajos o proyectos','Por ventas','De manera variable','Actualmente no tengo ingresos','Prefiero configurarlo después']::text[]),
 income_sources text[] not null default '{}' check (income_sources <@ array['Salario','Pensión','Ventas','Honorarios','Comisiones','Arriendos','Mesada','Otros ingresos']::text[]),
 approximate_income_cop bigint check (approximate_income_cop between 0 and 9000000000000),
 theme text not null default 'system' check (theme in ('system','light','dark')),
 simple boolean not null default false, hide_values boolean not null default false,
 text_size text not null default 'normal' check (text_size in ('normal','large')),
 dashboard_customized boolean not null default false,
 dashboard_modules text[] not null default '{}' check (dashboard_modules <@ array['Movimientos','Presupuestos','Ahorros','Deudas','Bolsillos de ahorro','Calendario','Clientes y proveedores','Cuentas por cobrar','Cuentas por pagar','Metas de ventas','Mi patrimonio']::text[]),
 current_step smallint not null default 0 check (current_step between 0 and 5),
 completed boolean not null default false,
 updated_at timestamptz not null default now(),
 check (not primary_profile = any(secondary_profiles))
);
alter table finanza_core.onboarding_preferences enable row level security;
create policy onboarding_read on finanza_core.onboarding_preferences for select to authenticated using ((select auth.uid())=user_id);
create policy onboarding_insert on finanza_core.onboarding_preferences for insert to authenticated with check ((select auth.uid())=user_id);
create policy onboarding_update on finanza_core.onboarding_preferences for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
revoke all on finanza_core.onboarding_preferences from public,anon,authenticated;
grant select,insert,update on finanza_core.onboarding_preferences to authenticated;
commit;

begin;
-- Datos de contacto independientes de las finanzas. Requiere 035.
create table if not exists finanza_core.account_contact_details (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check (char_length(btrim(display_name)) between 2 and 120),
 phone text not null check (phone ~ '^\+?[0-9]{7,15}$'),
 updated_at timestamptz not null default now()
);
alter table finanza_core.account_contact_details enable row level security;
revoke all on finanza_core.account_contact_details from public,anon,authenticated;

create or replace function finanza_core.my_contact_details() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null then raise exception 'Autenticación requerida'; end if;
 select jsonb_build_object('name',display_name,'phone',phone) into result from finanza_core.account_contact_details where user_id=auth.uid();
 return result;
end $$;

create or replace function finanza_core.save_my_contact_details(p_name text,p_phone text) returns void
language plpgsql security definer set search_path='' as $$
declare clean_name text:=btrim(p_name); clean_phone text:=regexp_replace(btrim(p_phone),'[ ()-]','','g');
begin
 if auth.uid() is null then raise exception 'Autenticación requerida'; end if;
 if clean_name is null or char_length(clean_name) not between 2 and 120 or clean_phone is null or clean_phone !~ '^\+?[0-9]{7,15}$' then raise exception 'Revisa el nombre y el teléfono'; end if;
 insert into finanza_core.account_contact_details(user_id,display_name,phone) values(auth.uid(),clean_name,clean_phone)
 on conflict(user_id) do update set display_name=excluded.display_name,phone=excluded.phone,updated_at=now();
end $$;

create or replace function finanza_core.admin_contact_details() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if finanza_core.is_subscription_admin() is not true then raise exception 'Acceso denegado'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('user_id',user_id,'name',display_name,'phone',phone)),'[]'::jsonb) into result from finanza_core.account_contact_details;
 return result;
end $$;
revoke all on function finanza_core.my_contact_details(),finanza_core.save_my_contact_details(text,text),finanza_core.admin_contact_details() from public,anon;
grant execute on function finanza_core.my_contact_details(),finanza_core.save_my_contact_details(text,text),finanza_core.admin_contact_details() to authenticated;
commit;

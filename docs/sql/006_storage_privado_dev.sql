-- Solo finanza-dev. Migración nueva; no repetir 001–003.
-- Límite inicial: 5 MiB por objeto. Los tipos declarados no sustituyen análisis de contenido ni antivirus.
begin;
do $$
begin
 if exists(select 1 from storage.buckets where id='finanza-comprobantes-dev') then
   raise exception 'El bucket ya existe; revisar su configuración antes de continuar';
 end if;
end $$;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('finanza-comprobantes-dev','finanza-comprobantes-dev',false,5242880,array['image/jpeg','image/png','application/pdf']);

-- Ruta requerida: <usuario>/<espacio>/<archivo>. Solo propietario del espacio.
create policy finanza_dev_documents_read on storage.objects for select to authenticated using (
 bucket_id='finanza-comprobantes-dev' and (storage.foldername(name))[1]=auth.uid()::text
 and exists(select 1 from finanza_core.workspaces w where w.id::text=(storage.foldername(name))[2] and w.owner_id=auth.uid())
);
create policy finanza_dev_documents_insert on storage.objects for insert to authenticated with check (
 bucket_id='finanza-comprobantes-dev' and (storage.foldername(name))[1]=auth.uid()::text
 and array_length(storage.foldername(name),1)=2
 and exists(select 1 from finanza_core.workspaces w where w.id::text=(storage.foldername(name))[2] and w.owner_id=auth.uid())
);
create policy finanza_dev_documents_delete on storage.objects for delete to authenticated using (
 bucket_id='finanza-comprobantes-dev' and (storage.foldername(name))[1]=auth.uid()::text
 and exists(select 1 from finanza_core.workspaces w where w.id::text=(storage.foldername(name))[2] and w.owner_id=auth.uid())
);
-- No UPDATE policy: no replacement/upsert; subida con nombre nuevo y borrado explícito.
commit;

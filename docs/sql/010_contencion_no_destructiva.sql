-- Solo para contener un fallo confirmado de 010 en finanza-dev, ejecutado por administrador.
-- No borra tablas, asientos ni datos. Conservar estos registros para revisión y reconciliación.
-- No es una copia de seguridad ni permite recuperar cambios ajenos a 010.
begin;
revoke execute on function finanza_core.create_existing_obligation(uuid,uuid,text,text,uuid,bigint,bigint,date,text) from authenticated;
revoke execute on function finanza_internal06.create_existing_obligation(uuid,uuid,text,text,uuid,bigint,bigint,date,text) from authenticated;
commit;

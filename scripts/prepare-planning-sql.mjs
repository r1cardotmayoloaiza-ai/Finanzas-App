import {readFile,writeFile} from 'node:fs/promises';

const files=['docs/sql/012_presupuestos_candidata.sql','docs/sql/013_planificacion_candidata.sql'];
const pieces=[];
for(const file of files){
 const sql=await readFile(file,'utf8');
 if((sql.match(/^begin;$/gm)||[]).length!==1||(sql.match(/^commit;$/gm)||[]).length!==1)throw new Error(`Transacción inesperada: ${file}`);
 pieces.push(sql.replace(/^begin;\r?\n/m,'').replace(/^commit;\r?\n?/m,''));
}
const guard=`-- FINANZA: presupuestos, metas y recordatorios. No elimina ni modifica datos existentes.
-- Ejecutar una sola vez en el proyecto previsto y verificar un respaldo recuperable.
begin;
do $$ begin
 if to_regclass('finanza_core.workspaces') is null or to_regprocedure('auth.uid()') is null then
  raise exception 'Falta la base de FINANZA o auth.uid(); no se instaló nada';
 end if;
 if to_regclass('finanza_core.monthly_budgets') is not null or to_regclass('finanza_core.planning_items') is not null
  or to_regprocedure('finanza_core.set_monthly_budget(uuid,date,bigint)') is not null
  or to_regprocedure('finanza_core.save_planning_item(uuid,uuid,text,text,bigint,bigint,date,boolean)') is not null
  or to_regprocedure('finanza_core.archive_planning_item(uuid,uuid)') is not null then
  raise exception 'Ya existen objetos de estas secciones; no se instaló nada. Revisar antes de continuar';
 end if;
end $$;
`;
await writeFile('docs/sql/014_instalar_presupuestos_metas_recordatorios.sql',guard+pieces.join('\n')+'\ncommit;\n','utf8');

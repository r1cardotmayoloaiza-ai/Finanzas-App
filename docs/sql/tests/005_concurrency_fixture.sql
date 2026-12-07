-- Solo base temporal. IDs reservados para pruebas sintéticas.
insert into finanza_core.workspaces(id,owner_id,name) values('11111111-1111-4111-8111-111111111111','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Concurrencia');
insert into finanza_core.accounts(id,workspace_id,owner_id,name,kind) values
 ('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Origen','cash'),
 ('33333333-3333-4333-8333-333333333333','11111111-1111-4111-8111-111111111111','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Destino','bank');

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {experiences,experienceFor,prioritize} from '../lib/profile-experience.ts';

test('los ocho perfiles ofrecen prioridades e indicadores',()=>{
  assert.equal(Object.keys(experiences).length,8);
  for(const profile of Object.values(experiences)){
    assert.ok(profile.categories.length && profile.actions.length && profile.metrics.length);
    assert.equal(new Set(profile.priorities).size,profile.priorities.length);
  }
  assert.notDeepEqual(experiences.Estudiante.metrics,experiences.Emprendedor.metrics);
});

test('los perfiles complementarios agregan opciones sin duplicarlas ni desplazar el principal',()=>{
  const result=experienceFor('Empleado',['Emprendedor','Empleado']);
  assert.equal(result.priorities[0],experiences.Empleado.priorities[0]);
  assert.ok(result.categories.includes('Ventas'));
  assert.equal(new Set(result.categories).size,result.categories.length);
});

test('priorizar conserva todos los apartados y el orden de los restantes',()=>{
  assert.deepEqual(prioritize(['A','B','C','D'],['C','A'],x=>x),['C','A','B','D']);
});

// Las relaciones indican redes orientativas, no tarifas ni disponibilidad individual.
export const normalizeAtmText=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export function matchesAtmNetwork(text,query){
 const value=normalizeAtmText(text),term=normalizeAtmText(query);
 const aliases={lulo:['lulo','servibanca'],'lulo bank':['lulo','servibanca'],nequi:['nequi','bancolombia'],dale:['dale','aval','banco de bogota','banco bogota','banco de occidente','banco occidente','banco popular','av villas','avvillas']};
 const variants=aliases[term];return variants?variants.some(x=>value.includes(x)):value.includes(term.replace(/^banco de /,'').replace(/^banco /,''));
}

// Solo agregar puntos con coordenadas y dirección verificadas, junto a su fuente.
export type VerifiedAtm={id:string;lat:number;lon:number;name:string;operator:string;address:string;source:string};
export const verifiedAtms:VerifiedAtm[]=[];

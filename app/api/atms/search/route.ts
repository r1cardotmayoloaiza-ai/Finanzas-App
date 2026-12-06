import {NextRequest,NextResponse} from 'next/server';

export const dynamic='force-dynamic';
export const maxDuration=30;

type Center={lat:number;lon:number};
type Place={center:Center;bounds:[number,number,number,number];label:string};
type OsmItem={type:string;id:number;lat?:number;lon?:number;center?:Center;tags?:Record<string,string>};

function asPoints(items:OsmItem[]){
 return items.map(item=>({id:`${item.type}/${item.id}`,lat:item.lat??item.center?.lat,lon:item.lon??item.center?.lon,tags:item.tags||{}})).filter(item=>typeof item.lat==='number'&&Number.isFinite(item.lat)&&typeof item.lon==='number'&&Number.isFinite(item.lon));
}

async function findPlace(query:string):Promise<Place>{
 const params=new URLSearchParams({format:'jsonv2',countrycodes:'co',addressdetails:'1',limit:'1',q:`${query}, Colombia`});
 const response=await fetch(`https://nominatim.openstreetmap.org/search?${params}`,{headers:{'Accept-Language':'es','User-Agent':'FINANZA ATM locator/1.0 (https://finanzas-app-olive-six.vercel.app)'},signal:AbortSignal.timeout(9000),next:{revalidate:3600}});
 if(!response.ok)throw new Error('No pudimos consultar el buscador de ciudades. Inténtalo de nuevo.');
 const results=await response.json() as {lat:string;lon:string;display_name:string;boundingbox?:string[]}[];
 const found=results[0];
 if(!found)throw new Error('No encontramos esa ciudad o barrio en Colombia. Revisa el nombre e inténtalo otra vez.');
 const raw=found.boundingbox?.map(Number);
 const bounds:Place['bounds']=raw?.length===4&&raw.every(Number.isFinite)?[raw[0],raw[2],raw[1],raw[3]]:[Number(found.lat)-.1,Number(found.lon)-.1,Number(found.lat)+.1,Number(found.lon)+.1];
 return {center:{lat:Number(found.lat),lon:Number(found.lon)},bounds,label:found.display_name};
}

async function findAtms(bounds:Place['bounds']){
 const [south,west,north,east]=bounds;
 const box=`${south},${west},${north},${east}`;
 const query=`[out:json][timeout:18][bbox:${box}];(nwr["amenity"="atm"];nwr["amenity"="bank"]["atm"="yes"];);out center tags 500;`;
 let lastError='Los servicios de ubicaciones no respondieron.';
 for(const endpoint of ['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://overpass.nchc.org.tw/api/interpreter']){
  try{
   const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','User-Agent':'FINANZA ATM locator/1.0'},body:new URLSearchParams({data:query}),signal:AbortSignal.timeout(6000),cache:'no-store'});
   if(!response.ok){lastError=`El catálogo de cajeros respondió con el código ${response.status}.`;continue}
   const data=await response.json() as {elements?:OsmItem[];remark?:string};
   if(data.remark){lastError='El catálogo de cajeros agotó el tiempo de espera.';continue}
   if(!Array.isArray(data.elements)){lastError='El catálogo de cajeros envió una respuesta incompleta.';continue}
   const points=asPoints(data.elements);
   if(points.length)return {points,error:''};
   lastError='No hay cajeros registrados en el mapa abierto para esta zona.';
  }catch{lastError='El catálogo de cajeros está tardando en responder.'}
 }
 return {points:[],error:lastError};
}

export async function GET(request:NextRequest){
 const mode=request.nextUrl.searchParams.get('mode');
 if(mode==='points'){
  const raw=request.nextUrl.searchParams.get('bounds')?.split(',').map(Number)||[];
  if(raw.length!==4||!raw.every(Number.isFinite))return NextResponse.json({error:'La zona de búsqueda no es válida.'},{status:400});
  try{
   const result=await findAtms(raw as Place['bounds']);
   return NextResponse.json(result,{headers:{'Cache-Control':'private, max-age=120'}});
  }catch{
   return NextResponse.json({points:[],error:'El servicio de ubicaciones no respondió. El mapa sigue disponible; puedes volver a intentar.'},{status:200});
  }
 }
 const query=request.nextUrl.searchParams.get('q')?.trim().slice(0,120)||'';
 if(!query)return NextResponse.json({error:'Escribe una ciudad o barrio de Colombia.'},{status:400});
 try{
  const place=await findPlace(query);
  return NextResponse.json({place},{headers:{'Cache-Control':'private, max-age=120'}});
 }catch(error){
  const message=error instanceof Error?error.message:'No pudimos buscar esa ciudad. Inténtalo de nuevo.';
  return NextResponse.json({error:message},{status:502});
 }
}

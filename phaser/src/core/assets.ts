/** The ZIP includes the same files as the web build. On file://, the local
 * script supplies their bytes without a server or cross-origin requests. */
declare global{interface Window{vortexFiles?:Record<string,string>}}
const cache=new Map<string,string>();
const content:Record<string,string>={png:'image/png',webp:'image/webp',ogg:'audio/ogg',json:'application/json',webm:'video/webm'};
export function assetURL(name:string){
  const files=typeof window!=='undefined'&&location.protocol==='file:'?window.vortexFiles:undefined;
  if(!files)return import.meta.env.BASE_URL+(name.startsWith('scene-art/')?name:'fixture/'+name);
  const cached=cache.get(name);
  if(cached)return cached;
  const raw=files[name];
  if(!raw)throw Error('Falta el recurs '+name);
  const bytes=atob(raw),array=new Uint8Array(bytes.length);
  for(let i=0;i<bytes.length;i++)array[i]=bytes.charCodeAt(i);
  const url=URL.createObjectURL(new Blob([array],{type:content[name.split('.').pop()!]}));
  cache.set(name,url);delete files[name];
  return url;
}

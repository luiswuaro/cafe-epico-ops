// Same-origin fallback only. Windows remains the authoritative source.
export const TICKET_PAIRING_KEY = "cafe-epico-printer-bridge-v1";
export const TICKET_PAIRING_EVENT = "cafe-epico-printer-bridge-changed";
type Pairing = {url:string;token:string};
const DB="cafe-epico-print-pairing-v1";
const STORE="pairing";

export function parseTicketPairing(raw:string|null):Pairing|null {
  try {
    const x=JSON.parse(raw||"null") as Partial<Pairing>|null;
    if(!x||typeof x.url!=="string"||typeof x.token!=="string"||!x.token.trim())return null;
    if(!/^http:\/\/(127\.0\.0\.1|localhost):\d{2,5}\/?$/.test(x.url))return null;
    const url=new URL(x.url);
    if(!url.port||Number(url.port)<1024||Number(url.port)>65535)return null;
    return {url:url.origin,token:x.token.trim()};
  }catch{return null;}
}
function rawPairing():string|null {
  try{return window.localStorage.getItem(TICKET_PAIRING_KEY);}catch{return null;}
}
function openBackup():Promise<IDBDatabase>{
  return new Promise((resolve,reject)=>{
    const request=window.indexedDB.open(DB,1);
    request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(STORE))request.result.createObjectStore(STORE);};
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(new Error("No se pudo abrir respaldo local"));
    request.onblocked=()=>reject(new Error("Respaldo local bloqueado"));
  });
}
async function readBackup():Promise<Pairing|null>{
  const db=await openBackup();
  try {
    const result=await new Promise<unknown>((resolve,reject)=>{
      const request=db.transaction(STORE,"readonly").objectStore(STORE).get("tickets");
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(new Error("No se pudo leer respaldo local"));
    });
    return parseTicketPairing(JSON.stringify(result??null));
  }finally{db.close();}
}
async function writeBackup(pairing:Pairing,expectedRaw:string):Promise<void>{
  const db=await openBackup();
  try {
    if(rawPairing()!==expectedRaw)return;
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction(STORE,"readwrite");
      tx.oncomplete=()=>resolve();
      tx.onerror=tx.onabort=()=>reject(new Error("No se pudo guardar respaldo local"));
      tx.objectStore(STORE).put(pairing,"tickets");
    });
  }finally{db.close();}
}
export async function verifyTicketPairing(pairing:Pairing):Promise<boolean>{
  try{
    const response=await fetch(pairing.url+"/status",{
      headers:{"X-Cafe-Epico-Token":pairing.token},
      cache:"no-store",redirect:"error",signal:AbortSignal.timeout(4000),
    });
    const data=await response.json() as {ok?:boolean};
    return response.ok&&data.ok===true;
  }catch{return false;}
}
/** Save only a pairing just authenticated by the configuration screen. */
export async function rememberVerifiedTicketPairing():Promise<void>{
  try{
    const raw=rawPairing(),pairing=parseTicketPairing(raw);
    if(raw&&pairing)await writeBackup(pairing,raw);
  }catch{/* Primary localStorage remains usable. */}
}
let inFlight:Promise<void>|null=null;
/** Do not replace a different current pairing or restore an unverified token. */
export function reconcileTicketPairing():Promise<void>{
  if(inFlight)return inFlight;
  inFlight=(async()=>{
    try{
      const initial=rawPairing(),current=parseTicketPairing(initial);
      if(current&&initial){
        const backup=await readBackup();
        if(backup?.url===current.url&&backup.token===current.token)return;
        if(await verifyTicketPairing(current))await writeBackup(current,initial);
        return;
      }
      const backup=await readBackup();
      if(!backup||!await verifyTicketPairing(backup)||rawPairing()!==initial)return;
      window.localStorage.setItem(TICKET_PAIRING_KEY,JSON.stringify(backup));
      window.dispatchEvent(new Event(TICKET_PAIRING_EVENT));
    }catch{/* Storage unavailable: use the Windows recovery shortcut. */}
  })().finally(()=>{inFlight=null;});
  return inFlight;
}

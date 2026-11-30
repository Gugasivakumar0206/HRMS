export function portalForLocation(pathname,search=''){
 return /^\/employee(?:\/|$)/.test(pathname)||new URLSearchParams(search).get('portal')==='employee'?'employee':'admin';
}
export function canonicalPortalPath(role){return role==='Employee'?'/employee':'/';}

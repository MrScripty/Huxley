export type Location={lat:number;lng:number};
export function sameLocation(a:Location,b:Location){return a.lat===b.lat&&a.lng===b.lng;}
export function scenarioLabel(kind:'hypothetical'|'normal',station?:string,month?:string){
 if(kind==='hypothetical')return 'User-entered hypothetical precipitation';
 if(!station||!month)throw Error('Historical scenario requires station and calendar month');
 return `${station}, ${month} PAGASA 1991–2020 monthly normal applied uniformly (illustrative, not an event)`;
}

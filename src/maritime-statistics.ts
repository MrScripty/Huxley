// Transcribed numeric facts from public Philippine Ports Authority (PPA) H1 2025
// summaries dated 08 August 2025. No external file bundled; independent source links.
export const maritimePeriod={start:'2025-01-01',end:'2025-06-30',label:'January–June 2025',publisher:'Philippine Ports Authority',publication:'08 August 2025 release filenames',cargo:'https://ppa.com.ph/sites/default/files/qtr_stat/2025_Cargo_Statistics080825.pdf#page=2',passengers:'https://www.ppa.com.ph/sites/default/files/qtr_stat/2025_Passenger_Statistics080825.pdf#page=1',calls:'https://www.ppa.com.ph/sites/default/files/qtr_stat/2025_Shipping_Statistics080825.pdf#page=3'} as const
export type PortRow={id:string; name:string; ppaOffice:string; cargoTonnes:number; passengerMovements:number; shipCalls:number; approximatePlace?:[number,number]}
export const portRegion:PortRow={id:'palawan-pmo',name:'Palawan PMO (all reported ports)',ppaOffice:'PMO Palawan',cargoTonnes:4896766,passengerMovements:631876,shipCalls:8222}
export const selectedPorts:readonly PortRow[]=[
{id:'puerto-princesa',name:'Puerto Princesa',ppaOffice:'BP Puerto Princesa',cargoTonnes:818439,passengerMovements:112152,shipCalls:647,approximatePlace:[118.7384,9.7392]},
{id:'brookes-point',name:"Brooke's Point",ppaOffice:"TMO Brooke's Point",cargoTonnes:68806,passengerMovements:332,shipCalls:71,approximatePlace:[117.4766,8.7752]},
{id:'coron',name:'Coron',ppaOffice:'TMO Coron',cargoTonnes:172776,passengerMovements:249672,shipCalls:2757,approximatePlace:[120.204,11.997]},
{id:'el-nido',name:'El Nido',ppaOffice:'TMO El Nido',cargoTonnes:44095,passengerMovements:97971,shipCalls:796,approximatePlace:[119.3936,11.202]}
]
// Matched H1 preliminary reports, 12 August 2024 release. Printed totals,
// not recomputed from rounded quarterly values. El Nido passenger row could
// not be reliably verified; never substitute zero or an unrelated nested row.
export const comparison2024={label:'January–June 2024',publication:'12 August 2024 release filenames',cargo:'https://www.ppa.com.ph/sites/default/files/qtr_stat/2024_Cargo_Statistics08122024.pdf#page=2',passengers:'https://www.ppa.com.ph/sites/default/files/qtr_stat/2024_Passenger_Statistics08122024.pdf#page=1',calls:'https://www.ppa.com.ph/sites/default/files/qtr_stat/2024_Shipping_Statistics08122024.pdf#page=3'} as const;
export const earlierPortValues:Record<string,Record<MaritimeMetric,number|null>>={
 'palawan-pmo':{cargoTonnes:4198063,passengerMovements:490746,shipCalls:6016},
 'puerto-princesa':{cargoTonnes:733742,passengerMovements:103516,shipCalls:651},
 'brookes-point':{cargoTonnes:90065,passengerMovements:329,shipCalls:83},
 'coron':{cargoTonnes:161130,passengerMovements:201178,shipCalls:1953},
 'el-nido':{cargoTonnes:49296,passengerMovements:null,shipCalls:1048}
};
export function maritimeChange(id:string,metric:MaritimeMetric):{earlier:number|null;later:number;changePercent:number|null}|null{
 const row=[portRegion,...selectedPorts].find(port=>port.id===id);
 if(!row)return null;
 const earlier=earlierPortValues[id]?.[metric]??null,later=row[metric];
 return {earlier,later,changePercent:earlier===null||earlier===0?null:(later/earlier-1)*100};
}
function comparisonText(id:string,metric:MaritimeMetric):string{
 const change=maritimeChange(id,metric);
 if(!change||change.earlier===null)return '2024 H1 comparison unavailable.';
 return '2024 H1: '+change.earlier.toLocaleString()+(change.changePercent===null?'':' • '+(change.changePercent>=0?'+':'')+change.changePercent.toFixed(1)+'% in 2025 H1');
}
export type MaritimeMetric='cargoTonnes'|'passengerMovements'|'shipCalls'
export const metrics:Record<MaritimeMetric,string>={cargoTonnes:'Cargo (metric tonnes)',passengerMovements:'Passenger movements',shipCalls:'Ship calls'}
export function portShares(metric:MaritimeMetric){return selectedPorts.map(port=>({port,share:port[metric]/portRegion[metric]}))}
export function attachMaritimeStatistics(container:HTMLElement,onPlace?:(lng:number,lat:number)=>void){
 const title=document.createElement('h2');title.textContent='Historical maritime activity';container.append(title)
 const note=document.createElement('p');note.className='muted';note.textContent=maritimePeriod.label+' • Official Philippine Ports Authority administrative statistics. Cargo is metric tonnes; passenger movements and ship calls are events, not unique people or vessels. Selected ports only; other public and private ports remain in the PMO total. Not live tracking. Year comparison uses the same six months of preliminary PPA release tables, which may be revised.';container.append(note)
 const picker=document.createElement('select');picker.setAttribute('aria-label','Maritime traffic metric');for(const [value,label] of Object.entries(metrics)){const opt=document.createElement('option');opt.value=value;opt.textContent=label;picker.append(opt)}container.append(picker)
 const output=document.createElement('div');container.append(output)
 function render(){
 output.replaceChildren();const metric=picker.value as MaritimeMetric;
 const summary=document.createElement('p');summary.textContent=metrics[metric]+' across Palawan PMO: '+portRegion[metric].toLocaleString();output.append(summary);const baseline=document.createElement('p');baseline.textContent=comparisonText(portRegion.id,metric);output.append(baseline)
 for(const {port,share} of portShares(metric)){
 const row=document.createElement('article');row.className='source';
 const name=document.createElement(onPlace?'button':'strong');name.textContent=port.name;if(name instanceof HTMLButtonElement&&onPlace&&port.approximatePlace){const [lng,lat]=port.approximatePlace;name.addEventListener('click',()=>onPlace(lng,lat));name.title='Go to approximate town centre, not port facility position'}const detail=document.createElement('p');detail.textContent=port[metric].toLocaleString()+' • '+(share*100).toFixed(1)+'% of PMO total';const meter=document.createElement('progress');meter.max=1;meter.value=share;meter.setAttribute('aria-label',port.name+' share of PMO total');const earlier=document.createElement('p');earlier.textContent=comparisonText(port.id,metric);row.append(name,detail,earlier,meter);output.append(row)
 }}
 picker.addEventListener('change',render);render()
 for(const [label,url] of [['Cargo source',maritimePeriod.cargo],['Passenger source',maritimePeriod.passengers],['Ship calls source',maritimePeriod.calls],['2024 cargo source',comparison2024.cargo],['2024 passenger source',comparison2024.passengers],['2024 ship calls source',comparison2024.calls]]){const p=document.createElement('p'),a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=label;p.append(a);container.append(p)}
}

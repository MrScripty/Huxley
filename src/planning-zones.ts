// Historical ECAN planning statistics only. Factual numeric extracts; no map reproduction.
export type Zone = 'core' | 'restricted' | 'controlled' | 'traditional' | 'multiple' | 'ancestral' | 'coastal-buffer' | 'coastal-core'
export interface PlanningZoneRow { zone: Zone; hectares: number; percent: number }
export interface PlanningSnapshot { id: string; locality: string; period: string; scope: string; total: number; source: string; reference: string; notes: string; rows: PlanningZoneRow[] }
export const zoneNames: Record<Zone,string> = {core:'Core zone', restricted:'Restricted use', controlled:'Controlled use', traditional:'Traditional use', multiple:'Multiple use', ancestral:'Tribal/ancestral zone', 'coastal-buffer':'Coastal buffer', 'coastal-core':'Coastal core'}
const puerto = 'https://pcsd.gov.ph/wp-content/uploads/2020/12/05.-Puerto-Princesa-ECAN-Resource-Management-Plan.pdf'
const coron = 'https://pcsd.gov.ph/wp-content/uploads/2020/12/06.-Coron-ECAN-Resource-Management-Plan.pdf'
const elnido = 'https://pcsd.gov.ph/wp-content/uploads/2020/12/3-Municipality-of-El-Nido-ECAN-Resource-Management-Plan-2015-2020.pdf'
const roxas = 'https://pcsd.gov.ph/wp-content/uploads/2020/12/4-ECAN-Resource-Management-Plan-of-the-Municipality-of-Roxas-Palawan-2015-2020.pdf'
const framework = 'https://pkp-new.pcsd.gov.ph/wp-content/uploads/2021/02/El-Nido-Framework.pdf#page=95'
const row = (zone: Zone, hectares:number, percent:number):PlanningZoneRow => ({zone,hectares,percent})
export const planningSnapshots: readonly PlanningSnapshot[] = [
 {id:'puerto',locality:'Puerto Princesa City',period:'2006 source; 2017–2022 plan',scope:'Terrestrial land area',total:220630.3,source:puerto,reference:'Table 26, pp. 165–166',notes:'Buffer components listed individually; total calculated from published rows.',rows:[row('core',87048.7,39.45),row('restricted',70640.2,32.02),row('controlled',9874.7,4.48),row('traditional',8715.7,3.95),row('multiple',44351,20.10)]},
 {id:'elnido',locality:'El Nido',period:'2006 PCSD map; 2015–2020 plan',scope:'Terrestrial land area',total:55103,source:elnido,reference:'Table 59, pp. 120–121',notes:'Reported adopted-map plan totals; not current boundaries.',rows:[row('core',16898,30.66),row('restricted',8398,15.24),row('controlled',970,1.76),row('traditional',16908,30.68),row('multiple',11929,21.65)]},
 {id:'coron',locality:'Coron',period:'2017–2022 planning-era proposal',scope:'Proposed land area, not final designation',total:64735,source:coron,reference:'Table 81, p. 127',notes:'Proposed figures in table, not the differing figure/map legend; do not interpret as adopted classification.',rows:[row('core',3992,6),row('restricted',9807,15),row('controlled',14926,23),row('traditional',1123,2),row('ancestral',6171,10),row('multiple',28716,44)]},
 {id:'roxas',locality:'Roxas',period:'2015–2020 plan',scope:'Reported mapped zones including coastal buffer',total:122384,source:roxas,reference:'Table 76, p. 142',notes:'Full marine zoning not established in this plan; reported percentages rounded.',rows:[row('core',23683,19.4),row('restricted',15334,12.5),row('controlled',28196,23),row('traditional',4356,3.6),row('multiple',50749,41.5),row('coastal-buffer',66,.1)]},
 {id:'elnido-coastal',locality:'El Nido (coastal sample)',period:'September 2006 framework',scope:'Only the mapped coastal/marine classes in Table 25',total:90.89,source:framework,reference:'Table 25, p. 70',notes:'Not the entire coastline or municipal waters; no general-use area reported in this table.',rows:[row('coastal-core',22.72,25),row('coastal-buffer',68.17,75)]}
]
export const ecanLaw = 'https://elibrary.judiciary.gov.ph/thebookshelf/showdocs/2/3542'
export const ecanAgency = 'https://pcsd.gov.ph/about-pcsds/'
export const ecanClearance = 'https://pcsd.gov.ph/revised-pcsd-administrative-order-no-06/'

export const planningVerificationReferences = [
 {name:'Puerto Princesa City — published zoning maps',authority:'City Office of the Building Official',date:'2022 guidance, pp. 3–4',scope:'Puerto Princesa City only',url:'https://ocbo.puertoprincesa.ph/wp-content/uploads/2022/08/Zoning-Requirement.pdf#page=3',detail:'Official presentation contains zoning maps; latest legally effective revision and map reuse rights have not been established. Link only.'},
 {name:'ECAN zoning certification',authority:'Palawan Council for Sustainable Development Staff',date:'2025 Citizen’s Charter, service 98',scope:'Concerned local municipality in Palawan',url:'https://pcsd.gov.ph/wp-content/uploads/2025/03/CITIZENS-CHARTER-2025-1st-Edition-PALAWAN-COUNCIL-FOR-SUSTAINABLE-DEVELOPMENT-STAFF-2.pdf#page=289',detail:'Official procedure describes assessing a proposed project against the approved municipal map; current eligibility and certification must be checked with PCSDS.'},
 {name:'City zoning clearance guidance',authority:'City Planning and Development Coordinator',date:'Undated official service directory',scope:'Puerto Princesa City only',url:'https://puertoprincesa.ph/office-of-the-city-planning-development-coordinator/',detail:'City office lists zoning clearance among its functions. Verify applicable ordinance, plans, restrictions and project requirements with the office.'}
] as const;

export function planningSnapshot(id:string): PlanningSnapshot | undefined { return planningSnapshots.find(item=>item.id===id) }
export function attachPlanningZones(container: HTMLElement): void {
 const title=document.createElement('h3');title.textContent='ECAN land and water planning';
 const intro=document.createElement('p');intro.textContent='Historical planning evidence from the Palawan Council for Sustainable Development (PCSD), under the 1992 Strategic Environmental Plan. Not official current boundaries or permission to use land or water; verify the approved local ECAN map, land/water use plan and clearance with the authorities.';
 const label=document.createElement('label');label.textContent='Local planning snapshot ';
 const selector=document.createElement('select');for(const item of planningSnapshots){const opt=document.createElement('option');opt.value=item.id;opt.textContent=item.locality;selector.append(opt)}label.append(selector);
 const content=document.createElement('div');
 const legend=document.createElement('p');legend.textContent='Land: core conservation, gradated buffer classes, multiple-use planning. Water: coastal core conservation, coastal transition/buffer, sustainable/general use. Indigenous ancestral rights and other protections can overlap. No current airspace geometry or operational restrictions are supplied.';
 const links=document.createElement('p'); const link=(href:string,name:string)=>{const a=document.createElement('a');a.href=href;a.textContent=name;a.target='_blank';a.rel='noopener noreferrer';return a};
 links.append(link(ecanLaw,'RA 7611'), ' · ',link(ecanAgency,'PCSD overview'),' · ',link(ecanClearance,'SEP clearance guidance'));
 const fmt=new Intl.NumberFormat('en',{maximumFractionDigits:2});
 function update(){const item=planningSnapshot(selector.value);if(!item)return;const description=document.createElement('p');description.textContent=item.period+' · '+item.scope+' · '+fmt.format(item.total)+' ha. '+item.notes;
 const table=document.createElement('table');const caption=document.createElement('caption');caption.textContent='Published area and share';table.append(caption);const header=table.insertRow();for(const value of ['Zone','Hectares','Reported share']){const th=document.createElement('th');th.scope='col';th.textContent=value;header.append(th)}
 for(const data of item.rows){const tr=table.insertRow();for(const value of [zoneNames[data.zone],fmt.format(data.hectares),fmt.format(data.percent)+'%']){const cell=tr.insertCell();cell.textContent=value}}const source=document.createElement('p');source.append(link(item.source,'PCSD planning document: '+item.reference));content.replaceChildren(description,table,source)}
 selector.addEventListener('change',update);container.append(title,intro,label,content,legend,links);update();
 const verify=document.createElement('details');const summary=document.createElement('summary');summary.textContent='Check official local zoning and clearance';verify.append(summary);const caveat=document.createElement('p');caveat.className='muted';caveat.textContent='External official references; no current zoning layer, legal parcel designation or clearance is inferred from a Huxley map point. Confirm the current version and adopted boundary with the appropriate authority.';verify.append(caveat);for(const item of planningVerificationReferences){const p=document.createElement('p');p.append(link(item.url,item.name),' · '+item.authority+' · '+item.date+' · '+item.scope+'. '+item.detail);verify.append(p)}container.append(verify);
}

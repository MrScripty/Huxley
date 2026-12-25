import type {Map as GLMap,LayerSpecification,SourceSpecification} from 'maplibre-gl';
export const CONSERVATION_CREDIT='© OpenStreetMap contributors, ODbL';
export const CONSERVATION_TERMS='https://www.openstreetmap.org/copyright';
export const PARK_SCHEMA='https://openmaptiles.org/docs/schema/#park';
export const OFFICIAL_ECAN='https://pcsd.gov.ph/about-pcsds/';
export const OFFICIAL_PROTECTED='https://pais.bmb.gov.ph/home/province/25';
export const ECAN_ACCESS='https://www.foi.gov.ph/agencies/denrpcsds/shapefile-denrpcsds-911959088010/';
const FILL='huxley-conservation-fill', OUTLINE='huxley-conservation-outline';
const CLASS_GROUPS={national_park:'Mapped national park', nature_reserve:'Mapped nature reserve', protected_area:'Mapped protected area', marine_protected_area:'Mapped marine protected area', protected_landscape:'Mapped protected landscape', protected_seascape:'Mapped protected seascape', protected_landscape_and_seascape:'Mapped protected landscape and seascape', conservation:'Mapped conservation area',forest_reserve:'Mapped forest reserve',wilderness_preserve:'Mapped wilderness preserve',sustainable:'Mapped sustainable-use area'} as const;
type ParkClass=keyof typeof CLASS_GROUPS;
export function conservationClass(value:unknown):string|null {
 return typeof value==='string'&&Object.hasOwn(CLASS_GROUPS,value)?CLASS_GROUPS[value as ParkClass]:null;
}
export function discoverParkSource(style:{sources:Record<string,SourceSpecification>;layers?:LayerSpecification[]}):string|null {
 // Prefer evidence from actual style use. A vector source without the park layer is not proof.
 const layer=style.layers?.find(l=>'source-layer'in l&&l['source-layer']==='park'&&typeof l.source==='string'&&style.sources[l.source]?.type==='vector');
 return layer&&'source'in layer?layer.source as string:null;
}
export function conservationLayers(source:string):LayerSpecification[] {
 const filter=['all',['==',['geometry-type'],'Polygon'],['in',['get','class'],['literal',Object.keys(CLASS_GROUPS)]]] as const;
 const f=JSON.parse(JSON.stringify(filter));
 return [{id:FILL,type:'fill',source,'source-layer':'park',minzoom:7,maxzoom:16,filter:f,paint:{'fill-color':['match',['get','class'],'marine_protected_area','#4fbfc5','protected_seascape','#4fbfc5','protected_landscape_and_seascape','#85b8ab','#79bf74'],'fill-opacity':0.32}},{id:OUTLINE,type:'line',source,'source-layer':'park',minzoom:7,maxzoom:16,filter:f,paint:{'line-color':'#72d8a7','line-width':1.5,'line-opacity':0.9}}];
}
export function mountConservationPanel(container:HTMLElement,map:GLMap) {
 const section=document.createElement('section');section.innerHTML='<h2>Mapped conservation areas</h2><label><input type="checkbox"> Show regional OpenStreetMap protected-area overlay (zoom 7–16)</label><p role="status">Off. No legal zoning claim.</p><p>Green: mapped terrestrial or unspecified designation; teal: mapped marine/seascape designation. Classification comes from community mapping, not authoritative land use or regulatory boundaries. It excludes species observations and sensitive sites.</p>';
 const link=(url:string,label:string)=>{const a=document.createElement('a');a.href=url;a.textContent=label;a.target='_blank';a.rel='noopener noreferrer';return a;};
 const links=document.createElement('p');links.append(link(CONSERVATION_TERMS,CONSERVATION_CREDIT),' · ',link(OFFICIAL_ECAN,'PCSD ECAN zoning'),' · ',link(OFFICIAL_PROTECTED,'Official protected areas'));section.append(links);
 const caveat=document.createElement('p');caveat.textContent='Current official ECAN parcel-use zones are not integrated. Check the agency before decisions; PCSD raw shapefiles have restricted release terms.';section.append(caveat);
 container.append(section);
 const check=section.querySelector<HTMLInputElement>('input')!, status=section.querySelector<HTMLElement>('[role=status]')!;
 function updateStatus(){if(check.checked&&map.getLayer(FILL)){status.textContent=map.getZoom()<7||map.getZoom()>=16?'Zoom 7–16 to view generalized conservation mapping.':'Overlay enabled; missing polygons or names do not imply land is unprotected.';}}
 function update(){
 if(!check.checked){if(map.getLayer(FILL))map.setLayoutProperty(FILL,'visibility','none');if(map.getLayer(OUTLINE))map.setLayoutProperty(OUTLINE,'visibility','none');status.textContent='Off. No legal zoning claim.';return;}
 if(!map.isStyleLoaded()){status.textContent='Waiting for vector map style.';return;}
 if(!map.getLayer(FILL)){
 const source=discoverParkSource(map.getStyle());if(!source){status.textContent='Protected-area source not exposed by current map provider.';return;}
 try{const before=map.getStyle().layers?.find(x=>x.type==='symbol')?.id;for(const layer of conservationLayers(source))map.addLayer(layer,before);}
 catch(e){for(const l of [OUTLINE,FILL])if(map.getLayer(l))map.removeLayer(l);status.textContent='Overlay unavailable: '+String(e);return;}
 }else for(const l of [FILL,OUTLINE])if(map.getLayer(l))map.setLayoutProperty(l,'visibility','visible');
 updateStatus();
 }
 function inspect(e:{point:{x:number;y:number}}){
 if(!check.checked||!map.getLayer(FILL)||map.getZoom()<7||map.getZoom()>=16)return;
 const features=map.queryRenderedFeatures([e.point.x,e.point.y],{layers:[FILL]});const found=features.map(f=>conservationClass(f.properties?.class)).filter(Boolean);
 status.textContent=found.length?[...new Set(found)].join('; ')+' — community-mapped, not legal zoning': 'No matching polygon in rendered tiles; legal status is unknown.';
 }
 check.addEventListener('change',update);map.on('style.load',update);map.on('zoomend',updateStatus);map.on('click',inspect);
 return ()=>{map.off('style.load',update);map.off('zoomend',updateStatus);map.off('click',inspect);for(const l of [OUTLINE,FILL])if(map.getLayer(l))map.removeLayer(l);section.remove();};
}

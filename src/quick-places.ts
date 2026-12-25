// Public settlement-center references, not exact destinations for road navigation.
export const quickPlaceEntries=[
 {id:'puerto-princesa',name:'Puerto Princesa',lng:118.7384,lat:9.7392,zoom:14,source:'https://www.philatlas.com/luzon/mimaropa/puerto-princesa.html'},
 {id:'el-nido',name:'El Nido',lng:119.3913,lat:11.1795,zoom:13,source:'https://www.philatlas.com/luzon/mimaropa/palawan/el-nido.html'},
 {id:'coron',name:'Coron',lng:120.2060,lat:11.9988,zoom:12,source:'https://www.philatlas.com/luzon/mimaropa/palawan/coron.html'},
 {id:'brooke-s-point',name:"Brooke's Point",lng:117.8361,lat:8.7737,zoom:12,source:'https://www.philatlas.com/luzon/mimaropa/palawan/brookes-point.html'},
 {id:'aborlan',name:'Aborlan',lng:118.5484,lat:9.4371,zoom:12,source:'https://www.philatlas.com/luzon/mimaropa/palawan/aborlan.html'},
 {id:'island',name:'Island extent',lng:118.75,lat:10.15,zoom:7,source:null}
] as const;
export function mountQuickPlaces(container:HTMLElement){
 container.replaceChildren();
 for(const place of quickPlaceEntries){
  const button=document.createElement('button');button.textContent=place.name;button.type='button';button.dataset.place=[place.lng,place.lat,place.zoom].join(',');container.append(button);
 }
}

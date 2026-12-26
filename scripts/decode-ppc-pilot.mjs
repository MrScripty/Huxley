import fs from 'node:fs';
import path from 'node:path';
import {VectorTile} from '@mapbox/vector-tile';
import Pbf from 'pbf';
const folder=process.argv[2];
if (!folder) throw Error('Usage: node scripts/decode-ppc-pilot.mjs <scratch-directory>');
const rows=[];
for(const name of ['13595-7746.pbf','13596-7746.pbf']) {
 const [x,y]=name.replace('.pbf','').split('-').map(Number);
 const layer=new VectorTile(new Pbf(fs.readFileSync(path.join(folder,name)))).layers.building;
 if(!layer) throw Error('Missing building source layer');
 for(let i=0;i<layer.length;i++) {
  const f=layer.feature(i);rows.push({id:f.id,props:f.properties,geometry:f.toGeoJSON(x,y,14).geometry,tile:[x,y],extent:f.extent,localBounds:f.bbox()});
 }
}
fs.writeFileSync(path.join(folder,'footprints.json'),JSON.stringify(rows));

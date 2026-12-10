import {getSourceJSON as getJSON} from './isle-royale-source-fetch.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const dir=process.argv[2]??'routing-evidence';await mkdir(dir,{recursive:true});
const source='https://mapservices.nps.gov/arcgis/rest/services/NationalDatasets/NPS_Public_POIs_Geographic/FeatureServer/0';
const url=source+'/query?'+new URLSearchParams({where:"UNITCODE='ISRO'",outFields:'*',returnGeometry:'true',outSR:'4326',f:'geojson',resultRecordCount:'2000'});
try{
 const raw=await getJSON(url,{timeout:30000});
 if(raw.type!=='FeatureCollection'||!Array.isArray(raw.features)||!raw.features.length||raw.features.length>=2000)throw Error('Empty or incomplete POI response');
 const data=JSON.stringify(raw);await writeFile(dir+'/nps-national-pois.json',data);
 const receipt={status:'acquired-candidate',source,url,retrievedAt:new Date().toISOString(),features:raw.features.length,sha256:createHash('sha256').update(data).digest('hex'),types:[...new Set(raw.features.map(f=>f.properties?.POINTTYPE??'unknown'))],notice:'Facility points do not establish canoe landing positions.'};
 await writeFile(dir+'/national-poi-receipt.json',JSON.stringify(receipt,null,2));console.log(JSON.stringify(receipt,null,2));
}catch(e){await writeFile(dir+'/national-poi-receipt.json',JSON.stringify({status:'unavailable',source,error:e.message},null,2));throw e;}

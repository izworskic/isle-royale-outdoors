// Development-only forecast endpoint; the existing production map/API are untouched.
module.exports=async function handler(req,res){
 if(process.env.VERCEL_ENV==='production'){res.status(404).json({status:'not-released'});return;}
 if(req.method!=='GET'){res.setHeader('Allow','GET');res.status(405).json({status:'method-not-allowed'});return;}
 try{
  const {regions,fetchRegionalForecast}=await import('../public/assets/isle-royale-environment.mjs');
  const region=req.query?.region;
  if(typeof region!=='string'||!Object.hasOwn(regions,region)){res.status(400).json({status:'unknown-region'});return;}
  const result=await fetchRegionalForecast(region);
  res.setHeader('Cache-Control',result.status==='forecast'?'public, max-age=120, s-maxage=600':'no-store');
  res.status(result.status==='forecast'?200:503).json(result);
 }catch(e){res.setHeader('Cache-Control','no-store');res.status(503).json({status:'unavailable',message:'NWS regional forecast unavailable.'});}
};

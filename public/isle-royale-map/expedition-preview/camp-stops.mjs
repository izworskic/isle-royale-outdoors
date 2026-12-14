// Separate planning points for the 32 NPS records without an existing stop.
// Water coordinates are estimated in UTM 16N from the four-region mask
// initially inset 24 m (Moskey and Chippewa adjusted to connected water), excluding buffered chart obstacles, constrained to matching
// named park zones where available. Null water IDs are trail-only references.
// NPS public POI IDs correspond to atlas-reference.json. No landing survey.
const stops=[
[14326,"Little Todd","superior-north-shore",[48.0206687,-88.9264818]],
[14616,"Feldtmann Lake",null,[47.8476602,-89.1812761]],
[14643,"Island Mine",null,[47.9306258,-89.0397032]],
[14668,"East Chickenbone","chickenbone-lake",[48.0750738,-88.6972155]],
[14680,"Pickerel Cove","superior-north-shore",[48.1236773,-88.652058]],
[14723,"Duncan Bay","superior-northeastern",[48.1503075,-88.5215002]],
[14738,"South Lake Desor",null,[47.9700052,-88.9719131]],
[14786,"Merritt Lane","superior-northeastern",[48.1843875,-88.4295073]],
[14838,"Hatchet Lake",null,[48.0210685,-88.850685]],
[14845,"Todd Harbor","superior-north-shore",[48.0511549,-88.8226761]],
[14874,"Caribou Island","superior-northeastern",[48.0951969,-88.5726791]],
[14960,"Malone Bay","superior-south-shore",[47.9844186,-88.8072721]],
[14964,"Moskey Basin","superior-south-shore",[48.0616063,-88.6452478]],
[14986,"McCargoe Cove","superior-north-shore",[48.0876439,-88.7077763]],
[15025,"Duncan Narrows","superior-northeastern",[48.1694819,-88.4788722]],
[15086,"Lake Whittlesey","lake-whittlesey",[48.006918,-88.7080132]],
[15102,"Three Mile","superior-northeastern",[48.1244744,-88.5284057]],
[15260,"Lane Cove","superior-northeastern",[48.1444567,-88.5576589]],
[15382,"Daisy Farm","superior-northeastern",[48.0913376,-88.5947164]],
[15448,"Lake Richie","lake-richie",[48.0520252,-88.6820305]],
[15790,"Belle Isle","superior-northeastern",[48.1507043,-88.5878919]],
[15881,"North Lake Desor",null,[47.9811134,-88.9937132]],
[15915,"Grace Island","superior-western",[47.8828822,-89.2156331]],
[16000,"Washington Creek","superior-western",[47.9169993,-89.1558779]],
[16059,"Chippewa Harbor","superior-south-shore",[48.0288083,-88.64777]],
[16071,"Birch Island","superior-north-shore",[48.1095767,-88.6858552]],
[16373,"Tookers Island","superior-northeastern",[48.1287287,-88.5026976]],
[16447,"Hay Bay","superior-south-shore",[47.93411,-88.9406563]],
[16475,"Beaver Island","superior-western",[47.9041081,-89.1737093]],
[16589,"Siskiwit Bay","superior-south-shore",[47.8908729,-88.9986863]],
[16679,"Huginnin Cove","superior-western",[47.935211,-89.1754483]],
[16723,"Rock Harbor","superior-northeastern",[48.1455467,-88.486544]]
];

// Preserve all previous waypoint IDs and the original reviewed data boundaries.
export function withCampStops(bundle,trails){
 const names={'East Chickenbone':'Chickenbone E.','West Chickenbone':'Chickenbone W.','North Lake Desor':'Desor N.','South Lake Desor':'Desor S.'};
 const key=name=>names[name]??name;
 const places=bundle.places.map(p=>({...p,trailName:key(p.name.replace(/ \(candidate\)$/,''))}));
 const trailStops=[];
 for(const [id,name,waterId,point] of stops){
  const stop={id:'camp-'+id,name,trailName:key(name),waterId:waterId??'trail-'+id,point,kind:'campground',review:'candidate-only',overnightCandidate:true,
   evidenceId:'NPS campground '+id+(waterId?' · modeled water point, shore access omitted':' · trail reference only')};
  (waterId?places:trailStops).push(stop);
 }
 return {...bundle,places,trailStops,trails};
}

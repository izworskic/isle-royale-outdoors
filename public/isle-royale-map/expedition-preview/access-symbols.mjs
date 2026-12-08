// Facility classifications, not proof of exact landing coordinates or current service.
export const accessSources={ferry:'https://www.nps.gov/isro/faqs.htm',dock:'https://www.nps.gov/isro/planyourvisit/blind-low-vision.htm',schedule:'https://www.nps.gov/isro/planyourvisit/voyageur-ii.htm',checked:'2026-12-07'};
const ferry=new Set(['Rock Harbor','Windigo','McCargoe Cove','Belle Isle','Daisy Farm','Chippewa Harbor','Malone Bay']);
const dock=new Set(['Beaver Island','Grace Island','Todd Harbor','Birch Island','Duncan Bay','Duncan Narrows','Merritt Lane','Tookers Island','Three Mile','Caribou Island','Moskey Basin','Hay Bay','Siskiwit Bay']);
export const cleanName=name=>String(name).replace(/ \(candidate\)$/,'').replace(/ (?:dock )?area$/,'');
export function accessType(name,kind){
 const cleaned=cleanName(name);
 const n=cleaned==='McCargoe'?'McCargoe Cove':cleaned;
 if(ferry.has(n))return 'ferry';
 if(kind==='dock'||kind==='pickup'||dock.has(n))return 'dock';
 return 'camp';
}
export const symbols={
 camp:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 16 10 3l8 13H2Zm8-7-4 7h8l-4-7Z" fill="currentColor"/></svg>',
 ferry:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 3h6v3h4v5H3V6h4V3Zm-5 9h16l-3 4H5l-3-4Z" fill="currentColor"/><path d="M2 18h16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
 dock:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3h4v10h10v4H3V3Z" fill="currentColor"/><path d="M10 5h7M10 8h7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>'
};
export const accessLabel=type=>({camp:'Campground',ferry:'Passenger ferry stop',dock:'Boat dock / access'}[type]);
export const accessNote=type=>type==='ferry'?'Published passenger ferry stop. Confirm seasonal schedule and arrange pickup/drop-off with the operator. No reservation or anchoring permission implied.':type==='dock'?'Boat access reference; not a confirmed passenger ferry stop or permission to anchor.':'Campground reference; verify access, permits and availability.';

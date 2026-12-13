export function overnightStatusLabel(rows){
 const designated=rows.filter(row=>row.overnightVerified===true).length;
 const candidate=rows.filter(row=>row.overnightCandidate===true&&row.overnightVerified!==true).length;
 if(!designated&&!candidate)return 'Not selected';
 return [
  designated?designated+' NPS-designated':'',
  candidate?candidate+' candidate · unverified':''
 ].filter(Boolean).join(' · ');
}

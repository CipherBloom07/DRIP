const methods = ['Surface irrigation','Sprinkler irrigation','Drip irrigation','Centre Pivot','Center Pivot','Centre pivot irrigation','Center Pivot irrigation'];
const number = v => v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v);
export function historicalSummary(records) {
  const provinces = Object.create(null), infrastructure = Object.create(null);
  let linkedRows=0, validPairs=0, invalidPairs=0, missingPairs=0, missingLocality=0, earliest=null, latest=null;
  const ratios=[];
  for(const r of records) {
    const p=r.province || 'Unclassified';
    provinces[p]=(provinces[p]||0)+1;
    if(!r.locality?.trim())missingLocality++;
    if(r.survey_date){if(!earliest||r.survey_date<earliest)earliest=r.survey_date;if(!latest||r.survey_date>latest)latest=r.survey_date;}
    let payload=r.payload;
    if(typeof payload==='string')payload=JSON.parse(payload);
    for(const item of payload?.infrastructure || []){
      linkedRows++;
      const raw=String(item.method||'').trim();
      const method=/cent(er|re)\s*pivot/i.test(raw)?'Centre pivot':/sprinkler/i.test(raw)?'Sprinkler':/surface/i.test(raw)?'Surface':/drip/i.test(raw)?'Drip':'Other / unspecified';
      infrastructure[method]=(infrastructure[method]||0)+1;
      const e=number(item.equipped_ha),f=number(item.functional_ha);
      if(e===null||f===null){missingPairs++;continue;}
      if(e<=0||f<0||f>e){invalidPairs++;continue;}
      validPairs++;ratios.push(f/e*100);
    }
  }
  ratios.sort((a,b)=>a-b);
  const mid=Math.floor(ratios.length/2);
  const median=ratios.length?Math.round((ratios.length%2?ratios[mid]:(ratios[mid-1]+ratios[mid])/2)*10)/10:null;
  return {submissions:records.length,provinces,infrastructure,linkedRows,validPairs,invalidPairs,missingPairs,missingLocality,earliest,latest,medianObservedFunctionality:median};
}

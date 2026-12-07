export const normalizeName=value=>String(value??'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+irrigation scheme$/,'').trim();
export function suggestMatches(row,schemes){
 const locality=normalizeName(row.locality),province=normalizeName(row.province);
 if(!locality||!province)return [];
 return schemes.filter(s=>normalizeName(s.name)===locality&&normalizeName(s.province)===province).map(s=>({id:s.id,name:s.name,district:s.district,province:s.province}));
}

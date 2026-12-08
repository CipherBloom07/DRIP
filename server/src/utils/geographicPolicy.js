// National access is reserved for Admin. Other roles require an explicit jurisdiction.
export function geographicPolicy(user){
 if(user?.role==='Admin')return {national:true};
 const positive=v=>Number.isSafeInteger(Number(v))&&Number(v)>0;
 if(positive(user?.districtId)&&positive(user?.provinceId))return {national:false,districtId:Number(user.districtId),provinceIds:[Number(user.provinceId)]};
 if(user?.districtId!=null)return {national:false,provinceIds:[]};
 const provinceIds=[...new Set([user?.provinceId,...(user?.provinceIds||[])].filter(positive).map(Number))];
 return {national:false,provinceIds};
}
export function permitsDistrict(policy,district){
 return !!district&&(policy.national||(policy.provinceIds.includes(Number(district.province_id))&&(!policy.districtId||policy.districtId===Number(district.id))));
}

export function overlapsJurisdiction(actor,target){
 if(actor.national)return target.national||target.provinceIds.length>0;
 if(target.national)return false;
 if(!actor.provinceIds.some(p=>target.provinceIds.includes(p)))return false;
 return !actor.districtId||!target.districtId||actor.districtId===target.districtId;
}

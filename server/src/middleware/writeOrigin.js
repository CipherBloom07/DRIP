// Cookie-authenticated writes must originate from the configured browser application.
export function allowsWriteOrigin({method,origin,fetchSite},env=process.env){
 if(['GET','HEAD','OPTIONS'].includes(method))return true;
 if(fetchSite==='cross-site')return false;
 if(origin===undefined)return fetchSite!=='cross-site';
 if(typeof origin!=='string'||origin==='null')return false;
 const allowed=new Set([env.CLIENT_URL].filter(Boolean));
 if(env.NODE_ENV!=='production')for(const host of ['localhost','127.0.0.1'])for(const port of ['5173','5190','5090','5000'])allowed.add('http://'+host+':'+port);
 return allowed.has(origin);
}
export function protectWriteOrigin(req,res,next){
 if(!allowsWriteOrigin({method:req.method,origin:req.get('Origin'),fetchSite:req.get('Sec-Fetch-Site')}))return res.status(403).json({error:'Request origin not authorized'});
 next();
}

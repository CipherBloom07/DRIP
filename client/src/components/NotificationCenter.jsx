import {useCallback,useEffect,useRef,useState} from 'react';
import {NavLink} from 'react-router-dom';
import api from '../api.js';
const categories={fault_assigned:'Fault assignment',critical_fault:'Critical fault',overdue_maintenance:'Overdue maintenance',info:'General information'};
const routes={fault_assigned:'/faults',critical_fault:'/faults',overdue_maintenance:'/maintenance'};
export default function NotificationCenter(){
 const [status,setStatus]=useState('all'),[type,setType]=useState(''),[rows,setRows]=useState([]),[cursor,setCursor]=useState(null),[unread,setUnread]=useState(null),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const version=useRef(0);
 const load=useCallback(async(before=null,background=false)=>{
  const v=++version.current;if(!background)setLoading(true);setError('');
  try{const {data}=await api.get('/notifications',{params:{status,type:type||undefined,before:before||undefined,limit:30}});
   if(v!==version.current)return;
   setRows(previous=>before?[...previous,...data.notifications.filter(n=>!previous.some(p=>p.id===n.id))]:data.notifications);
   setCursor(data.nextCursor);setUnread(data.unreadCount);
  }catch(e){if(v===version.current)setError(e.response?.data?.error||'Could not load notifications');}
  finally{if(v===version.current)setLoading(false);}
 },[status,type]);
 useEffect(()=>{setRows([]);setCursor(null);load();return()=>{version.current++;};},[load]);
 useEffect(()=>{let active=true;const refresh=async()=>{if(document.hidden)return;try{const {data}=await api.get('/notifications/count');if(active)setUnread(data.unreadCount);}catch{if(active)setUnread(null);}};const timer=setInterval(refresh,30000);return()=>{active=false;clearInterval(timer);};},[]);
 async function mark(id){
  setBusy(true);setError('');
  try{if(id==null)await api.post('/notifications/read-all');else await api.patch('/notifications/'+id+'/read');await load();window.dispatchEvent(new Event('drip:notifications-changed'));}
  catch(e){setError(e.response?.data?.error||'Unable to update notifications');}finally{setBusy(false);}
 }
 return <div className="page-stack"><div className="page-heading"><div><h1>Notification centre</h1><p>{unread==null?'Unread count unavailable':unread+' unread notifications'} · Operational alerts and assignments</p></div><div className="flex gap-2"><button className="secondary-button" disabled={loading||busy} onClick={()=>load()}>Refresh</button><button className="secondary-button" disabled={busy||unread===0} onClick={()=>mark(null)}>Mark all as read</button></div></div>
 <div className="flex flex-wrap gap-3"><label className="field-control">Status<select className="text-input" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All</option><option value="unread">Unread</option><option value="read">Read</option></select></label><label className="field-control">Category<select className="text-input" value={type} onChange={e=>setType(e.target.value)}><option value="">All categories</option>{Object.entries(categories).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label></div>
 {error&&<p role="alert" className="form-alert">{error}</p>}
 <div className="bg-white rounded-lg border border-slate-200 divide-y divide-slate-200">{rows.map(n=><article key={n.id} className={'p-4 flex flex-wrap items-center gap-3 '+(!n.is_read?'bg-blue-50/60':'')}><div className="flex-1 min-w-[200px]"><div className="flex items-center gap-2 text-xs font-semibold"><span className={n.type==='critical_fault'?'text-red-700':'text-[#01275f]'}>{categories[n.type]||'Notification'}</span>{!n.is_read&&<span className="text-slate-600">Unread</span>}</div><p className="text-sm mt-1 text-slate-800 whitespace-pre-wrap">{n.message}</p><p className="text-xs mt-1 text-slate-500">{n.createdAt?new Date(n.createdAt).toLocaleString():'Date unavailable'}</p></div>{routes[n.type]&&<NavLink className="secondary-button" to={routes[n.type]}>Open module</NavLink>}{!n.is_read&&<button className="secondary-button" disabled={busy} onClick={()=>mark(n.id)}>Mark read</button>}</article>)}{!rows.length&&<p className="p-6 text-sm text-slate-500">{loading?'Loading notifications…':'No matching notifications'}</p>}</div>
 {cursor&&<button className="secondary-button" disabled={loading||busy} onClick={()=>load(cursor)}>Load older notifications</button>}</div>;
}

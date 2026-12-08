import {useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import api from '../api.js';
import GovBanner from '../components/ui/GovBanner.jsx';
import Input from '../components/ui/Input.jsx';
import Button from '../components/ui/Button.jsx';
export default function RegisterPage(){
 const navigate=useNavigate();
 const [form,setForm]=useState({fullName:'',username:'',email:'',password:'',confirm:''}),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function submit(e){
 e.preventDefault();setError('');
 if(form.password!==form.confirm){setError('Passwords do not match');return;}
 setBusy(true);
 try{const {confirm,...body}=form;const result=await api.post('/auth/register',body);navigate('/login',{replace:true,state:{notice:result.data.message}});}
 catch(e){setError(e.response?.data?.error||'Registration unavailable. Please try again.');}finally{setBusy(false);}
 }
 return <div className="min-h-screen bg-[#011a40] flex flex-col"><GovBanner/><div className="w-full max-w-md mx-auto my-auto p-4 py-8"><img src="/drip-logo-dark.png" alt="DRIP" className="h-24 w-auto object-contain mx-auto mb-4"/><div className="bg-white rounded-lg border border-slate-200 p-6 sm:p-8 shadow-xl"><h1 className="text-xl font-bold text-[#01275f]">Create your account</h1><p className="text-xs text-slate-600 mt-2 mb-5">Request access to the departmental portal. An administrator will verify your identity and assign your role and jurisdiction before you can sign in.</p>{error&&<p className="form-alert mb-3" role="alert">{error}</p>}<form onSubmit={submit} className="space-y-3">{[['Full name','fullName','text','name',100],['Username','username','text','username',50],['Official email','email','email','email',100],['Password','password','password','new-password',72],['Confirm password','confirm','password','new-password',72]].map(([label,key,type,autoComplete,maxLength])=><Input key={key} id={key} label={label} type={type} autoComplete={autoComplete} maxLength={maxLength} required value={form[key]} onChange={e=>setForm(old=>({...old,[key]:e.target.value}))}/>)}<p className="text-xs text-slate-500">Use at least eight characters, including letters and numbers.</p><Button type="submit" variant="primary" loading={busy} className="w-full">Submit registration</Button></form><p className="mt-5 text-center text-xs text-slate-600">Already registered? <Link to="/login" className="font-semibold text-[#01275f] underline">Sign in</Link></p></div></div></div>;
}

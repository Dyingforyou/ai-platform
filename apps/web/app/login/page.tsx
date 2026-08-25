'use client';
import { useState,type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '../../lib/api';
export default function Login(){const router=useRouter();const [username,setUsername]=useState('alice');const [password,setPassword]=useState('ChangeMe123!');const [error,setError]=useState('');async function submit(e:FormEvent){e.preventDefault();setError('');try{await api('/auth/login',{method:'POST',body:JSON.stringify({username,password})});router.push('/chat');}catch(err){setError(err instanceof Error?err.message:'登录失败');}}return <main className="auth"><form onSubmit={submit}><p className="eyebrow">Enterprise AI</p><h1>登录</h1><label>用户名<input value={username} onChange={e=>setUsername(e.target.value)}/></label><label>密码<input type="password" value={password} onChange={e=>setPassword(e.target.value)}/></label>{error&&<p className="error">{error}</p>}<button>登录</button></form></main>}

const {Pool}=require('pg');
const bcrypt=require('bcryptjs');
const crypto=require('crypto');
const pool=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false},max:5});
const COOKIE='mile_session';
function send(res,status,obj){res.status(status).setHeader('Content-Type','application/json; charset=utf-8').end(JSON.stringify(obj));}
function cookies(req){return Object.fromEntries((req.headers.cookie||'').split(';').map(x=>x.trim().split(/=(.*)/s).slice(0,2)).filter(x=>x.length===2));}
function cookie(res,value,maxAge){res.setHeader('Set-Cookie',COOKIE+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+maxAge);}
async function accountFor(req){const token=cookies(req)[COOKIE];if(!token)return null;const hash=crypto.createHash('sha256').update(token).digest('hex');const q=await pool.query('SELECT a.id,a.email,a.display_name FROM agenda_sessions s JOIN agenda_accounts a ON a.id=s.account_id WHERE s.token_hash=$1 AND s.expires_at>now()',[hash]);return q.rows[0]||null;}
module.exports=async function(req,res){
 try{
  if(req.method==='GET'){const a=await accountFor(req);return a?send(res,200,{authenticated:true,email:a.email}):send(res,200,{authenticated:false})}
  if(req.method==='DELETE'){const token=cookies(req)[COOKIE];if(token){const hash=crypto.createHash('sha256').update(token).digest('hex');await pool.query('DELETE FROM agenda_sessions WHERE token_hash=$1',[hash])}cookie(res,'',0);return send(res,200,{ok:true})}
  if(req.method!=='POST')return send(res,405,{error:'Método não permitido.'});
  const {action,email,password,displayName}=req.body||{};
  if(!['register','login'].includes(action))return send(res,400,{error:'Ação inválida.'});
  const normalized=String(email||'').trim().toLowerCase();
  if(!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(normalized))return send(res,400,{error:'Informe um e-mail válido.'});
  if(typeof password!=='string'||password.length<10)return send(res,400,{error:'Use uma senha com pelo menos 10 caracteres.'});
  let account;
  if(action==='register'){
   const existing=await pool.query('SELECT id FROM agenda_accounts LIMIT 1');
   if(existing.rowCount)return send(res,409,{error:'A conta da Agenda já foi criada. Entre com seu e-mail e senha.'});
   const hash=await bcrypt.hash(password,12);
   const result=await pool.query('INSERT INTO agenda_accounts(email,display_name,password_hash) VALUES($1,$2,$3) RETURNING id,email,display_name',[normalized,String(displayName||'Camile').slice(0,100),hash]);
   account=result.rows[0];
  }else{
   const result=await pool.query('SELECT id,email,display_name,password_hash FROM agenda_accounts WHERE email=$1',[normalized]);
   if(!result.rowCount||!await bcrypt.compare(password,result.rows[0].password_hash||''))return send(res,401,{error:'E-mail ou senha incorretos.'});
   account=result.rows[0];
  }
  const token=crypto.randomBytes(32).toString('hex'),tokenHash=crypto.createHash('sha256').update(token).digest('hex');
  await pool.query('INSERT INTO agenda_sessions(token_hash,account_id,expires_at) VALUES($1,$2,now()+interval \'30 days\')',[tokenHash,account.id]);
  cookie(res,token,60*60*24*30);
  return send(res,200,{ok:true,email:account.email});
 }catch(e){console.error('auth error',e);return send(res,500,{error:'Não foi possível concluir o acesso agora.'})}
};
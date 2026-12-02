const {Pool}=require('pg');
const crypto=require('crypto');
const pool=new Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false},max:5});
const COOKIE='mile_session';
function send(res,status,obj){res.status(status).setHeader('Content-Type','application/json; charset=utf-8').end(JSON.stringify(obj));}
function cookies(req){return Object.fromEntries((req.headers.cookie||'').split(';').map(x=>x.trim().split(/=(.*)/s).slice(0,2)).filter(x=>x.length===2));}
async function accountFor(req){const token=cookies(req)[COOKIE];if(!token)return null;const hash=crypto.createHash('sha256').update(token).digest('hex');const q=await pool.query('SELECT account_id FROM agenda_sessions WHERE token_hash=$1 AND expires_at>now()',[hash]);return q.rows[0]?.account_id||null;}
module.exports=async function(req,res){
 try{
  const accountId=await accountFor(req);if(!accountId)return send(res,401,{error:'Sua sessão expirou. Entre novamente.'});
  if(req.method==='GET'){const q=await pool.query('SELECT payload,updated_at FROM agenda_user_data WHERE account_id=$1',[accountId]);return send(res,200,{data:q.rows[0]?.payload||{tasks:[],diary:[]},updatedAt:q.rows[0]?.updated_at||null})}
  if(req.method==='PUT'){
   const payload=req.body;if(!payload||!Array.isArray(payload.tasks)||!Array.isArray(payload.diary))return send(res,400,{error:'Formato de dados inválido.'});
   if(payload.tasks.length>5000||payload.diary.length>5000)return send(res,413,{error:'Limite de registros excedido.'});
   const safe={tasks:payload.tasks,diary:payload.diary.map(x=>{const item={...x};delete item.audioId;return item;})};
   await pool.query('INSERT INTO agenda_user_data(account_id,payload,updated_at) VALUES($1,$2::jsonb,now()) ON CONFLICT(account_id) DO UPDATE SET payload=EXCLUDED.payload,updated_at=now()',[accountId,JSON.stringify(safe)]);
   return send(res,200,{ok:true,updatedAt:new Date().toISOString(),audioNote:'Áudios gravados permanecem apenas no aparelho em que foram criados.'});
  }
  return send(res,405,{error:'Método não permitido.'});
 }catch(e){console.error('data error',e);return send(res,500,{error:'Não foi possível sincronizar os dados.'})}
};
import pg from 'pg';
import {env} from '../config/env.js';
if(!env.database) throw new Error('DATABASE_URL is required');
export const pool=new pg.Pool({connectionString:env.database,max:20,ssl:process.env.DATABASE_SSL==='true'?{rejectUnauthorized:true}:undefined});
export const query=(sql,params=[])=>pool.query(sql,params);
export async function tx(fn){const c=await pool.connect();try{await c.query('BEGIN');const result=await fn(c);await c.query('COMMIT');return result;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}}

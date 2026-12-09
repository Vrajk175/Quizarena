import jwt from 'jsonwebtoken';
import {env} from '../config/env.js';
import {query} from '../database/db.js';
export const fail=(message,status=400)=>Object.assign(new Error(message),{status});
export function token(user){return jwt.sign({sub:String(user.id)},env.secret,{expiresIn:'7d',algorithm:'HS256'});}
export async function authenticate(raw){let decoded;try{decoded=jwt.verify(raw,env.secret,{algorithms:['HS256']});}catch{throw fail('Please sign in again',401);}const {rows:[user]}=await query('SELECT id,username,email,role FROM users WHERE id=$1',[decoded.sub]);if(!user)throw fail('Account unavailable',401);return user;}
export const auth=async(req,res,next)=>{try{req.user=await authenticate(req.headers.authorization?.replace(/^Bearer /,''));next();}catch(e){next(e);}};
export const wrap=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);

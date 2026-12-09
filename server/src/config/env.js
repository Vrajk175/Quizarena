import dotenv from 'dotenv';
import {fileURLToPath} from 'node:url';
dotenv.config({path:fileURLToPath(new URL('../../../.env',import.meta.url))});
export const env={port:Number(process.env.PORT||4000),origin:process.env.CLIENT_ORIGIN||'http://localhost:5173',secret:process.env.JWT_SECRET,database:process.env.DATABASE_URL};

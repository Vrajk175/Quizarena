import {readFile} from 'node:fs/promises';
import {pool} from './db.js';
try{await pool.query(await readFile(new URL('../../migrations/001_init.sql',import.meta.url),'utf8'));console.log('Database initialized');}finally{await pool.end();}

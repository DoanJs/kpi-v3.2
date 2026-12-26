import 'reflect-metadata';
import 'dotenv/config';
import {Module} from '@nestjs/common';
import {NestFactory} from '@nestjs/core';
import {NestExpressApplication} from '@nestjs/platform-express';
import {json} from 'express';
import {resolve} from 'node:path';
import {existsSync} from 'node:fs';
import {SqlStore} from './store';
import {KpiService} from './service';
import {ApiController} from './controller';
@Module({controllers:[ApiController],providers:[SqlStore,KpiService]})
class AppModule{}
async function bootstrap(){
 if(!process.env.APP_ORIGIN)throw new Error('Thiếu APP_ORIGIN');
 const app=await NestFactory.create<NestExpressApplication>(AppModule,{bodyParser:false});
 app.enableShutdownHooks();
 app.use(json({limit:'4mb'}));
 app.use((req:any,res:any,next:any)=>{res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','no-referrer');if(req.path.startsWith('/api'))res.setHeader('Cache-Control','no-store');next();});
 const client=resolve(__dirname,'../../client/dist');
 if(existsSync(resolve(client,'index.html')))app.useStaticAssets(client);
 await app.get(SqlStore).connect();await app.get(KpiService).initialize();
 await app.init();
 // BrowserRouter fallback only for actual SPA routes; API routes retain 404.
 const express=app.getHttpAdapter().getInstance();
 if(existsSync(resolve(client,'index.html')))express.get(/^\/(?!api(?:\/|$)|assets(?:\/|$)).*/,(_req:any,res:any)=>res.sendFile(resolve(client,'index.html')));
 await app.listen(Number(process.env.PORT||3000),process.env.HOST||'127.0.0.1');
 console.log('KPI Internal API: '+process.env.APP_ORIGIN);
}
bootstrap().catch(e=>{console.error('Không thể khởi động KPI Internal:',e.message);process.exit(1);});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

test('V3.2 render 15 task rows in the compact grid, grouped headings, totals, readonly actions',async()=>{
 const vite=await createServer({server:{middlewareMode:true},appType:'custom',logLevel:'error',optimizeDeps:{noDiscovery:true,include:[]}});
 try{
  const {TaskScoreTable,maxDraft}=await vite.ssrLoadModule('/src/task-score-table.tsx');
  const tasks=Array.from({length:15},(_,i)=>({id:'task-'+i,taskName:'Nhiệm vụ kiểm thử '+i,source:i===0?'ASSIGNED':i%2?'SHARED':'PERSONAL',productLabel:'Báo cáo',unitPoints:10}));
  const drafts=tasks.map(t=>({assignmentId:t.id,...maxDraft(1),note:''}));
  const lines=Object.fromEntries(tasks.map(t=>[t.id,{base:10,q:10,c:10,t:10,ok:true}]));
  const props={tasks,drafts,lines,editable:true,ownEdit:true,busy:false,onPatch(){},onRemove(){}};
  const html=renderToStaticMarkup(React.createElement(TaskScoreTable,props));
  assert.equal((html.match(/data-task-id=/g)||[]).length,15);
  assert.equal((html.match(/class="v31-grid-number"/g)||[]).length,15+14);
  assert.equal((html.match(/aria-label="Bỏ công việc · /g)||[]).length,14);
  for(const label of ['Nhiệm vụ đăng ký','Số lượng','Chất lượng','Tiến độ','Tổng cộng','Đảm bảo / vượt mức','Thiếu sót / chỉnh sửa','Chậm tiến độ / nhắc nhở'])assert.ok(html.includes(label));
  assert.ok(html.includes('>150<'));assert.ok(!html.includes('v3-task-card'));assert.equal((html.match(/class="v32-level-button"/g)||[]).length,60);assert.ok(!html.includes('Vượt 110%'));
  const locked=renderToStaticMarkup(React.createElement(TaskScoreTable,{...props,editable:false,ownEdit:false}));
  assert.ok(!locked.includes('<input'));assert.ok(!locked.includes('aria-label="Bỏ công việc'));assert.equal((locked.match(/data-task-id=/g)||[]).length,15);
 }finally{await vite.close()}
});

test('V3.2 dynamic scorer matches the server contract byte for byte',async()=>{
 const {readFile}=await import('node:fs/promises');
 assert.equal(await readFile(new URL('../src/score-breakdown.ts',import.meta.url),'utf8'),await readFile(new URL('../../server/src/score-breakdown.ts',import.meta.url),'utf8'));
});

const {tables}=require('../dist/store');
class MemoryStore {
 constructor(data){this.data=data||Object.fromEntries(Object.keys(tables).map(k=>[k,[]]));}
 async list(t,f={}){return structuredClone(this.data[t].filter(r=>Object.entries(f).every(([k,v])=>r[k]===v)));}
 async get(t,id){return (await this.list(t,{id}))[0]}
 async insert(t,r){if(this.data[t].some(x=>x.id===r.id))throw new Error('Duplicate id');this.data[t].push(structuredClone(r));}
 async update(t,id,changes,rev){const i=this.data[t].findIndex(x=>x.id===id&&(rev===undefined||rev===x.revision));if(i<0)return false;Object.assign(this.data[t][i],structuredClone(changes));return true;}
 async remove(t,f){this.data[t]=this.data[t].filter(r=>!Object.entries(f).every(([k,v])=>r[k]===v))}
 async tx(fn){const draft=new MemoryStore(structuredClone(this.data));const result=await fn(draft);this.data=draft.data;return result}
}
module.exports={MemoryStore}

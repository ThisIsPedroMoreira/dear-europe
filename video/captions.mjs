import {readFileSync,writeFileSync,mkdirSync,readdirSync} from "node:fs";
import assert from "node:assert/strict";
mkdirSync("public/captions",{recursive:true});
const a=JSON.parse(readFileSync("public/data/catalog.json","utf8")).audits.find(a=>a.id==="eca-1");
for(const file of readdirSync("locales").filter(f=>f.endsWith(".json"))){
 const lang=file.slice(0,-5);
 const t=JSON.parse(readFileSync("locales/"+file,"utf8"));
 const format=(n)=>n.toLocaleString(lang==="pt"?"pt-PT":lang);
 const cues=[
  [0,4,t.dear+" "+t.question],
  [4,10,t.copySetup+" · "+t.guide1],
  [10,15,t.example+" · ECA 02/2026 · "+"p. 9"],
  [15,19,t.baseline+" · €"+format(a.baseline)+"M\n"+t.revised+" · €"+format(a.revised)+"M"],
  [19,23,t.change+" +"+a.change+"% · "+t.prices],
  [23,29,t.guide2],
  [29,34,t.guide3]
 ];
 const time=x=>"00:00:"+String(x).padStart(2,"0")+".000";
 const text="WEBVTT\n\n"+cues.map(([s,e,line])=>{
   assert(!line.includes("-->")&&!line.includes("<"));
   return time(s)+" --> "+time(e)+"\n"+line;
 }).join("\n\n")+"\n";
 writeFileSync("public/captions/"+lang+".vtt",text);
}

import {IDS,castVoices,kindOf,feelOf,FEELS} from "../engine/voices.mjs";import {execFileSync as x} from "node:child_process";
let bad=0;const ok=(n,c)=>{console.log(c?"PASS":"FAIL",n);bad+=!c};
const L=["a young woman with long black hair","an old man with a white beard","a cheerful seven year old girl with two dark braids","a tall man in a black coat","an elderly woman in a blue shawl","a woman, 30, red dress","a curious eight year old Arab boy"];
ok("kinds",L.map(l=>kindOf({look:l})).join()==="woman,oldman,kid,man,oldwoman,woman,kid");
const c=L.map((l,i)=>({id:"c"+i,name:"n"+i,look:l}));castVoices(c);const a=c.map(q=>q.vid);
ok("all different, narrator kept "+a,new Set([...a,"kadra"]).size===8); castVoices(c);ok("stable",c.map(q=>q.vid).join()===a.join());
c.push({id:"z",name:"z",look:"a man"});castVoices(c);ok("adding one changes nobody",c.slice(0,7).map(q=>q.vid).join()===a.join());
c[0].vid="kadra";castVoices(c);ok("narrator voice never shared",c[0].vid!=="kadra");
const many=Array.from({length:12},(_,i)=>({id:"m"+i,name:"m"+i,look:"a man"}));castVoices(many);ok("crowd ok",many.every(q=>IDS[q.vid]&&["man","oldman"].includes(IDS[q.vid].who)));
ok("character lib same name same voice",castVoices([{id:"1",name:"ليلى",look:"a woman"}])[0].vid===castVoices([{id:"9",name:"ليلى",look:"a woman"}])[0].vid);
for(const [t,w] of [["كان حزيناً جداً",'sad'],["صرخ غاضباً",'angry'],["قال هامساً: وشوشني",'whisper'],["she laughs happily",'happy'],["J'ai peur, dit-il en pleurant: triste",'sad'],["افتح الباب",'']]) ok("feel "+w,feelOf(t)===w);
ok("word inside word", feelOf("the Saudi sadhu")==="");
for(const [k,f] of Object.entries(FEELS)) if(f.fx){try{x("ffmpeg",["-v","error","-f","lavfi","-i","sine=d=0.2","-af",f.fx.replace(/,$/,""),"-f","null","-"]);ok("filter "+k,true)}catch{ok("filter "+k,false)}}
console.log("bad",bad);process.exit(bad?1:0);

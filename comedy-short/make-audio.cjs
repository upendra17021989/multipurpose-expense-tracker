const fs=require('fs');
const rate=44100, seconds=30, out=new Float64Array(rate*seconds);
function tone(t,f,d,v,slide=1){for(let i=0;i<d*rate && Math.floor(t*rate)+i<out.length;i++){let x=i/rate;out[Math.floor(t*rate)+i]+=Math.sin(2*Math.PI*f*(x+(slide-1)*x*x/(2*d)))*Math.exp(-x*8/d)*v;}}
const notes=[196,246.94,293.66,246.94,174.61,220,261.63,220];
for(let b=0;b<60;b++){tone(b*.5,notes[b%8],.31,.105); if(b%2===0)tone(b*.5,notes[b%8]/2,.25,.09);}
for(const t of [4,13,22]){tone(t,740,.13,.24);tone(t+.15,988,.25,.2);}
for(const t of [9,18])tone(t,370,.4,.2,.45);
tone(25.4,523,.18,.2);tone(25.6,659,.18,.2);tone(25.8,784,.5,.2);
for(let t=26.5;t<28.5;t+=.24){tone(t,220,.13,.12,1.8);tone(t+.08,330,.1,.1,.8);}
const buf=Buffer.alloc(44+out.length*2);buf.write('RIFF');buf.writeUInt32LE(buf.length-8,4);buf.write('WAVEfmt ',8);buf.writeUInt32LE(16,16);buf.writeUInt16LE(1,20);buf.writeUInt16LE(1,22);buf.writeUInt32LE(rate,24);buf.writeUInt32LE(rate*2,28);buf.writeUInt16LE(2,32);buf.writeUInt16LE(16,34);buf.write('data',36);buf.writeUInt32LE(out.length*2,40);
for(let i=0;i<out.length;i++){const fade=Math.min(1,i/rate/0.1,(seconds-i/rate)/.6);buf.writeInt16LE(Math.round(Math.tanh(out[i])*fade*30000),44+i*2);}fs.writeFileSync('public/comedy.wav',buf);

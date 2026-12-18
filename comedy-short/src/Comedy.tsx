import {AbsoluteFill, Audio, Interactive, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';

const Actor = ({fridge=false, speaking=false, shocked=false}:{fridge?:boolean;speaking?:boolean;shocked?:boolean}) => {
 const f=useCurrentFrame();
 return <svg viewBox="0 0 300 540" style={{width:300,height:540,overflow:'visible',translate:`0px ${Math.sin(f/5)*(speaking?5:1.3)}px`}}>
 {fridge ? <>
 <rect x="25" y="30" width="250" height="470" rx="28" fill="#061923" opacity=".3" transform="translate(9 12)"/>
 <rect x="25" y="30" width="250" height="470" rx="28" fill="#bcebe4" stroke="#143947" strokeWidth="9"/>
 <path d="M30 200H270" stroke="#143947" strokeWidth="8"/>
 <rect x="48" y="70" width="202" height="100" rx="18" fill="#112e3d"/>
 <path d={shocked?'M80 105l25 15-25 15 M215 105l-25 15 25 15':'M78 119h32 M190 119h32'} stroke="#7dfde1" strokeWidth="10" strokeLinecap="round"/>
 <path d="M50 235v80" stroke="#377783" strokeWidth="12" strokeLinecap="round"/>
 <rect x="106" y="265" width="123" height="78" rx="8" fill="#fff4c9" transform="rotate(6 165 300)"/>
 <text x="165" y="297" textAnchor="middle" fontSize="18" fill="#224553" fontWeight="900">MUMMY</text><text x="165" y="324" textAnchor="middle" fontSize="24" fill="#224553" fontWeight="900">2.0</text>
 <path d="M80 500v20 M220 500v20" stroke="#143947" strokeWidth="14"/>
 </>:<>
 <path d="M96 395l-10 115 M197 395l22 115" stroke="#22304b" strokeWidth="43" strokeLinecap="round"/>
 <path d="M67 520h45 M196 520h51" stroke="#ffce73" strokeWidth="24" strokeLinecap="round"/>
 <path d="M75 255Q145 220 220 255L214 420H73Z" fill="#fc8169" stroke="#28364b" strokeWidth="8"/>
 <path d="M78 275l-28 81 55 21 M215 280l32 63-40 30" fill="none" stroke="#f3b488" strokeWidth="27" strokeLinecap="round"/>
 <rect x="121" y="212" width="57" height="51" rx="18" fill="#eaaa7d"/>
 <ellipse cx="149" cy="149" rx="86" ry="104" fill="#ffc99c" stroke="#28364b" strokeWidth="8"/>
 <path d="M65 136Q40 18 146 30Q249 17 232 137L207 103 190 73 163 99 126 72 91 114Z" fill="#263047"/>
 <path d={shocked?'M93 126l33-16 M173 109l34 15':'M94 126l30-5 M176 122l29 3'} stroke="#28364b" strokeWidth="8" strokeLinecap="round"/>
 <ellipse cx="110" cy="151" rx="9" ry={shocked?17:12} fill="#28364b"/><ellipse cx="190" cy="151" rx="9" ry={shocked?17:12} fill="#28364b"/>
 <path d="M145 153l-7 24h16" fill="none" stroke="#d58b68" strokeWidth="5" strokeLinecap="round"/>
 <ellipse cx="150" cy="201" rx={speaking?18+Math.sin(f*0.6)*5:17} ry={speaking?13+Math.sin(f*0.6)*7:shocked?18:4} fill="#623747"/>
 </>}
 </svg>;
};

const Shot=({speaker,children,tag,shock=false,final=false}:{speaker:string;children:React.ReactNode;tag:string;shock?:boolean;final?:boolean})=>{
 const frame=useCurrentFrame();
 return <AbsoluteFill>
 <Interactive.Div name="Scene label" style={{position:'absolute',left:52,top:218,color:'#f7cc75',fontSize:25,fontWeight:800,letterSpacing:4}}>{tag}</Interactive.Div>
 <Interactive.Div name="Dialogue bubble" style={{position:'absolute',left:52,right:52,top:284,minHeight:212,padding:'25px 27px',borderRadius:28,background:final?'#f7cc75':'#fff8e9',color:'#132f40',boxShadow:'0 10px 0 #071d2d',scale:interpolate(frame,[0,7],[0.87,1],{extrapolateRight:'clamp'}),fontSize:43,lineHeight:1.3,fontWeight:800}}>
 <div style={{fontSize:21,letterSpacing:2,color:'#b95749',marginBottom:12}}>{speaker}</div>{children}
 </Interactive.Div>
 <div style={{position:'absolute',top:594,left:24,display:'flex',gap:55}}><Actor speaking={speaker==='गोलू'} shocked={shock}/><Actor fridge speaking={speaker==='SMART FRIDGE'} shocked={final}/></div>
 {final?<Interactive.Div name="Punchline stamp" style={{position:'absolute',top:1094,left:56,right:56,textAlign:'center',color:'#f7cc75',fontWeight:900,fontSize:38,rotate:interpolate(frame,[0,12],['-8deg','-3deg'],{extrapolateRight:'clamp'})}}>भूख लगी? पहले OTP लाओ!</Interactive.Div>:null}
 </AbsoluteFill>;
};

export const Comedy=()=>{
 const {fps}=useVideoConfig();
 return <AbsoluteFill style={{background:'#14384a',fontFamily:'Nirmala UI, Arial, sans-serif',color:'#fff8e9'}}>
 <div style={{position:'absolute',inset:0,background:'radial-gradient(ellipse at 70% 65%, #2c6171 0%, #14384a 70%)'}}/>
 <div style={{position:'absolute',top:710,left:0,right:0,height:450,background:'repeating-linear-gradient(90deg,transparent 0px,transparent 118px,#ffffff08 119px,#ffffff08 121px)'}}/>
 <div style={{position:'absolute',top:1117,left:0,right:0,height:180,background:'#0b2738',borderTop:'8px solid #3c6774'}}/>
 <Interactive.Div name="Series brand" style={{position:'absolute',top:65,left:52,fontSize:22,letterSpacing:5,fontWeight:800,color:'#7be1d0'}}>AI STUDIO UPS · COMEDY</Interactive.Div>
 <Interactive.Div name="Video title" style={{position:'absolute',top:107,left:52,fontSize:60,fontWeight:900,letterSpacing:-2}}>फ्रिज या मम्मी?</Interactive.Div>
 <Sequence name="Midnight hunger" durationInFrames={4*fps}><Shot speaker="गोलू" tag="रात के 12:01 बजे">बस एक समोसा...<br/>किसी को पता नहीं चलेगा।</Shot></Sequence>
 <Sequence name="Fridge wakes up" from={4*fps} durationInFrames={5*fps}><Shot speaker="SMART FRIDGE" tag="AI ने पकड़ लिया" shock>कल से डाइट?<br/>ये कल आता कब है?</Shot></Sequence>
 <Sequence name="Golu protests" from={9*fps} durationInFrames={4*fps}><Shot speaker="गोलू" tag="सीधा सवाल" shock>तू फ्रिज है...<br/>या मेरी मम्मी?</Shot></Sequence>
 <Sequence name="The upgrade" from={13*fps} durationInFrames={5*fps}><Shot speaker="SMART FRIDGE" tag="नया अपडेट आ गया">मम्मी 2.0!<br/>डाँट भी... डेटा भी।</Shot></Sequence>
 <Sequence name="One last negotiation" from={18*fps} durationInFrames={4*fps}><Shot speaker="गोलू" tag="आख़िरी कोशिश">अच्छा बाबा...<br/>समोसा तो दे दे!</Shot></Sequence>
 <Sequence name="OTP punchline" from={22*fps} durationInFrames={8*fps}><Shot speaker="SMART FRIDGE" tag="ACCESS DENIED" shock final>पहले OTP बता।<br/>मम्मी के फ़ोन पर भेजा है!</Shot></Sequence>
 <Audio src={staticFile('comedy.wav')} volume={0.28}/>
 <Sequence name="Golu voice 1" from={Math.round(0.15*fps)}><Audio src={staticFile('voice-1.mp3')} playbackRate={1.15}/></Sequence>
 <Sequence name="Fridge voice 1" from={Math.round(4.4*fps)}><Audio src={staticFile('voice-2.mp3')} toneFrequency={0.8}/></Sequence>
 <Sequence name="Golu voice 2" from={Math.round(9.2*fps)}><Audio src={staticFile('voice-3.mp3')}/></Sequence>
 <Sequence name="Fridge voice 2" from={Math.round(13.4*fps)}><Audio src={staticFile('voice-4.mp3')} toneFrequency={0.8}/></Sequence>
 <Sequence name="Golu voice 3" from={Math.round(18.2*fps)}><Audio src={staticFile('voice-5.mp3')}/></Sequence>
 <Sequence name="Fridge voice 3" from={Math.round(22.4*fps)}><Audio src={staticFile('voice-6.mp3')} toneFrequency={0.8}/></Sequence>
 <Interactive.Div name="Footer" style={{position:'absolute',bottom:53,left:52,fontSize:20,letterSpacing:2,color:'#8daebc'}}>MIDNIGHT SNACK vs SMART FRIDGE</Interactive.Div>
 </AbsoluteFill>;
};

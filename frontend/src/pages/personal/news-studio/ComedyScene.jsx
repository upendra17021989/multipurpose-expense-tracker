import React from 'react'
import { AbsoluteFill, Img, interpolate, useCurrentFrame, useVideoConfig } from 'remotion'

const Actor = ({fridge=false, speaking=false, shocked=false}) => {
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
 <text x="165" y="297" textAnchor="middle" fontSize="18" fill="#224553" fontWeight="900">SMART</text><text x="165" y="324" textAnchor="middle" fontSize="24" fill="#224553" fontWeight="900">FRIDGE</text>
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

export function ComedyScene({ scene, index, ProjectImage, projectId }) {
  const frame = useCurrentFrame()
  const { fps, width, height } = useVideoConfig()
  const vertical = height > width
  const fridgeSpeaks = index % 2 === 1
  const time = frame / fps
  const caption = scene.captions?.find(item => time >= item.start && time < item.end)?.text
  const entrance = interpolate(frame, [0, 8], [0.9, 1], { extrapolateRight: 'clamp' })
  return <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, #397782, #122e42)', color: '#fff8e9', fontFamily: 'Nirmala UI, Arial, sans-serif', overflow: 'hidden' }}>
    <AbsoluteFill style={{ opacity: 0.28 }}>
      {scene.imageUrl && <Img src={scene.imageUrl} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
      {scene.imageId && ProjectImage && <ProjectImage projectId={projectId} imageId={scene.imageId} />}
    </AbsoluteFill>
    <div style={{ position: 'absolute', top: 44, left: 48, right: 48, fontSize: vertical ? 36 : 32, fontWeight: 800, overflowWrap: 'anywhere', display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden' }}>
      {scene.headline}
    </div>
    <div style={{ position: 'absolute', top: vertical ? 340 : 92, left: '50%', display: 'flex', gap: 22, transform: `translateX(-50%) scale(${vertical ? 1 : 0.71})`, transformOrigin: 'top center' }}>
      <Actor speaking={!fridgeSpeaks && Boolean(caption)} shocked={fridgeSpeaks} />
      <Actor fridge speaking={fridgeSpeaks && Boolean(caption)} shocked={fridgeSpeaks && Boolean(caption)} />
    </div>
    {caption && <div style={{ position: 'absolute', top: vertical ? 152 : undefined, bottom: vertical ? undefined : 36, left: 48, right: 48, padding: '20px 26px', borderRadius: 24, background: fridgeSpeaks ? '#bcebe4' : '#ffdea0', color: '#132f40', fontSize: vertical ? 36 : 32, lineHeight: 1.25, fontWeight: 750, textAlign: 'center', transform: `scale(${entrance})`, overflowWrap: 'anywhere' }}>
      {caption}
    </div>}
  </AbsoluteFill>
}

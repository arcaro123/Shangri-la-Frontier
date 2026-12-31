/** Original pixel scenery for the walkers' protected gallery. At x=0 and
 * x=1200 the same sill sits under each bay; nothing overlaps the stations. */
const path=(fill:string,d:string)=>`<path fill="${fill}" d="${d}"/>`;
const arch=(x:number,light:boolean)=>`<g transform="translate(${x} 0)">`
  +path('#151c22','M0 292v-137h7v-24h15v-22h20V91h27V76h46v15h27v18h20v22h15v24h7v137z')
  +path('#3e4140','M0 292V154h7v-24h15v-22h20V90h27V75h46v15h27v18h20v22h15v24h7v138h-9V157h-7v-23h-15v-21h-20V96h-26V81H76v15H51v17H31v21H16v23H9v135z')
  +path('#4f4c43','M69 75h46v2H69zm-27 15h25v2H42zm75 0h25v2h-25zm-95 18h18v2H22zm122 0h18v2h-18zm-137 24h13v2H7zm157 0h13v2h-13zM2 158h3v74H2zm177 0h3v74h-3z')
  +path('#272e31','M11 290v-130h8v-23h15v-20h19v-17h25V86h28v14h25v17h19v20h15v23h8v130z')
  +path('#323837','M16 170h40v2H16zm49 0h53v2H65zm63 0h41v2h-41zm-101 26h60v2H27zm68 0h62v2H95zm-78 24h30v2H17zm38 0h63v2H55zm70 0h38v2h-38zm-95 29h55v2H30zm64 0h61v2H94z')
  +(light
  ?path('#10191b','M76 171v-54h5v-6h5v-7h12v7h6v6h4v54z')
    +path('#55766d','M80 167v-48h5v-6h5v-5h6v5h5v6h3v48z')
    +path('#769585','M82 124h4v39h-4zm10-11h3v50h-3z')
    +path('#293d3b','M91 115h2v50h-2zm-10 21h22v3H81zm0 17h22v3H81z')
    +path('#71674f','M73 166h38v4H73z')
  :path('#2b2727','M76 113h32v61h-4l-12-8-12 8h-4z')
    +path('#604b45','M77 113h30v3H77zm2 6h2v46h-2zm24 0h2v46h-2z')
    +path('#8b6951','M90 128h4v7h6v3h-6v8h-4v-8h-6v-3h6z')
    +path('#8e765a','M71 111h42v3H71z'))
  +'</g>';
const pillar=(x:number)=>`<g transform="translate(${x} 0)">`
  +path('#171d21','M0 292h34v-12h-4V87h4V70H0v17h5v193H0z')
  +path('#484840','M3 73h28v10H3zm6 12h17v196H9zM3 282h28v10H3z')
  +path('#5b5447','M4 73h26v3H4zm6 12h3v193h-3zM4 282h26v3H4z')
  +path('#7c694e','M12 167h10v3H12zm2 3h7v11h-7zm2-6h4v6h-4z')
  +path('#e5a56d','M15 160h5v7h-5z')+path('#ffe1a5','M16 161h2v4h-2z')+'</g>';
/** Carved voussoirs follow the arch rather than sitting across its opening.
 * Variants repeat structurally, with tool marks varying across each bay. */
const cut=(x:number,n:number)=>{
  const left=[[[9,163,9,1],[9,180,9,1]],[[11,147,10,1],[19,128,9,1]],[[24,114,10,1],[42,98,8,1]]];
  const set=left[n%left.length];
  const lines=set.flatMap(([dx,dy,w,h])=>[[dx,dy,w,h],[184-dx-w,dy+2,w,h]]);
  return '<g transform="translate('+x+' 0)">'
    +lines.map(([dx,dy,w,h])=>path('#201e22',`M${dx} ${dy}h${w}v${h}h-${w}z`)
      +path('#665a4d',`M${dx+2} ${dy+1}h${w-3}v1h-${w-3}z`)).join('')
    +path('#5b5347','M68 79h18v2H68zm34 0h14v2h-14zm-64 23h10v2H38zm99 0h9v2h-9z')
    +path('#28292b','M87 73h10v3h4v11h-4v3H87v-3h-4V76h4z')
    +path('#8b7259','M90 76h4v4h4v3h-4v4h-4v-4h-4v-3h4z')
    +'</g>';
};
const conduit=(x:number)=>`<g transform="translate(${x} 0)">`
  +path('#24292a','M1 264h29v7H1zm-2 17h33v11H-1zM14 189h4v64h-4z')
  +path('#4b4239','M2 263h27v3H2zM0 281h31v2H0zM14 204h4v2h-4zm0 28h4v2h-4z')
  +path('#b1865e','M15 265h2v3h-2zm0 18h2v3h-2z')
  +'</g>';
const trim=path('#1e2529','M0 52h1200v23H0zM0 285h1200v7H0z')
  +path('#45443a','M0 53h1200v3H0zm0 15h1200v2H0zm0 219h1200v2H0z')
  +path('#2d3431','M0 57h1200v3H0zm0 9h1200v2H0z');
export const refugeArchitecture=`<svg viewBox="0 0 1200 292" preserveAspectRatio="none" shape-rendering="crispEdges">`
  +trim+[61,237,423,603,783,963].map((x,i)=>arch(x,i%2===0)).join('')
  +[61,237,423,603,783,963].map(cut).join('')
  +[31,226,408,589,770,951,1142].map(x=>pillar(x)+conduit(x)).join('')
  +path('#43563d','M0 289h16v-4h18v-4h14v4h22v4h-19v3H0zm1102 3v-3h16v-4h22v-3h13v4h14v3h33v3z')
  +'</svg>';

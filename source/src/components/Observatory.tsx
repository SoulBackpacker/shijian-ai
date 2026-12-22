/** A small engraved landscape for the daily edition. All geometry is local. */
export function Observatory() {
  const ink = '#202c3a', paper = '#f5efe1';
  const peaks = (base:number,height:number,shift:number) => {
    const points = Array.from({length:361},(_,i)=>{
      const x=i*2, t=x+shift;
      const y=base+height*(Math.sin(t/41)*0.46+Math.sin(t/17)*0.19+Math.sin(t/7)*0.08+Math.cos(t*1.41)*0.04+Math.sin(t/116)*0.55);
      return x+','+y.toFixed(1);
    });
    return 'M0 245L'+points.join(' ')+'L720 245Z';
  };
  return <svg className="observatory" viewBox="0 0 720 240" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
    <defs>
      <pattern id="hatch" width="4" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><path stroke={ink} strokeWidth=".8" d="M0 0V5"/></pattern>
      <pattern id="print" width="3" height="3" patternUnits="userSpaceOnUse"><circle r=".6" cx="1" cy="1" fill={ink}/></pattern>
      <linearGradient id="haze"><stop stopColor={paper}/><stop offset=".36" stopColor={paper} stopOpacity="0"/></linearGradient>
      <g id="pine" fill={ink}><path d="M0 0l-3 10 2-1-5 9 4-2-6 10 7-2v6h2v-6l7 2-6-10 4 2-5-9 2 1Z"/></g>
      <g id="star"><path d="M0 -8Q.6 -.6 7 0Q.6 .6 0 8Q-.6 .6 -7 0Q-.6 -.6 0 -8"/></g>
    </defs>
    <circle cx="515" cy="122" r="95" fill="#f25935"/>
    <circle cx="515" cy="122" r="95" opacity=".23" fill="url(#print)"/>
    <g fill="none" stroke={ink} strokeWidth=".9">
      <ellipse cx="422" cy="116" rx="307" ry="64" transform="rotate(-14 422 116)" strokeDasharray="3 5"/>
      <path d="M203 187Q384 25 709 89" opacity=".5"/>
      <path d="M155 129h91m-36-6h65m326-18h114m-84-6h57M277 90h27" opacity=".4"/>
    </g>
    <g fill={ink}><circle cx="623" cy="25" r="4.5"/><circle cx="285" cy="91" r="3.5"/>
    {[[318,41],[663,65],[391,66],[222,78],[445,25],[675,137]].map(([x,y],i)=><use key={i} href="#star" transform={`translate(${x} ${y}) scale(${i%2?.7:1.2})`}/>)}</g>
    <path d={peaks(174,37,12)} fill={paper} stroke={ink} strokeWidth=".8"/>
    <path d={peaks(174,37,12)} fill="url(#print)" opacity=".64"/>
    <path d={peaks(185,32,230)} fill={paper} stroke={ink}/>
    <path d={peaks(185,32,230)} fill="url(#hatch)"/>
    <path d={peaks(222,19,98)} fill={ink}/>
    {Array.from({length:60},(_,i)=>{
      const x=175+i*9.5,s=.3+Math.pow(Math.sin(i*103),4)*.86+(i>48?(i-48)*.105:0);
      return <use href="#pine" key={i} transform={`translate(${x} ${229-s*25+Math.sin(i/5)*9}) scale(${s})`}/>;
    })}
    <path fill={ink} d="M240 241Q380 193 455 201T627 216L721 187V241Z"/>
    <g stroke={ink} strokeWidth="3" fill={paper} strokeLinejoin="round">
      <path d="M379 212l47-70 18 1 46 69h-14l-41-58-40 58Z"/>
      <path d="M401 195h71m-65-10h57m-44-19 39 29m-10-29-38 29M430 155v56m10-56v56" fill="none"/>
      <path d="M419 157v-26h32v26Z" fill={ink}/>
      <g transform="translate(435 134) rotate(-32)">
        <path d="M-109-46Q0 77 109-46Q0-13-109-46" fill={ink}/>
        <path d="M-108-46Q0 67 108-46Q0 35-108-46" fill="url(#hatch)" stroke={paper} strokeWidth="1"/>
        <ellipse cy="-46" rx="111" ry="17" fill={paper}/>
        <ellipse cy="-46" rx="107" ry="13" fill="url(#print)" strokeWidth="1"/>
        <path d="M-84-43L0-106 84-43M-56-36 0-106 51-36M0-106v74" fill="none" strokeWidth="2.5"/>
        <path d="M-6-113H6v14H-6Z" fill={ink}/>
        <path d="M-93-37Q0 3 93-37M-62-31Q0 21 62-31M-36-30Q0 23 36-30" fill="none" stroke={paper} strokeWidth="1.2"/>
      </g>
      <circle r="11" cx="435" cy="143"/><circle r="5" cx="435" cy="143" fill={ink}/>
      <path d="M510 206v-23h47v23m-51-23 26-13 29 13Z" fill={paper}/>
      <path d="M518 189h6v6h-6zm14 0h6v6h-6zm13 0h6v16h-6z" fill={ink}/>
    </g>
    <rect width="720" height="240" fill="url(#haze)"/>
  </svg>;
}

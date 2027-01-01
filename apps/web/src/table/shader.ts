/**
 * The whole table is one shader, so it stays sharp at any size.
 * Each pattern is a field of numbered bands. Bands are filled with strokes that
 * catch on paper grain, then outlined, then hatched on the side away from the light.
 * `pattern` is 0 for diamonds, 1 for spiral, 2 for zigzag.
 */
export const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 res,mid,deck,light,src; uniform float dpr,pattern,k,wave,power,tint,boil; out vec4 o;
const vec3 PAPER=vec3(.93,.932,.928),LEAD=vec3(.17,.165,.19),RED=vec3(.70,.14,.055),EARTH=vec3(.74,.27,.13),OCHRE=vec3(.86,.55,.10);
const float PI=3.14159265;
float hash(ivec2 c){uvec2 q=uvec2(c+20000)*uvec2(1597334673u,3812015801u);uint n=(q.x^q.y)*1597334673u;n^=n>>15;return float(n>>8)/16777216.;}
float noise(vec2 p){vec2 b=floor(p),f=p-b;ivec2 i=ivec2(b);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+ivec2(1,0)),f.x),mix(hash(i+ivec2(0,1)),hash(i+1),f.x),f.y);}
float tri(float x){return abs(fract(x)-.5)*2.;}
/* x: band coordinate, y: colour shift, z: 1 on the open floor */
vec3 field(vec2 p){
  vec2 q=p-mid;
  if(pattern<.5){
    vec2 a=vec2(min(res.x*.47,430.*k),min(res.y*.36,250.*k));
    float m=(abs(q.x)/a.x+abs(q.y)/a.y-1.)*a.y*.8/(20.*k);
    if(m<0.)return vec3(m,0,1);
    if(m<3.)return vec3(m,0,0);
    vec2 u=q/(vec2(250.,330.)*k);
    return vec3((tri(u.x)+tri(u.y+.5))*5.,step(.5,fract(u.x))*2.,0);
  }
  if(pattern<1.5){vec2 d=p-deck;return vec3(length(d)/(36.*k)-atan(d.y,d.x)/PI,0,0);}
  float y0=min(res.y*.25,185.*k);
  float s=(abs(q.y)-y0)/(22.*k)+tri(q.x/(150.*k))*3.-1.5;
  return vec3(s,0,s<0.?1.:0.);
}
float front(vec2 p){
  vec2 d=p-src;
  if(pattern<.5)return abs(d.x)*.8+abs(d.y);
  if(pattern<1.5){float l=length(d);return l+55.*k*smoothstep(0.,200.*k,l)*sin(atan(d.y,d.x)+l/(170.*k));}
  return abs(d.x)+abs(d.y)*.35;
}
vec2 wob(vec2 p,float s){return (vec2(noise(p*.022+s),noise(p*.022+s+37.))-.5)*7.+(vec2(noise(p*.09+s),noise(p*.09+s+11.))-.5)*1.8;}
vec2 slope(vec2 p,float f){vec2 g=vec2(field(p+vec2(1.,0)).x,field(p+vec2(0,1.)).x)-f;if(pattern>.5&&pattern<1.5)g=mod(g+1.,2.)-1.;return g;}
/* one layer of parallel strokes: each has its own pressure, length and slight curve */
float hatch(vec2 p,float ang,float gap,float seed){
  vec2 d=vec2(cos(ang),sin(ang)); float u=dot(p,d),v=dot(p,vec2(-d.y,d.x))+noise(p*.013+seed)*9.;
  float n=floor(v/gap),r=hash(ivec2(int(n),int(seed)*31)),s=u/(70.+60.*r)+r*9.,c=floor(s),t=s-c;
  float pr=hash(ivec2(int(n)*7+int(c),int(seed)*17+5));
  float a=abs(fract(v/gap)-.5+(r-.5)*.3),w=.24+.2*pr;
  return smoothstep(w+.2,w-.12,a)*(.55+.45*pr)*(.55+.45*smoothstep(0.,.1,t)*smoothstep(1.,.8,t));
}
float grain;
/* pigment only reaches the paper's hollows when pressed hard */
float lay(vec2 p,float ang,float gap,float seed,float press){
  if(press<=.01)return 0.;
  float x=press*(.34+.86*hatch(p,ang,gap,seed)); return smoothstep(grain-.3,grain+.42,x)*min(1.,.3+press);
}
float stroke(vec2 p,float s,float w){
  vec2 q=p+wob(p,s+boil*13.);vec3 f=field(q);if(f.x<-.5)return 0.;
  float d=abs(f.x-floor(f.x+.5))/max(length(slope(q,f.x)),1e-4);
  float pr=.55+.6*noise(p*.03+s*3.);
  return smoothstep(w*pr+.7,w*pr-.5,d)*smoothstep(.05,.55,pr*1.05-grain*.55);
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,res.y*dpr-gl_FragCoord.y)/dpr;
  grain=clamp((noise(p*1.05)*.5+noise(p*.52+9.)*.3+noise(p*2.1+3.)*.2-.5)*1.25+.5,0.,1.);
  vec3 col=PAPER*(.985+.03*grain);
  /* the drawing stops short of the sheet's edge */
  float edge=min(min(p.x,res.x-p.x),min(p.y,res.y-p.y)),on=smoothstep(6.,30.,edge-14.*noise(p*vec2(.05,.05))-9.*noise(p*.21));
  vec2 q=p+wob(p,71.); vec3 f=field(q); float i=floor(f.x)+f.y,n=mod(i,4.);
  vec3 pig=LEAD; float hard=0.,grey=0.;
  if(f.z>.5){pig=pattern<.5?EARTH:OCHRE;hard=.6;grey=.13;}
  else if(pattern<.5){ if(n<.5||(n>1.5&&n<2.5)){hard=.98;grey=.72;}else if(n>2.5){pig=RED;hard=.92;grey=.36;} }
  else if(pattern<1.5){ if(mod(i,2.)<.5){hard=.88;grey=.62;}else{pig=RED;hard=.66;grey=.12;} }
  else{ float m=mod(i,6.); if(m<.5||(m>2.5&&m<3.5)){hard=.98;grey=.72;}else if(m<1.5||m>4.5){}else if(m<2.5){pig=RED;hard=.92;grey=.36;}else{pig=OCHRE;hard=.86;grey=.22;} }
  float ang=-.95+(f.z>.5?0.:(mod(i,2.)<.5?.16:-.2));
  /* how much of the colour has been laid down here */
  float w=wave-front(p)+(noise(p*.02)-.5)*90.*k+(hatch(p,ang,5.,3.)-.5)*60.*k;
  float done=max(tint,step(.001,power)*smoothstep(0.,120.*k,w)*(1.-tint));
  float x=(wave-front(p))/(100.*k),pulse=tint>.5?power*exp(-x*x*2.):0.;
  /* raised ridges: the side away from the light gets hatched, the lit side is left lighter */
  vec2 g=slope(q,f.x),to=normalize(light-p+1e-3); float t=fract(f.x),away=0.;
  if(f.z<.5)away=-(1.-2.*t)*dot(g/max(length(g),1e-4),to);
  else away=smoothstep(-1.3,0.,f.x)*.7*max(0.,dot(g/max(length(g),1e-4),to));
  float shade=max(away,0.),lift=max(-away,0.);
  float far=length(light-p)/length(res);
  float lead=(grey*mix(1.,pig==LEAD?0.:.35,done))*(1.-.3*lift),colr=hard*done*(1.-.34*lift)*(1.+.12*shade)+pulse*.35*step(.01,hard);
  float a=lay(p,ang,2.9,1.,lead*on),b=lay(p,ang+.35,3.5,2.,lead*.7*on);
  col*=mix(vec3(1),LEAD,a*.85);col*=mix(vec3(1),LEAD,b*.5);
  a=lay(p,ang+.05,3.,4.,colr*on);b=lay(p,ang-.4,3.8,5.,colr*.75*on);
  col*=mix(vec3(1),pig,a*.93);col*=mix(vec3(1),mix(pig,vec3(1),.25),b*.6);
  float cross=lay(p,ang+1.25,3.6,6.,(shade*.62+(f.z>.5?0.:.1*far)+pulse*.2)*on);
  col*=mix(vec3(1),mix(LEAD,pig,.25*done),cross*.62);
  float ln=max(stroke(p,3.,1.05),stroke(p,19.,.6)*.7)*smoothstep(0.,16.,edge-3.);
  col*=mix(vec3(1),LEAD*1.1,ln*.88);
  o=vec4(col,1);
}`

/** One triangle that covers the canvas. */
export const VERTEX = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`

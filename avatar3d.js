/* ともしび — 3D avatar (real-time raymarched) — loaded on demand (only while the avatar is turned by finger)
   The mascot from the chosen illustration, built as a real 3D model:
   flame body with the top curl and side tongues, glossy eyes, mouth/cheek decals,
   floating flame hands, lavender glass lantern with rose-gold rims and ribs.
   - Avatar.mount(canvas, opts)  live, drag-to-rotate, tap reactions
   - Avatar.strip(color, w, expr) seamless looping sprite strip (for many small avatars)
   - Avatar.el(color, size, opts)  DOM element that plays the strip (drop-in for Flame.el) */
(function (G) {
  'use strict';
  const LOOP = 2.4; // seconds per animation loop

  const VS = 'attribute vec2 p;varying vec2 vUv;void main(){vUv=p*0.5+0.5;gl_Position=vec4(p,0.0,1.0);}';

  const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform vec2 uRes;
uniform float uPh, uYaw, uPitch, uTilt, uBob, uHop;
uniform vec3 uCore, uMid, uEdge, uGlass, uGold;
uniform vec4 uEyeL, uEyeR;   // x open(0..1)  y closed style(0 none,1 ^,2 u,3 sad)  z size  w star highlights
uniform vec4 uMouth;         // x type(0 smile,1 open,2 o,3 frown)  y size
uniform vec2 uBrow;          // x raise  y worry
uniform float uFloor, uSpark, uHalo, uFrame, uTarget;

#define TAU 6.2831853
const float PER = 6.0;

float hash3(vec3 p){p=fract(p*0.3183099+vec3(0.71,0.113,0.419));p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
// value noise, periodic in y (period PER) so rising motion loops seamlessly
float vn3(vec3 x){
  vec3 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);
  float y0=mod(i.y,PER),y1=mod(i.y+1.0,PER);
  float a=hash3(vec3(i.x,y0,i.z)),b=hash3(vec3(i.x+1.0,y0,i.z));
  float c=hash3(vec3(i.x,y1,i.z)),d=hash3(vec3(i.x+1.0,y1,i.z));
  float e=hash3(vec3(i.x,y0,i.z+1.0)),g=hash3(vec3(i.x+1.0,y0,i.z+1.0));
  float h=hash3(vec3(i.x,y1,i.z+1.0)),k=hash3(vec3(i.x+1.0,y1,i.z+1.0));
  return mix(mix(mix(a,b,f.x),mix(c,d,f.x),f.y),mix(mix(e,g,f.x),mix(h,k,f.x),f.y),f.z);
}
float rise(vec3 p,float s,float sp){return vn3(vec3(p.x*s,p.y*s-uPh*PER*sp,p.z*s));}

float sdEll(vec3 p,vec3 r){float k0=length(p/r),k1=length(p/(r*r));return k0*(k0-1.0)/k1;}
float sdRC(vec3 p,vec3 a,vec3 b,float r1,float r2){
  vec3 ba=b-a;float l2=dot(ba,ba),rr=r1-r2,a2=l2-rr*rr,il2=1.0/l2;
  vec3 pa=p-a;float y=dot(pa,ba),z=y-l2;vec3 xv=pa*l2-ba*y;
  float x2=dot(xv,xv),y2=y*y*l2,z2=z*z*l2,k=sign(rr)*rr*rr*x2;
  if(sign(z)*a2*z2>k)return sqrt(x2+z2)*il2-r2;
  if(sign(y)*a2*y2<k)return sqrt(x2+y2)*il2-r1;
  return (sqrt(x2*a2*il2)+y*rr)*il2-r1;
}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.0)/k;return min(a,b)-h*h*k*0.25;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}

// body-space transform: bob + head tilt around the lantern top
vec3 toBody(vec3 p){
  p.y-=uBob+uHop;
  vec3 q=p-vec3(0.0,-0.72,0.0);q.xy=rot(uTilt)*q.xy;return q+vec3(0.0,-0.72,0.0);
}
float sw(float o){return sin(TAU*uPh+o);}
float tongue(vec3 p,vec3 a,vec3 m,vec3 b,float r0,float r1){
  return smin(sdRC(p,a,m,r0,r1),sdRC(p,m,b,r1,0.03),0.09);
}

float body(vec3 p){
  // dumpling-shaped core: full, slightly squared lower half; rounded dome above
  vec3 q=p+vec3(0.0,0.02,0.0);
  float rx=length(q.xz/vec2(1.0,0.85));
  float f=pow(pow(rx,2.7)+pow(abs(q.y)/0.75,2.7),1.0/2.7);
  float dLo=(f-1.0)*0.74;
  float s=1.0+0.26*pow(clamp(q.y/0.9,0.0,1.3),2.0);
  float dUp=sdEll(vec3(q.x*s,q.y,q.z*s),vec3(1.0,1.05,0.85))/s;
  float d=mix(dLo,dUp,smoothstep(-0.14,0.14,q.y));
  d=smin(d,sdEll(p-vec3(0.0,-0.74,0.0),vec3(0.37,0.13,0.37)),0.16);
  // top curl (S-shaped wisp: leans left, then crests and hooks to the right)
  float a1=sw(0.0),a2=sw(1.3);
  vec3 c0=vec3(0.08,0.66,0.0),c1=vec3(-0.08+0.02*a1,0.98,0.0),c2=vec3(-0.18+0.04*a1,1.26,0.01);
  vec3 c3=vec3(-0.06+0.06*a2,1.50,0.02),c4=vec3(0.18+0.07*a2,1.61+0.02*a1,0.02),c5=vec3(0.42+0.07*a2,1.58+0.03*a1,0.02);
  float dc=sdRC(p,c0,c1,0.38,0.27);
  dc=smin(dc,sdRC(p,c1,c2,0.27,0.19),0.1);
  dc=smin(dc,sdRC(p,c2,c3,0.19,0.14),0.08);
  dc=smin(dc,sdRC(p,c3,c4,0.14,0.075),0.06);
  dc=smin(dc,sdRC(p,c4,c5,0.075,0.016),0.05);
  d=smin(d,dc,0.22);
  // flame tongues: curved two-segment licks around the shoulders (+ back ones for 3D)
  float t=tongue(p,vec3(-0.56,0.28,0.12),vec3(-0.76,0.50,0.06),vec3(-0.76+0.04*sw(2.0),0.78,0.02),0.21,0.11);
  t=min(t,tongue(p,vec3(-0.30,0.60,0.14),vec3(-0.46,0.82,0.07),vec3(-0.40+0.03*sw(3.1),1.04,0.03),0.18,0.09));
  t=min(t,tongue(p,vec3(0.54,0.32,0.12),vec3(0.74,0.56,0.06),vec3(0.68+0.04*sw(0.7),0.86,0.02),0.21,0.11));
  t=min(t,tongue(p,vec3(0.30,0.64,0.12),vec3(0.47,0.85,0.06),vec3(0.44+0.03*sw(4.0),1.06,0.03),0.17,0.085));
  t=min(t,tongue(p,vec3(-0.22,0.56,-0.40),vec3(-0.40,0.80,-0.44),vec3(-0.33+0.03*sw(1.0),1.02,-0.44),0.2,0.1));
  t=min(t,tongue(p,vec3(0.26,0.54,-0.40),vec3(0.46,0.76,-0.44),vec3(0.43+0.03*sw(2.4),0.98,-0.44),0.2,0.1));
  t=min(t,tongue(p,vec3(0.56,0.26,-0.30),vec3(0.74,0.48,-0.32),vec3(0.72+0.03*sw(5.0),0.74,-0.32),0.19,0.095));
  t=min(t,tongue(p,vec3(-0.56,0.24,-0.30),vec3(-0.74,0.46,-0.32),vec3(-0.72+0.03*sw(3.6),0.70,-0.32),0.19,0.095));
  d=smin(d,t,0.13);
  // living surface: rising ripples, strongest at the top, calm on the face
  float n=rise(p,2.4,1.0);
  float w=smoothstep(-0.05,1.1,p.y)*(1.0-0.8*smoothstep(0.35,0.8,p.z)*(1.0-smoothstep(0.2,0.6,p.y)));
  return d+(n-0.5)*0.09*w;
}
const vec3 EYE=vec3(0.392,-0.09,0.748);
const float EYEROT=0.357;
float eye(vec3 p,vec4 ep,float sg){
  if(ep.x<0.03)return 1e3;
  vec3 q=p-vec3(EYE.x*sg,EYE.y,EYE.z);
  float bd=length(q)-0.25;if(bd>0.05)return bd;
  q.xz=rot(-EYEROT*sg)*q.xz;
  return sdEll(q,vec3(0.158*ep.z,0.186*ep.z*ep.x,0.075));
}
float hand(vec3 p,float sg){
  vec3 c=vec3(0.90*sg,-0.52+0.045*sw(sg*1.7+0.6),0.26);
  vec3 q=p-c;float bd=length(q)-0.48;if(bd>0.05)return bd;
  q.x*=sg; // +x = outward
  float k=0.03*sw(sg*2.0);
  float d=sdEll(q-vec3(0.0,-0.07,0.0),vec3(0.24,0.21,0.15));
  d=smin(d,sdRC(q,vec3(0.07,-0.03,0.0),vec3(0.16+k,0.22,0.0),0.15,0.04),0.08);
  d=smin(d,sdRC(q,vec3(-0.09,-0.02,0.0),vec3(-0.06-k,0.17,0.0),0.13,0.035),0.07);
  d=smin(d,sdRC(q,vec3(0.14,-0.10,0.0),vec3(0.28,0.0+k,0.0),0.1,0.03),0.06);
  return d;
}
float lr(float y){float t=(y+1.02)/0.20;return 0.35+0.05*(1.0-t*t);}
float glassD(vec3 p){
  vec3 q=p-vec3(0.0,-1.02,0.0);
  vec2 w=vec2(length(q.xz)-lr(p.y),abs(q.y)-0.21);
  return min(max(w.x,w.y),0.0)+length(max(w,0.0))-0.01;
}
float goldD(vec3 p){
  float r=length(p.xz);
  vec2 a=vec2(r-0.345,p.y+0.778);float top=length(max(abs(a)-vec2(0.035,0.04),0.0))-0.016;
  vec2 b=vec2(r-0.335,p.y+1.272);float bot=length(max(abs(b)-vec2(0.04,0.05),0.0))-0.016;
  float sec=TAU/8.0;float an=atan(p.z,p.x);an=mod(an+sec*0.5,sec)-sec*0.5;
  vec3 bq=vec3(r*cos(an)-lr(p.y)-0.004,p.y+1.02,r*sin(an));
  float rib=length(max(abs(bq)-vec3(0.006,0.21,0.006),0.0))-0.011;
  return min(min(top,bot),rib);
}
// x dist, y material (1 skin 2 eye 3 glass 4 gold 5 hand), z flame-only dist
vec3 map(vec3 p){
  vec3 pb=toBody(p);
  float db=body(pb);
  vec3 r=vec3(db,1.0,db);
  float de=min(eye(pb,uEyeL,-1.0),eye(pb,uEyeR,1.0));
  if(de<r.x)r=vec3(de,2.0,r.z);
  vec3 ph=p;ph.y-=uBob*0.6+uHop*1.1;
  float dh=min(hand(ph,1.0),hand(ph,-1.0));
  if(dh<r.x)r.xy=vec2(dh,5.0);
  vec2 lb=vec2(length(p.xz)-0.46,abs(p.y+1.03)-0.33);
  float bl=length(max(lb,0.0));
  if(bl>0.04){r.x=min(r.x,bl);}
  else{
    float dg=glassD(p);if(dg<r.x)r.xy=vec2(dg,3.0);
    float dm=goldD(p);if(dm<r.x)r.xy=vec2(dm,4.0);
  }
  return r;
}
vec3 nrm(vec3 p,float e){
  vec2 k=vec2(1.0,-1.0);
  return normalize(k.xyy*map(p+k.xyy*e).x+k.yyx*map(p+k.yyx*e).x+k.yxy*map(p+k.yxy*e).x+k.xxx*map(p+k.xxx*e).x);
}
// 2D decal helpers
float seg(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0);return length(pa-ba*h);}
float arcD(vec2 p,vec2 c,float r,float dir,float span){ // dir 1 = upper arc (∩), -1 = lower arc (∪)
  vec2 q=p-c;q.y*=dir;
  float an=atan(q.x,q.y);
  if(abs(an)<span)return abs(length(q)-r);
  vec2 e=r*vec2(sin(span),cos(span));
  return min(length(q-e),length(q-vec2(-e.x,e.y)));
}
float star4(vec2 p,float s){p=abs(p)/s;return pow(p.x,0.5)+pow(p.y,0.5);}

vec3 skin(vec3 p,vec3 N,vec3 V,bool isHand){
  float fr=clamp(dot(N,V),0.0,1.0);
  float h=p.y;
  vec3 col=mix(uEdge,uMid,smoothstep(0.02,0.5,fr));
  float core=smoothstep(0.3,0.92,fr)*(1.0-smoothstep(-0.3,0.85,h));
  if(isHand)core*=0.45;
  col=mix(col,uCore,core);
  // upper body turns coral, with rising flame streaks
  float streak=vn3(vec3(p.x*4.5+2.0,p.y*1.4-uPh*PER,p.z*4.5))*0.6+vn3(vec3(p.x*9.0,p.y*2.8-uPh*PER*2.0,p.z*9.0+4.0))*0.4;
  float up=smoothstep(0.2,1.2,h);
  col=mix(col,mix(uMid,uEdge,0.65),up*0.8);
  col=mix(col,uEdge*0.97,smoothstep(0.45,0.8,streak)*up*0.55);
  col=mix(col,uCore,smoothstep(0.62,0.9,streak)*smoothstep(0.0,0.6,h)*(1.0-up)*0.25);
  float fl=rise(p,3.0,1.0)*0.65+rise(p+vec3(7.1,0.0,3.3),6.0,2.0)*0.35;
  col*=0.93+0.14*fl;
  vec3 L=normalize(vec3(-0.35,0.8,0.55));
  col*=0.88+0.18*(dot(N,L)*0.5+0.5);
  col+=vec3(1.0,0.96,0.88)*pow(max(dot(N,normalize(L+V)),0.0),24.0)*0.12;
  // thin edges glow like real flame (translucent rim)
  col=mix(col,uEdge*1.05,pow(1.0-fr,2.0)*0.65);
  return col;
}
vec3 face(vec3 col,vec3 p){
  if(p.z<0.25)return col;
  vec2 f=p.xy;
  // cheeks
  for(int i=0;i<2;i++){
    float sg=i==0?-1.0:1.0;
    vec2 d=(f-vec2(0.57*sg,-0.33))/vec2(0.15,0.10);
    col=mix(col,vec3(1.0,0.58,0.52),exp(-dot(d,d)*1.5)*0.7);
  }
  vec3 ink=vec3(0.36,0.13,0.07);
  // closed eyes and brows
  for(int i=0;i<2;i++){
    float sg=i==0?-1.0:1.0;
    vec4 ep=i==0?uEyeL:uEyeR;
    vec2 ec=vec2(EYE.x*sg*0.98,EYE.y);
    if(ep.y>0.5){
      float d=1e3;
      if(ep.y<1.5)d=arcD(f,ec+vec2(0.0,-0.045),0.085,1.0,1.15);
      else if(ep.y<2.5)d=arcD(f,ec+vec2(0.0,0.06),0.085,-1.0,1.05);
      else{vec2 q=f-ec;q=rot(-0.25*sg)*q;d=arcD(q,vec2(0.0,0.07),0.08,-1.0,0.95);}
      col=mix(col,ink,(1.0-smoothstep(0.012,0.022,d))*(1.0-ep.x));
    }
    vec2 bc=ec+vec2(0.0,0.215+uBrow.x);
    vec2 bdir=rot(uBrow.y*0.35*sg)*vec2(0.045,0.0);
    float bd=seg(f,bc-bdir,bc+bdir);
    col=mix(col,uEdge,(1.0-smoothstep(0.008,0.022,bd))*0.2);
  }
  // mouth
  vec2 m=f-vec2(0.0,-0.30);
  float sz=uMouth.y;
  if(uMouth.x<0.5){
    float d=arcD(m,vec2(0.0,0.07*sz),0.1*sz,-1.0,0.78);
    col=mix(col,ink*1.2,1.0-smoothstep(0.01,0.02,d));
  }else if(uMouth.x<1.5){
    vec2 q=(m-vec2(0.0,0.025))/vec2(0.1,0.095)/sz;
    float inside=(1.0-smoothstep(0.92,1.04,length(q)))*(1.0-smoothstep(0.05,0.15,q.y));
    vec3 mc=vec3(0.52,0.15,0.1);
    float tg=1.0-smoothstep(0.42,0.52,length(q-vec2(0.0,-0.62)));
    mc=mix(mc,vec3(1.0,0.52,0.48),tg);
    col=mix(col,mc,inside);
  }else if(uMouth.x<2.5){
    vec2 q=m/vec2(0.045,0.055)/sz;
    float inside=1.0-smoothstep(0.85,1.1,length(q));
    vec3 mc=mix(vec3(0.5,0.14,0.1),vec3(0.95,0.48,0.42),(1.0-smoothstep(0.3,0.6,length(q-vec2(0.0,-0.55)))));
    col=mix(col,mc,inside);
  }else{
    float d=arcD(m,vec2(0.0,-0.075*sz),0.09*sz,1.0,0.75);
    col=mix(col,ink*1.2,1.0-smoothstep(0.01,0.02,d));
  }
  return col;
}
vec3 eyeShade(vec3 p,vec3 N,vec3 V){
  float sg=p.x<0.0?-1.0:1.0;
  vec4 ep=sg<0.0?uEyeL:uEyeR;
  vec3 q=p-vec3(EYE.x*sg,EYE.y,EYE.z);q.xz=rot(-EYEROT*sg)*q.xz;
  vec2 uv=q.xy/vec2(0.158*ep.z,0.186*ep.z*max(ep.x,0.05));
  float r=length(uv);
  vec3 c=mix(vec3(0.30,0.12,0.07),vec3(0.86,0.50,0.25),smoothstep(0.1,-0.95,uv.y));
  c=mix(c,vec3(0.16,0.06,0.03),(1.0-smoothstep(0.2,0.5,length(uv-vec2(0.0,0.08))))*0.5);
  c=mix(c,vec3(0.36,0.13,0.07),smoothstep(0.8,1.0,r));
  // window highlights (view-anchored, like a softbox reflection)
  float big=1.0-smoothstep(0.24,0.29,length(uv-vec2(0.30,0.36)));
  float small=1.0-smoothstep(0.09,0.13,length(uv-vec2(-0.30,-0.36)));
  float hl=max(big,small*0.95);
  if(ep.w>0.5){
    float s1=1.0-smoothstep(0.55,0.75,star4(uv-vec2(0.02,-0.2),0.55));
    hl=max(hl*0.8,s1);
  }
  c=mix(c,vec3(1.0,0.98,0.95),hl);
  vec3 R=reflect(-V,N);
  c+=vec3(1.0,0.85,0.7)*0.18*pow(1.0-clamp(dot(N,V),0.0,1.0),2.0);
  c+=vec3(1.0,0.75,0.5)*0.25*smoothstep(-0.2,-0.9,uv.y)*(1.0-smoothstep(0.7,1.0,r));
  return c;
}
vec3 glassShade(vec3 p,vec3 N,vec3 V){
  float fr=clamp(dot(N,V),0.0,1.0);
  float y=(p.y+1.02)/0.21;
  vec3 c=uGlass*mix(0.72,1.0,fr);
  // lit from inside: soft bright core, slightly pink-white
  c=mix(c,vec3(0.98,0.9,0.95),smoothstep(0.6,1.0,fr)*0.4*(0.7+0.3*smoothstep(-1.0,0.6,y)));
  c+=uMid*0.12*smoothstep(0.3,1.0,y)*fr;
  vec3 L=normalize(vec3(-0.5,0.5,0.7));
  float sp=pow(max(dot(reflect(-L,N),V),0.0),30.0);
  c+=vec3(1.0)*sp*0.3;
  c=mix(c,vec3(0.92,0.88,1.0),pow(1.0-fr,3.0)*0.3);
  return c;
}
vec3 goldShade(vec3 p,vec3 N,vec3 V){
  vec3 R=reflect(-V,N);
  vec3 env=mix(vec3(0.62,0.46,0.4),vec3(1.05,0.98,0.9),smoothstep(-0.4,0.7,R.y));
  env+=vec3(1.0,0.7,0.45)*0.35*pow(max(R.y,0.0),3.0);
  vec3 c=uGold*env;
  vec3 L=normalize(vec3(-0.5,0.6,0.6));
  c+=vec3(1.0,0.95,0.88)*pow(max(dot(R,L),0.0),30.0)*0.55;
  return c;
}
void main(){
  vec2 uv=(vUv-0.5)*2.0;uv.x*=uRes.x/uRes.y;
  float fh=uFrame;          // half frame height (world units)
  vec3 ta=vec3(0.0,uTarget,0.0);
  float dist=9.0,th=fh/dist;
  vec3 ro=ta+dist*vec3(sin(uYaw)*cos(uPitch),sin(uPitch),cos(uYaw)*cos(uPitch));
  vec3 fw=normalize(ta-ro),rt=normalize(cross(fw,vec3(0.0,1.0,0.0))),up=cross(rt,fw);
  vec3 rd=normalize(fw+(uv.x*rt+uv.y*up)*th);
  float px=2.0*th/uRes.y;   // ray-space size of a pixel per unit distance

  // bounding sphere
  vec3 oc=ro-vec3(0.0,0.12,0.0);float b=dot(oc,rd),cc=dot(oc,oc)-2.05*2.05,disc=b*b-cc;
  vec4 outc=vec4(0.0);
  float tHit=-1.0,gmin=1e3,dBest=1e3,tBest=0.0;
  if(disc>0.0){
    float t=max(-b-sqrt(disc),0.0),tEnd=-b+sqrt(disc);
    for(int i=0;i<110;i++){
      vec3 h=map(ro+rd*t);
      gmin=min(gmin,h.z);
      float rel=h.x/(px*t);
      if(rel<dBest){dBest=rel;tBest=t;}
      if(h.x<0.0007*t){tHit=t;break;}
      t+=h.x*0.72;
      if(t>tEnd)break;
    }
  }
  float cov=0.0;float tS=tHit;
  if(tHit>0.0)cov=1.0;else if(dBest<1.0){cov=1.0-smoothstep(0.0,1.0,dBest);tS=tBest;}
  if(cov>0.0){
    vec3 p=ro+rd*tS;
    vec3 h=map(p);
    vec3 N=nrm(p,0.0015*tS);
    vec3 V=-rd;
    vec3 col;
    float m=h.y;
    if(m<1.5){vec3 pb=toBody(p);col=face(skin(pb,N,V,false),pb);}
    else if(m<2.5)col=eyeShade(toBody(p),N,V);
    else if(m<3.5)col=glassShade(p,N,V);
    else if(m<4.5)col=goldShade(p,N,V);
    else col=skin(p-vec3(0.0,-0.4,0.0),N,V,true);
    // warm light the flame throws onto the lantern
    if(m>2.5&&m<4.5)col+=uMid*0.22*smoothstep(-1.25,-0.72,p.y)*max(N.y*0.6+0.4,0.0);
    outc=vec4(clamp(col,0.0,1.0)*cov,cov);
  }
  // flame halo with rising flicker (soft licks beyond the silhouette)
  if(uHalo>0.0&&cov<1.0){
    vec2 sp=uv*fh+ta.xy;
    float n=vn3(vec3(sp.x*3.0,sp.y*1.8-uPh*PER,1.7))*0.65+vn3(vec3(sp.x*6.0+3.0,sp.y*3.6-uPh*PER*2.0,5.1))*0.35;
    float upm=smoothstep(-0.2,1.0,sp.y);
    float gd=max(gmin-0.16*n*upm,0.0);
    float g=exp(-gd*9.0)*(0.55+0.6*n);
    float lick=smoothstep(0.55,0.75,n)*exp(-gmin*5.0)*upm;
    vec3 hc=mix(uEdge,uMid,clamp(g,0.0,1.0)*0.7);
    float a=clamp(g*0.5+lick*0.6,0.0,1.0)*uHalo*(1.0-outc.a);
    outc+=vec4(hc*a,a*0.8);
  }
  // floor: contact shadow + warm pool of light
  if(uFloor>0.0&&rd.y<0.0){
    float tp=(-1.336-ro.y)/rd.y;
    if(tHit<0.0||tp<tHit){
      vec3 fp=ro+rd*tp;
      float r2=dot(fp.xz,fp.xz*vec2(1.0,1.6));
      float sh=exp(-r2*7.0)*0.55;
      float gl=exp(-r2*1.1)*0.5;
      float a=sh*(1.0-outc.a);
      outc.rgb+=uMid*gl*0.45*uFloor*(1.0-outc.a);
      outc.a+=a*uFloor;
    }
  }
  // sparkles drifting up
  if(uSpark>0.0){
    vec2 sp=uv*fh+ta.xy;
    for(int i=0;i<7;i++){
      float fi=float(i);
      float h1=fract(sin(fi*91.7)*4375.85),h2=fract(sin(fi*37.3)*9135.1);
      float ph=fract(uPh+h2);
      vec2 c=vec2((h1-0.5)*2.5+0.12*sin(TAU*(ph+h1)),-0.1+2.0*ph);
      if(abs(c.x)<0.75&&c.y<1.2)c.x+=sign(c.x+0.001)*0.75;
      float life=sin(3.14159*ph);
      float s=0.045+0.04*h2;
      float d=star4(sp-c,s);
      float k=(1.0-smoothstep(0.35,1.0,d))*life;
      float glow=exp(-dot(sp-c,sp-c)/(s*s*2.5))*0.35*life;
      vec3 sc=mix(vec3(1.0,0.86,0.5),vec3(1.0,0.97,0.85),k);
      float a=clamp(k+glow,0.0,1.0)*uSpark*(1.0-outc.a);
      outc+=vec4(sc*a,a*0.9);
    }
  }
  gl_FragColor=outc;
}`;

  // ---- palettes (sampled from the illustration; others keep the same lighting) ----
  const PAL = {
    tomoshibi: { name: 'ともしび', core: [1.0, 0.91, 0.72], mid: [1.0, 0.68, 0.42], edge: [0.99, 0.40, 0.29], ui: '#FF9A5C' },
    aobi:      { name: 'あおび',   core: [0.90, 0.97, 1.0], mid: [0.52, 0.76, 1.0], edge: [0.30, 0.44, 0.98], ui: '#5C8DFF' },
    tsuki:     { name: '月あかり', core: [1.0, 0.99, 0.96], mid: [0.82, 0.82, 1.0], edge: [0.56, 0.50, 0.96], ui: '#9A92FF' },
    wakaba:    { name: 'わかば',   core: [0.95, 1.0, 0.84], mid: [0.56, 0.92, 0.60], edge: [0.12, 0.66, 0.52], ui: '#2FC983' },
    sakura:    { name: 'さくら',   core: [1.0, 0.94, 0.94], mid: [1.0, 0.70, 0.78], edge: [0.92, 0.40, 0.56], ui: '#FF8FB0' },
  };
  const GLASS = [0.80, 0.66, 0.92], GOLD = [0.93, 0.77, 0.60];

  // ---- expressions (the 8 faces from the sheet) ----
  const E = (eyeL, eyeR, mouth, brow = [0, 0], tilt = 0) => ({ eyeL, eyeR, mouth, brow, tilt });
  const EXPR = {
    nikkori:  Object.assign(E([1, 0, 1, 1], [1, 0, 1, 1], [0, 1]), { label: 'にっこり' }),
    wink:     Object.assign(E([1, 0, 1, 0], [0, 1, 1, 0], [0, 1.05]), { label: 'ウインク' }),
    kirakira: Object.assign(E([1, 0, 1.04, 1], [1, 0, 1.04, 1], [1, 0.9]), { label: 'キラキラ' }),
    bikkuri:  Object.assign(E([1, 0, 1.08, 0], [1, 0, 1.08, 0], [2, 1], [0.035, -0.4]), { label: 'びっくり' }),
    uttori:   Object.assign(E([0, 2, 1, 0], [0, 2, 1, 0], [1, 0.85]), { label: 'うっとり' }),
    warai:    Object.assign(E([0, 1, 1, 0], [0, 1, 1, 0], [1, 1.05]), { label: 'わらう' }),
    shonbori: Object.assign(E([0, 3, 1, 0], [0, 3, 1, 0], [3, 0.8], [0, 1]), { label: 'しょんぼり' }),
    hatena:   Object.assign(E([1, 0, 1.02, 0], [1, 0, 1.02, 0], [2, 0.75], [0.02, 0], 0.13), { label: 'はてな' }),
  };

  // ---- renderer ----
  function makeGL(canvas) {
    const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: true });
    if (!gl) return null;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {};
    ['uRes', 'uPh', 'uYaw', 'uPitch', 'uTilt', 'uBob', 'uHop', 'uCore', 'uMid', 'uEdge', 'uGlass', 'uGold', 'uEyeL', 'uEyeR', 'uMouth', 'uBrow', 'uFloor', 'uSpark', 'uHalo', 'uFrame', 'uTarget']
      .forEach(n => U[n] = gl.getUniformLocation(prog, n));
    gl.uniform3fv(U.uGlass, GLASS); gl.uniform3fv(U.uGold, GOLD);
    return {
      gl, canvas,
      draw(s) {
        const w = canvas.width, h = canvas.height;
        gl.viewport(0, 0, w, h);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        const P = PAL[s.color] || PAL.tomoshibi;
        gl.uniform2f(U.uRes, w, h);
        gl.uniform1f(U.uPh, s.ph % 1);
        gl.uniform1f(U.uYaw, s.yaw || 0); gl.uniform1f(U.uPitch, s.pitch ?? 0.1);
        gl.uniform1f(U.uTilt, s.tilt || 0);
        gl.uniform1f(U.uBob, 0.035 * Math.sin(Math.PI * 2 * s.ph)); gl.uniform1f(U.uHop, s.hop || 0);
        gl.uniform3fv(U.uCore, P.core); gl.uniform3fv(U.uMid, P.mid); gl.uniform3fv(U.uEdge, P.edge);
        gl.uniform4fv(U.uEyeL, s.eyeL); gl.uniform4fv(U.uEyeR, s.eyeR);
        gl.uniform4f(U.uMouth, s.mouth[0], s.mouth[1], 0, 0);
        gl.uniform2fv(U.uBrow, s.brow);
        gl.uniform1f(U.uFrame, s.frame || 1.75); gl.uniform1f(U.uTarget, s.target ?? 0.16); gl.uniform1f(U.uFloor, s.floor ?? 1); gl.uniform1f(U.uSpark, s.spark ?? 1); gl.uniform1f(U.uHalo, s.halo ?? 1);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    };
  }

  function exprState(name, blink = 0) {
    const x = EXPR[name] || EXPR.nikkori;
    const eL = x.eyeL.slice(), eR = x.eyeR.slice();
    if (blink > 0) { eL[0] *= 1 - blink; eR[0] *= 1 - blink; if (eL[1] === 0) eL[1] = 2 * (blink > 0.7); if (eR[1] === 0) eR[1] = 2 * (blink > 0.7); }
    return { eyeL: eL, eyeR: eR, mouth: x.mouth, brow: x.brow, tilt: x.tilt };
  }
  // blink curve inside a loop (for strips): closes around phase .82–.9
  const loopBlink = ph => { const d = Math.abs(ph - 0.86) / 0.04; return d < 1 ? 1 - d * d : 0; };

  // ---- sprite strips (shared offscreen context, supersampled) ----
  // Frame 0 is drawn at once (so nothing is ever blank); the other frames are
  // rendered in small slices between animation frames, then every element using
  // the strip switches to the finished image. Keeps the UI smooth on phones.
  let shared = null;
  const cache = {}, queue = [];
  let pumping = false;
  function getShared() {
    if (shared === null) { try { shared = makeGL(document.createElement('canvas')); } catch (e) { console.warn(e); shared = false; } }
    return shared;
  }
  function drawFrame(job, i) {
    const r = getShared(), ph = i / job.n;
    const x = EXPR[job.expr] || EXPR.nikkori;
    const st = exprState(job.expr, x.eyeL[0] ? loopBlink(ph) : 0);
    r.canvas.width = job.sw; r.canvas.height = job.sh;
    r.draw(Object.assign(st, { color: job.color, ph, floor: job.floor, spark: job.spark, halo: 1 }, job.bust ? { frame: 1.12, target: 0.3, floor: 0, spark: 0 } : null));
    job.c2.clearRect(i * job.w, 0, job.w, job.h);
    job.c2.drawImage(r.canvas, i * job.w, 0, job.w, job.h);
  }
  function finish(job) {
    const res = job.res;
    const done = url => {
      res.url = url; res.done = true;
      document.querySelectorAll('[data-ava="' + job.key + '"]').forEach(e => { e.style.backgroundImage = 'url(' + url + ')'; });
      res._cb.forEach(f => f(res)); res._cb.length = 0;
    };
    if (job.out.toBlob) job.out.toBlob(b => done(b ? URL.createObjectURL(b) : job.out.toDataURL()), 'image/png');
    else done(job.out.toDataURL('image/png'));
  }
  function pump() {
    if (pumping) return; pumping = true;
    const tick = () => {
      const t0 = performance.now();
      while (queue.length && performance.now() - t0 < 9) {
        const job = queue[0];
        drawFrame(job, job.i++);
        if (job.i >= job.n) { queue.shift(); finish(job); }
      }
      if (queue.length) requestAnimationFrame(tick); else pumping = false;
    };
    requestAnimationFrame(tick);
  }
  function strip(color = 'tomoshibi', w = 128, expr = 'nikkori', n = 24, opt = {}) {
    if (!PAL[color]) color = 'tomoshibi';
    const key = [color, w, expr, n, opt.floor ? 1 : 0, opt.spark ? 1 : 0, opt.bust ? 'b' : 'f'].join('-');
    if (cache[key]) return cache[key];
    const h = opt.bust ? w : Math.round(w * 1.25), ss = w <= 80 ? 2 : 1.5;
    const out = document.createElement('canvas'); out.width = w * n; out.height = h;
    const c2 = out.getContext('2d'); c2.imageSmoothingQuality = 'high';
    const res = { key, url: '', w, h, n, canvas: out, done: false, _cb: [], ready(f) { this.done ? f(this) : this._cb.push(f); } };
    cache[key] = res;
    if (getShared()) {
      const job = { key, res, color, expr, bust: !!opt.bust, w, h, n, sw: Math.round(w * ss), sh: Math.round(h * ss), out, c2, i: 1, floor: opt.floor ? 1 : 0, spark: opt.spark ? 1 : 0 };
      drawFrame(job, 0);
      for (let i = 1; i < n; i++) c2.drawImage(out, 0, 0, w, h, i * w, 0, w, h);
      res.url = out.toDataURL('image/png');
      queue.push(job); pump();
    } else {
      const P = PAL[color];
      for (let i = 0; i < n; i++) { const g = c2.createRadialGradient(i * w + w / 2, h * .45, 2, i * w + w / 2, h * .45, w * .42); g.addColorStop(0, '#fff3d0'); g.addColorStop(.6, P.ui); g.addColorStop(1, 'rgba(0,0,0,0)'); c2.fillStyle = g; c2.fillRect(i * w, 0, w, h); }
      res.url = out.toDataURL('image/png'); res.done = true;
    }
    return res;
  }
  /** DOM element playing an avatar strip. Drop-in for Flame.el(color,size,face,opts). */
  function el(color = 'tomoshibi', size = 64, opts = {}) {
    const need = size * Math.min(2, G.devicePixelRatio || 1), tier = need <= 80 ? 80 : need <= 150 ? 150 : 256;
    const res = strip(color, tier, opts.expr || 'nikkori', 24, { bust: opts.bust });
    const d = document.createElement('i');
    d.className = 'flame ava3d' + (opts.bust ? ' bust' : '') + (opts.cls ? ' ' + opts.cls : '');
    d.dataset.ava = res.key;
    d.style.cssText = `--fw:${size}px;--fh:${opts.bust ? size : size * 1.25}px;--fn:${res.n};background-image:url(${res.url});animation-delay:${-(opts.delay ?? Math.random() * LOOP)}s`;
    return d;
  }

  /** Live avatar on a canvas. opts: {color, expr, floor, spark, interactive, quality} */
  function mount(canvas, opts = {}) {
    let r;
    try { r = makeGL(canvas); } catch (e) { console.warn(e); r = null; }
    const st = { color: opts.color || 'tomoshibi', expr: opts.expr || 'nikkori', yaw: 0, yawV: 0, drag: false, hop: 0, hopV: 0, react: null };
    let raf = 0, t0 = performance.now(), last = t0, nextBlink = t0 + 1800, blinkT = -1, scale = opts.quality || 1, slow = 0, alive = true;
    const sizeIt = () => {
      const cw = canvas.clientWidth || canvas.width, ch = canvas.clientHeight || canvas.height;
      let dpr = Math.min(2, G.devicePixelRatio || 1) * scale;
      const cap = opts.maxPixels || 240000;
      if (cw * ch * dpr * dpr > cap) dpr = Math.sqrt(cap / (cw * ch));
      canvas.width = Math.max(32, Math.round(cw * dpr)); canvas.height = Math.max(40, Math.round(ch * dpr));
    };
    sizeIt();
    const ro = G.ResizeObserver ? new ResizeObserver(sizeIt) : null; ro && ro.observe(canvas);
    // drag to turn, tap to react
    let sx = 0, syaw = 0, moved = 0;
    if (opts.interactive !== false) {
      canvas.style.touchAction = 'pan-y';
      canvas.addEventListener('pointerdown', e => { st.drag = true; sx = e.clientX; syaw = st.yaw; moved = 0; canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId); });
      canvas.addEventListener('pointermove', e => { if (!st.drag) return; const dx = e.clientX - sx; moved = Math.max(moved, Math.abs(dx)); st.yaw = syaw + dx / (canvas.clientWidth || 200) * 3.2; });
      const end = () => { if (!st.drag) return; st.drag = false; if (moved < 6) api.react(); };
      canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
    }
    let vis = true;
    const io = G.IntersectionObserver ? new IntersectionObserver(e => { vis = e[e.length - 1].isIntersecting; }) : null; io && io.observe(canvas);
    function frame() {
      if (!alive) return;
      raf = requestAnimationFrame(frame);
      const now = performance.now();
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
      if (!canvas.isConnected) { api.stop(); return; }
      if (document.hidden || !vis || canvas.offsetParent === null) return;
      const t = (now - t0) / 1000, ph = (t / LOOP) % 1;
      // idle sway + spring back after drag
      if (!st.drag) { const target = 0.22 * Math.sin(t * 0.5); st.yawV += (target - st.yaw) * 10 * dt; st.yawV *= Math.exp(-5 * dt); st.yaw += st.yawV * dt * 6; }
      // hop spring
      st.hopV += (-st.hop * 120 - st.hopV * 9) * dt; st.hop += st.hopV * dt;
      // blink
      let blink = 0;
      if (now > nextBlink && blinkT < 0) { blinkT = now; nextBlink = now + 2200 + Math.random() * 3200; }
      if (blinkT >= 0) { const k = (now - blinkT) / 160; if (k > 2) blinkT = -1; else blink = k < 1 ? k : 2 - k; }
      let expr = st.expr;
      if (st.react && now < st.react.until) expr = st.react.expr; else st.react = null;
      const s = exprState(expr, blink);
      if (r) {
        r.draw(Object.assign(s, { color: st.color, ph, yaw: st.yaw, pitch: opts.pitch ?? 0.1, frame: opts.frame, hop: Math.max(0, st.hop), floor: opts.floor ?? 1, spark: opts.spark ?? 1, halo: 1 }));
        // adapt resolution on slow phones
        if (dt > 0.034) slow++; else slow = Math.max(0, slow - 1);
        if (slow > 40 && scale > 0.6) { scale *= 0.85; slow = 0; sizeIt(); }
      }
    }
    raf = requestAnimationFrame(frame);
    const api = {
      setColor(c) { st.color = c; },
      setExpr(x) { st.expr = x; },
      react(x) { const pool = ['kirakira', 'warai', 'wink', 'uttori']; st.react = { expr: x || pool[Math.floor(Math.random() * pool.length)], until: performance.now() + 1300 }; st.hopV = 3.2; if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) {} },
      stop() { if (!alive) return; alive = false; cancelAnimationFrame(raf); ro && ro.disconnect(); io && io.disconnect(); try { const x = r && r.gl.getExtension('WEBGL_lose_context'); x && x.loseContext(); } catch (e) {} },
      get state() { return st; },
      ok: !!r,
    };
    return api;
  }

  /** Draw one still frame onto a canvas (tests, thumbnails). */
  function render(canvas, s) {
    if (!canvas.__ava) canvas.__ava = makeGL(canvas);
    const base = exprState(s.expr || 'nikkori', s.blink || 0);
    canvas.__ava.draw(Object.assign(base, { color: 'tomoshibi', ph: 0.25, floor: 1, spark: 1, halo: 1 }, s));
  }
  G.Avatar3D = { PAL, EXPR, LOOP, strip, el, mount, render, exprState, _fs: FS };
})(window);

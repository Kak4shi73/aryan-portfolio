import { BONES } from "./rig";
import { CAT_X, EYE, FOCAL, HORIZON, SUN } from "./stage";
const f = (n: number) => n.toFixed(5);
const head = `#version 300 es
precision highp float;
precision highp sampler2D;
const float HOR=${f(HORIZON)}, FOCAL=${f(FOCAL)}, EYE=${f(EYE)}, CATX=${f(CAT_X)};
const vec3 SUN=vec3(${SUN.map(f).join()});
// Bright light rolls off towards white instead of clipping one channel at a time.
vec3 film(vec3 c){ c=max(c,0.); float m=max(c.r,max(c.g,c.b)); float over=max(m-.8,0.);
  float k=m>.8?(.8+.2*(1.-exp(-over*3.2)))/m:1.; c=mix(c*k,vec3(1.),.35*(1.-exp(-over*.9)));
  return mix(c,c*c*(3.-2.*c),.2); }
`;

export const screenVertex = `#version 300 es
in vec2 at; out vec2 uv;
void main(){ uv=at*.5+.5; gl_Position=vec4(at,0.,1.); }`;

/** Sky, still layers, water and mist: everything behind and under the cat. */
export const sceneFragment = `${head}
in vec2 uv; out vec4 color;
uniform float aspect, time, gust, px;
uniform sampler2D land, shore, dock;
uniform vec4 rings[4];   // x, z, age, strength
uniform vec4 meteor;     // x, y, progress, length
uniform vec3 paws[4];    // x, z, height off the boards
uniform vec4 under;      // the rump and the chest over the boards: x, z, x, z
uniform vec2 bulk;       // height of the belly, size of the cat
const vec2 DISC=vec2(.205,.532);

float sq(float x){ return x*x; }
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p),u=fract(p); u=u*u*u*(u*(u*6.-15.)+10.);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }
float fbm3(vec2 p){ float s=0.,a=.5; for(int i=0;i<3;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }

vec3 sky(vec2 p, float stars){
  float h=clamp((p.y-HOR)/(1.-HOR),0.,1.3);
  vec3 c=mix(vec3(1.,.66,.40),vec3(.97,.50,.44),smoothstep(0.,.2,h));
  c=mix(c,vec3(.74,.35,.52),smoothstep(.14,.46,h));
  c=mix(c,vec3(.33,.25,.52),smoothstep(.36,.76,h));
  c=mix(c,vec3(.105,.125,.335),smoothstep(.64,1.12,h));
  vec2 d=p-DISC; float r=length(d*vec2(.8,1.));
  c=mix(c,vec3(.80,.36,.47),.4*smoothstep(.35,1.5,abs(d.x))*(1.-h));
  c+=vec3(1.,.55,.22)*.42*exp(-r*5.2)+vec3(1.,.72,.42)*.4*exp(-r*r*62.);
  if(stars>0. && h>.3){
    vec2 g=p*62.; vec2 i=floor(g); float k=hash(i);
    if(k>.88){ vec2 o=vec2(hash(i+3.1),hash(i+8.7))*.7+.15; float m=hash(i+5.);
      float s=smoothstep(mix(.05,.16,m*m)+px*30.,0.,length(fract(g)-o));
      float tw=.62+.38*sin(time*(1.2+3.*m)+k*400.);
      c+=stars*s*tw*mix(.45,1.15,m*m)*smoothstep(.3,.85,h)*vec3(.95,.93,1.); }
  }
  float body=smoothstep(.0755+px,.0745-px,length(d));
  c=mix(c,mix(vec3(1.25,.98,.62),vec3(1.7,1.52,1.2),smoothstep(-.07,.05,d.y)),body);
  // Clouds sit on a flat ceiling, so they stretch out and close up near the horizon.
  float q=1./(h+.17);
  vec2 cp=vec2(p.x*q*.95+time*.011,q*1.9+time*.002);
  float w=fbm3(cp*.7+3.);
  float n=fbm(cp*vec2(1.,1.55)+w*1.3);
  float lit=fbm3(cp*vec2(1.,1.55)+w*1.3+vec2((DISC.x-p.x)*.35,.24));
  float cover=smoothstep(.47,.74,n+.09*smoothstep(.75,.2,h)-.1*smoothstep(.6,1.,h));
  float edge=clamp((n-lit)*3.4+.42,0.,1.);
  vec3 shade=mix(vec3(.60,.27,.43),vec3(.25,.19,.43),smoothstep(.12,.72,h));
  vec3 fire=mix(vec3(1.,.70,.42),vec3(.95,.45,.50),smoothstep(.12,.7,h)+.25*smoothstep(.3,1.3,abs(d.x)));
  vec3 cloud=mix(shade,fire,edge*(.55+.45*exp(-r*1.4)))+vec3(1.,.6,.3)*.3*exp(-r*5.)*(1.-cover*.6);
  c=mix(c,cloud,cover*mix(.84,.16,body)*smoothstep(.0,.1,h));
  if(meteor.w>0.){
    vec2 dir=normalize(vec2(-1.,-.42)); vec2 m=p-(meteor.xy+dir*meteor.z*.55);
    float a=-dot(m,dir),b=abs(dot(m,vec2(-dir.y,dir.x)));
    c+=stars*vec3(1.,.95,.9)*smoothstep(meteor.w,0.,a)*step(0.,a)*smoothstep(.0022+px,0.,b)*sin(3.1416*clamp(meteor.z,0.,1.))*1.3;
  }
  return c;
}
// How fast the place changes from pixel to pixel. Set outside the branches: where
// sky meets water the card would guess it, and draw a line of blurred pixels.
vec2 gradX, gradY;
vec4 layer(sampler2D t, vec2 p){ const vec2 k=vec2(1./3.,1.); return textureGrad(t,vec2(p.x/3.+.5,p.y),gradX*k,gradY*k); }
vec3 world(vec2 p, float direct){
  vec3 c=sky(p,direct);
  vec4 l=layer(land,p); c=c*(1.-l.a)+l.rgb;
  float up=p.y-HOR;
  // Evening mist slides along the far shore.
  float mist=fbm3(vec2(p.x*2.6-time*.018,up*17.+time*.01));
  c=mix(c,mix(vec3(.72,.40,.52),vec3(1.,.63,.45),exp(-sq((p.x-.2)*1.9))),smoothstep(.3,.8,mist)*exp(-up*24.)*.62);
  if(direct>0.){ // smoke from the cabin
    float s=up-.137;
    if(s>0.&&s<.3){ float mid=.715-s*.42*(1.+gust*.6)+.016*sin(s*34.-time*.7)*s*8.;
      float w=.006+s*.12; float a=exp(-sq((p.x-mid)/w))*exp(-s*9.)*smoothstep(0.,.02,s);
      a*=.35+.9*fbm3(vec2(p.x*34.+s*20.,s*42.-time*.9)); c=mix(c,vec3(.80,.52,.56),a*.55); }
  }
  // Trees give from the tips, each stand in its own time; the cabin stands still.
  float still=smoothstep(.0,.05,abs(p.x-.68)-.12);
  float push=max(up,0.); push*=push*still*(.05+.12*gust);
  vec4 s=layer(shore,p+vec2(push*(sin(time*1.15+p.x*9.)+.5*sin(time*2.3+p.x*23.)),0.));
  c=c*(1.-s.a)+s.rgb;
  float flame=.9+.1*noise(vec2(time*2.3,1.));
  vec2 g=(p-vec2(.668,.477))*vec2(1.,1.5);
  c+=vec3(1.,.5,.18)*.3*flame*exp(-dot(g,g)*260.);
  return c;
}
// The sun is low, ahead and to the right, so the cat's shadow leans back to us.
float shadow(vec2 p){
  float z=FOCAL*EYE/(HOR-p.y); vec2 g=vec2((p.x-CATX)*z/FOCAL,z);
  float size=bulk.y, lift=bulk.x;
  vec2 lean=vec2(-.5,-.75)*(.05+lift*.55)*size;
  vec2 a=under.xy+lean, b=under.zw+lean, ab=b-a;
  float t=clamp(dot(g-a,ab)/max(dot(ab,ab),1e-4),0.,1.);
  vec2 d=(g-a-ab*t)/(vec2(.14,.19)*size*(1.+lift));
  float s=.66*exp(-dot(d,d))/(1.+lift*2.2);
  // A long soft tail of it, towards the bottom of the picture.
  vec2 e=(g-(a+b)*.5-vec2(-.22,-.36)*size)/vec2(.34,.36)/size;
  s+=.3*exp(-dot(e,e))/(1.+lift*3.);
  for(int i=0;i<4;i++){
    vec2 o=(g-paws[i].xy-vec2(-.008,-.012))/(vec2(.058,.085)*size*(1.+paws[i].z*5.));
    s+=.8*exp(-dot(o,o))*(1.-smoothstep(0.,.16,paws[i].z))/(1.+paws[i].z*9.);
  }
  return min(s,.86);
}
void main(){
  vec2 p=vec2((uv.x-.5)*aspect,uv.y);
  gradX=dFdx(p); gradY=dFdy(p);
  vec4 board=layer(dock,p);
  vec3 c=vec3(0.);
  if(board.a<.995){
    if(p.y>=HOR) c=world(p,1.);
    else{
      float drop=HOR-p.y, z=.3/drop; vec2 w=vec2(p.x*z,z);
      float calm=1./(1.+z*.55);
      // Two crossing sets of ripples; the slope is what bends the reflection.
      float t=time;
      float a=noise(vec2(w.x*3.1+t*.22,w.y*9.-t*.62))-.5;
      float b=noise(vec2(w.x*7.3-t*.35,w.y*21.+t*.95))-.5;
      float d=noise(vec2(w.x*17.+t*.5,w.y*46.-t*1.7))-.5;
      float breeze=smoothstep(.34,.72,fbm3(vec2(w.x*.55-t*.05,w.y*.8+t*.03)));
      float power=.5+.8*breeze+.4*gust;
      float slope=(a*.9+b*.7*power+d*.55*power*calm);
      float sway=(a*.5-b*.5);
      float crest=0.;
      for(int i=0;i<4;i++){ if(rings[i].w<=0.) continue;
        vec2 o=w-rings[i].xy; float r=length(o), age=rings[i].z;
        float k=r-age*.34; float e=exp(-k*k*130.)*rings[i].w*exp(-age*.75);
        float s=sin(k*62.)*e; slope+=s*2.4*(o.y/(r+.02)); sway+=s*1.6*(o.x/(r+.02)); crest+=max(s,0.); }
      vec2 q=vec2(p.x+sway*(.008+drop*.075),2.*HOR-p.y+slope*(.012+drop*.23));
      q.y=max(q.y,HOR+.006);
      if(drop>2.*length(vec2(gradX.y,gradY.y))){ gradX=dFdx(q); gradY=dFdy(q); }
      vec3 mirror=world(q,0.);
      float fres=mix(.94,.42,smoothstep(0.,.44,drop));
      vec3 deep=mix(vec3(.21,.12,.27),vec3(.055,.06,.17),smoothstep(.02,.42,drop));
      c=mix(deep,mirror*vec3(.94,.87,.93),fres);
      // The sun's road: small facets that happen to face it.
      float road=exp(-sq((p.x-DISC.x)/(.035+drop*.30)));
      float facet=noise(vec2(w.x*24.+t*.4,w.y*58.-t*1.5))*.6+noise(vec2(w.x*47.-t*.7,w.y*103.+t*2.1))*.4;
      float glint=smoothstep(.62-.12*road,.80,facet+.17*slope);
      c+=vec3(1.,.66,.36)*glint*road*(1.15-1.1*drop)*(.8+.4*breeze);
      c+=vec3(1.,.86,.62)*pow(glint,4.)*road*.7;
      c+=vec3(1.,.52,.38)*glint*.07;
      c+=vec3(1.,.72,.6)*crest*.28;
      c=mix(c,vec3(.99,.62,.47),exp(-drop*90.)*.32*exp(-sq((p.x-.2)*1.3)));
    }
  }
  vec3 wood=board.rgb*(.97+.03*sin(time*.6));
  if(p.y<HOR&&board.a>0.) wood*=1.-shadow(p);
  c=c*(1.-board.a)+wood;
  vec2 v=uv-.5; c*=1.-.32*dot(v,v)*1.5;
  c=film(c);
  color=vec4(c+(hash(gl_FragCoord.xy+fract(time)*61.)-.5)/160.,1.);
}`;

export const birdVertex = `${head}
uniform vec4 birds[7];   // x, y, size, wing beat
uniform float aspect;
void main(){
  vec4 b=birds[gl_InstanceID]; int i=gl_VertexID; float s=float(i>>1)/8.*2.-1.; float side=float(i&1)*2.-1.;
  float a=abs(s); float beat=b.w;
  vec2 p=vec2(s*(1.-.16*abs(beat)), beat*(a*1.05-.55*a*a)+.12*sin(a*3.1416)-.16*a*a);
  float thick=mix(.105,.012,pow(a,.6)); p.y+=side*thick*.55; p.x-=.1*a;
  if(b.z<=0.) p=vec2(9.);
  p=b.xy+p*b.z;
  gl_Position=vec4(p.x*2./aspect,p.y*2.-1.,-.999,1.);
}`;
export const birdFragment = `${head} out vec4 color; void main(){ color=vec4(.15,.10,.22,1.); }`;

// Shared by the skin, the coat and the whiskers, so all move and light the same way.
const cat = `${head}
uniform float aspect, gust, time, blink, high;
uniform vec4 bones[${BONES * 3}];
uniform mat3 place;     // turns and sizes the model into the world
uniform vec3 origin;    // where the cat stands
// The three rows of the matrix that moves a point bound to up to four bones.
void rows(uvec4 j, vec4 w, out vec4 a, out vec4 b, out vec4 c){
  ivec4 k=ivec4(j)*3;
  a=bones[k.x]*w.x+bones[k.y]*w.y+bones[k.z]*w.z+bones[k.w]*w.w;
  b=bones[k.x+1]*w.x+bones[k.y+1]*w.y+bones[k.z+1]*w.z+bones[k.w+1]*w.w;
  c=bones[k.x+2]*w.x+bones[k.y+2]*w.y+bones[k.z+2]*w.z+bones[k.w+2]*w.w; }
vec4 project(vec3 p){ float n=1.,r=9.;
  return vec4((CATX*p.z+FOCAL*p.x)*2./aspect,(HOR*p.z+FOCAL*(p.y-EYE))*2.-p.z,(p.z*(r+n)-2.*n*r)/(r-n),p.z); }
vec3 toward(vec3 p){ return normalize(vec3(0.,EYE,0.)-p); }
float edge(vec3 n, vec3 v){ return max(1.-abs(dot(n,v)),0.); }
// Violet sky behind the visitor, rose at the sides, warm boards below, and a low
// sun ahead of the cat that catches whatever turns towards it.
vec3 light(vec3 n, vec3 albedo, float ao){
  vec3 amb=mix(vec3(.56,.39,.41),vec3(.66,.64,.84),smoothstep(-.75,.8,n.y));
  amb=mix(amb,vec3(.95,.55,.50),.28*smoothstep(-.2,.9,n.z)+.2*smoothstep(.1,1.,n.x));
  vec3 c=albedo*amb*mix(.34,1.04,ao);
  c+=albedo*vec3(1.,.63,.36)*pow(max(dot(n,SUN)*.62+.38,0.),2.)*.66*mix(.5,1.,ao);
  c+=albedo*vec3(.36,.31,.33)*max(dot(n,vec3(-.36,.48,-.80))*.7+.3,0.)*mix(.4,1.,ao);
  return c;
}
float sunside(vec3 n){ return smoothstep(-.35,.85,dot(n,vec3(.80,.52,.28))); }
`;

export const skinVertex = `${cat}
layout(location=0) in vec3 a_place; layout(location=1) in vec2 a_normal; layout(location=2) in vec2 a_uv;
layout(location=3) in uvec4 a_bones; layout(location=4) in vec4 a_weights; layout(location=5) in uvec2 a_what;
uniform vec3 lo, span;
uniform float mirror;
out vec3 at, nor, rest; out vec2 uv; out float ao, wool;
void main(){
  vec3 p=lo+a_place*span;
  vec3 n=vec3(a_normal,1.-abs(a_normal.x)-abs(a_normal.y));
  if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);
  vec4 a,b,c; rows(a_bones,a_weights,a,b,c);
  vec4 q=vec4(p,1.);
  at=origin+place*vec3(dot(a,q),dot(b,q),dot(c,q));
  nor=place*vec3(dot(a.xyz,n),dot(b.xyz,n),dot(c.xyz,n));
  rest=p; uv=a_uv; ao=float(a_what.y)/255.; wool=a_what.x==1u?1.:0.;
  gl_Position=project(mirror>0.?vec3(at.x,-at.y,at.z):at);
}`;

export const skinFragment = `${cat}
in vec3 at, nor, rest; in vec2 uv; in float ao, wool; out vec4 color;
uniform float mirror;
uniform sampler2D skin;
uniform vec3 eyes[2];
uniform vec3 face;      // the way the face points, as packed
uniform mat3 headTurn;  // and how that has turned since
void main(){
  vec3 albedo=texture(skin,uv).rgb;
  vec3 n=normalize(nor), v=toward(at);
  // Where a leg swings far, the skin of the groin and armpit folds in on itself and
  // turns its back. That is a crease: face it round, keep it in shade, light no rim.
  float facing=dot(n,v), fold=smoothstep(.05,.35,-facing);
  if(facing<0.) n=normalize(n-v*facing+v*fold*.6);
  float open=ao*(1.-.3*fold);
  float rim=pow(edge(n,v),2.6)*sunside(n)*(1.-fold);
  vec3 c=light(n,albedo,open);
  c+=vec3(1.,.62,.36)*rim*.62*open;
  // The knit's ribs, the same ones its fibres are tinted with.
  float rib=.74+.42*pow(sin((rest.y+.7*rest.x+.3*rest.z)*340.),2.);
  if(wool>.5){ c=light(n,albedo*1.08*rib,open)+vec3(1.,.34,.2)*pow(edge(n,v),2.)*(.1+.35*sunside(n))*(1.-fold); }
  else {
    float pink=smoothstep(.05,.16,albedo.r-albedo.g);
    // Light through the thin of the ear, and a little damp shine on the nose.
    if(rest.y>eyes[0].y+.06) c=mix(c,c*vec3(1.08,.8,.8),pink)+vec3(1.,.30,.22)*pink*.26;
    else c+=vec3(1.,.85,.8)*pink*pow(max(dot(reflect(-v,n),normalize(vec3(-.2,.8,-.5))),0.),24.)*.5;
    for(int i=0;i<2;i++){
      vec3 d=rest-eyes[i]; float far=length(d);
      if(far>.041) continue;
      // The lids meet a little below the middle, along a gentle curve.
      vec3 wide=normalize(eyes[1]-eyes[0]);
      float side=dot(d,wide)/.03, h=d.y/.027+.4*side*side;
      float upper=mix(1.5,-.1,blink), lower=mix(-1.7,-.1,blink);
      float amber=max(smoothstep(.09,.22,albedo.r-albedo.b),smoothstep(.42,.22,dot(albedo,vec3(.33))));
      float eye=smoothstep(.040,.031,far)*amber;
      vec3 ball=normalize(headTurn*(rest-(eyes[i]-face*.028)));
      vec3 back=reflect(-v,ball);
      vec3 iris=mix(albedo,albedo*albedo*vec3(2.3,2.,1.5),.65)*(.95+.55*max(dot(ball,vec3(.3,.5,-.6)),0.));
      iris+=vec3(.95,.55,.10)*pow(max(dot(ball,normalize(v+vec3(0.,-.7,0.))),0.),6.)*.22*amber;
      iris*=mix(1.,.45,smoothstep(.022,.033,far));
      // Wet: the bright sky in it, and a smaller glint of the sunset.
      iris+=vec3(1.,.97,.95)*smoothstep(.975,.992,dot(back,normalize(vec3(-.35,.55,-.75))));
      iris+=vec3(1.,.66,.40)*smoothstep(.93,.99,dot(back,normalize(vec3(.55,.05,-.83))))*.45;
      c=mix(c,iris,eye);
      if(blink>.02){
        float near=smoothstep(.040,.031,far);
        float over=max(smoothstep(upper-.14,upper+.14,h),smoothstep(lower+.14,lower-.14,h))*near;
        c=mix(c,light(n,vec3(.87,.83,.82),ao),over);
        c*=1.-.62*smoothstep(.24,.02,abs(h-upper))*smoothstep(.036,.024,far)*smoothstep(.2,.7,blink);
      }
    }
  }
  float a=mirror>0.?.4*(1.-smoothstep(0.,.6,at.y)):1.;
  color=vec4(film(c)*(mirror>0.?vec3(.95,.72,.78):vec3(1.)),a);
}`;

export const hairVertex = `${cat}
layout(location=0) in vec4 a_root; layout(location=1) in vec4 a_normal; layout(location=2) in vec4 a_comb;
layout(location=3) in vec4 a_colour; layout(location=4) in uvec4 a_bones; layout(location=5) in vec4 a_weights;
uniform float thick;
out vec3 tint; out float cover;
void main(){
  float s=float(gl_VertexID>>1)*.5, side=float(gl_VertexID&1)*2.-1.;
  vec4 a,b,c; rows(a_bones,a_weights,a,b,c);
  vec4 q=vec4(a_root.xyz,1.);
  vec3 p=origin+place*vec3(dot(a,q),dot(b,q),dot(c,q));
  vec3 nm=a_normal.xyz, cm=a_comb.xyz;
  vec3 n=normalize(place*vec3(dot(a.xyz,nm),dot(b.xyz,nm),dot(c.xyz,nm)));
  vec3 t=normalize(place*vec3(dot(a.xyz,cm),dot(b.xyz,cm),dot(c.xyz,cm))+n*1e-4);
  float size=length(place[1]), len=a_root.w*size, r=a_comb.w;
  // Gusts cross the coat from right to left and only the tips answer.
  float air=sin(time*2.1+p.x*7.-p.y*3.+r*1.2)*.5+sin(time*3.7+p.x*13.+r*2.5)*.22;
  vec3 wind=vec3(-1.,.12,-.22)*(gust*.6+.1)*(.45+air);
  float bend=s*s;
  // A shorthair's coat lies close and glossy.
  vec3 at=p+len*(n*(.34*s-.08*bend)+t*(.78*s+.44*bend)+wind*bend*.12+vec3(0.,-.1*bend,0.));
  vec3 g=normalize(n*(.34-.16*s)+t*(.78+.88*s));
  vec3 v=toward(at);
  vec3 across=normalize(cross(g,v));
  float full=a_normal.w*size*thick*(1.-bend*.82), least=at.z/(FOCAL*high)*.6;
  cover=clamp(full/least,.3,1.)*(1.-.28*bend);
  at+=across*side*max(full,least)*.5;
  vec3 nn=normalize(n+.32*across*(r-.5)+.18*g*s);
  float fold=smoothstep(.15,.6,-dot(n,v));
  float ao=a_colour.a*(1.-.3*fold);
  vec3 albedo=a_colour.rgb;
  tint=light(nn,albedo*mix(.9,1.06,s)*(.91+.18*r*r),ao);
  // Light coming through the hair: strongest at the outline and at the tips.
  tint+=vec3(1.,.63,.37)*albedo*pow(edge(n,v),2.4)*sunside(n)*(.22+.72*s)*mix(.35,1.,ao)*(1.-fold);
  // The soft sheen that runs along combed fur.
  float h=dot(g,normalize(SUN+v)); tint+=vec3(1.,.72,.52)*albedo*pow(max(1.-h*h,0.),36.)*.11*ao;
  gl_Position=project(at);
}`;
export const coatFragment = `${head} in vec3 tint; in float cover; out vec4 color;
void main(){ color=vec4(film(tint),cover); }`;

export const whiskerVertex = `${cat}
layout(location=0) in vec3 a_at; layout(location=1) in vec3 a_along; layout(location=2) in vec2 a_edge;
uniform int headBone;
out vec3 tint; out float cover;
void main(){
  int k=headBone*3; vec4 a=bones[k], b=bones[k+1], c=bones[k+2];
  vec4 q=vec4(a_at,1.);
  vec3 at=origin+place*vec3(dot(a,q),dot(b,q),dot(c,q));
  vec3 g=normalize(place*vec3(dot(a.xyz,a_along),dot(b.xyz,a_along),dot(c.xyz,a_along)));
  float s=a_edge.x, size=length(place[1]);
  vec3 across=normalize(cross(g,toward(at)));
  float full=mix(.0034,.0008,s)*size, least=at.z/(FOCAL*high)*.85;
  cover=clamp(full/least,.25,1.)*(1.-.55*s*s);
  at+=across*a_edge.y*max(full,least)*.5;
  float h=dot(g,SUN);
  tint=vec3(.86,.81,.84)+vec3(.5,.3,.16)*pow(max(1.-h*h,0.),6.);
  gl_Position=project(at);
}`;

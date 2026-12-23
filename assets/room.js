(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
  const smooth = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));

  /* ---------- The words that change ---------- */
  const WORDS = {
    role: ['a designer', 'a filmmaker', 'an artist', 'a creative'],
    interest: ['writing good code', 'knitting', 'making music', 'photography', 'writing', 'ice skating', 'sailing'],
    place: ['at The National Gallery', 'with a pumpkin spice latte', 'at Derby Gate Library', 'at Tate Modern', 'at Double Black Cole Valley']
  };
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  const still = !root.classList.contains('room');
  const flicks = {};
  $$('.flick').forEach(el => {
    const list = WORDS[el.dataset.flick], key = 'gallery-' + el.dataset.flick;
    const saved = store.get(key);
    const f = flicks[el.dataset.flick] = {
      i: saved === null ? 0 : (parseInt(saved) + 1 || 0) % list.length,
      show(i, quiet) {
        f.i = (i + list.length) % list.length; store.set(key, f.i);
        if (quiet || still || !el.animate) { el.textContent = list[f.i]; return; }
        el.animate({ opacity: [1, 0] }, { duration: 130, fill: 'forwards' }).finished.then(a => {
          el.textContent = list[f.i]; a.cancel(); el.animate({ opacity: [0, 1] }, 220);
        });
      }
    };
    f.show(f.i, true);
    el.tabIndex = 0; el.setAttribute('role', 'button');
    el.addEventListener('click', () => { if (getSelection().isCollapsed) f.show(f.i + 1); });
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) f.show(f.i + 1); } });
  });
  const flickAll = () => Object.values(flicks).forEach(f => f.show(f.i + 1));

  const works = $$('.work').map((el, i) => ({ el, i, pic: $('.pic', el), img: $('.painting', el), plaque: $('.plaque', el), W: +el.dataset.w, H: +el.dataset.h, d: +el.dataset.d, lift: 0, lv: 0 }));
  const viewer = $('#viewer'), caption = $('#caption'), stillBox = $('#still'), stage = $('#stage');
  works.forEach(w => { w.pic.setAttribute('role', 'button'); w.pic.setAttribute('aria-haspopup', 'dialog'); });
  let open = null;

  const sharpen = w => {
    const big = new Image(); big.src = w.pic.getAttribute('href');
    const frame = $('.frame', w.pic), bigFrame = new Image(); bigFrame.src = frame.dataset.large;
    bigFrame.decode().then(() => { frame.src = bigFrame.src; if (still && open === w) $('.frame', stillBox).src = bigFrame.src; }).catch(() => {});
    big.decode().then(() => { w.img.src = big.src; if (still && open === w) $('.painting', stillBox).src = big.src; }).catch(() => {});
  };

  function stepUp(w) {
    if (open === w) return;
    const fresh = !open; open = w;
    caption.replaceChildren(...[...w.plaque.children].map(n => n.cloneNode(true)));
    viewer.hidden = false; stage.inert = true; root.classList.add('looking');
    root.style.setProperty('--cap', caption.offsetHeight + 40 + 'px');
    sharpen(w);
    if (still) { const c = w.pic.cloneNode(true); c.removeAttribute('href'); c.removeAttribute('role'); c.removeAttribute('aria-haspopup'); stillBox.replaceChildren(c); }
    else room.look(w);
    if (fresh) $('#close').focus({ preventScroll: true });
  }
  function stepBack() {
    if (!open) return;
    const w = open; open = null;
    stage.inert = false; root.classList.remove('looking');
    if (still) { viewer.hidden = true; stillBox.replaceChildren(); } else room.leave();
    w.pic.focus({ preventScroll: true });
  }
  works.forEach(w => {
    w.pic.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); if (!room || !room.justDragged()) stepUp(w); });
    w.plaque.addEventListener('click', e => { if (!e.target.closest('a') && (!room || !room.justDragged())) stepUp(w); });
    w.pic.addEventListener('keydown', e => { if (e.key === ' ') { e.preventDefault(); stepUp(w); } });
  });
  $('#close').addEventListener('click', stepBack);
  let vx = 0;
  viewer.addEventListener('pointerdown', e => { vx = e.clientX; });
  viewer.addEventListener('pointerup', e => {
    const dx = e.clientX - vx, away = !e.target.closest('#caption, #close');
    if (open && Math.abs(dx) > 40 && (away || e.pointerType !== 'mouse')) { vx = 1e9; turn(dx < 0 ? 1 : -1); }
  });
  viewer.addEventListener('click', e => { if (vx < 1e9 && !e.target.closest('#caption, #close')) stepBack(); });
  const turn = n => { const w = works[open.i + n]; if (w) stepUp(w); };

  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (open) {
      if (e.key === 'Escape') { e.preventDefault(); stepBack(); }
      else if (e.key === 'ArrowRight') turn(1);
      else if (e.key === 'ArrowLeft') turn(-1);
      else if (e.key === 'Tab') {
        const f = $$('a, button', viewer).filter(n => !n.closest('#still')), at = f.indexOf(document.activeElement);
        e.preventDefault(); f[(at + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
      return;
    }
    if (e.key === ' ' && !e.shiftKey && !e.target.closest('a, button, .pic, .flick')) { e.preventDefault(); if (!e.repeat) flickAll(); return; }
    if (!still) room.key(e);
  });

  let room = null;
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => location.reload());
  const SURF = window.SURFACES || {};
  if (still) { if (SURF.weave) { const w = document.createElement('div'); w.className = 'weave'; w.style.backgroundImage = `url(${SURF.weave})`; stage.prepend(w); } return; }

  /* ---------- The walls, floor and light, drawn per pixel ---------- */
  const canvas = $('#walls');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  const N = works.length;
  const FRAG = `precision highp float;
  uniform vec2 res; uniform vec4 cam; uniform vec2 lens; uniform float yaw, day; uniform vec2 door, ends;
  uniform vec4 pic[${N}]; uniform float up[${N}]; uniform vec4 plq[${N}]; uniform sampler2D sw, tFloor, tWeave, tPaint;
  float hash(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
  float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
  float box(vec2 p, vec4 b){ vec2 q=abs(p-b.xy)-b.zw; return length(max(q,0.))+min(max(q.x,q.y),0.); }
  const vec3 WALL=vec3(.185,.0235,.0195);
  // daylight from the roof: strongest at the hang, fading to the floor
  float wash(float y){ return mix(.42,1.12,smoothstep(-10.,235.,y))*(1.-.42*smoothstep(290.,378.,y)); }
  float sun(vec2 p, float x0, float w){
    float u=p.x-x0+p.y*.62, soft=9.+(330.-p.y)*.045;
    float m=smoothstep(-soft,soft,u)*smoothstep(-soft,soft,w-u);
    float bar=abs(fract(u/(w/3.)+.5)-.5)*(w/3.); m*=mix(.35,1.,smoothstep(1.5,3.+soft*.6,bar));
    return m*smoothstep(30.,130.,p.y)*(1.-smoothstep(300.,345.,p.y));
  }
  // rel: what the light picks out of the surface. x = the weave, y = the distemper brushed over it
  vec3 wall(vec2 p, vec2 rel, float hang){
    float l=wash(p.y);
    vec3 c=WALL;
    if(p.y<22.){
      c=vec3(.034,.0092,.0078); l=.75;
      l*=1.+2.4*smoothstep(1.1,.0,abs(p.y-20.7))-.6*smoothstep(1.,.0,abs(p.y-17.6))+.7*smoothstep(.7,.0,abs(p.y-16.4)); l*=smoothstep(-.4,2.2,p.y);
      float n=noise(vec2(p.x*.05,p.y*.9)), k=noise(p*vec2(.35,.8)+7.);
      l*=.82+.36*n+.5*rel.y;                                           // brushed along its length
      float knock=smoothstep(.80,.90,k)*smoothstep(.55,.8,noise(p*vec2(.03,.2)+31.)); c=mix(c,vec3(.10,.050,.028),knock*.55);
      c+=vec3(.02,.012,.008)*smoothstep(7.,0.,p.y)*noise(p*vec2(.12,.5)+3.);   // years of mops
    }
    else if(p.y>372.){ c=vec3(.50,.46,.39); float y=p.y-372.; l=.36+.30*smoothstep(0.,22.,y)+.22*sin(y*.72)*step(y,22.); l+=.25*smoothstep(22.,80.,y); l*=1.+.25*rel.y; }
    else {
      float sn=0.;
      if(hang>.5){ sn=max(sun(p,pic[0].x-150.,150.),sun(p,pic[5].x+20.,190.)); l+=.6*sn; c*=mix(vec3(1.),vec3(1.06,1.12,.86),sn); }
      // widths of cloth, 132 cm each, butted together and no two hung quite alike
      float sx=p.x/132.+.37, w=floor(sx), e=(fract(sx)-.5); float to=(.5-abs(e))*132.;
      c*=.955+.09*hash(vec2(w,4.)); 
      float wob=(noise(vec2(p.y*.05,w))-.5)*.5; float seam=smoothstep(.55,.0,abs(to+wob*.3)); 
      l*=1.-.30*seam*(.6+.4*noise(vec2(w,p.y*.11)))+.10*smoothstep(1.6,.5,to)*step(.5,to)*sign(-e);
      // the cloth is slack in places, and light from above finds it
      float s1=noise(vec2(p.x*.018,p.y*.010)), s2=noise(vec2(p.x*.018,(p.y+9.)*.010)); l*=1.+(s2-s1)*1.5;
      float rake=.65+.55*smoothstep(60.,300.,p.y)+.5*sn;
      c*=.90+.20*noise(p*.021); 
      l*=1.+rel.x*.62*rake; l*=1.+rel.y*.42; c=mix(c,c*vec3(1.10,1.5,1.45),clamp(rel.y*1.1,0.,.35));
      l*=1.-.32*smoothstep(9.,.0,p.y-22.);
      if(hang>.5){
        for(int i=0;i<${N};i++){
          float d=box(p,pic[i]); if(d<60.){
            float below=smoothstep(pic[i].w*.3,-pic[i].w,p.y-pic[i].y);
            float a=(.18+.34*below)*exp(-max(d,0.)/(2.2+4.*below)); l*=1.-a*(1.-up[i]);
            // where a picture has hung for years the cloth keeps its colour
            float g=smoothstep(.6,-.6,d); c=mix(c,c*vec3(.62,.42,.46),g);
          }
          float q=box(p,plq[i]); l*=1.-.38*exp(-max(q,0.)/.7)*(1.-smoothstep(.2,.8,up[i]))*step(-.2,q);
        }
      }
    }
    return c*l;
  }
  vec3 floorc(vec3 p, vec3 rd, vec3 tex, float refl){
    vec3 c=tex*tex*1.35; float gr=dot(tex,vec3(.4));
    c*=.60+.55*smoothstep(0.,120.,p.z);
    if(refl>.5 && rd.z<-.001){
      vec3 r=vec3(rd.x,-rd.y,rd.z); float wob=noise(vec2(p.x*.03,p.z*.42)); r.x+=(wob-.5)*.05; r.y*=.9+.25*noise(vec2(p.x*.05,p.z*.5)+9.); float t=p.z/-r.z; vec2 h=vec2(p.x+r.x*t,r.y*t);
      vec3 w=mix(vec3(.010,.0035,.003),WALL*wash(h.y),smoothstep(22.-2.-h.y*.2,22.+2.+h.y*.2,h.y)); w=mix(w,vec3(.4,.36,.3),smoothstep(350.,390.,h.y));
      float bl=1.5+h.y*.10;
      for(int i=0;i<${N};i++){ vec2 q=(h-pic[i].xy)/pic[i].zw; vec2 s=smoothstep(pic[i].zw+bl,pic[i].zw-bl,abs(h-pic[i].xy));
        float m=s.x*s.y*(1.-up[i]); if(m>.001){ vec2 uv=clamp(q*vec2(.5,-.5)+.5,.04,.96); vec3 k=texture2D(sw,vec2((uv.x*.94+.03+float(i))/${N}.,uv.y)).rgb; w=mix(w,k*k,m); } }
      float f=.10+.75*pow(1.-clamp(-rd.y,0.,1.),3.); float wax=.55+.45*noise(vec2(p.x*.012,p.z*.05)+2.); c+=w*f*wax*(.5+1.3*gr)*1.7;
      // the rooflight, a long way off, in old wax
      c+=vec3(.030,.027,.022)*wax*smoothstep(10.,75.,p.z)*(.4+1.4*gr);
    }
    return c;
  }
  // the next room, and a door on into the one after it
  vec3 beyond(vec3 o, vec3 d){
    vec3 lo=vec3(door.x-560.,0.,-440.), hi=vec3(door.y+170.,372.,-26.);
    vec3 t3=max((lo-o)/d,(hi-o)/d); float tx=t3.x, ty=t3.y, tz=d.z<0.?(lo.z-o.z)/d.z:1e5, t=min(tz,min(tx,ty));
    vec3 p=o+d*t; 
    if(t==ty){ if(d.y<0.){ vec3 f=texture2D(tFloor,vec2(p.x/819.,p.z/102.4),-.5).rgb; vec3 c=f*f*1.5; c+=vec3(.05,.045,.036)*smoothstep(-60.,-300.,p.z)*smoothstep(-440.,-330.,p.z); return c*mix(1.,.55,smoothstep(-380.,-440.,p.z)); } return vec3(.7,.66,.58); }
    bool bk=t==tz; vec2 q=bk?p.xy:vec2(p.z,p.y);
    vec3 rel=vec3(texture2D(tWeave,q/70.).r-.5,texture2D(tPaint,q/380.).r-.5,0.);
    float a=wash(p.y)*1.25*(1.+rel.x*.5+rel.y*.5);
    vec3 c=vec3(.024,.050,.058)*a;
    if(p.y<22.) c=vec3(.013,.016,.018)*(1.+1.5*smoothstep(1.2,0.,abs(p.y-20.6)));
    if(bk){
      vec2 dc=vec2(door.x-255.,0.); vec2 dq=abs(p.xy-vec2(dc.x,100.))-vec2(56.,135.); float dm=max(dq.x,dq.y);
      if(dm<0.){
        float t2=(-900.-o.z)/d.z, tf=d.y<0.?-o.y/d.y:1e5; 
        if(tf<t2){ vec3 e=o+d*tf; vec3 f=texture2D(tFloor,vec2(e.x/819.,e.z/102.4),0.).rgb; c=f*f*2.6+vec3(.10,.08,.05)*smoothstep(-480.,-700.,e.z); }
        else { vec3 e=o+d*t2; c=e.y<22.?vec3(.03,.022,.014):vec3(.36,.225,.085)*wash(e.y)*1.15; }
      } else if(dm<13.) c=vec3(.016,.021,.024)*(.8+.5*wash(p.y))*(1.+1.1*smoothstep(1.,0.,abs(dm-11.8))+.8*smoothstep(1.,0.,abs(dm-1.4)));
      else c*=1.-.35*exp(-(dm-13.)/5.);
      c*=1.-.45*exp(-abs(p.x-lo.x)/40.);
    } else c*=.78*(1.-.45*exp(-abs(p.z-lo.z)/40.));
    return c;
  }
  void main(){
    vec2 px=gl_FragCoord.xy; px.y=res.y-px.y; vec2 s=(px-lens)/cam.w*1.;
    float cy=cos(yaw), sy=sin(yaw);
    vec3 d=normalize(vec3(s.x*cy+sy,-s.y,s.x*sy-cy)), o=cam.xyz;
    float t=1e6; vec3 c=vec3(0.);
    float tw=d.z<0.?-o.z/d.z:1e6, tf=d.y<0.?-o.y/d.y:1e6, tc=d.y>0.?(430.-o.y)/d.y:1e6;
    float tl=d.x<0.?(ends.x-o.x)/d.x:1e6, tr=d.x>0.?(ends.y-o.x)/d.x:1e6;
    t=min(tw,min(tf,min(tc,min(tl,tr)))); vec3 p=o+d*t;
    float ao=(1.-.5*exp(-abs(p.x-ends.x)/45.))*(1.-.5*exp(-abs(p.x-ends.y)/45.));
    // sampled for every pixel, so the edges between surfaces stay clean
    vec3 pw=o+d*min(tw,5000.), pf=o+d*min(tf,5000.);
    float wv=texture2D(tWeave,pw.xy/70.).r-.5; wv+=.35*(texture2D(tWeave,pw.yx/113.+.31).r-.5);
    vec2 rel=vec2(wv,texture2D(tPaint,pw.xy/380.).r-.5); vec3 fl=texture2D(tFloor,vec2(pf.x/819.2,pf.z/102.4)).rgb;
    if(t==tw){
      vec2 dq=abs(p.xy-vec2((door.x+door.y)*.5,100.))-vec2((door.y-door.x)*.5,135.); float dm=max(dq.x,dq.y);
      if(dm<0.){
        float te=-26./d.z; vec3 q=p+d*(te-0.); float tx=d.x>0.?(door.y-p.x)/d.x:(d.x<0.?(door.x-p.x)/d.x:1e6); float ty=d.y>0.?(235.-p.y)/d.y:1e6;
        if(p.y<0.) c=floorc(p,d,fl,0.); else if(tx<te) c=vec3(.20,.17,.14)*wash(p.y)*1.1; else if(ty<te) c=vec3(.09,.075,.06);
        else { vec3 e=p+d*te; c=e.y<0.?floorc(vec3(p.xy,60.),d,fl,0.):beyond(e,d); }
      } else if(dm<15.){ c=vec3(.036,.0100,.0085)*(.75+.5*wash(p.y)); bool up_=dq.x>dq.y; vec2 g=up_?vec2(p.y,p.x):p.xy; c*=.80+.40*noise(vec2(g.x*.05,g.y*1.1))+.5*rel.y;
        float chip=smoothstep(.72,.86,noise(p.xy*vec2(.5,.35)+3.))*smoothstep(2.2,.2,min(abs(dm),abs(dm-14.4)))*smoothstep(190.,60.,p.y); c=mix(c,vec3(.16,.095,.055),chip*.6); c*=1.+1.2*smoothstep(.9,.0,abs(dm-13.6))-.5*smoothstep(1.,.0,abs(dm-10.8))+.8*smoothstep(.8,.0,abs(dm-1.2)); }
      else c=wall(p.xy,rel,1.)*ao*(1.-.3*exp(-(dm-15.)/4.));
    }
    else if(t==tf) c=floorc(p,d,fl,1.)*ao;
    else if(t==tc){ vec2 g=abs(fract(vec2(p.x/120.,p.z/95.))-.5); float glass=step(70.,p.z)*step(p.z,640.)*smoothstep(.485,.47,max(g.x,g.y)); c=mix(vec3(.42,.38,.32),vec3(1.25,1.22,1.15),glass); }
    else { vec2 q=vec2(p.z+500.,p.y); c=wall(q,vec2(texture2D(tWeave,q/70.).r-.5,texture2D(tPaint,q/380.).r-.5),0.)*ao*.72; }
    c*=mix(.16,1.,day);
    c=c/(1.+max(c-.6,0.)*.6); c=pow(max(c,0.),vec3(1./2.2)); c+=(hash(px)-.5)/160.;
    gl_FragColor=vec4(c,1.);
  }`;
  const NAMES = { sw: 'pictures', tFloor: 'floor', tWeave: 'weave', tPaint: 'paint' };
  let U = null;
  function setup() {
    if (!gl) return false;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0);
    U = {}; for (const n of ['res', 'cam', 'lens', 'yaw', 'day', 'door', 'ends', 'pic', 'up', 'plq']) U[n] = gl.getUniformLocation(p, n);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic'), biggest = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    Object.entries(NAMES).forEach(([name, key], unit) => {
      const tex = gl.createTexture(), use = () => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); };
      use(); gl.uniform1i(gl.getUniformLocation(p, name), unit);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(unit > 1 ? [128, 128, 128, 255] : [58, 40, 28, 255]));
      const img = new Image(); img.src = SURF[key];
      img.decode().then(() => {
        let src = img;
        if (unit) { // mipmaps want powers of two
          const c = document.createElement('canvas'), top = Math.min(4096, biggest); c.width = Math.min(top, unit === 1 ? 4096 : 1024); c.height = unit === 1 ? 512 : 1024;
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); src = c;
        }
        use(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
        const set = (k, v) => gl.texParameteri(gl.TEXTURE_2D, k, v);
        if (unit) { gl.generateMipmap(gl.TEXTURE_2D); set(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
        else { set(gl.TEXTURE_MIN_FILTER, gl.LINEAR); set(gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); set(gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
        wake();
      }).catch(() => {});
    });
    return true;
  }
  try { if (!setup()) throw Error('no WebGL'); }
  catch (e) { console.warn(e.message); root.classList.remove('room', 'arriving'); return; }   // the plain hang still stands
  canvas.addEventListener('webglcontextlost', e => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { setup(); wake(); });

  /* ---------- Measuring the room (centimetres) ---------- */
  const scene = $('#scene'), intro = $('#intro'), scrim = $('#scrim'), plan = $('#plan');
  const EYE = 156;
  let vw, vh, P, tall, stops = [], door = [0, 0], ends = [0, 0], textAt = [0, 0], S0 = 1;
  works.forEach(w => ['l', 'r', 't', 'b'].forEach(s => { const e = document.createElement('span'); e.className = 'edge ' + s; w.pic.append(e); }));

  function measure() {
    vw = innerWidth; vh = innerHeight; P = vh * 1.08; tall = vw / vh < .85;
    const dpr = Math.min(devicePixelRatio || 1, 1.5), q = Math.min(1, 2000 / (vw * dpr));
    canvas.width = Math.round(vw * dpr * q); canvas.height = Math.round(vh * dpr * q);
    gl.viewport(0, 0, canvas.width, canvas.height);
    // the wall text by the door
    const high = tall ? 330 : 372; S0 = vh / high;
    const wide = vw / S0, left = -wide / 2;
    const body = tall ? clamp(vw * .0472, 16, 20) : clamp(Math.min(vh * .0268, vw * .0185), 13, 30);
    const h1 = tall ? Math.min((vw - 22 - 84) / 6.75, vh * .08) : Math.min(vh * .118, vw * .078);
    const col = tall ? vw - 22 - 62 : Math.min(vw * .43, body * 25);
    intro.style.width = col + 'px'; intro.style.setProperty('--body', body + 'px'); intro.style.setProperty('--h1', h1 + 'px');
    door = tall ? [left - 150, left - 40] : [left + wide * .055 - 115, left + wide * .055];
    ends[0] = door[0] - 70;
    const tx = tall ? left + 22 / S0 : left + wide * .055 + 40;
    const floorPx = 42 * S0, textH = intro.offsetHeight;
    textAt = [tx, 42 * 0 + (vh - floorPx - Math.max(tall ? 34 : 24, (vh - floorPx - textH) * (tall ? .42 : .45))) / S0];
    stops = [{ x: 0, S: S0, low: -42 }];
    // the hang
    let x = tall ? wide / 2 - 22 / S0 : tx + Math.max(col, intro.firstElementChild.getBoundingClientRect ? h1 * 7.0 : 0) / S0 + 62;
    works.forEach((w, i) => {
      const views = { birds: 222, writing: 236, skater: 366, camera: 282, luna: 272 };
      let see = views[w.el.id] || 264, low = w.el.id === 'skater' ? -34 : -25;
      if (tall) { see = Math.max((w.W + 26) / vw * vh, { birds: 118, writing: 205, cards: 240 }[w.el.id] || 270); low = { birds: 74, writing: 26 }[w.el.id] || -see * .11; }
      const S = vh / see;
      const last = w.el.id === 'luna', pw = tall ? Math.min(vw - 40, last ? 330 : 300) : last ? 300 : 236;
      w.S = S; w.pw = pw / S; w.x = x + w.W / 2;
      w.y = w.el.id === 'skater' ? w.H / 2 + (tall ? 88 : 44) : tall ? Math.max(148, 62 + w.H / 2) : 146;
      w.plaque.style.setProperty('--pw', pw + 'px');
      const ph = w.ph = w.plaque.offsetHeight / S;
      if (tall) { w.px = w.x - Math.min(w.W, w.pw) / 2 - Math.max(0, w.pw - w.W) / 2 * (w.W < w.pw ? 1 : 0); w.py = w.y - w.H / 2 - 7; x += Math.max(w.W, w.pw) + (vw / S) * .16; if (w.pw > w.W) { const o = (w.pw - w.W) / 2; w.x += o; w.px += o; } }
      else { w.px = w.x + w.W / 2 + 13; w.py = w.H < ph ? w.y + w.H / 2 : w.y - w.H / 2 + ph; x += w.W + 13 + w.pw + clamp(vw / S * .12, 46, 90); }
      stops.push({ x: tall ? w.x : w.x + w.pw * .42, S, low });
      // laid out at the size it will be when you step up, so it stays sharp
      const fit = Math.min((vh - (tall ? 250 : 170)) / w.H, vw * .92 / w.W); w.Lw = w.W * fit; w.Lh = w.H * fit; w.s = 1 / fit;
      w.pic.style.width = w.Lw + 'px'; w.pic.style.height = w.Lh + 'px';
      w.pic.style.setProperty('--deep', w.d * fit + 'px'); w.pic.style.setProperty('--k', fit / S);
    });
    const e = works[N - 1]; ends[1] = (tall ? e.x + e.W / 2 : e.px + e.pw) + 110;
    intro.style.transform = `translate3d(${textAt[0]}px,${-textAt[1]}px,0) scale(${1 / S0})`;
    works.forEach(w => { w.plaque.style.transform = `translate3d(${w.px}px,${-w.py}px,.8px) scale(${1 / w.S})`; });
    stage.style.perspective = P + 'px';
    const span = ends[1], pct = v => clamp(v / span * 100, 0, 100);
    plan.innerHTML = works.map(w => `<i style="left:${pct(w.x - w.W / 2)}%;width:${w.W / span * 100}%"></i>`).join('') + '<b></b>';
    planSpan = span; plan.style.left = tall ? '' : (textAt[0] + wide / 2) * S0 + 'px';
  }
  let planSpan = 1;

  /* ---------- Walking ---------- */
  let x = 0, v = 0, goal = 0, yaw = 0, back = 0, day = 0, dragging = false, at = 0, settle = 0, running = false, prev = 0;
  if (SURF.wear) for (const k of ['maskImage', 'webkitMaskImage']) $$('h1, p', intro).forEach(e => e.style[k] = `url(${SURF.wear})`);
  const lastX = () => stops[stops.length - 1].x;
  const nearest = p => stops.reduce((b, s, i) => Math.abs(s.x - p) < Math.abs(stops[b].x - p) ? i : b, 0);
  const walkTo = i => { at = clamp(i, 0, N); goal = stops[at].x; clearTimeout(settle); if (at) flicks.interest.show(Math.min(at - 1, 6), true); nearby(at); wake(); };
  const nearby = i => works.forEach(w => { if (Math.abs(w.i + 1 - i) < 3) $$('img', w.pic).forEach(m => m.loading = 'eager'); });
  function view(p) {
    let i = 0; while (i < stops.length - 2 && p > stops[i + 1].x) i++;
    const a = stops[i], b = stops[i + 1], t = smooth((p - a.x) / (b.x - a.x));
    return { S: Math.exp(mix(Math.log(a.S), Math.log(b.S), t)), low: mix(a.low, b.low, t) };
  }
  function wake() { if (!running) { running = true; prev = performance.now(); requestAnimationFrame(frame); } }

  function spring(p, vel, to, w, dt) { const a = w * w * (to - p) - 2 * w * vel; vel += a * dt; return [p + vel * dt, vel]; }
  function frame(now) {
    let dt = Math.min((now - prev) / 1000, .05); prev = now;
    const n = Math.ceil(dt / .008) || 1, h = dt / n;
    for (let k = 0; k < n; k++) {
      [x, v] = spring(x, v, goal, dragging ? 16 : 4.6, h);
      const cap = 1150; if (Math.abs(v) > cap) v = Math.sign(v) * cap;
      const yt = open ? 0 : clamp(v / 1150, -1, 1) * .2; yaw += (yt - yaw) * (1 - Math.exp(-h * 5));
      back += ((open ? 1 : 0) - back) * (1 - Math.exp(-h * 5));
      day += (1 - day) * (1 - Math.exp(-h * 2.6));
      for (const w of works) [w.lift, w.lv] = spring(w.lift, w.lv, open === w ? 1 : 0, 6.4, h);
    }
    let busy = dragging || Math.abs(goal - x) > .02 || Math.abs(v) > .05 || Math.abs(yaw) > .0002 || Math.abs((open ? 1 : 0) - back) > .001 || day < .997;
    for (const w of works) { const to = open === w ? 1 : 0; if (Math.abs(w.lift - to) > .0006 || Math.abs(w.lv) > .004) busy = true; else { w.lift = to; w.lv = 0; } }
    if (!busy) { x = goal; v = yaw = 0; back = open ? 1 : 0; day = 1; }
    draw();
    if (busy) requestAnimationFrame(frame); else running = false;
  }

  function draw() {
    const { S, low } = view(x), D = P / S * (1 + .13 * back), Sn = P / D;
    const horizon = vh - (EYE - low) * S - (S - Sn) * 60;
    stage.style.perspectiveOrigin = `50% ${horizon}px`; scene.style.top = horizon + 'px';
    scene.style.transform = `translateZ(${P}px) rotateY(${yaw}rad) translate3d(${-x}px,${EYE}px,${-D}px)`;
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    // a pose held in front of the eye, turned to face it
    const held = (z, sx, sy) => { const r = (sx - vw / 2) * z / P, u = -(sy - horizon) * z / P; return [x + r * cos + z * sin, EYE + u, D + r * sin - z * cos]; };
    let most = 0;
    for (const w of works) {
      const t = w.lift; most = Math.max(most, t);
      let px = w.x, py = w.y, pz = w.d, s = w.s, r = 0;
      if (t > 0) {
        const top = tall ? 62 : 26, room = vh - capH - top - 24 - 22, fit = Math.min(room / w.H, vw * .92 / w.W), z = D * .5;
        const [hx, hy, hz] = held(z, vw / 2, top + room / 2);
        px = mix(px, hx, t); py = mix(py, hy, t); pz = mix(pz, hz, t); r = -yaw * t;
        // even growth on screen, though it is really coming towards you
        const from = P * w.W / Math.max(1, D - w.d), size = mix(from, w.W * fit, t), depth = Math.max(1, D - pz);
        s = size * depth / P / w.Lw;
      }
      const key = `translate3d(${px - w.Lw / 2}px,${-py - w.Lh / 2}px,${pz}px) rotateY(${r}rad) scale3d(${s},${s},${s})`;
      if (key !== w.key) w.pic.style.transform = w.key = key;
      const po = 1 - smooth(t / .25); if (po !== w.po) w.plaque.style.opacity = w.po = po;
    }
    const dark = Math.max(.82 * smooth(most), (1 - smooth(day)) * .8);
    scrim.style.opacity = dark; scrim.style.display = dark < .003 ? 'none' : ''; if (tall) intro.style.opacity = dark < .003 ? '' : clamp(1 - dark * 1.4, 0, 1);
    if (dark >= .003) { const z = most > 0 ? D * .93 : D * .85, [sx, sy, sz] = held(z, vw / 2, vh / 2); scrim.style.transform = `translate3d(${sx}px,${-sy}px,${sz}px) rotateY(${-yaw}rad)`; }
    if (!viewer.hidden) {
      const w = open || works.reduce((a, b) => b.lift > a.lift ? b : a), t = w.lift;
      const r = w.plaque.getBoundingClientRect(), k = mix(r.width / capW, 1, t);
      caption.style.transform = `translate(${mix(r.left - capX, 0, smooth(t * 1.3 - .3))}px,${mix(r.top - capY, 0, smooth(t * 1.9))}px) scale(${k})`;
      caption.style.opacity = smooth(t / .3); $('#close').style.opacity = smooth(back);
      if (!open && t < .002) viewer.hidden = true;
    }
    $('b', plan).style.left = clamp(x / planSpan * 100, 0, 100) + '%';
    const r = canvas.width / vw;
    gl.uniform2f(U.res, canvas.width, canvas.height); gl.uniform4f(U.cam, x, EYE, D, P * r); gl.uniform2f(U.lens, canvas.width / 2, horizon * r);
    gl.uniform1f(U.yaw, yaw); gl.uniform1f(U.day, smooth(day)); gl.uniform2f(U.door, door[0], door[1]); gl.uniform2f(U.ends, ends[0], ends[1]);
    gl.uniform4fv(U.pic, works.flatMap(w => [w.x, w.y, w.W / 2, w.H / 2])); gl.uniform4fv(U.plq, works.flatMap(w => [w.px + w.pw / 2, w.py - w.ph / 2, w.pw / 2, w.ph / 2])); gl.uniform1fv(U.up, works.map(w => w.lift));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  let capW = 1, capH = 90, capX = 0, capY = 0;
  function seatCaption() { caption.style.transform = 'none'; const r = caption.getBoundingClientRect(); capW = r.width; capH = r.height; capX = r.left; capY = r.top; }

  room = {
    look(w) { seatCaption(); walkTo(w.i + 1); },
    leave() { wake(); },
    justDragged: () => performance.now() - draggedAt < 60,
    key(e) {
      const to = { ArrowRight: at + 1, ArrowDown: at + 1, PageDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, PageUp: at - 1, Home: 0, End: N }[e.key];
      if (to === undefined) return;
      e.preventDefault(); walkTo(to);
      if (at) works[at - 1].pic.focus({ preventScroll: true }); else { intro.tabIndex = -1; intro.focus({ preventScroll: true }); }
    }
  };
  // Tab brings you along the wall too
  stage.addEventListener('focusin', e => {
    if (dragging || !e.target.matches(':focus-visible')) return;
    const w = works.find(w => w.el.contains(e.target)); walkTo(w ? w.i + 1 : 0);
  });
  for (const el of [stage, document.body, scene]) el.addEventListener('scroll', () => { el.scrollLeft = el.scrollTop = 0; });

  const settleSoon = (ms, always) => { clearTimeout(settle); settle = setTimeout(() => { const i = nearest(goal); at = i; if (always || Math.abs(stops[i].x - goal) < 80) walkTo(i); }, ms); };
  stage.addEventListener('wheel', e => {
    if (e.ctrlKey) return; e.preventDefault();
    const d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode ? 30 : 1);
    goal = clamp(goal + d * .62, 0, lastX()); at = nearest(goal); nearby(at); settleSoon(420, false); wake();
  }, { passive: false });

  let grab = null, draggedAt = -1e9;
  stage.addEventListener('pointerdown', e => {
    if (e.button || e.target.closest('#plan') || (e.pointerType === 'mouse' && e.target.closest('#intro')) || !e.isPrimary) return;
    grab = { id: e.pointerId, x: e.clientX, y: e.clientY, from: x, axis: 0, vel: 0, last: 0, t: performance.now() };
  });
  addEventListener('pointermove', e => {
    if (!grab || e.pointerId !== grab.id) return;
    const dx = e.clientX - grab.x, dy = e.clientY - grab.y;
    if (!grab.axis) {
      if (Math.hypot(dx, dy) < 7) return;
      grab.axis = e.pointerType !== 'mouse' && Math.abs(dy) > Math.abs(dx) ? 2 : 1; dragging = true; stage.classList.add('dragging'); clearTimeout(settle);
      grab.from = x; grab.x = e.clientX; grab.y = e.clientY; return;
    }
    const m = grab.axis === 1 ? dx : dy, now = performance.now(), dtm = Math.max(1, now - grab.t);
    grab.vel = mix(grab.vel, (m - grab.last) / dtm, .4); grab.last = m; grab.t = now;
    const S = view(x).S, want = grab.from - m / S, over = want < 0 ? want : want > lastX() ? want - lastX() : 0;
    goal = want - over * .7; wake();
  });
  const drop = e => {
    if (!grab || e.pointerId !== grab.id) return;
    if (grab.axis) {
      dragging = false; draggedAt = performance.now(); stage.classList.remove('dragging');
      const throwBy = performance.now() - grab.t > 90 ? 0 : -grab.vel * 300 / view(x).S, land = clamp(goal + throwBy, 0, lastX());
      let i = nearest(land); const s = nearest(grab.from);
      if (e.pointerType !== 'mouse' && i === s && Math.abs(grab.last) > 40 && Math.abs(grab.vel) > .15) i = clamp(s + (grab.last < 0 ? 1 : -1), 0, N);
      if (e.pointerType !== 'mouse' || Math.abs(stops[i].x - land) < 90) walkTo(i); else { goal = land; at = i; nearby(i); wake(); }
    }
    grab = null;
  };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  stage.addEventListener('dragstart', e => e.preventDefault());
  plan.addEventListener('click', e => { const r = plan.getBoundingClientRect(); walkTo(nearest((e.clientX - r.left) / r.width * planSpan)); });

  function resize() { const i = at; measure(); if (open) seatCaption(); at = i; x = goal = stops[i].x; v = 0; if (running) draw(); else { draw(); wake(); } }
  addEventListener('resize', resize);
  measure(); nearby(0);
  document.fonts.ready.then(resize);
  wake();
  if (/[?&]debug\b/.test(location.search)) window.__room = { get x() { return x; }, get running() { return running; }, works, stops: () => stops, walkTo };
})();

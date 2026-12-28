/* Observatory landing scene. The landscape is a static plate. All moving
   elements are projected in the browser, including the lathed hull. */
function createNightScene(host, motionEnabled) {
  const canvas = document.createElement('canvas');
  canvas.className = 'night-sky';
  host.append(canvas);
  const ctx = canvas.getContext('2d');
  const tau = Math.PI * 2;
  const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi);
  const mix = (a, b, ratio) => a + (b - a) * ratio;
  let width = 0, height = 0, density = 1;
  let moving = motionEnabled, visible = true, inFrame = true;
  let expanded = false, raf = 0, previous = 0, elapsed = 0;
  let pointerX = 0, pointerY = 0, drift = 0, lift = 0;
  const parent = host.parentNode;
  const surface = document.createElement('canvas');
  const hull = surface.getContext('2d');
  const veil = document.createElement('canvas');
  let aurora = true;
  let mobile = false;
  let sky = null;
  const lightDevice = navigator.connection?.saveData || navigator.deviceMemory <= 2;

  // Trace the far ridge in the 2172 × 724 landscape. Match the CSS cover
  // crop, including the different anchor used by the full-screen scene.
  function prepareSky() {
    const w = Math.max(width, height * 3), h = w / 3;
    const anchor = expanded ? (matchMedia('(max-aspect-ratio:1/1)').matches ? .74 : .60) : .73;
    const ox = (width - w) * anchor, oy = (height - h) * .849;
    const ridge = [[0,0],[.14,.24],[.185,.20],[.28,.39],[.35,.337],[.43,.45],
      [.49,.49],[.54,.545],[.60,.524],[.72,.62],[.80,.66],[.85,.639],[.92,.55],[.97,.29],[1,.35]];
    sky = new Path2D();
    sky.moveTo(0,0);
    for (const [u,v] of ridge) sky.lineTo(ox+w*u, oy+h*v);
    sky.lineTo(width,0);
    sky.closePath();
    if (!aurora) return;
    // Cache the two curtains. Per-frame work is one composited texture,
    // independent of the number of fine vertical rays or the device DPR.
    veil.width = Math.min(mobile ? 480 : 960, Math.ceil(width*1.16));
    veil.height = Math.min(310, Math.ceil(height*.65));
    const g = veil.getContext('2d');
    const breadth = clamp(width / height, .48, 1);
    const frequency = 8 + 4*breadth;
    g.globalCompositeOperation = 'lighter';
    for (const layer of [0,1]) {
      const light = g.createLinearGradient(0,0,0,1);
      light.addColorStop(0,'#715cff00');
      light.addColorStop(.45,layer ? '#8186e545' : '#45b5e630');
      light.addColorStop(.87,layer ? '#5ccff574' : '#2bf0ad99');
      light.addColorStop(.955,layer ? '#89dfff63' : '#74f5c89a');
      light.addColorStop(1,'#52ffd900');
      g.fillStyle = light;
      for (let i=0; i<veil.width; i++) {
        const u=i/veil.width, f=u*frequency+layer*1.8;
        const fold=Math.sin(f + .68*Math.cos(f*1.53));
        const base=(.52+breadth*(.105*fold+.025*Math.sin(2.7*f))+.16*u-layer*.12)*veil.height;
        const ray=(.56+.16*Math.cos(f*3)+.05*Math.sin(f*11))*veil.height;
        const falloff=Math.exp(-14*(u-.65)**2) * clamp((.966-u)*9,0,1);
        g.globalAlpha=falloff*(.41+.09*Math.sin(f*27)+.04*Math.sin(i*2.7));
        g.setTransform(1,0,-ray*.11,ray,i+ray*.11,base-ray);
        g.fillRect(0,0,1.2,1);
      }
    }
    // Crop the long rays with a feathered edge above the mountains.
    g.setTransform(1,0,0,1,0,0);
    const feather = g.createLinearGradient(0,0,0,veil.height);
    feather.addColorStop(0,'#0000');
    feather.addColorStop(.24,'#000');
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'destination-in';
    g.fillStyle = feather;
    g.fillRect(0,0,veil.width,veil.height);
  }

  function illuminateSky(time) {
    ctx.save();
    ctx.clip(sky);
    ctx.globalCompositeOperation='lighter';
    if(aurora) {
      const dx=width*(.02*Math.sin(time*.09)+drift*.013);
      ctx.globalAlpha=.86+.12*Math.sin(time*.24);
      ctx.drawImage(veil, dx-width*.08, height*(.036+.018*Math.sin(time*.16)+lift*.012),
        width*1.16,height*.65);
    }
    ctx.restore();
  }

  // Generate the same stars, airborne particles and water ripples on each load.
  let seed = 18713;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const specks = Array.from({ length: 175 }, () => ({
    x: random(), y: random(), phase: random() * tau, size: random()
  }));
  const ripples = Array.from({ length: 160 }, () => ({
    x: random() + random() - 1, y: random(), length: random(), phase: random() * tau
  }));

  function ellipse(g, x, y, rx, ry, color) {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, tau);
    g.fillStyle = color;
    g.fill();
  }

  function glow(g, x, y, rx, ry, color, strength) {
    g.save();
    g.translate(x, y);
    g.scale(rx, ry);
    const gradient = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    gradient.addColorStop(0, 'rgba(' + color + ',' + strength + ')');
    gradient.addColorStop(.35, 'rgba(' + color + ',' + strength * .39 + ')');
    gradient.addColorStop(1, 'rgba(' + color + ',0)');
    g.fillStyle = gradient;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  }

  // Paint the hull from its dorsal cap down toward the camera. The profile
  // is in model coordinates, with longitudinal stations sampled around Y.
  const profile = [
    [0,-80], [22,-79], [39,-76], [55,-70], [70,-61], [83,-48],
    [92,-46], [98,-42], [130,-37], [165,-32], [183,-28],
    [197,-22], [204,-18], [207,-15], [208,-11], [208,-6],
    [206,-2], [196,1], [193,5], [187,7], [172,8], [171,12],
    [165,14], [144,15], [138,18], [133,22], [125,25],
    [111,27], [102,32], [83,37], [78,41], [73,42], [69,45],
    [52,46], [47,50], [40,51], [38,54], [0,54]
  ];
  const polished = new Set([5, 7, 10, 13, 16, 18, 21, 24, 27, 30, 32, 35]);
  const recesses = new Set([6, 11, 14, 17, 20, 23, 26, 29, 31, 34]);
  const lights = new Set([15, 19, 22, 28, 33]);
  // Draw the specular bands once per ring. Only the seams and lights
  // need angular subdivision, so the rotating mesh stays inexpensive.
  const segments = 48;
  const ringCos = new Float64Array(segments + 1);
  const ringSin = new Float64Array(segments + 1);
  const slices = profile.map(() => new Float64Array(2 * (segments + 1)));

  // Rotating surface details share the same projection as the hull.
  function drawHull(pitch, rotation, time) {
    const sine = Math.sin(pitch), cosine = Math.cos(pitch);
    const g = hull;
    const scale = surface.width / 450;
    g.setTransform(scale, 0, 0, scale, surface.width/2, surface.height/2);
    g.clearRect(-225, -105, 450, 210);
    for (let j = 0; j <= segments; j++) {
      const theta = rotation + j / segments * tau;
      ringCos[j] = Math.cos(theta);
      ringSin[j] = Math.sin(theta);
    }
    for (let i = 0; i < profile.length; i++) {
      const [radius, y] = profile[i];
      const ring = slices[i];
      for (let j = 0; j <= segments; j++) {
        ring[j*2] = radius * ringCos[j];
        ring[j*2+1] = y * cosine - radius * ringSin[j] * sine;
      }
    }

    for (let i = 1; i < profile.length; i++) {
      const [radius, y] = profile[i];
      const last = slices[i - 1], ring = slices[i];
      const rim = Math.max(radius, profile[i - 1][0]);
      const metal = g.createLinearGradient(-rim, 0, rim, 0);
      const glass = i <= 5;
      const shades = glass
        ? ['#8bbdbc','#254952','#0c222a','#0c1d20','#21464a','#7ab3ac']
        : recesses.has(i)
        ? ['#426261','#17282c','#061418','#050e12','#16252a','#3e5350']
        : polished.has(i)
        ? ['#c4eee1','#739397','#24434b','#465053','#b3aa91','#deecd6']
        : ['#6f989a','#345557','#12282e','#0b2028','#3d4843','#79938b'];
      [0, .12, .36, .67, .87, 1].forEach((stop, k) => metal.addColorStop(stop, shades[k]));
      const [r0,y0] = profile[i-1];
      const dr = radius - r0, dy = y - y0;
      if (!radius) break;
      // The visible contour is formed by the common tangent of the two
      // projected ellipses. Paint the cap and the front arc together.
      const tangent = Math.asin(clamp(dr*sine/(dy*cosine), -1, 1));
      g.beginPath();
      g.ellipse(0, y*cosine, radius, radius*sine, 0, 0, tau);
      g.fillStyle = metal;
      g.fill();
      if (tangent >= Math.PI/2) continue;
      g.beginPath();
      g.ellipse(0, y0*cosine, r0, r0*sine, 0, -tangent, tangent-Math.PI, true);
      g.ellipse(0, y*cosine, radius, radius*sine, 0, tangent-Math.PI, -tangent);
      g.closePath();
      g.fill();
      const seams = new Path2D();
      for (let j=0; j<segments; j+=2) {
        if (ringSin[j+1]*dy*cosine <= dr*sine) continue;
        const a=2*j, b=a+4;
        seams.moveTo(last[a],last[a+1]);
        seams.lineTo(ring[a],ring[a+1]);
        if (j%4 && i>5) continue;
        g.beginPath();
        g.moveTo(last[a],last[a+1]);
        g.lineTo(last[b],last[b+1]);
        g.lineTo(ring[b],ring[b+1]);
        g.lineTo(ring[a],ring[a+1]);
        g.fillStyle = 'rgba(185,230,220,.048)';
        g.fill();
      }
      g.strokeStyle='#071b2266';
      g.lineWidth=.6;
      g.stroke(seams);
      if (lights.has(i)) {
        const step = i === 15 ? 1 : i === 28 ? 4 : 2;
        for (let j = 0; j < segments; j += step) {
          if (ringSin[j] < -.01 && i < 18) continue;
          const angle = rotation + j / segments * tau;
          const x = ring[2*j], py = ring[2*j+1];
          const major = i === 28 || (j%4 === 0 && i === 15);
          const amber = i === 15 || i === 28;
          const visibleWidth = Math.max(.18, Math.abs(ringSin[j]));
          g.save();
          g.translate(x, py);
          g.rotate(Math.atan2(sine * Math.cos(angle), Math.sin(angle)));
          const half = (major ? 5.5 : i === 15 ? 2.8 : 7) * visibleWidth;
          const glowColor = amber ? '255,181,84' : '119,242,225';
          glow(g, 0, 0, half*3, major ? 9 : 3, glowColor, major ? .93 : .5);
          g.fillStyle = amber ? '#ffe8b6' : '#bcf6e8';
          g.fillRect(-half, -1, half*2, major ? 2.6 : 1.2);
          g.restore();
        }
      }
    }
    // A sliding highlight stays within the metal silhouette as it banks.
    g.save();
    g.globalCompositeOperation = 'source-atop';
    const catchX = -106 + 39*Math.sin(time*.38) + 36*drift;
    const sheen = g.createLinearGradient(catchX-40,24,catchX+40,-5);
    sheen.addColorStop(0,'#a8caff00');
    sheen.addColorStop(.46,aurora ? '#7effd644' : '#ccccff33');
    sheen.addColorStop(.52,'#d2fff858');
    sheen.addColorStop(1,'#6dbaff00');
    g.fillStyle = sheen;
    g.fillRect(-210,-95,420,190);
    g.restore();
    // The view from below includes a recessed central light and a slim rim.
    const hubY = 54*cosine;
    ellipse(g, 0, hubY, 38, 38*sine, '#dcfff8');
    glow(g, 0, hubY, 78, 24, '148,255,235', .83);
    glow(g, 0, hubY, 52, 6, '244,255,248', .97);
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const side of [-1,1]) {
      const intensity = .6 + .22*Math.sin(time*1.4+side);
      glow(g, side*193, -7, 26, 4, '255,185,104', intensity);
    }
    g.restore();
  }

  // The base of the light column follows the surface of the lake, even
  // when the vehicle banks. Each tapered ray is faded into the mist.
  function drawBeam(x, y, radius, water, time) {
    const length = water - y;
    const spread = .59*radius;
    const glowStrength = .86 + .07*Math.sin(time*1.16);
    ctx.save();
    ctx.translate(x, y);
    ctx.globalCompositeOperation = 'lighter';
    function ray(start, end, widthAtTop, widthAtBottom, power) {
      const light=ctx.createLinearGradient(0,0,0,length);
      light.addColorStop(0,'rgba(198,255,246,'+power+')');
      light.addColorStop(.43,'rgba(117,221,218,'+power*.59+')');
      light.addColorStop(1,'rgba(91,187,193,0)');
      ctx.fillStyle=light;
      ctx.beginPath();
      ctx.moveTo(start-widthAtTop,0);
      ctx.lineTo(start+widthAtTop,0);
      ctx.lineTo(end+widthAtBottom,length);
      ctx.lineTo(end-widthAtBottom,length);
      ctx.closePath();
      ctx.fill();
    }
    for(let i=0;i<32;i++){
      const f = (i+1)/32;
      ray(0, 0, (.045+f*.13)*radius, f*spread, (.025-f*.021)*glowStrength);
    }
    for(let i=0;i<19;i++){
      const f = Math.sin(i*22.7+time*.12)*.9;
      ray(f*radius*.12,f*spread,.009*radius,.03*radius,.075);
    }
    glow(ctx, 0, 0, radius*.4, radius*.29, '116,247,237', .64);
    glow(ctx, 0, length*.52, spread*.86, length*.64, '70,201,199', .18);
    glow(ctx, 0, length, spread*1.5, radius*.093, '120,242,236', .38);
    const depth = height-water;
    // The footprint is an ellipse viewed from a low camera. Clip the
    // reflected light and expanding wave fronts to the near side of shore.
    ctx.beginPath();
    ctx.rect(-width,length,2*width,depth);
    ctx.clip();
    glow(ctx,0,length,spread*.56,depth*1.3,'113,247,222',.35);
    for(let i=0;i<3;i++){
      const age=(time*.18+i/3+.08)%1;
      ctx.beginPath();
      const reach=Math.min(depth,spread*.62);
      ctx.ellipse(0,length+reach*.10,spread*(.22+age),reach*(.08+age*.49),0,0,tau);
      ctx.lineWidth=.7+age*.4;
      ctx.strokeStyle='rgba(154,255,239,'+(.34*Math.sin(age*Math.PI))+')';
      ctx.stroke();
    }
    for(const ripple of ripples){
      const v = ripple.y;
      const py = length + v * depth;
      const px = spread*(ripple.x*(.6+v)+.048*Math.sin(ripple.phase+time*1.5));
      ctx.globalAlpha=(1-v)*(.26+.2*Math.sin(ripple.phase+time*1.8));
      ctx.fillStyle='#96dace';
      ctx.fillRect(px,py,(.03+ripple.length*.13)*radius,.7+v*.9);
    }
    ctx.restore();
  }

  function atmosphere(time, water) {
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    ctx.save();
    ctx.clip(sky);
    for(const p of specks){
      const x=p.x*width;
      const y=p.y*water*.76;
      const light=.52+.44*Math.sin(p.phase+time*(.45+p.size));
      ctx.globalAlpha=.68*light;
      ellipse(ctx,x,y,.38+p.size*.62,.38+p.size*.62,'#d7fafa');
      if(p.size>.95)glow(ctx,x,y,4.5,4.5,'141,233,223',.64);
    }
    ctx.restore();
    for(const p of specks){
      if(p.size>.82){
        const movement=18*Math.cos(time*.24+p.phase);
        const fogY=water-(.02+Math.abs(p.y-.4)*.4)*height;
        ctx.globalAlpha=.18;
        glow(ctx,p.x*width+movement,fogY,110+p.size*36,8+p.y*17,'108,199,194',.34);
      }
    }
    ctx.restore();
  }

  function render() {
    if(!width||!height)return;
    const time=elapsed;
    const narrow=width<=700 && !expanded;
    const radius=Math.min(height*(expanded ? .34 : .41),width*(expanded ? .26 : narrow ? .164 : .143));
    const focus=expanded ? .50 : narrow ? .782 : .724;
    const water=height*.849;
    const x=width*focus+radius*(Math.sin(time*.35)*.104+drift*.12);
    const y=height*(expanded ? .39 : narrow ? .55 : width <= 960 ? .506 : .441)+radius*(Math.sin(time*.68)*.045+lift*.07);
    const pitch=.21+.034*Math.cos(time*.42)-lift*.05;
    const bank=-.105+Math.sin(time*.35)*.038+drift*.055;
    const scale=radius/208;
    const beamX=x-Math.sin(bank)*54*Math.cos(pitch)*scale;
    const beamY=y+Math.cos(bank)*54*Math.cos(pitch)*scale;
    ctx.setTransform(density,0,0,density,0,0);
    ctx.clearRect(0,0,width,height);
    illuminateSky(time);
    atmosphere(time,water);
    glow(ctx,x,y,radius*1.8,radius*.83,'106,212,212',.19);
    drawBeam(beamX,beamY,radius,water,time);
    drawHull(pitch,time*.072,time);
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(bank);
    ctx.scale(scale,scale);
    ctx.drawImage(surface,-225,-105,450,210);
    ctx.globalCompositeOperation='lighter';
    glow(ctx,0,53*Math.cos(pitch),125,6,'157,250,255',.58);
    glow(ctx,0,53*Math.cos(pitch),37,13,'177,243,255',.66);
    ctx.restore();
  }

  function frame(now) {
    if(previous && now-previous < (lightDevice ? 48 : mobile ? 40 : 32)){
      raf=requestAnimationFrame(frame);
      return;
    }
    const dt=previous?Math.min((now-previous)/1000,.08):0;
    previous=now;
    elapsed+=dt;
    const ease=1-Math.exp(-dt*3.2);
    drift=mix(drift,pointerX,ease);
    lift=mix(lift,pointerY,ease);
    render();
    raf=requestAnimationFrame(frame);
  }
  function sync(){
    cancelAnimationFrame(raf);
    previous=0;
    if(!visible||(!inFrame&&!expanded)||document.hidden)return;
    if(moving)raf=requestAnimationFrame(frame);
    else render();
  }
  function resize(){
    width=host.clientWidth;
    height=host.clientHeight;
    if(!width||!height)return;
    mobile=width<=700 || lightDevice;
    const budget=mobile ? 950000 : 2500000;
    density=Math.min(window.devicePixelRatio||1, mobile ? 1.6 : 2, 2300/width,
      Math.sqrt(budget/(width*height)));
    prepareSky();
    // Render at the size needed on screen, with extra samples for fine lights.
    const detail = expanded || (width >= 950 && density > 1) ? 2 : width < 680 ? 1 : 1.5;
    surface.width=450*detail;
    surface.height=210*detail;
    canvas.width=Math.round(width*density);
    canvas.height=Math.round(height*density);
    render();
  }
  function follow(event) {
    if(!visible||!moving||event.pointerType==='touch'||(!inFrame&&!expanded))return;
    const bounds=canvas.getBoundingClientRect();
    pointerX=clamp(2*(event.clientX-bounds.left)/width-1,-1,1);
    pointerY=clamp(2*(event.clientY-bounds.top)/height-1,-1,1);
  }
  function center(){pointerX=0;pointerY=0}
  parent.addEventListener('pointermove',follow);
  parent.addEventListener('pointerleave',center);
  host.addEventListener('pointermove',event=>{if(expanded)follow(event)});
  host.addEventListener('pointerleave',center);
  ObservatoryRuntime.observeSize(host,resize);
  new IntersectionObserver(([entry])=>{
    inFrame=entry.isIntersecting;
    sync();
  }).observe(host);
  document.addEventListener('visibilitychange',sync);
  return {
    setAurora(enabled){
      aurora=enabled;
      if(aurora)prepareSky();
      render();
    },
    setMotion(enabled){moving=enabled;sync()},
    setVisible(enabled){visible=enabled;sync()},
    expand(enabled){expanded=enabled;center();resize();sync()}
  };
}

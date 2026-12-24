import bpy, math, random, sys
from mathutils import Vector
def mat(name,col,rough=.8,metal=0,emit=None,strength=0,trans=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    if emit:b.inputs['Emission Color'].default_value=(*emit,1);b.inputs['Emission Strength'].default_value=strength
    if trans:b.inputs['Transmission Weight'].default_value=trans
    return m
def scene(variant,mode,out,w=760,h=1000,samples=96,seed=1):
    bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;R=random.Random(variant*7+3);L_=random.Random(variant*11+5)
    lit=mode=='lit';day=mode=='day'
    M=dict(wall=mat('wall',(.80,.77,.72),.9),slab=mat('slab',(.88,.86,.82),.75),dark=mat('dark',(.10,.10,.10),.45,.6),
      glass=mat('glass',(.035,.045,.05),.06),frame=mat('frame',(.55,.52,.47),.5),shut=mat('shut',(.70,.66,.58),.8),
      aw=mat('aw',[(.030,.17,.105),(.035,.105,.40),(.60,.17,.05)][variant%3],.95),lit1=mat('lit1',(.9,.6,.3),.6,0,(1,.44,.12),2.6),lit2=mat('lit2',(.9,.6,.3),.6,0,(1,.50,.18),1.5),
      leaf=mat('leaf',(.07,.13,.05),.9),pot=mat('pot',(.42,.18,.09),.9),stone=mat('stone',(.46,.43,.39),.6))
    buf={}
    J=random.Random(5)
    def box(x,y,z,a,b,c,m,rx=0):
        if min(abs(a),abs(b),abs(c))>.1:
            e=[J.uniform(.002,.012) for _ in range(6)];x-=e[0];y-=e[1];z-=e[2];a+=e[0]+e[3];b+=e[1]+e[4];c+=e[2]+e[5]
        v,f=buf.setdefault(m,([],[]));n=len(v);co,si=math.cos(rx),math.sin(rx)
        for dx in(0,a):
            for dy in(0,b):
                for dz in(0,c):v.append((x+dx,y+dy*co-dz*si,z+dy*si+dz*co))
        for q in((0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)):f.append([n+i for i in q])
    def plant(x,y,z,s):
        box(x-.16*s,y-.16*s,z,.32*s,.32*s,.32*s,'pot')
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3,radius=.36*s,location=(x,y,z+.62*s));o=bpy.context.object;o.scale=(1,1,1.15)
        t=bpy.data.textures.new('t','CLOUDS');t.noise_scale=.16;md=o.modifiers.new('d','DISPLACE');md.texture=t;md.strength=.34*s;o.data.materials.append(M['leaf'])
    W=[12.6,14.4,11.4][variant];D=11;bays=[3,4,3][variant];F=[4,4,3][variant];back=[1,2,1][variant];fh=3.05;pil=3.3;bw=W/bays
    # front is y=0, looking toward +y
    def windows(z,x0,x1,y,n,face_lit):
        b=(x1-x0)/n
        for i in range(n):
            cx=x0+b*i;ww=b*.68;ox=cx+b*.16;hh=2.35
            on=lit and L_.random()<face_lit
            box(ox,y-.02,z+.04,ww,.05,hh,'lit1' if on and L_.random()<.6 else 'lit2' if on else 'glass')
            for k in range(4 if ww>2.6 else 3):
                kk=(3 if ww>2.6 else 2);box(ox+(ww-.07)*k/kk,y-.07,z+.04,.07,.07,hh,'frame')
            box(ox-.02,y-.08,z+.04,ww+.04,.08,.07,'frame');box(ox-.02,y-.08,z+hh-.02,ww+.04,.08,.07,'frame')
            s=R.choice([0,0,.35,.7,1.2,0]);s=min(s,.35) if on else s
            if s:box(ox+.03,y-.055,z+hh+.02-s,ww-.06,.05,s,'shut')
    def wallwith(z,x0,x1,y,n,H):  # wall in strips around openings
        b=(x1-x0)/n
        box(x0,y,z,x1-x0,.25,H,'wall')
        for i in range(n+1):
            a=x0+b*i-(b*.16 if i else 0);e=x0+b*i+(b*.16 if i<n else 0);box(a,y-.16,z,e-a,.17,H,'wall')
        box(x0,y-.16,z+2.42,x1-x0,.17,H-2.42,'wall')
    # pilotis
    for i in range(bays+1):
        for yy in(.35,4.2,8.4):box(min(max(i*bw-.18,0),W-.36),yy,0,.36,.42,pil,'slab')
    box(.8,3.6,0,W-1.6,D-3.8,pil,'stone');box(W*.38,3.54,0,W*.24,.08,2.5,'lit1' if lit else 'glass');box(W*.10,3.54,.9,W*.2,.08,1.5,'glass');box(-.0,0,pil-.22,W,D,.22,'slab')
    z=pil
    def balcony(z,x0,x1,yb,dep,style):
        box(x0,yb-dep,z-.17,x1-x0,dep+.2,.17,'slab')
        y=yb-dep+.05;ln=x1-x0
        if style=='solid':box(x0,y-.03,z,ln,.09,.86,'slab');box(x0,y,z+.94,ln,.04,.04,'dark')
        else:
            box(x0,y,z+.98,ln,.045,.045,'dark');box(x0,y,z+.08,ln,.03,.03,'dark')
            k=int(ln/.125)
            for i in range(k+1):box(x0+(ln-.018)*i/k,y+.01,z,.018,.018,1.0,'dark')
        for xx in(x0,x1-.045):
            if style=='solid':box(xx-.02,y,z,.09,dep-.1,.86,'slab')
            else:
                box(xx,y,z+.98,.045,dep-.05,.045,'dark')
                for i in range(1,int(dep/.125)):box(xx+.01,y+i*.125,z,.018,.018,1.0,'dark')
    style=['rail','solid','rail'][variant]
    for f in range(F):
        inset=.0
        wallwith(z,0,W,1.35,bays,fh);windows(z,0,W,1.35-.02,bays,.66)
        box(0,1.35,z,.25,D-1.35,fh,'wall');box(W-.25,1.35,z,.25,D-1.35,fh,'wall');box(.2,D-.25,z,W-.4,.25,fh,'wall');box(0,1.35,z+fh-.2,W,D-1.35,.2,'slab')
        # side windows (visible right side)
        for j,yy in enumerate((3.2,6.4,8.9)):
            on=lit and L_.random()<.5;box(W-.01,yy,z+.95,.03,1.15 if j else .7,1.3,'lit2' if on else 'glass');box(W-.02,yy-.06,z+.87,.09,1.27 if j else .82,.07,'slab')
        balcony(z,0 if variant!=2 else 0,W,1.35,1.55,style if not(variant==1 and f%2) else 'rail')
        # party divider
        if bays==4:box(W/2-.05,-.1,z,.1,1.3,2.2,'slab')
        for i in range(bays):
            if R.random()<[.55,.42,.5][variant]:
                L=R.choice([1.25,1.5]);box(i*bw+.12,1.12,z+2.62,bw-.24,-L,.035,'aw',.50);
            if R.random()<.5:plant(i*bw+R.uniform(.4,bw-.4),.42,z,R.uniform(.7,1.05))
        z+=fh
    # retire floors, set back
    y=1.35
    for b_ in range(back):
        y0=y;y+=2.1;i0=.0 if b_==0 else 1.4
        box(0 if b_==0 else 0,y0-.02,z-.02,W,.1,.02,'slab')
        n=bays if b_==0 else bays-1
        wallwith(z,i0,W-i0,y,n,fh-.1);windows(z,i0,W-i0,y-.02,n,.7)
        box(i0,y,z,.25,D-y,fh-.1,'wall');box(W-i0-.25,y,z,.25,D-y,fh-.1,'wall');box(i0-.3,y-.75,z+fh-.1,W-2*i0+.6,D-y+.75,.2,'slab')
        on=lit and L_.random()<.7;box(W-i0-.01,y+2,z+.95,.03,1.3,1.3,'lit2' if on else 'glass')
        e0=.05 if b_==0 else i0-1.2;balcony(z,e0,W-e0,y0+(.05 if b_==0 else .2),.12,'rail')
        for i in range(4):plant(R.uniform(.6,W-.6) if b_==0 else R.uniform(1.6,W-1.6),y0+.45,z,R.uniform(.8,1.3))
        # pergola
        if b_==0:
            px=W*.58
            for a in(0,W*.34):box(px+a,y0+.35,z,.09,.09,2.5,'dark')
            for q in range(9):box(px+q*W*.34/8,y0+.25,z+2.5,.06,1.95,.09,'frame')
        z+=fh+.1
    # roof
    box(W*.30,y+2.6,z,3.1,3.0,2.3,'wall');box(W*.30-.15,y+2.45,z+2.3,3.4,3.3,.14,'slab')
    for q in range(2 if variant!=2 else 1):
        x=W*.66+q*1.9;box(x,y+1.6,z+.35,1.15,1.9,.07,'glass',.62);bpy.ops.mesh.primitive_cylinder_add(radius=.27,depth=1.35,location=(x+.57,y+3.3,z+1.75),rotation=(0,math.pi/2,0),vertices=32);bpy.context.object.data.materials.append(M['slab'])
        for a in(0,1.08):box(x+a,y+3.2,z,.05,.05,1.5,'dark')
    ax=W*.36;box(ax,y+3.6,z+2.4,.04,.04,2.6,'dark')
    for q,l in((4.6,1.3),(4.3,1.0),(4.0,1.5)):box(ax-l/2,y+3.6,z+q,l,.025,.025,'dark')
    for k,(v,f) in buf.items():
        me=bpy.data.meshes.new(k);me.from_pydata(v,[],f);o=bpy.data.objects.new(k,me);S.collection.objects.link(o);me.materials.append(M[k])
        if k in('slab','wall','stone'):
            bv=o.modifiers.new('b','BEVEL');bv.width=.018;bv.segments=2
    # recalc normals
    import bmesh
    for o in S.objects:
        if o.type=='MESH' and o.name in buf:
            bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(o.data);bm.free()
    bpy.ops.mesh.primitive_plane_add(size=400,location=(0,0,0));bpy.context.object.is_shadow_catcher=True
    sun=bpy.data.lights.new('s','SUN');sun.energy=3.9 if day else .55;sun.angle=.03;sun.color=(1,.70,.46) if day else (.62,.55,1);so=bpy.data.objects.new('s',sun);S.collection.objects.link(so)
    so.rotation_euler=Vector((.60,.66,-.92)).to_track_quat('-Z','Y').to_euler()
    wd=bpy.data.worlds.new('w');S.world=wd;wd.use_nodes=True;bg=next(n for n in wd.node_tree.nodes if n.type=='BACKGROUND');bg.inputs[0].default_value=(.95,.66,.66,1) if day else (.30,.20,.46,1);bg.inputs[1].default_value=.62 if day else .42
    cam=bpy.data.cameras.new('c');cam.type='ORTHO';co=bpy.data.objects.new('c',cam);S.collection.objects.link(co);S.camera=co
    d=Vector((-.40,.90,-.17)).normalized();tgt=Vector((W/2+1.3,3,12.4));co.location=tgt-d*80;co.rotation_euler=d.to_track_quat('-Z','Y').to_euler();cam.ortho_scale=33;cam.clip_end=300
    S.render.engine='CYCLES';S.cycles.samples=samples;S.cycles.use_denoising=True;S.cycles.max_bounces=6;S.render.film_transparent=True
    S.render.resolution_x=w;S.render.resolution_y=h;S.render.image_settings.file_format='PNG';S.render.image_settings.color_mode='RGBA'
    S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast';S.view_settings.exposure=.25
    S.render.filepath=out;bpy.ops.render.render(write_still=True)

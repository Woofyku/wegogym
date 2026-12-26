"""Le badge d'un palier, « la corne pousse » : un cheval taillé dans le métal sort d'un disque de fonte, sa corne grandit à chaque palier.
Une image par division (un disque de plus sur la barre) : <dossier>/<marche>.png. Lancé par scripts/build-badges.mjs."""
import bpy,math,os,random,sys
from mathutils import Vector
OUT,SIZE,SAMPLES=sys.argv[1],int(sys.argv[3]),int(sys.argv[4]);THREADS=max(1,(os.cpu_count() or 4)//2)
def reset(size,samples):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=samples;sc.cycles.use_denoising=True;sc.cycles.max_bounces=8;sc.render.film_transparent=True
    sc.render.resolution_x=sc.render.resolution_y=size;sc.render.image_settings.color_mode='RGBA';sc.view_settings.view_transform='Khronos PBR Neutral';sc.render.threads_mode='FIXED';sc.render.threads=THREADS
    w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;nt=w.node_tree
    # studio : grand dégradé + bandes lumineuses, visibles seulement dans les reflets
    bg=nt.nodes['Background'];bg.inputs[0].default_value=(.55,.57,.68,1);bg.inputs[1].default_value=.6
    def panel(loc,sx,sy,e,col=(1,1,1)):
        l=bpy.data.lights.new('p','AREA');l.shape='RECTANGLE';l.size=sx;l.size_y=sy;l.energy=e;l.color=col;o=bpy.data.objects.new('p',l);o.location=loc;sc.collection.objects.link(o);o.rotation_euler=(Vector((0,0,0))-o.location).to_track_quat('-Z','Y').to_euler();return o
    panel((-4,-5,5),2.2,3.5,780);panel((5,-3.5,1.5),1.0,5,340,(.86,.88,1));panel((0,-1,6),5,1.2,300);panel((-3,3,-3),3,3,160,(.75,.7,1));panel((3.5,-6,-3),3,1,90)
    cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));sc.collection.objects.link(cam);sc.camera=cam;cam.data.lens=100;cam.location=(0,-9.6,0.0);cam.rotation_euler=(math.pi/2,0,0)
    return sc,cam
def mat(name,col,metal=1.0,rough=.3,bevel=.02,bump=0,scale=30,coat=0,emit=0,trans=0,ior=1.45,irid=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;b=nt.nodes['Principled BSDF'];i=b.inputs
    i['Base Color'].default_value=(*col,1);i['Metallic'].default_value=metal;i['Roughness'].default_value=rough;i['IOR'].default_value=ior
    if trans:i['Transmission Weight'].default_value=trans
    if coat:i['Coat Weight'].default_value=coat;i['Coat Roughness'].default_value=.06
    if irid:i['Thin Film Thickness'].default_value=irid
    if emit:i['Emission Color'].default_value=(*col,1);i['Emission Strength'].default_value=emit
    n=None
    if bevel:
        bv=nt.nodes.new('ShaderNodeBevel');bv.samples=4;bv.inputs['Radius'].default_value=bevel;n=bv.outputs[0]
    if bump:
        t=nt.nodes.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=scale;t.inputs['Detail'].default_value=6
        bp=nt.nodes.new('ShaderNodeBump');bp.inputs['Strength'].default_value=bump;bp.inputs['Distance'].default_value=.05
        nt.links.new(t.outputs[0],bp.inputs['Height'])
        if n:nt.links.new(n,bp.inputs['Normal'])
        n=bp.outputs[0]
        r=nt.nodes.new('ShaderNodeMapRange');r.inputs['To Min'].default_value=max(.05,rough-.12);r.inputs['To Max'].default_value=min(1,rough+.18);nt.links.new(t.outputs[0],r.inputs['Value']);nt.links.new(r.outputs[0],i['Roughness'])
    if n:nt.links.new(n,i['Normal'])
    return m
def srgb(h):
    c=[int(h[k:k+2],16)/255 for k in(0,2,4)];return tuple(x/12.92 if x<=.04045 else((x+.055)/1.055)**2.4 for x in c)
def lathe(name,profile,m,seg=128,smooth=True):
    """profile : (rayon, profondeur) ; l'axe regarde la caméra (−y devant)."""
    v=[];f=[];n=len(profile)
    for s in range(seg):
        a=2*math.pi*s/seg
        for r,d in profile:v.append((r*math.cos(a),-d,r*math.sin(a)))
    for s in range(seg):
        for k in range(n-1):
            a,b=s*n+k,((s+1)%seg)*n+k;f.append((a,b,b+1,a+1))
    me=bpy.data.meshes.new(name);me.from_pydata(v,[],f);me.validate();me.update();o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o);me.materials.append(m)
    bpy.context.view_layer.objects.active=o;o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT')
    if smooth:bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))
    o.select_set(False);return o
def obj(f,m,faces=None,flat=True):
    bpy.ops.wm.obj_import(filepath=f'{OUT}/{f}',up_axis='Y',forward_axis='NEGATIVE_Z');o=bpy.context.selected_objects[0];o.data.materials.clear();o.data.materials.append(m)
    if faces:
        d=o.modifiers.new('d','DECIMATE');d.ratio=faces/(len(o.data.polygons)*2);d.use_symmetry=True;d.symmetry_axis='X';bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier='d')
    for p in o.data.polygons:p.use_smooth=not flat
    return o
def render(path):
    bpy.context.scene.render.filepath=f'{OUT}/{path}';bpy.ops.render.render(write_still=True)

tier=int(sys.argv[2]);sc,cam=reset(SIZE,SAMPLES)
random.seed(4)
C=[('B06234','3a1c0e',.34,.35),('DDE2EC','4a5168',.2,.0),('F0B73A','6a3d06',.17,.0),('B9EFE9','0f5560',.16,.0),('6DB6FF','1239a0',.08,.0),('F4EEFF','6a2be0',.14,.0)][tier]
metal=mat('metal',srgb(C[0]),rough=C[2],bevel=.01,bump=C[3]*.5,scale=9,irid=(420 if tier==5 else 0),coat=(.6 if tier>=4 else 0),metal=(1 if tier<4 else .72 if tier==4 else .55))
mane=mat('mane',srgb(C[1]),rough=.34 if tier<4 else .16,metal=.75 if tier<5 else .45,bevel=.01,coat=.4)
iron=mat('iron',srgb('161b45' if tier<5 else '1d1440'),metal=.35,rough=.5,bevel=.02,bump=.25,scale=60)
trim=metal if tier!=5 else mat('trim',srgb('F2BE4A'),rough=.16,bevel=.01)
horn=mat('horn',srgb(C[0] if tier<5 else 'FFC94F'),rough=.14,bevel=.006)
# disque de fonte bleu nuit, cerclé du métal du palier
lathe('plate',[(0,.0),(.98,.0),(1.0,.05),(1.02,.05),(1.02,-.16),(0,-.16)],iron)
lathe('ring',[(1.0,-.1),(1.0,.13),(1.04,.17),(1.2,.17),(1.26,.11),(1.26,-.14),(1.0,-.14)],trim)
if tier>=1: # moletage du bord
    n=60
    for k in range(n):
        a=2*math.pi*k/n;bpy.ops.mesh.primitive_cube_add(size=1,location=(1.12*math.cos(a),-.175,1.12*math.sin(a)),rotation=(0,-a,0));o=bpy.context.object;o.scale=(.1,.045,.045);o.data.materials.append(mane if tier<5 else trim)
def blade(a,r0,r1,w,th,m,y,skew=0):
    """Lame facettée qui rayonne derrière le disque."""
    L=r1-r0;v=[(0,0,0),(-w,0,L*.42),(0,0,L),(w,0,L*.42),(0,-th,L*.4),(0,th,L*.4)]
    f=[(0,1,4),(1,2,4),(2,3,4),(3,0,4),(1,0,5),(2,1,5),(3,2,5),(0,3,5)]
    me=bpy.data.meshes.new('b');me.from_pydata([(x+skew*z,yy,z+r0) for x,yy,z in v],[],f);me.update();o=bpy.data.objects.new('b',me);sc.collection.objects.link(o);me.materials.append(m);o.location=(0,y,0);o.rotation_euler=(0,math.pi/2-a,0)
    return o
if tier==2:
    for k in range(28):blade(2*math.pi*k/28,1.05,1.52 if k%2 else 1.4,.1,.07,metal,.1)
if tier==3: # ailes de plumes
    for s in(-1,1):
        for row,(n,r1,w) in enumerate([(7,2.05,.16),(6,1.74,.14),(5,1.48,.12)]):
            for k in range(n):
                a=math.radians(-20+k*12+row*5);a=a if s>0 else math.pi-a;blade(a,.95,r1-.045*abs(k-3)**1.3,w,.05,metal if row!=1 else mane,.2-.09*row)
if tier>=4:
    crystal=mat('cr',srgb('8CC8FF' if tier==4 else 'A06BFF'),metal=.25,rough=.05,bevel=.006,coat=1,trans=.35,ior=1.9)
    dark=mat('cr2',srgb('2F62E8' if tier==4 else '5B21D6'),metal=.45,rough=.08,bevel=.006,coat=1)
    n=30
    for k in range(n):
        a=math.radians(-28+236*k/(n-1));up=.5+.5*math.sin(a);l=1.36+.62*up**1.5*(.55+.45*abs(math.sin(k*2.4)))+random.uniform(-.03,.06);blade(a,.9,l,.1+.05*random.random(),.09,crystal if k%2 else dark,.12+.08*(k%3),random.uniform(-.06,.06))
if tier==5: # ailes blanches sous les cristaux
    for s in(-1,1):
        for k in range(6):
            a=math.radians(-20+k*12);a=a if s>0 else math.pi-a;blade(a,.95,1.98-.05*abs(k-3)**1.4,.14,.05,metal,.02)
# tête
piv=bpy.data.objects.new('p',None);sc.collection.objects.link(piv)
h=obj('head.obj',metal,1000);m=obj('mane.obj',mane,800)
k=1.82
for o in(h,m):o.parent=piv
# corne : torsade qui s'allonge
L=[0,.12,.24,.38,.55,.74][tier]
if L:
    base=Vector((0,.9,.2));d=Vector((0,.83,.56)).normalized();R=.062+.02*min(1,L*1.4);N=max(16,int(150*L));S=48;v=[];f=[]
    ux=Vector((1,0,0));uy=d.cross(ux)
    for i in range(N+1):
        t=i/N;r=R*(1-t)**.8+.003
        for s in range(S):
            a=2*math.pi*s/S;tw=1-.26*abs(math.sin((a+t*L*20)/2))**6;p=base+d*(t*L)+(ux*math.cos(a)+uy*math.sin(a))*r*tw;v.append((p.x,-p.z,p.y))
    for i in range(N):
        for s in range(S):f.append((i*S+s,i*S+(s+1)%S,(i+1)*S+(s+1)%S,(i+1)*S+s))
    me=bpy.data.meshes.new('horn');me.from_pydata(v,[],f);me.update();o=bpy.data.objects.new('horn',me);sc.collection.objects.link(o);me.materials.append(horn);o.parent=piv
    for p in me.polygons:p.use_smooth=True
piv.scale=(k,)*3;piv.rotation_euler=(math.radians(6),0,math.radians(-52));piv.location=(.34,-.62,-1.18)
# l'encolure s'arrête sur l'anneau
bpy.context.view_layer.update()
bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=1.0,depth=6,rotation=(math.pi/2,0,0));cy=bpy.context.object
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,0,2.33));cb=bpy.context.object;cb.scale=(6,6,4.7)
for o in(h,m):
    b=o.modifiers.new('b','BOOLEAN');b.operation='INTERSECT';b.solver='EXACT'
mo=cy.modifiers.new('u','BOOLEAN');mo.operation='UNION';mo.object=cb;mo.solver='EXACT';bpy.context.view_layer.objects.active=cy;bpy.ops.object.modifier_apply(modifier='u')
cb.hide_render=True;cy.hide_render=True;cb.hide_set(True)
for o in(h,m):o.modifiers['b'].object=cy
# la barre : un disque de plus par division, de chaque côté
bar=mat('bar',srgb('D7DBE4'),rough=.22,bevel=.01) if tier!=5 else trim
def cyl(x,r,w,m):
    bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=r,depth=w,location=(x,-.95,-1.12),rotation=(0,math.pi/2,0));o=bpy.context.object;o.data.materials.append(m);bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))
    b=o.modifiers.new('bv','BEVEL');b.width=.02;b.segments=3
    return o
cyl(0,.045,2.3,bar)
for s in(-1,1):cyl(s*.5,.085,.06,bar)
cam.location=(0,-10.5,.3 if tier>=3 else .02);cam.data.lens=90 if tier>=3 else 102 if tier==2 else 112
for div in((1,2,3) if tier<5 else (3,)):
    load=[o for s in(-1,1) for o in [cyl(s*(.6+q*.135),.29,.115,metal if q%2==0 else iron) for q in range(div)]+[cyl(s*(.6+div*.135-.01),.08,.07,bar)]]
    render(f'{tier*3+div-1 if tier<5 else 15}.png')
    for o in load:bpy.data.objects.remove(o)

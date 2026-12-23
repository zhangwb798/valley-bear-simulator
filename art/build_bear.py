"""Author the brown bear in Blender and pack its mesh and bone poses for WebGL 1."""
import base64
import json
import math
import random
from pathlib import Path

import bpy
import bmesh
import numpy as np
from mathutils import Vector, noise, Matrix

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "assets"
OUT.mkdir(exist_ok=True)
rng = random.Random(148)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 24
clamp = lambda x: min(1, max(0, x))

# Construction coordinates: right, height, forward. Blender's up axis is Z.
def B(x,h,f): return Vector((x,-f,h))
def G(v): return (v.x,v.z,-v.y)
def mix(a,b,t): return tuple(x+(y-x)*t for x,y in zip(a,b))
def smooth(a,b,x):
    t=clamp((x-a)/(b-a))
    return t*t*(3-2*t)
def active(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active=obj
def mesh(name,verts,faces):
    m=bpy.data.meshes.new(name)
    m.from_pydata(verts,[],faces)
    m.update()
    bm=bmesh.new()
    bm.from_mesh(m)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    bm.to_mesh(m)
    bm.free()
    o=bpy.data.objects.new(name,m)
    scene.collection.objects.link(o)
    return o
def mat(name,color):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*color,1)
    m.use_nodes=True
    p=m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value=(*color,1)
    p.inputs["Roughness"].default_value=.81
    return m
coat=mat("Guard hair • umber and honey",(.26,.14,.068))
vc=coat.node_tree.nodes.new("ShaderNodeVertexColor")
vc.layer_name="Coat"
coat.node_tree.links.new(vc.outputs["Color"],coat.node_tree.nodes.get("Principled BSDF").inputs["Base Color"])
leather=mat("Nose leather",(.033,.025,.021))
eye=mat("Deep amber iris",(.14,.065,.023))
pupil=mat("Pupil and nostril",(.012,.009,.008))
glint=mat("Corneal reflection",(.78,.76,.62))
horn=mat("Claw keratin",(.12,.082,.046))
lip=mat("Lip crease",(.075,.048,.034))

def loft(name,rings,axis,n=28):
    verts=[]
    faces=[]
    for j,(cx,h,f,rx,other) in enumerate(rings):
        for i in range(n):
            a=2*math.pi*i/n
            delta=other*math.sin(a)
            verts.append(B(cx+rx*math.cos(a),h+(delta if axis=="forward" else 0),f+(delta if axis=="height" else 0)))
        if j:
            for i in range(n):
                k=(i+1)%n
                faces.append(((j-1)*n+i,(j-1)*n+k,j*n+k,j*n+i))
    faces.extend([tuple(reversed(range(n))),tuple(range(len(verts)-n,len(verts)))])
    obj=mesh(name,verts,faces)
    mod=obj.modifiers.new("Sculpted contour","SUBSURF")
    mod.levels=2
    active(obj)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    return obj

# Longitudinal sections capture the sloping croup, high withers, dish in
# the forehead, cheekbone and tapered muzzle in a single continuous surface.
profile=[
 (-1.58,1.05,1.14,.09),(-1.54,.76,1.48,.31),(-1.38,.54,1.70,.49),
 (-1.07,.51,1.78,.61),(-.66,.53,1.72,.65),(-.20,.53,1.72,.65),
 (.08,.52,1.92,.65),(.33,.48,2.04,.65),(.51,.48,2.02,.61),
 (.67,.59,1.89,.545),(.81,.79,1.75,.49),(.96,.92,1.76,.49),
 (1.12,.98,1.80,.50),(1.31,.99,1.73,.465),(1.45,1.025,1.60,.39),
 (1.55,1.025,1.49,.32),(1.68,1.055,1.435,.265),
 (1.79,1.075,1.405,.210),(1.86,1.12,1.38,.163),(1.9,1.19,1.33,.10)]
body=loft("Brown bear • continuous sculpt",[(0,(lo+hi)/2,f,r,(hi-lo)/2) for f,lo,hi,r in profile],"forward")
parts=[body]
legs=[]
for side in (-1,1):
    for fore in (False,True):
        if fore:
            sections=[(1.61,.37,.35,.29,.37),(1.37,.43,.40,.32,.36),
              (1.05,.48,.38,.27,.315),(.78,.48,.30,.216,.23),(.57,.48,.34,.18,.19),
              (.31,.48,.40,.15,.15),(.19,.48,.48,.165,.20),(.12,.48,.55,.20,.28),
              (.047,.48,.55,.195,.255),(.024,.48,.54,.15,.205)]
        else:
            sections=[(1.49,.37,-.98,.34,.43),(1.21,.45,-1.01,.36,.44),
              (.94,.47,-.92,.28,.36),(.73,.48,-.79,.23,.28),(.53,.49,-.93,.17,.23),
              (.34,.49,-1.10,.14,.175),(.20,.49,-1.10,.14,.16),(.13,.49,-.99,.18,.27),
              (.045,.49,-.94,.195,.295),(.022,.49,-.94,.14,.22)]
        parts.append(loft("Limb sculpt",[(cx*side,h,f,rx,rz) for h,cx,f,rx,rz in sections],"height",22))
        legs.append((side,fore))

def oval(name,x,h,f,rx,rh,rf,material=None,lean=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=12,location=B(x,h,f))
    o=bpy.context.object
    o.name=name
    for v in o.data.vertices:
        a,b,c=v.co
        v.co=(a*rx+lean*c*rh,b*rf,c*rh)
    if material:o.data.materials.append(material)
    for p in o.data.polygons:p.use_smooth=True
    return o

for side in (-1,1):
    # Round ears have a flattened, forward-facing cup and a thicker outer rim.
    parts.append(oval("Ear base",side*.345,1.764,1.075,.152,.178,.094,lean=side*.26))
    parts.append(oval("Supraorbital ridge",side*.300,1.514,1.405,.097,.073,.14,lean=side*.16))

active(body)
for o in parts:o.select_set(True)
bpy.ops.object.join()
body.data.remesh_voxel_size=.031
bpy.ops.object.voxel_remesh()
for kind,settings in [("SMOOTH",dict(factor=.68,iterations=4)),("DECIMATE",dict(ratio=.46))]:
    m=body.modifiers.new(kind,kind)
    for k,v in settings.items():setattr(m,k,v)
    bpy.ops.object.modifier_apply(modifier=m.name)
body.data.materials.clear()
body.data.materials.append(coat)
for p in body.data.polygons:p.use_smooth=True

def coat_color(x,h,f):
    side=abs(x)
    n=noise.fractal(Vector((x*3.4,f*2.6,h*3.8)),1.1,2,3)
    base=mix((.25,.154,.104),(.46,.303,.192),smooth(.45,1.76,h))
    saddle=math.exp(-((f-.20)/.73)**2)*smooth(.93,1.88,h)
    base=mix(base,(.605,.464,.32),saddle*.87)
    base=mix(base,(.205,.136,.095),(1-smooth(.15,.8,h))*.83)
    cheek=smooth(.73,1.23,f)*smooth(.09,.36,side)*smooth(1.62,1.27,h)
    base=mix(base,(.51,.345,.218),cheek*.7)
    muzzle=smooth(1.4,1.79,f)
    base=mix(base,(.67,.493,.337),muzzle*.9)
    sock=math.exp(-((f-1.49)/.125)**2-((h-1.49)/.083)**2)*smooth(.22,.32,side)
    base=mix(base,(.19,.124,.086),sock*.85)
    factor=1+.115*n+.027*math.sin(f*32+h*17+3*n)
    return tuple(clamp(k*factor) for k in base)

def set_colors(o,colors):
    at=o.data.color_attributes.new(name="Coat",type="FLOAT_COLOR",domain="POINT")
    for v,c in zip(at.data,colors):
        v.color_srgb=(*c,1)
set_colors(body,[coat_color(*G(v.co)) for v in body.data.vertices])
objects=[body]
def feature(name,*args,**kw):
    o=oval(name,*args,**kw)
    objects.append(o)
    return o
for side in (-1,1):
    feature("Ear bowl",side*.365,1.80,1.143,.098,.108,.031,lip,lean=side*.26)
    feature("Eye socket",side*.332,1.489,1.446,.068,.059,.067,lip)
    feature("Amber eye",side*.357,1.494,1.462,.051,.044,.051,eye)
    feature("Pupil",side*.382,1.496,1.487,.031,.032,.027,pupil)
    feature("Catchlight",side*.397,1.51,1.505,.010,.010,.009,glint)
nose=feature("Soft triangular rhinarium",0,1.309,1.866,.168,.088,.079,leather)
for v in nose.data.vertices:v.co.x*=.91+.18*v.co.z/.088
for side in (-1,1):
    feature("Nostril",side*.086,1.323,1.926,.035,.021,.017,pupil,lean=side*.32)

def tube(name,points,radii,material,n=8):
    verts=[];faces=[]
    for j,p in enumerate(points):
        tangent=(points[min(j+1,len(points)-1)]-points[max(j-1,0)]).normalized()
        u=tangent.cross(Vector((0,0,1)))
        if u.length<.05:u=tangent.cross(Vector((1,0,0)))
        u.normalize();v=tangent.cross(u).normalized()
        for i in range(n):
            a=i*math.tau/n
            verts.append(p+radii[j]*(u*math.cos(a)+v*math.sin(a)))
        if j:
            for i in range(n):
                k=(i+1)%n
                faces.append(((j-1)*n+i,(j-1)*n+k,j*n+k,j*n+i))
    faces += [tuple(range(n)),tuple(range(len(verts)-n,len(verts)))]
    o=mesh(name,verts,faces)
    o.data.materials.append(material)
    objects.append(o)
    return o
for side in (-1,1):
    tube("Lower lip", [B(side*x,h,f) for x,h,f in [(0,1.164,1.887),(.12,1.153,1.845),(.18,1.144,1.77),(.223,1.138,1.68),(.255,1.145,1.60)]],[.008,.012,.012,.009,.001],lip)
for side,fore in legs:
    for i in range(5):
        lateral=(i-2)*.061
        f=(.762 if fore else -.73)+.047*(1-abs(i-2)/2)
        x=side*(.48+lateral)
        tube("Claw", [B(x,.104,f-.035),B(x,.09,f+.004),B(x,.064,f+(.047 if fore else .032)),B(x,.043,f+(.081 if fore else .060))],[.022,.019,.010,.002],horn,7)

# Each lock lies along the surface and tapers to a point. Sparse longer locks
# break the outline at the ruff, belly and elbows; short facial hair stays flush.
body.data.calc_loop_triangles()
polys=body.data.polygons
areas=np.cumsum([p.area for p in polys])
locks=[];faces=[];colors=[];groom_normals=[]
for j in range(13900):
    poly=polys[int(np.searchsorted(areas,rng.random()*areas[-1]))]
    ids=poly.vertices[:3]
    u,v=rng.random(),rng.random()
    if u+v>1:u,v=1-u,1-v
    a,b,c=[body.data.vertices[i] for i in ids]
    pos=a.co*(1-u-v)+b.co*u+c.co*v
    normal=(a.normal*(1-u-v)+b.normal*u+c.normal*v).normalized()
    x,h,f=G(pos)
    if h<.12 or f>1.79 or (f>1.36 and abs(h-1.5)<.089 and abs(x)>.25):continue
    shag=math.exp(-((f-.66)/.58)**2)*smooth(.6,1.18,h)
    face=smooth(.94,1.57,f)
    direction=B(.40*x,-.85 if h<1.4 else -.50,-.84 if h>.7 else -.24)
    if f>1.4:direction=B(x*.6,-.50,-1)
    t=direction-normal*direction.dot(normal)
    if t.length<.02:continue
    t.normalize()
    across=t.cross(normal).normalized()
    t=(t+across*rng.uniform(-.23,.23)).normalized()
    size=rng.uniform(.032,.078)*(1+.58*shag)*(1-.55*face)
    w=size*rng.uniform(.058,.12)
    root=pos+normal*.001
    middle=root+t*size*.53+normal*size*rng.uniform(.13,.23)
    tip=root+t*size+normal*size*rng.uniform(.19,.39)
    off=len(locks)
    locks.extend([root-across*w*.65,root+across*w*.65,middle+across*w,middle-across*w,tip])
    groom_normals.extend([G(normal)]*5)
    faces.extend([(off,off+1,off+2,off+3),(off+3,off+2,off+4)])
    base=coat_color(x,h,f)
    intensity=rng.uniform(.85,1.10)
    for gain in [.94,.94,1.045,1.045,1.14]:
        colors.append(tuple(clamp(q*gain*intensity) for q in base))
fur=mesh("Groom • directional guard hairs",locks,faces)
fur.data.materials.append(coat);set_colors(fur,colors);objects.append(fur)

# Articulated skeleton with blended limb attachments and a planted walking cycle.
arm=bpy.data.armatures.new("Brown bear skeleton")
rig=bpy.data.objects.new("Brown bear | rig",arm)
scene.collection.objects.link(rig)
active(rig);bpy.ops.object.mode_set(mode="EDIT")
bones=[]
def bone(name,a,b,parent=None):
    eb=arm.edit_bones.new(name)
    eb.head=B(*a);eb.tail=B(*b)
    if parent:eb.parent=arm.edit_bones[parent]
    bones.append(name)
bone("body",(0,.9,-.79),(0,1.23,.35))
bone("neck",(0,1.34,.57),(0,1.44,1.14),"body")
bone("head",(0,1.44,1.10),(0,1.30,1.92),"neck")
for side,fore in legs:
    tag=("front" if fore else "back")+(".L" if side>0 else ".R")
    x=side*.47
    shoulder=(x,1.28,.41 if fore else -1.04)
    elbow=(x,.64,.30 if fore else -.83)
    ankle=(x,.19,.46 if fore else -1.06)
    bone(tag,shoulder,elbow,"body")
    bone(tag+".shin",elbow,ankle,tag)
    bone(tag+".paw",ankle,(x,.08,.78 if fore else -.68),tag+".shin")
bpy.ops.object.mode_set(mode="OBJECT")
def weights(p):
    x,h,f=G(p)
    fore=f>-.31
    tag=("front" if fore else "back")+(".L" if x>0 else ".R")
    axis=.41 if fore else -1.02
    amount=(1-smooth(.60,1.43,h))*smooth(.10,.32,abs(x))*(1-smooth(.37,.66,abs(f-axis)))
    if h<.45:amount=1
    shin=1-smooth(.53,.80,h)
    paw=1-smooth(.14,.30,h)
    neck=smooth(.54,.94,f);head=smooth(.96,1.22,f)
    m={"body":(1-amount)*(1-neck),"neck":(1-amount)*neck*(1-head),"head":(1-amount)*neck*head,
       tag:amount*(1-shin),tag+".shin":amount*shin*(1-paw),tag+".paw":amount*shin*paw}
    out=sorted(m.items(),key=lambda kv:-kv[1])[:3]
    total=sum(v for _,v in out)
    return [(bones.index(k),v/total) for k,v in out if v>0]
def linear_to_srgb(c):return 12.92*c if c<=.0031308 else 1.055*c**(1/2.4)-.055

# Attach the same weights to the editable rig and the quantized runtime mesh.
positions=[];normals=[];tints=[];indices=[];joints=[];weights8=[];kinds=[]
for o in objects:
    mw=o.matrix_world.copy()
    if o is not body and o is not fur:
        # Primitive creation leaves the translation on the object.
        mw=Matrix.Translation(o.location)
    o.data.transform(mw)
    o.matrix_world=Matrix.Identity(4)
    o.parent=rig
    groups=[o.vertex_groups.new(name=name) for name in bones]
    mod=o.modifiers.new("Pose deformation","ARMATURE");mod.object=rig
    material=o.data.materials[0]
    at=o.data.color_attributes.get("Coat")
    if at is None:
        swatch=tuple(linear_to_srgb(c) for c in material.diffuse_color[:3])
        set_colors(o,[swatch]*len(o.data.vertices))
        at=o.data.color_attributes["Coat"]
    kind=2 if o is fur else 0 if o is body else 1
    base=len(positions)
    for v in o.data.vertices:
        pos=v.co
        wg=weights(pos)
        for idx,w in wg:groups[idx].add([v.index],w,'REPLACE')
        wg=(wg+[(0,0)]*3)[:3]
        q=[round(w*255) for _,w in wg];q[0]+=255-sum(q)
        positions.append(G(pos));normals.append(groom_normals[v.index] if o is fur else G(v.normal))
        color=at.data[v.index].color_srgb[:3]
        tints.append(color);joints.append([idx for idx,_ in wg]);weights8.append(q);kinds.append(kind)
    o.data.calc_loop_triangles()
    for tri in o.data.loop_triangles:indices.extend(base+i for i in tri.vertices)

base_matrix=Matrix(((1,0,0,0),(0,0,1,0),(0,-1,0,0),(0,0,0,1)))
clips={}
for clip,frames in [("Idle",24),("Walk",24),("Strike",16)]:
    rig.animation_data_clear()
    matrices=[]
    for k in range(frames+1):
        phase=k/frames*math.tau
        for pb in rig.pose.bones:
            pb.rotation_mode="XYZ";pb.matrix_basis=Matrix.Identity(4)
        def rot(name,angle):
            b=rig.pose.bones[name]
            local=b.bone.matrix_local.to_quaternion().inverted() @ Vector((1,0,0))
            b.rotation_euler=Matrix.Rotation(angle,3,local).to_euler()
        def shift(name,v):
            b=rig.pose.bones[name];b.location=b.bone.matrix_local.to_quaternion().inverted()@v
        if clip=="Walk":
            shift("body",B(.022*math.sin(phase),.024*math.cos(2*phase),0))
            rot("neck",.043*math.sin(phase*2));rot("head",-.026*math.sin(phase*2))
            for side,fore in legs:
                tag=("front" if fore else "back")+(".L" if side>0 else ".R")
                p=phase+(math.pi if side<0 else 0)+(.48 if fore else 0)
                swing=math.sin(p);lift=max(0,math.cos(p))
                upper=.32*swing+(.18 if fore else -.16)*lift
                lower=(-.43 if fore else .47)*lift
                rot(tag,upper);rot(tag+".shin",lower);rot(tag+".paw",-(upper+lower)*.78)
        elif clip=="Strike":
            reach=math.sin(phase*.5)**2
            rot("neck",.21*reach);rot("head",-.11*reach)
            rot("front.R",-.65*reach);rot("front.R.shin",.22*reach)
            shift("body",B(0,-.055*reach,.17*reach))
        else:
            shift("body",B(0,.013*math.sin(phase),0));rot("neck",.018*math.sin(phase));rot("head",-.012*math.sin(phase))
        bpy.context.view_layer.update()
        for name in bones:
            pb=rig.pose.bones[name]
            m=base_matrix@pb.matrix@pb.bone.matrix_local.inverted()@base_matrix.inverted()
            matrices.extend(v for row in list(m)[:3] for v in row)
            pb.keyframe_insert(data_path="rotation_euler",frame=k+1)
            pb.keyframe_insert(data_path="location",frame=k+1)
    act=rig.animation_data.action;act.name=clip;act.use_fake_user=True
    clips[clip]=matrices
rig.animation_data.action=bpy.data.actions.get("Walk")
scene.frame_start=1;scene.frame_end=24;scene.frame_set(1)
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active;space.shading.color_type='VERTEX'
        space.region_3d.view_distance=4.8;space.region_3d.view_location=(0,-.1,.95)
        space.region_3d.view_rotation=Vector((4,-3,1.75)).to_track_quat('Z','Y')
active(body)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/"art"/"Brown Bear.blend"),compress=True)

def pack(values,dtype):
    return base64.b64encode(np.asarray(values,dtype=dtype).tobytes()).decode("ascii")
# Split large meshes at triangle boundaries if WebGL 1 lacks uint32 indices.
ids=np.asarray(indices,dtype=np.int32).reshape(-1,3)
chunks=[]
for group in np.array_split(ids,max(1,math.ceil(len(positions)/39000))):
    unique,local=np.unique(group,return_inverse=True)
    # The groom follows all opaque body geometry in the index stream.
    # Distant animals can use the textured coat without drawing individual locks.
    solid_count=int(np.count_nonzero(np.asarray(kinds)[group[:,0]]!=2))*3
    chunks.append(dict(solid=solid_count,p=pack(np.rint(np.asarray(positions)[unique]*8192),"<i2"),
        n=pack(np.rint(np.clip(np.asarray(normals)[unique],-1,1)*127),"i1"),
        c=pack(np.rint(np.clip(np.asarray(tints)[unique],0,1)*255),"u1"),
        j=pack(np.asarray(joints)[unique],"u1"),w=pack(np.asarray(weights8)[unique],"u1"),
        k=pack(np.asarray(kinds)[unique],"u1"),i=pack(local,"<u2")))
    assert len(unique)<65536
data=dict(bones=len(bones),chunks=chunks,clips={k:pack(np.rint(np.asarray(v)*8192),"<i2") for k,v in clips.items()})
(OUT/"brown-bear.js").write_text("const BrownBearAsset="+json.dumps(data,separators=(',',':'))+";\n",encoding="ascii")
print("Brown bear export:",len(positions),"vertices;",len(indices)//3,"triangles;",len(chunks),"batches")

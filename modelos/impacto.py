"""Fotografa no Blender (Cycles) o impacto da gota simulado por modelos/impacto.cpp. 124 quadros, a 120 por segundo de filme.

    clang++ -O3 -march=native -ffast-math -std=c++20 modelos/impacto.cpp -o impacto -lpthread && mkdir q quadros && ./impacto
    pip install bpy && python modelos/impacto.py 0:124 1120 630 14 quadros && python dados/quadros.py quadros
"""
import bpy,sys,numpy as np,math,os
quadros=[int(a) for a in sys.argv[1].split(',')] if ',' in sys.argv[1] else range(*map(int,sys.argv[1].split(':')));W,H,SP=int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]);out=sys.argv[5]
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
S.render.engine='CYCLES';C=S.cycles;C.device='CPU';C.samples=SP;C.use_adaptive_sampling=True;C.adaptive_threshold=.05;C.max_bounces=3;C.transmission_bounces=0;C.glossy_bounces=2;C.diffuse_bounces=1;C.caustics_reflective=False;C.caustics_refractive=False;C.use_denoising=True;C.denoiser='OPENIMAGEDENOISE';C.seed=3
S.render.use_persistent_data=True;S.render.resolution_x=W;S.render.resolution_y=H;S.render.resolution_percentage=100;S.render.image_settings.file_format='PNG';S.render.image_settings.color_mode='BW';S.view_settings.view_transform='Standard';S.render.threads_mode='AUTO'
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;nt=w.node_tree;bg=nt.nodes['Background'];bg.inputs[1].default_value=1
# céu de estúdio: escuro em baixo, faixa clara alta atrás
tc=nt.nodes.new('ShaderNodeTexCoord');sp=nt.nodes.new('ShaderNodeSeparateXYZ');cr=nt.nodes.new('ShaderNodeValToRGB');nt.links.new(tc.outputs['Generated'],sp.inputs[0]);nt.links.new(sp.outputs['Z'],cr.inputs[0]);nt.links.new(cr.outputs[0],bg.inputs[0])
e=cr.color_ramp.elements;e[0].position=0;e[0].color=(.004,)*3+(1,);e[1].position=.9;e[1].color=(.02,)*3+(1,)
for p,v in((.10,.012),(.26,.22),(.40,.05)):k=e.new(p);k.color=(v,v,v,1)
def luz(n,loc,rot,tam,f):
    l=bpy.data.lights.new(n,'AREA');l.energy=f;l.shape='RECTANGLE';l.size,l.size_y=tam;o=bpy.data.objects.new(n,l);o.location=loc;o.rotation_euler=rot;S.collection.objects.link(o);return o
luz('contra',(0,3.0,4.4),(math.radians(-34),0,0),(4.4,1.4),260);luz('lado',(-3.6,-.6,2.1),(0,math.radians(-60),0),(.8,2.6),170);luz('outro',(3.4,1.6,1.0),(0,math.radians(74),0),(.25,1.8),60)
m=bpy.data.materials.new('agua');m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=.16;b.inputs['IOR'].default_value=1.5;b.inputs['Base Color'].default_value=(.30,.30,.30,1);b.inputs['Coat Weight'].default_value=1;b.inputs['Coat Roughness'].default_value=.03
fm=bpy.data.materials.new('fundo');fm.use_nodes=True;b2=fm.node_tree.nodes['Principled BSDF'];b2.inputs['Base Color'].default_value=(.012,)*3+(1,);b2.inputs['Roughness'].default_value=.6

bpy.ops.mesh.primitive_plane_add(size=40,location=(0,0,.0));bpy.context.object.data.materials.append(fm)
import bmesh
bm=bmesh.new();r=[]
for R in(.01,14):r.append([bm.verts.new((x*R,y*R,.104)) for x,y in((-1,-1),(1,-1),(1,1),(-1,1))])
for i in range(4):bm.faces.new((r[0][i],r[1][i],r[1][(i+1)%4],r[0][(i+1)%4]))
mm=bpy.data.meshes.new('lago');bm.to_mesh(mm);lo=bpy.data.objects.new('lago',mm);S.collection.objects.link(lo);mm.materials.append(m)
me=bpy.data.meshes.new('p');ob=bpy.data.objects.new('p',me);S.collection.objects.link(ob)
g=bpy.data.node_groups.new('g','GeometryNodeTree');g.interface.new_socket('G',in_out='INPUT',socket_type='NodeSocketGeometry');g.interface.new_socket('G',in_out='OUTPUT',socket_type='NodeSocketGeometry')
N=g.nodes;L=g.links;i=N.new('NodeGroupInput');o=N.new('NodeGroupOutput');mp=N.new('GeometryNodeMeshToPoints');mp.inputs['Radius'].default_value=.0265
pv=N.new('GeometryNodePointsToVolume');pv.inputs['Radius'].default_value=.0265;pv.inputs['Density'].default_value=1
try:pv.resolution_mode='VOXEL_SIZE'
except Exception:
    pv.inputs['Resolution Mode'].default_value='Size'
pv.inputs['Voxel Size'].default_value=.0125
vm=N.new('GeometryNodeVolumeToMesh')
try:vm.resolution_mode='GRID'
except Exception:pass
vm.inputs['Threshold'].default_value=.12
ss=N.new('GeometryNodeSetShadeSmooth');sm=N.new('GeometryNodeSetMaterial');sm.inputs['Material'].default_value=m
L.new(i.outputs[0],mp.inputs[0]);L.new(mp.outputs[0],pv.inputs[0]);L.new(pv.outputs[0],vm.inputs[0]);L.new(vm.outputs[0],ss.inputs[0]);L.new(ss.outputs[0],sm.inputs[0]);L.new(sm.outputs[0],o.inputs[0])
md=ob.modifiers.new('g','NODES');md.node_group=g
sf=ob.modifiers.new('s','CORRECTIVE_SMOOTH') if False else ob.modifiers.new('s','SMOOTH');sf.factor=.5;sf.iterations=11
cam=bpy.data.cameras.new('c');cam.lens=70;cam.dof.use_dof=True;cam.dof.aperture_fstop=.55;cam.dof.focus_distance=4.3;co=bpy.data.objects.new('c',cam);S.collection.objects.link(co);S.camera=co
from mathutils import Vector
for q in quadros:
    a=np.fromfile(f'q/{q:03d}.bin',np.float32).reshape(-1,3);v=np.stack([(a[:,0]-.5)*2,(a[:,2]-.5)*2,a[:,1]*2-.05],1).astype(np.float32)
    r=np.hypot(v[:,0],v[:,1]);k=np.clip((r-.68)/.22,0,1);k=k*k*(3-2*k);baixo=v[:,2]<.15;v[baixo,2]-=k[baixo]*.12;v=v[~(baixo&(r>.93))]
    me.clear_geometry();me.vertices.add(len(v));me.vertices.foreach_set('co',v.ravel());me.update()
    t=q/131;ang=math.radians(-14+28*t);d=4.75-.45*t;co.location=(math.sin(ang)*d,-math.cos(ang)*d,.98-.18*t);co.rotation_euler=(Vector((0,0,.24))-co.location).to_track_quat('-Z','Y').to_euler()
    S.render.filepath=f'{out}/{q:03d}.png';bpy.ops.render.render(write_still=True)

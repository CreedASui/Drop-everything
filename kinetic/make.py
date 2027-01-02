"""Blender 5.2. Run in a new background instance. Models are Z-up, looking towards -Y.
Runtime uses the baked models.js and has no Blender or external file dependency.
"""
import json, sys, struct
from pathlib import Path
import bpy, bmesh
from math import sin, cos, pi, tau
from mathutils import Vector
HERE=Path(__file__).resolve().parent
sys.dont_write_bytecode=True
sys.path.insert(0,str(HERE))
import studio, gothic

GOTHIC='hellStage dragonPass thunderThrone batVillage wolfWood draculaCastle tournament'.split()
NAMES=GOTHIC+' operaHouse krakenSea bellHeaven neonCity deepChip holeRave carnivalNight parrotBeach jaguarTemple bossThrone bossArena bossBelly'.split()
ACCENTS='991a21 f8541e 5390bd b83723 7794b1 951230 337aaa b0274d 218893 ffe9cb fb3377 13ceb6 6c42c3 00989e f02b19 19967d 642585 d33b77 bc2444'.split()
LENSES='65ff90 ff395d ffc334 3eb9ff ff761d'.split()
def material(label,hexval,metal,rough,light=0):
    m=bpy.data.materials.new(label);m.use_nodes=True
    b=m.node_tree.nodes.get('Principled BSDF')
    rgba=tuple((x/255)**2.2 for x in bytes.fromhex(hexval))+(1,)
    m.diffuse_color=rgba
    for k,v in [('Base Color',rgba),('Metallic',metal),('Roughness',rough),('Emission Color',rgba),('Emission Strength',light)]:
        b.inputs[k].default_value=v
    return m
def bake(group):
    v=bytearray(); idx=[]; count=0
    for o in group:
        r=o['role']; m=o.data; bm=bmesh.new(); bm.from_mesh(m)
        bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.0001)
        bmesh.ops.triangulate(bm,faces=bm.faces[:])
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
        bm.to_mesh(m); bm.free(); m.update()
        for p in m.polygons: p.use_smooth=True
        for p in m.vertices:
            x,y,z=o.matrix_world@p.co
            v.extend(struct.pack('<hhhB',*(round(a*16000) for a in (x,z,-y)),r))
        for t in m.loop_triangles: idx.extend(count+j for j in t.vertices)
        count+=len(m.vertices)
    assert 0<len(idx)<=4300*3 and set(o['role'] for o in group)==set(range(5))
    return (struct.pack('<H',count)+v+struct.pack('<%dH'%len(idx),*idx)).hex(),len(idx)//3
def run():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene; scene.render.fps=24; scene.frame_start=1;scene.frame_end=96
    scene.world=bpy.data.worlds.new('Night');scene.world.color=(.004,.008,.019)
    models={}; angles=[.24,.34,.15,.37,.21,.49,.32,.17,.22,.39,.25,.16,.28,.19,.42,.16,.11,.2,.21]
    for i,name in enumerate(NAMES):
        before=set(scene.objects)
        (gothic if name in GOTHIC else studio).build(name)
        bpy.context.view_layer.update()
        group=sorted(set(scene.objects)-before,key=lambda o:o.name)
        models[name],tris=bake(group)
        print(name,tris,'triangles')
        mats=[material(name+' / midnight','202034',.62,.32),material(name+' / enamel',ACCENTS[i],.24,.27),material(name+' / gold','eab569',.8,.25),material(name+' / light',LENSES[i%5],.22,.21,2.5),material(name+' / wing',ACCENTS[i],.5,.24,.29)]
        base=bpy.data.objects.new(name,None);scene.collection.objects.link(base)
        for ob in group:
            ob.parent=base;role=ob['role'];ob.data.materials.clear();ob.data.materials.append(mats[role])
            if role==4:
                ob.shape_key_add(name='Rest')
                key=ob.shape_key_add(name='Open')
                for pt in key.data:
                    x,y,z=pt.co; a=angles[i]*(1 if x>0 else -1)
                    pt.co=(x*cos(a)-z*sin(a),y,z*cos(a)+x*sin(a))
                for j in range(0,97,3):
                    key.value=.5+.5*sin(tau*(j/24+i/5))
                    key.keyframe_insert('value',frame=j+1)
        for j in range(0,97,3):
            phase=tau*(j/96+i/5);w=(1+cos(phase*4))*.5
            base.location=((i%5-2)*2.37,0,(1.5-i//5)*2.23+.072*sin(phase*2))
            base.rotation_euler=(.12*sin(phase*2),.083*sin(phase*3),.32*sin(phase))
            base.scale=(.96+.067*w**4,)*3
            for prop in ['rotation_euler','location','scale']: base.keyframe_insert(prop,frame=j+1)
    (HERE/'models.js').write_text('// Blender geometry from make.py, in hex. Vertices are signed little-endian XYZ, role byte, then uint16 indices.\nexport const models = '+json.dumps(models,indent=1)+';\n',encoding='utf8',newline='\n')
    def aim(obj,p):obj.rotation_euler=(Vector(p)-obj.location).to_track_quat('-Z','Y').to_euler()
    for loc,color,strength,size in [((-4,-5,6),(1,.84,.68),1150,5),((6,-4,3),(.36,.65,1),980,3),((0,1,4),(.39,.71,1),1200,4),((1,-1,-5),(1,.35,.17),620,4)]:
        bpy.ops.object.light_add(type='AREA',location=loc);l=bpy.context.object;l.data.energy=strength;l.data.color=color;l.data.shape='DISK';l.data.size=size;aim(l,(0,0,0))
    bpy.ops.object.camera_add(location=(0,-16,0));cam=bpy.context.object;aim(cam,(0,0,0));cam.data.type='ORTHO';cam.data.ortho_scale=12.25;scene.camera=cam
    scene.frame_set(6)
    scene.render.engine='CYCLES';scene.cycles.samples=10;scene.cycles.use_denoising=True;scene.cycles.max_bounces=3
    scene.render.resolution_x=1600;scene.render.resolution_y=1200;scene.render.resolution_percentage=100
    if '--' in sys.argv:
        target=Path(sys.argv[sys.argv.index('--')+1]).resolve()
        target.mkdir(exist_ok=True,parents=True)
        scene.render.filepath=str(target/'Lane-sculptures.png')
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(target/'Lane-sculptures.blend'),compress=True)
        bpy.ops.render.render(write_still=True)
if __name__=='__main__':run()

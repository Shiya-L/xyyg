"""One invented open-air campus-game pavilion, native Blender 5.2.5.
blender -b --factory-startup --python-exit-code 1 -P build_fictional_passage.py -- --output PATH
"""
import argparse
from collections import defaultdict
import hashlib
import json
from pathlib import Path
import struct
import sys
import bpy
import bmesh
from mathutils import Vector

STEM="fictional-court-passage"
ROOT="FictionalCourtPassage"
PROFILE=((-8.8,.004),(-7.7,.095),(7.7,.095),(8.8,.004))
WIDTH=3.46
RAIL_U=1.625
TOP=1.071
GROUND_BOXES=[]

def material(name,hex,rough,met=0):
    p=bpy.data.materials.new(name)
    srgb=[int(hex[i:i+2],16)/255 for i in (0,2,4)]
    rgba=tuple(a/12.92 if a<=.04045 else ((a+.055)/1.055)**2.4 for a in srgb)+(1,)
    p.diffuse_color=rgba
    n=p.node_tree.nodes.get("Principled BSDF")
    n.inputs["Base Color"].default_value=rgba
    n.inputs["Roughness"].default_value=rough
    n.inputs["Metallic"].default_value=met
    return p

F=((0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5))
class Draw:
    def __init__(self,root):
        self.root=root
        self.v=defaultdict(list);self.f=defaultdict(list)
        self.m={
            "Deck":material("Cool bush-hammered pavers","a6aaa2",.84),
            "Deck 2":material("Secondary fine stone","acafa8",.85),
            "Deck Edge":material("Charcoal split stone nosing","747e76",.81),
            "Ivory":material("Muted warm architectural concrete","e2dfd3",.74),
            "Seat":material("Graphite joint collar","777e7d",.58,.25),
            "Roof":material("Standing seam zinc-gray finish","555f60",.48,.49),
            "Roof Lip":material("Fine folded pale zinc edge","9da5a4",.48,.45),
            "Wood":material("Warm smoked ash lining","a48e71",.65),
            "Silver":material("Champagne-gray stainless finish","a5aaa6",.36,.55),
            "Rails":material("Graphite rails, matte","6f7876",.52,.24),
            "Amber":material("Matte pale ceramic diffuser","e1d7b4",.64)}
    def part(self,key,verts):
        offset=len(self.v[key]);self.v[key].extend(verts)
        self.f[key].extend(tuple(offset+i for i in q) for q in F)
    def span(self,key,l,r,b,t,bottom,top):
        self.part(key,[(x,y,level(x,y) if callable(level) else level)
                      for level in (bottom,top) for y in (b,t) for x in (l,r)])
    def box(self,key,x,y,z,w,d,h):
        if min(w,d,h)<=0: raise ValueError("Invalid box")
        self.span(key,x-w/2,x+w/2,y-d/2,y+d/2,z-h/2,z+h/2)
    def flush(self):
        count=faces=0
        for key,v in self.v.items():
            f=self.f[key]
            mesh=bpy.data.meshes.new(key+" | editable solids");mesh.from_pydata(v,[],f)
            if mesh.validate():raise RuntimeError("A generated surface is invalid")
            mesh.materials.append(self.m[key])
            bm=bmesh.new();bm.from_mesh(mesh)
            if any(not e.is_manifold for e in bm.edges) or any(a.calc_area()<1e-9 for a in bm.faces):
                raise RuntimeError("A pavilion solid is open or degenerate")
            bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
            bm.to_mesh(mesh);bm.free()
            ob=bpy.data.objects.new(key,mesh)
            bpy.context.scene.collection.children[0].objects.link(ob);ob.parent=self.root
            count+=1;mesh.calc_loop_triangles();faces+=len(mesh.loop_triangles)
        return count,faces

def level(x):
    if x < -7.7:return .004+(x+8.8)*.091/1.1
    if x > 7.7:return .095-(x-7.7)*.091/1.1
    return .095

def build():
    scene=bpy.context.scene;scene.unit_settings.system="METRIC"
    col=bpy.data.collections.new("Invented Courtyard Canopy")
    scene.collection.children.link(col)
    root=bpy.data.objects.new(ROOT,None);col.objects.link(root)
    root["intent"]="Fictional outdoor playable canopy. Not a school survey or building connection."
    d=Draw(root)
    half=WIDTH/2
    # Continuous slab and gapped toppings. Chalk-grey noses frame flush ramps.
    d.span("Deck Edge",-8.8,-7.7,-half,half,-.085,lambda x,y:level(x)-.007)
    d.span("Deck Edge",-7.7,7.7,-half,half,-.085,.085)
    d.span("Deck Edge",7.7,8.8,-half,half,-.085,lambda x,y:level(x)-.007)
    for x0,x1 in [(-8.8,-7.7),(7.7,8.8)]:
        d.span("Deck",x0,x1,-half+.014,half-.014,lambda x,y:level(x)-.007,lambda x,y:level(x))
    for j in range(14):
        l=-7.7+1.1*j
        for i in range(4):
            b=-half+WIDTH*i/4
            d.span("Deck 2" if (j+3*i)%8==0 else "Deck",
                   l+.003,l+1.1-.003,b+.005,b+WIDTH/4-.005,.085,.095)
    # Free-standing on separate shallow footings; no school door is attached.
    for s in (-1,1):
        for x in (-7.42,-3.72,0.,3.72,7.42):
            y=s*1.70
            d.box("Deck Edge",x,y,.134,.283,.260,.098)
            d.box("Ivory",x,y,1.635,.220,.184,2.98)
            d.box("Seat",x,y,3.074,.25,.211,.096)
            GROUND_BOXES.append([x,y,.283,.260,3.122])
        d.box("Ivory",0,s*1.7,3.156,16.02,.179,.193)
        # A closed outer barrier with both longitudinal ends unobstructed.
        d.box("Silver",0,s*RAIL_U,TOP-.037,15.62,.057,.074)
        d.box("Rails",0,s*RAIL_U,.273,15.62,.032,.044)
        for i in range(91):
            x=(i-45)*.169
            d.box("Rails",x,s*RAIL_U,.653,.026,.035,.720)
        GROUND_BOXES.append([0.,s*RAIL_U,15.62,.057,TOP])
    # Facing beams and warm underside. The actual deck root is at paving.
    for x in (-7.45,-3.72,0,3.72,7.45):
        d.box("Ivory",x,0,3.045,.16,3.484,.101)
        d.box("Seat",x,0,3.006,.082,2.24,.031)
        if abs(x)<7:
            d.box("Amber",x,0,2.988,.061,1.785,.015)
    edge=2.10
    def roof(_,y):return 3.457-abs(y)*.122
    for s in (-1,1):
        b,t=sorted([s*edge,0])
        d.span("Roof",-8.52,8.52,b,t,lambda x,y:roof(x,y)-.084,roof)
        d.span("Wood",-8.30,8.30,*sorted([s*1.87,0.018*s]),
               lambda x,y:roof(x,y)-.105,lambda x,y:roof(x,y)-.085)
        d.box("Roof Lip",0,s*edge,roof(0,edge)-.006,17.10,.076,.070)
        d.box("Seat",0,s*(edge+.023),roof(0,edge)-.078,16.98,.069,.033)
        for x in (-8.515,8.515):
            d.span("Roof Lip",x-.023,x+.023,b,t,lambda x,y:roof(x,y)-.087,lambda x,y:roof(x,y)+.005)
        for j in range(24):
            x=-8.29+j*.72
            d.span("Roof Lip",x-.012,x+.012,*sorted([s*(edge-.032),s*.033]),
                   roof,lambda x,y:roof(x,y)+.026)
    d.box("Roof Lip",0,0,3.466,17.06,.111,.067)
    # Decorative vertex-free fascia stripes are part of the native mesh.
    for x in (-7.45,7.45):
        d.box("Wood",x,0,3.012,.106,1.18,.103)
        for q in (-.305,.305):
            d.box("Roof Lip",x,q,2.962,.111,.057,.018)
    return d.flush()

def proof(output,mesh_counts):
    scene=bpy.context.scene;bpy.context.view_layer.update()
    checked=0
    for j in range(69):
        x=-8.73+17.46*j/68
        for y in (-1.,0.,1.):
            start=Vector((x,y,.52))
            hit,at,normal,_,obj,_=scene.ray_cast(bpy.context.evaluated_depsgraph_get(),start,Vector((0,0,-1)),distance=.60)
            if not hit or abs(at.z-level(x))>.012 or normal.z<.96:
                raise RuntimeError("The native ramp/deck does not agree with movement data")
            checked+=1
    data=output.read_bytes();magic,ver,total,n,chunk=struct.unpack_from("<4sIII4s",data)
    assert (magic,ver,total,chunk)==(b"glTF",2,len(data),b"JSON")
    gltf=json.loads(data[20:20+n]);assert not gltf.get("images") and not any(b.get("uri") for b in gltf["buffers"])
    assert any(n.get("name")==ROOT for n in gltf["nodes"])
    walks=[list(p) for p in PROFILE]
    # Three front is -Z; the pavilion is symmetric along its width, but map
    # each Blender lateral coordinate into Three rather than assume symmetry.
    blockers=[[x,-y,w,d,h] for x,y,w,d,h in GROUND_BOXES]
    return {"schema":1,"width":WIDTH,"surface":walks,"solids":blockers,
        "QA":{"meshes":mesh_counts[0],"triangles":mesh_counts[1],"floor_rays":checked,
              "external_assets":0,"blender":bpy.app.version_string}}

def main():
    ap=argparse.ArgumentParser();ap.add_argument("--output",type=Path,default=Path(__file__).resolve().parent)
    ap.add_argument("--overwrite",action="store_true")
    a=ap.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    if not bpy.app.background:raise SystemExit("Use an independent background Blender process")
    a.output=a.output.resolve();a.output.mkdir(parents=True,exist_ok=True)
    files={s:a.output/(STEM+"."+s) for s in ("glb","blend","json")}
    if any(p.is_symlink() or (p.exists() and not a.overwrite) for p in files.values()):raise FileExistsError("Choose a new output directory")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    counts=build()
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=="VIEW_3D":
                s=area.spaces.active;s.region_3d.view_location=(0,0,1.55);s.region_3d.view_distance=23;s.shading.color_type="MATERIAL"
    bpy.ops.export_scene.gltf(filepath=str(files["glb"]),export_format="GLB",export_yup=True,
        export_extras=True,export_animations=False,export_cameras=False,export_lights=False)
    result=proof(files["glb"],counts)
    bpy.ops.wm.save_as_mainfile(filepath=str(files["blend"]),compress=True)
    result["QA"]["GLB_sha256"]=hashlib.sha256(files["glb"].read_bytes()).hexdigest()
    files["json"].write_text(json.dumps(result,indent=2)+"\n",encoding="utf-8")
    print("FICTIONAL_PASSAGE_OK",result["QA"])

if __name__=="__main__":main()

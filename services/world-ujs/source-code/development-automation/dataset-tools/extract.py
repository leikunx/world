"""Run in factory Blender with autoexec disabled, passing a scratch folder after --."""
import bpy, sys, json
from pathlib import Path
import numpy as np

service = Path(__file__).resolve().parents[3]
out = Path(sys.argv[sys.argv.index("--")+1]).resolve()
out.mkdir(exist_ok=True, parents=True)
for label, suffix in [('local','待定位立面'),('campus','轻量浏览')]:
    src = service/'not-code/resources'/f'江苏大学_{suffix}.blend'
    bpy.ops.wm.open_mainfile(filepath=str(src),load_ui=False,use_scripts=False)
    scene=bpy.context.scene
    objects=[]
    with (out/(label+'.bin')).open('wb') as stream:
        for o in scene.objects:
            if o.type not in ('MESH','FONT','CURVE'): continue
            m=o.to_mesh()
            if not m or not len(m.polygons): continue
            vert=np.empty(len(m.vertices)*3,'f')
            m.vertices.foreach_get('co',vert)
            matrix=np.array(o.matrix_world,dtype='f')
            xyz=vert.reshape(-1,3)@matrix[:3,:3].T+matrix[:3,3]
            tris=m.loop_triangles
            idx=np.empty(len(tris)*3,np.int32)
            tris.foreach_get('vertices',idx)
            mid=np.empty(len(tris),np.int32)
            tris.foreach_get('material_index',mid)
            colors=np.array([list(mat.diffuse_color[:3]) if mat else [.6]*3 for mat in m.materials] or [[.6]*3])
            points=xyz[idx].reshape(-1,3,3)
            n=np.cross(points[:,1]-points[:,0],points[:,2]-points[:,0])
            n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-10)
            shade=.55+.43*np.abs(n@np.array([.36,-.48,.8]))
            rgb=np.clip((colors[mid]*shade[:,None])**(1/2.2)*255,0,255).astype('u1')
            buf=np.empty((len(points),3,16),'u1')
            buf[:,:,:12]=points.view('u1').reshape(-1,3,12)
            buf[:,:,12:15]=rgb[:,None,:]
            buf[:,:,15]=255
            objects.append(dict(name=o.name,group=o.users_collection[0].name,start=stream.tell()//16,count=len(idx),
                low=xyz.min(0).round(3).tolist(),high=xyz.max(0).round(3).tolist()))
            buf.tofile(stream)
            o.to_mesh_clear()
    (out/(label+'.json')).write_text(json.dumps(objects,ensure_ascii=False),encoding='utf8')

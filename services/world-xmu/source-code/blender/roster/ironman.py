"""Build the two rigged forms in Blender 4.5 LTS.

blender -b --factory-startup --python-exit-code 1 -P ironman.py
The .blend retains the two editable collections. Export joins only the meshes.
"""
from math import cos, sin, pi, tau
from pathlib import Path
from hashlib import sha256
import sys
import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE))
from build import SERVICE, initialize, export_avatar, configure_editor
from motion import ACTIONS, SIDES, Motion, create_actions, create_rig, Foot, euler
from ironman_geometry import edge
import ironman_armor
import ironman_civilian
from ironman_finish import finish


def joints():
    points = {"Head": (0,-.005,1.54), "Torso": (0,0,1.105), "Pelvis": (0,.005,.984),
              "Crown": (0,0,1.804)}
    for sign, side in SIDES:
        for name, (x, y, z) in {
            "UpperArm": (200,0,1443), "Forearm": (253,18,1166),
            "Hand": (284,-28,888), "Fingertip": (284,-28,723),
            "Thigh": (87,6,960), "Shin": (109,-15,549), "Boot": (111,4,111),
            "Toe": (112,-154,37), "ToeSole": (112,-170,3), "Heel": (112,70,3)
        }.items():
            points[f"{name}_{side}"] = (sign*x*.001, y*.001, z*.001)
        points[f"Palm_{side}"] = (-sign,0,0)
    return points


class SuitMotion(Motion):
    def idle(self, phase):
        super().idle(phase)
        for sign, side in SIDES:
            shoulder = self.position("UpperArm_"+side)
            reach = Vector((sign*.075,-.03+.012*sin(phase),-.547))
            self.arm(side, shoulder+reach, (.23*sign,.93,-.14),
                     (sign*.02,-.12,-.96), (-sign,-.18,0))

    def sample(self, state, phase, series):
        if state not in ("Hover","Glide","Drop","Touch","Walk"):
            return super().sample(state, phase, series)
        self.world = {}
        self.shift = Vector()
        if state == "Touch":
            # 0.33 s into the gesture the right fingertips reach the reactor.
            self.idle(phase)
            self.arm("R",Vector((-.129,-.223,1.304)),(-.84,-.15,-1),
                     (.90,.35,.35),(-.28,1,-.12),max_bend=76)
            return
        if state == "Walk":
            self.body(-.034+.014*sin(phase)**2,1,(3,1.1*sin(phase),-5*sin(phase)),
                      (1,0,0),x=.017*cos(phase))
            for sign,side in SIDES:
                t=phase+(pi if sign==1 else 0)
                gait, lift = sin(t), max(0,-cos(t))
                self.leg(side,Foot(.108*sign,.282*gait,.092*lift*lift,20*lift*gait,5*sign),
                         (.12*sign,-1,-.1))
                shoulder=self.position("UpperArm_"+side)
                self.arm(side,shoulder+Vector((.087*sign,-.07-.20*gait,-.536+.04*gait*gait)),
                         (.35*sign,.43,-1),(.14*sign,-.24-.36*gait,-1),(-sign,-.21,0))
            return
        glide = state=="Glide"
        drop = state=="Drop"
        pitch=76 if glide else (8 if drop else 1)
        tilt=euler(pitch)
        bob=.009*sin(phase)
        self.body(.014+bob,pitch,(2+cos(phase),0,0),(14 if glide else 1,0,1.7*cos(phase)))
        for sign,side in SIDES:
            # Orient all four exhausts independently in the posed frame.
            upper,lower,boot=[name+"_"+side for name in ("Thigh","Shin","Boot")]
            self.absolute(upper,euler(pitch+(-14 if drop else 1.5*sign),-sign*1.5,0)@self.basis[upper])
            self.local(lower,24 if drop else 4)
            self.absolute(boot,euler(pitch+(7 if glide else 4),0,sign*3)@self.basis[boot])
            shoulder=self.position("UpperArm_"+side)
            angle = .36 if glide else .55+(.12 if drop else 0)
            arm = Vector((sign*sin(angle), .12 if glide else .03, -cos(angle)))
            wrist = shoulder + tilt @ (arm.normalized()*(self.arm_lengths[side]-.011))
            self.arm(side,wrist,tilt@Vector((sign*.26,.73,-.24)),
                     tilt@Vector((sign*.84,-.48,-.12)),tilt@Vector((0,0,-1)),max_bend=84)


def main():
    scene = initialize()
    rig = create_rig("IronMan",joints())
    pieces = [piece.bind(rig) for build in (ironman_civilian.build,ironman_armor.build)
              for piece in build()]
    finish(pieces)
    create_actions(rig,"mech",motion_type=SuitMotion,actions=(*ACTIONS,"Touch","Walk"))
    rig.animation_data.action = None
    for bone in rig.pose.bones:
        bone.matrix_basis.identity()
    scene.frame_set(0)
    scene["character"] = "ironman"
    configure_editor(rig,pieces)
    evidence = SERVICE/"test/dataset/064-上弦场/07-测试用例/钢铁侠.json"
    scene["reference_digest"] = sha256(evidence.read_bytes()).hexdigest()
    project = SERVICE/"models/roster/ironman.blend"
    target = SERVICE/"source-code/frontend-web-ux/public/assets/ironman.glb"
    # Show the plated state when the editable file is opened.
    plain = bpy.data.collections["01 · Civilian"]
    plain.hide_viewport = plain.hide_render = True
    bpy.ops.wm.save_as_mainfile(filepath=str(project), compress=True)
    plain.hide_viewport = plain.hide_render = False
    bpy.context.view_layer.update()
    export_avatar(target, pieces, rig)
    print("Iron Man:", len(pieces), "groups,", sum(p.triangles for p in pieces),
          "triangles,", target.stat().st_size, "bytes")


if __name__ == "__main__":
    main()

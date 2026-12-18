"""Armature-space animation score for the Storm Mender. Blender 5.2."""
from math import acos, atan2, cos, degrees, pi, radians, sin, tan
from mathutils import Euler, Vector
import bpy


# Duration of one gait cycle, speed, grounded fraction, foot clearance.
GAITS = {'Walk': (20, 1.8, .418, .105), 'Run': (15, 5.2, .184, .245),
         'Sprint': (12, 9, .14, .31)}
LOOPS = {'Idle_Calm': 108, 'Idle_CombatReady': 56, 'Jump_Air': 26,
         'Glide': 52, 'Swim_Idle': 53, 'Swim_Move': 30}
FPS = 24

# Gesture keys: frame, rise, bow, twist, right reach, left reach,
# right spread, left spread, staff inclination, gaze.
REST = (0, -.009, 1, 0, 0, 0, 0, 0, 0, 0)
COIL = (5, -.080, 19, 17, -27, 30, 13, 23, -42, -12)
OPEN = (9, .09, -11, 0, 65, 72, 41, 38, -17, -20)
SLAM = (12, -.137, 35, -16, 21, -33, 1, 29, 37, -8)
GESTURES = {
    'Jump_Start': (6, (2,-.068,17,0,-28,-28,6,6,-10,-15),
                   (6,.048,-7,5,47,32,13,11,5,-10)),
    'Land_Soft': (10, (3,-.103,26,-3,-23,-34,18,24,16,-9)),
    'Chop_Tree': (25, (4,-.037,9,3,23,30,7,0,9,9),
                  (9,-.009,-12,22,110,43,1,1,-48,14),
                  (13,-.114,34,-21,23,4,0,12,59,-7),
                  (17,-.087,30,-18,13,-4,4,8,54,-7)),
    'Interact': (19, (7,-.047,19,14,-14,44,7,0,-6,8),
                 (12,-.04,16,12,-14,37,6,0,-9,9)),
    'Dodge_Dash': (9, (2,-.11,26,12,-43,-42,12,1,-28,-17),
                   (5,-.074,36,7,-48,-46,7,5,-43,-18)),
    'Hit_React': (10, (2,-.079,-17,-11,25,36,12,1,-24,-9),
                  (6,-.05,-2,-4,20,25,8,4,-9,5)),
    'Victory_LevelUp': (37, COIL, (12,.202,-15,-10,134,96,11,23,-31,-11),
                        (20,.115,-11,-6,116,84,11,25,-24,-14),
                        (24,-.085,11,-5,34,29,18,25,-13,-11)),
    'Cast_VoltArc': (18, (4,-.035,-5,21,-32,36,9,21,-23,0),
                     (7,-.049,13,-17,61,-37,0,21,53,-16),
                     (11,-.029,9,-12,52,-27,0,12,46,-11)),
    'Cast_StaticSurge': (21, COIL, OPEN, SLAM, (15,*SLAM[1:])),
    'Cast_MendingPulse': (28, (6,-.058,12,1,38,43,0,0,0,12),
                          (15,.047,-9,0,28,28,61,61,-9,-8),
                          (20,.029,-6,0,25,25,57,57,-8,-7)),
    'Cast_TempestPillar': (24, COIL, (10,.05,-8,-14,139,45,0,26,-13,-17),
                           (15,.017,-5,-11,128,37,0,29,-8,-13)),
    'Cast_StormAegis': (23, (5,-.048,6,8,24,3,8,22,-18,5),
                        (9,-.061,11,14,2,68,23,0,5,-15),
                        (16,-.043,7,12,0,56,17,0,4,-11)),
    'Cast_Ultimate': (40, COIL, (13,.47,-11,-8,84,81,33,32,-22,-15),
                      (20,.58,-15,-11,127,107,24,26,-35,-19),
                      (25,*SLAM[1:]), (28,*SLAM[1:]),
                      (34,-.048,14,-9,-15,-13,19,28,5,-12))
}


def gesture(name, frame):
    n, *keys = GESTURES[name]
    prev = REST
    for point in keys+[(n,*REST[1:])]:
        if frame <= point[0]:
            t = (frame-prev[0])/(point[0]-prev[0])
            t *= t*(3-2*t)
            return [a*(1-t)+b*t for a,b in zip(prev[1:], point[1:])]
        prev = point


def frame_pose(rig, name, frame, count, last):
    """Compose rotations in character axes, independent of bone rolls."""
    poses = rig.pose.bones
    # Parent-relative deltas expressed in the bind pose coordinate system.
    delta = {}
    def rotate(key, pitch=0, lean=0, yaw=0):
        delta[key] = Euler(tuple(map(radians,(pitch,lean,yaw)))).to_quaternion()

    phase = frame/count
    a = 2*pi*phase
    breath = sin(a)
    rise = -.009+.005*breath
    drift = .012*sin(a)
    bow = 1.4*breath
    twist, staff, gaze = 2*sin(a-.6), 2*breath, -breath
    reach = [2+2*breath, -2*breath]
    span = [0,0]
    gait = GAITS.get(name)
    flap = 2.5
    if name in GESTURES:
        rise,bow,twist,r,l,rs,ls,staff,gaze = gesture(name,frame)
        reach,span = [r,l],[rs,ls]
        flap += 8*sin(pi*phase)
        drift = .0006*twist
    elif gait:
        _,speed,duty,lift = gait
        # Whole-body arc has two oscillations for each full stride.
        run = speed>2
        rise = (-.05 if not run else -.018) - (.022 if not run else .081)*cos(2*a)
        drift = (.017 if not run else .009)*cos(a)
        bow = speed*1.8 + 1.7*sin(2*a)
        twist = (5+speed*.51)*sin(a)
        gaze = -bow*.78
        arm = (12+speed*2.55)*sin(a)
        reach = [arm-bow,-arm-bow]
        staff = -speed*1.8 - 6*sin(a)
        flap = speed+3
    elif name=='Idle_Calm':
        gaze += 2*sin(a*2)
    elif name=='Idle_CombatReady':
        rise -= .059
        reach = [25+3*breath,15-5*breath]
        bow,twist,gaze,staff = 9+2*breath,-12,-11,19+3*breath
        span = [11,13]
    elif name=='Jump_Air':
        bow,reach,span,flap = 6,[22,-14],[21,22],9
    elif name=='Glide':
        bow,gaze,reach,span = 24,-21,[-12,-12],[59,59]
        flap = 13
    elif name.startswith('Swim'):
        moving = name=='Swim_Move'
        bow = 29 if moving else 11
        gaze,rise = -bow*.95,.06*breath
        reach = [21+31*breath,21-31*breath]
        span = [40+10*cos(a),40-10*cos(a)]

    rotate('Spine',bow*.53,drift*89,twist*.4)
    rotate('Chest',bow*.47,-drift*77,twist*.6)
    rotate('Neck',gaze*.44,0,-twist*.37)
    rotate('Head',gaze*.56,1.15*breath,-twist*.33+2*cos(a))
    rotate('Hair_F',flap*.7*sin(a*3-.8))
    rotate('Scarf_1',-flap*(.75+.65*sin(a*2)),0,flap*cos(a))
    rotate('Scarf_2',flap*sin(a*2-.82),0,flap*cos(a-.6))
    rotate('Lantern',flap*sin(a-.24),.77*flap*cos(a))
    rotate('Crystal',0,0,22*sin(a))
    for i, side in enumerate(('R','L')):
        s = i*2-1
        rotate('Hair_'+side,flap*.56*sin(3*a+s*.41),s*1.6*cos(a))
        rotate('Clavicle_'+side,-.04*reach[i],-s*.04*span[i])
        bend = 2+max(0,reach[i])*.19 + (gait[1]*3 if gait else 0)
        rotate('UpperArm_'+side,-.96*reach[i],-s*.96*span[i])
        rotate('LowerArm_'+side,-bend)
        rotate('Hand_'+side,bend*.4)
        # Counterbalance the staff and bell to prevent passing through the body.
        roll = delta['Spine'] @ delta['Chest']
        for part in ('Clavicle_', 'UpperArm_', 'LowerArm_', 'Hand_'):
            roll = roll @ delta[part+side]
        upright = Euler((radians(staff if not i else 0),s*.12,.0)).to_quaternion()
        delta['WeaponSocket_R' if i==0 else 'OffhandSocket_L'] = roll.inverted() @ upright

        # Two-link sagittal IK. In stance the world foot velocity cancels
        # the motor's translation. Swing follows a lifted cosine return.
        forward,up,toe = 0.,0.,0.
        if gait:
            u = (phase+i*.5+duty*.5)%1
            reach_z = speed*count/FPS*duty
            if u<duty:
                forward = (.5-u/duty)*reach_z
            else:
                v=(u-duty)/(1-duty)
                up = lift*sin(pi*v)**1.6
                forward = -.5*reach_z*cos(pi*v)
                toe = 30*sin(pi*v)**2
        elif name in ('Jump_Air','Glide','Swim_Idle','Swim_Move') or rise>.075:
            up = .11-s*.055
            forward = -.26 if name=='Glide' else -.07+s*.13
            toe = 24
            if name.startswith('Swim'):
                forward = -.23 + s*.17*breath
                up += s*.036*cos(a)
        elif name=='Idle_CombatReady':
            forward = .145*s
        elif name=='Dodge_Dash':
            forward = .22*s*sin(a*.5)
        drop = .642+min(0,rise)-up
        half = degrees(acos(min(1,(drop*drop+forward*forward)**.5/.643)))
        hip = -degrees(atan2(forward,drop))-half+3.2
        knee = 2*half-6.4
        rotate('Thigh_'+side,hip,degrees(atan2(drift,drop)))
        rotate('Calf_'+side,knee)
        rotate('Foot_'+side,toe-hip-knee,-degrees(atan2(drift,drop)))
        rotate('Toe_'+side,-toe*.55)

    hips = poses['Hips']
    hips.location=hips.bone.matrix_local.to_quaternion().inverted() @ Vector((drift,0,rise))
    hips.keyframe_insert('location',frame=frame+1)
    for key,q in delta.items():
        if key not in poses:
            continue
        bone=poses[key]
        bind=bone.bone.matrix_local.to_quaternion()
        local=bind.inverted() @ q @ bind
        if key in last and local.dot(last[key])<0:
            local.negate()
        last[key]=local
        bone.rotation_mode='QUATERNION'
        bone.rotation_quaternion=local
        bone.keyframe_insert('rotation_quaternion',frame=frame+1)
    for side in 'RL':
        eye=poses.get('Blink_'+side)
        if eye:
            dim=1-.96*max(0,1-abs(frame-count*.64)/2)**1.5 if name.startswith('Idle') else 1.
            scale=[1.,1.,1.]
            axis=eye.bone.matrix_local.to_quaternion().inverted() @ Vector((0,0,1))
            scale[max(range(3),key=lambda i:abs(axis[i]))]=dim
            eye.scale=scale
            eye.keyframe_insert('scale',frame=frame+1)


def add_clips(rig):
    scene=bpy.context.scene
    scene.render.fps=FPS
    scene.frame_start=1
    lengths={**LOOPS, **{k:v[0] for k,v in GAITS.items()}, **{k:v[0] for k,v in GESTURES.items()}}
    anim=rig.animation_data_create()
    for key, count in lengths.items():
        action=bpy.data.actions.new(key)
        action.use_fake_user=True
        anim.action=action
        last={}
        for frame in range(count+1):
            frame_pose(rig,key,frame,count,last)
        assert action.frame_range[1]==count+1
    anim.action=bpy.data.actions['Idle_Calm']
    scene.frame_end=1+LOOPS['Idle_Calm']
    scene.frame_set(1)


def export(rig, blend_path, glb_path):
    add_clips(rig)
    bpy.context.view_layer.objects.active=rig
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path),compress=True)
    bpy.ops.export_scene.gltf(filepath=str(glb_path),export_format='GLB',
        export_animations=True,export_animation_mode='ACTIONS',export_frame_range=False,
        export_force_sampling=True,export_optimize_animation_size=True,
        export_rest_position_armature=True,export_yup=True)

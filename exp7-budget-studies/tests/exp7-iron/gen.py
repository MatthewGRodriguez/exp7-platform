import json
C=[]
def X(cmd,**p): C.append({"command":cmd,"params":p})
# Soleplate: pointed teardrop plate, 4 mm thick
X("sketch.create",plane="XY",offset=0,name="SoleOutline")
X("sketch.line",points=[[-74,-32],[18,-34],[60,-14],[80,0],[60,14],[18,34],[-74,32]],closed=True)
X("sketch.finish")
X("solid.extrude",sketch="SoleOutline",distance=4,body_name="Soleplate")
X("solid.fillet",body="Soleplate",edges=[[-74,-32,2]],radius=7)
X("solid.fillet",body="Soleplate",edges=[[-74,32,2]],radius=7)
X("solid.fillet",body="Soleplate",edges=[[80,0,2]],radius=5)
# Shell: the body of the iron, tapered upward
X("sketch.create",plane="XY",offset=4,name="ShellOutline")
X("sketch.line",points=[[-68,-28],[16,-30],[54,-12],[70,0],[54,12],[16,30],[-68,28]],closed=True)
X("sketch.finish")
X("solid.extrude",sketch="ShellOutline",distance=26,taper=-7,body_name="Shell")
# Handle: an arch over the rear half
X("solid.box",length=56,width=18,height=14,corner=[-62,-9,58],body_name="Handle")
X("solid.box",length=14,width=18,height=30,corner=[-62,-9,29],operation="join",targets=["Handle"])
X("solid.box",length=14,width=18,height=30,corner=[-20,-9,29],operation="join",targets=["Handle"])
X("solid.fillet",body="Handle",edges=[[-34,9,72],[-34,-9,72]],radius=5)
# Steam button on the handle
X("solid.cylinder",base=[-34,0,72],axis=[0,0,1],radius=6,height=6,body_name="SteamButton")
X("solid.fillet",body="SteamButton",edges=[[-28,0,78]],radius=1.6)
# Temperature dial on the shell
X("solid.cylinder",base=[40,0,29],axis=[0,0,1],radius=9,height=5,body_name="Dial")
X("solid.fillet",body="Dial",edges=[[49,0,34]],radius=1.2)
# Steam puffs, resting inside the shell
X("solid.sphere",center=[48,0,16],radius=7,body_name="Puff1")
X("solid.sphere",center=[54,3,14],radius=5,operation="join",targets=["Puff1"])
X("solid.sphere",center=[34,-6,14],radius=8,body_name="Puff2")
X("solid.sphere",center=[40,-3,17],radius=5,operation="join",targets=["Puff2"])
X("solid.sphere",center=[28,6,18],radius=6,body_name="Puff3")
X("solid.sphere",center=[33,8,16],radius=4,operation="join",targets=["Puff3"])
json.dump({"commands":C},open("t2.json","w"))

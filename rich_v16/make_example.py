import json
from pathlib import Path
# Coherent named synthetic travel/process stages, not a generated count-only grid.
G=[
 ('stay','Choose a home base','hotel','2027-04-11',[
 ('courtyard','Courtyard guesthouse',110,7,7,1,'sharedCourtyard'),('harbor','Harbor-view apartment',185,9,8,1,'privateHarbor'),('bunk','Familiar budget bunk',75,3,2,1,'sharedBunk'),('farm','Family farm stay',95,6,9,2,'sharedFarm'),('spa','Quiet spa hotel',260,10,5,1,'privateSpa')]),
 ('mobility','Get around the town','stay','2027-04-12',[
 ('tram','Public tram day pass',18,7,7,1,'publicTram'),('bus','Coastal bus pass',12,5,6,2,'publicBus'),('bike','Riverside bicycle rental',25,4,9,3,'activeBike'),('cab','Door-to-door electric taxi',85,9,4,1,'privateCab'),('walk','Walk the old-town lanes',0,3,8,4,'activeWalk')]),
 ('discovery','Discover the historic district','mobility','2027-04-13',[
 ('guide','Local historian walking tour',45,6,9,3,'guided'),('audio','Self-paced audio trail',10,7,7,2,'selfAudio'),('archive','Town archive research visit',5,8,6,2,'indoorArchive'),('ferry','Historic harbor ferry loop',30,8,9,2,'publicFerry',['item:mobility#public']),('sketch','Sketch the old market square',8,5,8,3,'selfSketch')]),
 ('food','Choose the shared evening meal','discovery','2027-04-14',[
 ('market','Cook a market-produce supper',35,7,9,3,'sharedCooking'),('seafood','Harbor seafood restaurant',90,9,8,2,'restaurantSeafood'),('picnic','Lighthouse picnic basket',25,4,9,2,'outdoorPicnic'),('bistro','Neighborhood vegetarian bistro',55,8,7,2,'restaurantVeg'),('tasting','Small-plate tasting kitchen',125,9,10,3,'restaurantTasting')]),
 ('learning','Learn a local craft','stay','2027-04-12',[
 ('pottery','Beginner pottery workshop',65,8,9,3,'handsPottery'),('bread','Sourdough baking class',55,9,8,3,'handsBread'),('photo','Dawn photography walk',30,4,9,2,'fieldPhoto'),('weaving','Community weaving studio',35,7,8,2,'handsWeaving'),('talk','Maritime history lecture',12,9,5,1,'indoorTalk')]),
 ('coast','Explore the outer coast','mobility','2027-04-13',[
 ('ferry','Island nature-reserve ferry',40,7,10,4,'publicIsland',['item:mobility#public']),('cliff','Signed clifftop nature trail',0,3,9,5,'activeCliff'),('sail','Small-group sheltered sailing',120,7,10,4,'guidedSail'),('beach','Accessible beach shuttle',20,9,7,2,'publicBeach',['item:mobility#public']),('hide','Wetland birdwatching hide',15,6,8,3,'quietBirds')]),
 ('evening','Wind down after the workshops','learning','2027-04-14',[
 ('music','Early acoustic set at the library',15,8,8,2,'earlyMusic'),('cinema','Independent cinema matinee',14,9,7,2,'earlyCinema'),('stars','Late observatory stargazing',25,4,10,4,'lateStars'),('stories','Community storytelling circle',5,7,9,2,'earlyStories'),('rest','Read and rest at the guesthouse',0,10,4,1,'earlyRest')]),
 ('return_route','Bring the branches together for departure','coast','2027-04-15',[
 ('rail','Morning through-train home',95,9,6,4,'publicRail'),('coach','Direct budget coach home',45,4,5,7,'publicCoach'),('scenic','Scenic rail-and-ferry connection',110,7,10,6,'publicScenic',['item:mobility#public','item:evening#early']),('share','Reserved electric car-share',135,8,7,4,'privateShare'),('flight','Late direct flight home',210,8,4,2,'privateFlight')]),
 ('keepsakes','Keep and share something learned','learning','2027-04-13',[
 ('journal','Make a hand-bound trip journal',18,8,8,2,'handsJournal'),('print','Print a small photo zine',28,7,9,2,'handsPrint'),('recipe','Exchange annotated local recipes',8,9,7,1,'sharedRecipe'),('ceramic','Collect the fired workshop bowl',12,8,9,1,'handsCeramic',['item:learning#hands']),('postcard','Send hand-drawn postcards',10,6,8,2,'handsPostcard')])]
data={'groups':[],'transportExtras':[
 ['rail_day','Daytime rail with a coastal connection',195,7,8,7,'publicRail'],['car_share','Shared electric car with friends',240,6,8,5,'privateShare']],'nestedItinerary':{
 'preparation':{'documents':{'identity':{'status':'checked','expires':'2030-08-31'},'tickets':{'outbound':{'reference':'SYNTHETIC-OUTBOUND','confirmed':True},'return':{'reference':'SYNTHETIC-RETURN','confirmed':False}}},'packing':{'day_bag':{'water_litres':2,'rain_layer':True},'workshop_kit':{'notebook_pages':80,'camera_batteries':2}}},
 'on_location':{'base':{'arrival':{'meeting_point':'Harbor station clock','local_hour':11},'room':{'quiet_requested':True,'key_pickup':'Courtyard reception'}},'branches':{'heritage':{'trail':{'meeting':'Old market fountain','distance_km':3.5}},'craft':{'studio':{'apron_required':True,'materials_budget':35}},'coast':{'island':{'weather_check':'Morning harbor bulletin','water_litres':2}}}},
 'departure':{'connections':{'shared':{'public_transport_required':True,'early_evening_required':True},'backup':{'coach_stop':'Central bus arcade','reserve_budget':45}},'handover':{'journal':{'recipient':'Trip group','copies':4}}}}
}
for gid,name,pre,date,alts in G:
 data['groups'].append({'id':gid,'name':name,'predecessor':pre,'date':date,'alternatives':[{'id':gid+'_'+a[0],'name':a[1],'cost':a[2],'comfort':a[3],'fun':a[4],'hours':a[5],'key':a[6],**({'needs':a[7]}if len(a)>7 else{})}for a in alts]})
Path('example-data.json').write_text(json.dumps(data,indent=2)+'\n')

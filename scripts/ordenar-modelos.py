# Ordena la carpeta Modelos: Carro/<Marca>, Moto/<Marca>, Cortadores, Regalos, etc.
# Uso: python ordenar-modelos.py   (solo mueve las carpetas que están sueltas en Modelos)
import json,os,re,sys,datetime
base=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
d=json.load(open(os.path.join(base,'HC Customs Web/productos.json'),encoding='utf-8'))
P={str(p['id']):p for p in d['productos']}
BR=[('Toyota',r'toyota|land cruiser|hilux|tacoma|4runner|rav4|fj40|fj cruiser|corolla|prado|dyna|trd|86\b|gr86'),('Honda',r'honda|civic|crv|cr-v|s2000|accord|fit\b|xr150|xr190|crf|tornado|cbr|navi|xre|cb190|cb500|cb650|nc750|africa twin|pcx|dio\b'),
('Nissan',r'nissan|frontier|navara|x-trail|xtrail|patrol|sentra|tsuru|350z|370z|skyline|silvia|240sx|gtr|gt-r|march'),('Mitsubishi',r'mitsubishi|montero|pajero|lancer|evo\b|l200|outlander'),
('Suzuki',r'suzuki|jimny|samurai|grand vitara|vitara|swift|gixxer|gsx|v-strom|vstrom|hayabusa|dr650|drz|dr-z'),('Isuzu',r'isuzu|tfr|d-max|dmax|rodeo|trooper'),('Mazda',r'mazda|miata|mx-?5|rx-?7|rx-?8|bt-50'),
('Hyundai',r'hyundai|elantra|tucson|santa fe|accent|veloster|creta'),('Kia',r'\bkia\b|sportage|sorento|soul\b|\brio\b|picanto|cerato|forte'),('Ford',r'\bford\b|ranger|bronco|mustang|focus|fiesta|f-?150|explorer|raptor|maverick'),
('Chevrolet',r'chevrolet|chevy|silverado|camaro|corvette|equinox|colorado|aveo|spark|s10|tahoe'),('Jeep',r'jeep|wrangler|gladiator|cherokee'),('Volkswagen',r'volkswagen|\bvw\b|golf|jetta|gti|polo|amarok|beetle|vocho'),
('MINI',r'\bmini cooper'),('BMW',r'\bbmw\b|m235|e30|e36|e46|f22|gs\b|s1000'),('Mercedes-Benz',r'mercedes|amg'),('Audi',r'audi'),('Subaru',r'subaru|brz|wrx|impreza|forester'),('Range Rover - Land Rover',r'range rover|land rover|evoque|defender'),
('Dodge - RAM',r'dodge|\bram\b|charger|challenger'),('Lexus',r'lexus'),('Tesla',r'tesla'),('Porsche',r'porsche'),('Peugeot',r'peugeot'),('Renault',r'renault|duster'),
('Yamaha',r'yamaha|\byzf|\br1\b|r1m|\br6\b|\br3\b|\br25|\br15|mt-?0?7|mt-?0?9|mt-?0?3|mt-?25|mt-?10|fz|xtz|tenere|ténéré|nmax|xmax|aerox|bws|crypton|dt\s?125|\bwr\d'),('Kawasaki',r'kawasaki|ninja|zx|z900|z650|z400|klr|versys|kx'),
('Ducati',r'ducati|panigale|monster|streetfighter|scrambler|multistrada'),('Bajaj',r'bajaj|pulsar|dominar|boxer|discover'),('KTM',r'\bktm\b|duke|rc ?390|adventure 390'),('CFMOTO',r'cf ?moto|cfmoto|450 ?nk|300 ?sr|250 ?sr|450 ?sr|800 ?mt'),
('Italika',r'italika'),('TVS',r'\btvs\b|apache'),('Hero',r'\bhero\b'),('Harley-Davidson',r'harley'),('Triumph',r'triumph'),('Aprilia',r'aprilia'),('Benelli',r'benelli'),('Royal Enfield',r'royal enfield|himalayan'),('Vespa - Piaggio',r'vespa|piaggio'),('Genesis',r'genesis\b'),('Keeway',r'keeway'),('Haojue',r'haojue'),('UM',r'\bum\b')]
CAT={'piezas-para-carro':'Carro','piezas-para-moto':'Moto','regalos':'Regalos','soportes-y-tecnologia':'Soportes y tecnología','cocina':'Cocina','herramientas':'Herramientas','herramientas-para-hogar':'Herramientas','herramientas-para-emprendimientos':'Herramientas','adornos':'Adornos','adornos-decoracion':'Adornos','hogar':'Hogar','marcadores-bookmarks':'Marcadores','gopro-camera-mounts':'Soportes GoPro','drones':'Drones'}
M=os.path.join(base,'Modelos');plan=[]
TOPS=set(CAT.values())|{'Cortadores','Juguetes','Otros'}
for n in sorted(os.listdir(M)):
    f=os.path.join(M,n)
    if not os.path.isdir(f) or n in TOPS:continue
    ids=[x[3:-4] for x in os.listdir(f) if x.startswith('id-') and x.endswith('.txt')]
    p=P.get(ids[0]) if ids else None
    if not p:
        top={'patas samsung tv':'Hogar','Hot Wheels dash drifter':'Juguetes'}.get(n,'Otros');plan.append((n,top,''));continue
    top=CAT.get(p['cat'],'Otros')
    txt=(p.get('nombre','')+' '+p.get('vehiculo','')+' '+n).lower()
    if re.search(r'cortador',txt) and top in('Cocina','Regalos','Herramientas','Hogar','Adornos'): top='Cortadores'
    sub=''
    if top in('Carro','Moto'):
        veh=(p.get('vehiculo','') or p.get('nombre','')).lower()
        hits=[b for b,rx in BR if re.search(rx,veh)]
        if top=='Moto': hits=[h for h in hits if h not in('Toyota','Nissan','Mitsubishi','Isuzu','Mazda','Hyundai','Kia','Ford','Chevrolet','Jeep','Volkswagen','Mercedes-Benz','Audi','Subaru','Range Rover - Land Rover','Dodge - RAM','Lexus','Tesla','Porsche','Peugeot','Renault')] or hits
        else: hits=[h for h in hits if h not in('Yamaha','Kawasaki','Ducati','Bajaj','KTM','CFMOTO','Italika','TVS','Hero','Harley-Davidson','Triumph','Aprilia','Benelli','Royal Enfield','Vespa - Piaggio','Keeway','Haojue','UM','Genesis')] or hits
        if hits:
            pos={h:min(m.start() for m in re.finditer(dict(BR)[h],veh)) for h in set(hits)}
            sub=min(pos,key=pos.get)
        else: sub='Universal'
    plan.append((n,top,sub))

log=[]
for n,t,sub in plan:
    dd=os.path.join(M,t,sub) if sub else os.path.join(M,t)
    os.makedirs(dd,exist_ok=True); dst=os.path.join(dd,n)
    if os.path.exists(dst): print('Ya existe, no se movió:',dst); continue
    os.rename(os.path.join(M,n),dst); log.append([os.path.join(M,n),dst]); print(t,'/',sub,'<-',n)
if log: json.dump(log,open(os.path.join(M,'orden-%s.json'%datetime.datetime.now().strftime('%Y%m%d-%H%M')),'w',encoding='utf-8'),ensure_ascii=False,indent=0)
print(len(log),'carpetas ordenadas')

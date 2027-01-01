"""faux GitHub partagé, et téléphones simulés"""
import base64,hashlib,json,re,subprocess,time
class GH:
    def __init__(s,tri,gens): s.f={};s.log=[];s.w=0;s.lecture=False;s.put('tri/barcelone.json',tri,'Import');s.put('gens.json',gens,'Gens')
    def put(s,p,b,m):
        h=hashlib.sha1(b).hexdigest();s.f[p]=(h,b);s.log.append(dict(p=p,sha=hashlib.sha1(b+str(len(s.log)).encode()).hexdigest(),b=b,m=m,d=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())))
    def rep(s,route):
        r=route.request;H={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}
        def R(c,o): route.fulfill(status=c,headers=H,content_type='application/json',body=json.dumps(o))
        if r.method=='OPTIONS': return route.fulfill(status=204,headers=H)
        if 'authorization' not in r.headers or 'BONNE' not in r.headers['authorization']: return R(401,{'message':'Bad credentials'})
        u=r.url.split('voyages-prive/')[1];p,_,q=u.partition('?')
        if p=='git/blobs': return R(403 if s.lecture else 201,{'sha':'x'})
        if p=='commits': return R(200,[dict(sha=c['sha'],commit=dict(message=c['m'],author=dict(date=c['d']))) for c in reversed(s.log) if c['p']=='tri/barcelone.json'])
        p=p.replace('contents/','')
        if r.method=='GET':
            m=re.search('ref=(\\w+)',q)
            if m: c=next(c for c in s.log if c['sha']==m[1]);return R(200,dict(sha='x',content=base64.b64encode(c['b']).decode()))
            if p not in s.f: return R(404,{})
            h,b=s.f[p];return R(200,dict(sha=h,content=base64.b64encode(b).decode()))
        j=json.loads(r.post_data)
        if j.get('sha')!=s.f[p][0]: return R(409,{})
        s.put(p,base64.b64decode(j['content']),j['message']);s.w+=1;R(200,{})

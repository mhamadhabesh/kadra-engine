import sys,re;R=__import__('os').path.dirname(__import__('os').path.dirname(__import__('os').path.abspath(__file__)));sys.path[:0]=[R+'/server',R+'/registry'];import kadra_engines as K,ast
n=0
def ok(t,c):
    global n;print('ok' if c else 'BAD',t);n+=not c
for r in('facebook/musicgen-small','some/unknown','tencent/HunyuanVideo-1.5'):
    try: K.allowed(r);ok('blocked '+r,False)
    except ValueError: ok('blocked '+r,True)
ok('unique ids',len(K.BY_ID)==len(K.ENGINES)); ok('live first',K.pick('i2v')[0]['status']=='live'); ok('no forbidden',all(e['status']!='no' for t in('i2v','t2v','sfx','music','tts') for e in K.pick(t))); ok('arabic voices',all(e['ar'] for e in K.pick('tts',ar=True)) and len(K.pick('tts',ar=True))>3)
ok('grades',K.grade('apache-2.0')=='A' and K.grade('cc-by-nc-4.0')=='D' and K.grade('other')=='C' and K.grade(None)=='C' and K.BY_ID['krea/Krea-2-Turbo']['grade']=='B' and K.BY_ID['facebook/musicgen-small']['grade']=='D')
def boom(): raise OSError('down')
r=K.run_first('i2v',{'Lightricks/LTX-2.5':boom,'Wan-AI/Wan2.2-TI2V-5B':lambda:'clip','tencent/HunyuanVideo-1.5':lambda:'x'}); ok('falls to alternative',r==('Wan-AI/Wan2.2-TI2V-5B','clip'))
try: K.run_first('sfx',{'hkchengrex/MMAudio':lambda:'x'});ok('never uses forbidden',False)
except RuntimeError: ok('never uses forbidden',True)
print('bad',n)

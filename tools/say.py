import json,sys,subprocess,os,re
import numpy as np, onnxruntime as ort
from kokoro_onnx import Kokoro
i,n=int(sys.argv[1]),int(sys.argv[2]); only=sys.argv[3:] 
o=ort.SessionOptions(); o.intra_op_num_threads=1
k=Kokoro.from_session(ort.InferenceSession('k.onnx',o,providers=['CPUExecutionProvider']),'voices.bin')
V={'marsh':('am_fenrir',.96,'en-us'),'tam':('am_puck',1.06,'en-us'),'pip':('af_sky',1.0,'en-us'),'keeper':('bm_lewis',.92,'en-gb')}
FX={'marsh':'highpass=f=90','tam':'highpass=f=90',
 'pip':'asetrate=24000*1.3,aresample=24000,atempo=0.86,highpass=f=250,aecho=0.9:0.5:9:0.35',
 'keeper':'asetrate=24000*0.76,aresample=24000,atempo=1.16,aecho=0.85:0.6:70|140:0.35|0.2,lowpass=f=5200'}
os.makedirs('out',exist_ok=True)
for j,l in enumerate(json.load(open('/home/claude/t/lines.json'))):
    if j%n!=i or (only and l['id'] not in only) or os.path.exists(f"out/{l['id']}.mp3"): continue
    t=l['text']; w=l['who']
    if w=='keeper': t='. '.join(p.strip().capitalize() for p in t.lower().split('.')).strip(); t=re.sub(r'\bi\b','I',t)
    v,sp,lang=V[w]; a,sr=k.create(t,voice=v,speed=sp,lang=lang)
    a=np.concatenate([a,np.zeros(int(sr*(.35 if w=='keeper' else .08)),a.dtype)])
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(sr),'-ac','1','-i','-','-af',FX[w]+',loudnorm=I=-17:TP=-1.5,aresample=24000','-c:a','libmp3lame','-b:a','48k',f"out/{l['id']}.mp3"],input=a.astype('f4').tobytes(),check=True)

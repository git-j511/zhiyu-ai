"""Rebuild the answer scorer with Python, NumPy and Node. No network or user data."""
import json
import shutil
import os
from pathlib import Path
import subprocess
os.environ['OPENBLAS_NUM_THREADS']='1'
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
pack=json.loads(subprocess.check_output(['node','scripts/prepare-answers.cjs'],cwd=ROOT).decode('utf8'))
rows=np.array(pack.pop('examples'),dtype=np.float64)
# Keep all variants of a question together during validation.
valid=rows[:,0]%7==0
x=rows[:,1:-1]
y=rows[:, -1:]
def fit(train):
    rng=np.random.default_rng(174)
    sizes=[x.shape[1],24,12,1]
    weights=[]
    for a,b in zip(sizes,sizes[1:]):
        weights.extend([rng.normal(0,(2/(a+b))**.5,size=(a,b)),np.zeros(b)])
    first=[np.zeros_like(w) for w in weights]
    second=[np.zeros_like(w) for w in weights]
    def forward(v):
        a=[v]
        for i in range(0,6,2):
            z=a[-1]@weights[i]+weights[i+1]
            a.append(np.tanh(z) if i<4 else 1/(1+np.exp(-z)))
        return a
    t=0
    for epoch in range(50):
        order=rng.permutation(np.flatnonzero(train))
        for i in range(0,len(order),192):
            idx=order[i:i+192]
            act=forward(x[idx])
            grad=(act[-1]-y[idx])/len(idx)
            t+=1
            for k in (2,1,0):
                dw=act[k].T@grad+weights[k*2]*.00005
                db=grad.sum(axis=0)
                if k:grad=(grad@weights[k*2].T)*(1-act[k]**2)
                for j,g in [(k*2,dw),(k*2+1,db)]:
                    first[j]=.9*first[j]+.1*g
                    second[j]=.999*second[j]+.001*g*g
                    weights[j]-=(.006 if epoch<35 else .002)*first[j]/(1-.9**t)/(np.sqrt(second[j]/(1-.999**t))+1e-8)
    if (~train).any():
        print('Mean absolute error against synthetic targets on held-out tasks:',round(float(np.abs(forward(x[~train])[-1]-y[~train]).mean()),4))
    return [dict(w=w.T.round(7).tolist(),b=b.round(7).tolist()) for w,b in zip(weights[::2],weights[1::2])]
print(len(pack['rubrics']),'rubrics,',len(rows),'training and evaluation examples')
fit(~valid)
pack['net']=fit(np.ones(len(x),dtype=bool))
body=json.dumps(pack,ensure_ascii=False,separators=(',',':'))
output=ROOT/'local-build'
shutil.copytree(ROOT/'dist',output,dirs_exist_ok=True)
(output/'answer-model.js').write_text('// Generated locally by scripts/train-answers.py.\nconst answerModel='+body+';\n',encoding='utf8',newline='\n')
print('Local trained edition:',output/'index.html')


import onnx,sys;from onnx import helper as h
D=sys.argv[1]; b=open(D+'/b00.onnx','rb').read(); m=onnx.load_from_string(b); print('opset',[(o.domain,o.version) for o in m.opset_import],'value_info',len(m.graph.value_info))
P='/b/attn1/'; by={n.output[0]:n for n in m.graph.node}
mul=next(n for n in m.graph.node if n.op_type=='Mul' and P+'MatMul_output_0' in n.input); sc=[i for i in mul.input if i!=P+'MatMul_output_0'][0]; print('scale',sc)
v=m.opset_import[0].version; G=8; N=[]
kw=dict(num_outputs=G) if v>=18 else {}
for t,s in(('q','Transpose_output_0'),('k','Transpose_2_output_0'),('v','Transpose_1_output_0')): N.append(h.make_node('Split',[P+s],[f'/k/{t}{i}' for i in range(G)],name=f'/k/s{t}',axis=1,**kw))
for i in range(G):
    N+=[h.make_node('MatMul',[f'/k/q{i}',f'/k/k{i}'],[f'/k/a{i}'],name=f'/k/m{i}'),h.make_node('Mul',[f'/k/a{i}',sc],[f'/k/b{i}'],name=f'/k/u{i}'),h.make_node('Softmax',[f'/k/b{i}'],[f'/k/c{i}'],name=f'/k/x{i}',axis=-1),h.make_node('MatMul',[f'/k/c{i}',f'/k/v{i}'],[f'/k/o{i}'],name=f'/k/n{i}')]
N.append(h.make_node('Concat',[f'/k/o{i}' for i in range(G)],[P+'MatMul_X_output_0'],name='/k/cat',axis=1))
for q in ('Transpose_output_0','Transpose_2_output_0','Transpose_1_output_0'): N.append(h.make_node('Constant',[],[P+q.replace('Transpose','TransposX')],name='/k/'+q,value=h.make_tensor('z',1,[1,1,1,1],[0.0])))
t=onnx.ModelProto(); t.graph.node.extend(N); T=t.SerializeToString(); open('att.bin','wb').write(T); print('tail',len(T))
import glob
for f in sorted(glob.glob(D+'/b??.onnx')):
    x=open(f,'rb').read(); c=x.count(P.encode()+b'MatMul_1_output_0'); same=sc.encode() in x; assert c==2 and same and all(x.count((P+q).encode())==2 for q in ('Transpose_output_0','Transpose_2_output_0','Transpose_1_output_0')),f

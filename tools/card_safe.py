"""onnxruntime (كرت الشاشة عبر WebGPU، 1.31) يخطئ في الالتفاف حين لا يكون عدد قنوات الدخل من مضاعفات 4 (غير 3).
نكمّل الدخل والأوزان بأصفار: الناتج نفسه على المعالج، وصحيح على الكرت.  python3 card_safe.py <من> <إلى>"""
import sys, numpy as np, onnx
from onnx import helper as H, numpy_helper as N


def fix(m):
    I = {i.name: i for i in m.graph.initializer}; out, n = [], 0
    for c in m.graph.node:
        w = I.get(c.input[1]) if c.op_type == "Conv" else None; g = next((a.i for a in c.attribute if a.name == "group"), 1)
        if w is not None and g == 1 and w.dims[1] % 4 and w.dims[1] != 3:
            a = N.to_array(w); add = -a.shape[1] % 4; n += 1; W, P, X = f"cs_w{n}", f"cs_p{n}", f"cs_x{n}"
            m.graph.initializer.extend([N.from_array(np.pad(a, [(0, 0), (0, add)] + [(0, 0)] * (a.ndim - 2)), W), N.from_array(np.array([0] * a.ndim + [0, add] + [0] * (a.ndim - 2), np.int64), P)])
            out.append(H.make_node("Pad", [c.input[0], P], [X], name=f"card_safe_{n}")); c.input[0], c.input[1] = X, W
        out.append(c)
    used = {i for c in out for i in c.input}; keep = [i for i in m.graph.initializer if i.name in used]
    del m.graph.node[:], m.graph.initializer[:]; m.graph.node.extend(out); m.graph.initializer.extend(keep); return n


if __name__ == "__main__":
    m = onnx.load(sys.argv[1]); print("convs padded", fix(m)); onnx.save(m, sys.argv[2])

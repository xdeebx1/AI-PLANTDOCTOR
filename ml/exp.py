import torch, numpy as np
from transformers import AutoModel
m=AutoModel.from_pretrained('facebook/dinov2-small').eval()
class W(torch.nn.Module):
    def __init__(s,m): super().__init__(); s.m=m
    def forward(s,x):
        h=s.m(pixel_values=x).last_hidden_state
        return torch.cat([h[:,0],h[:,1:].mean(1)],1)
w=W(m); x=torch.randn(1,3,224,224)
torch.onnx.export(w,x,'dino.onnx',input_names=['x'],output_names=['f'],opset_version=17,dynamo=False)
from onnxruntime.quantization import quantize_dynamic, QuantType
quantize_dynamic('dino.onnx','dino_q.onnx',weight_type=QuantType.QUInt8)
import os; print(os.path.getsize('dino.onnx')/1e6, os.path.getsize('dino_q.onnx')/1e6)

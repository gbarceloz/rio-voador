"""Junta os quadros do Blender em public/quadros/impacto.bin. Uso: python dados/quadros.py pasta-com-png [qualidade]"""
import io, pathlib, struct, sys
from PIL import Image
pasta, q = pathlib.Path(sys.argv[1]), int(sys.argv[2]) if len(sys.argv) > 2 else 62
partes = []
for f in sorted(pasta.glob("*.png")):
    b = io.BytesIO(); Image.open(f).convert("RGB").save(b, "WEBP", quality=q, method=6); partes.append(b.getvalue())
saida = pathlib.Path(__file__).parent.parent / "public/quadros/impacto.bin"; saida.parent.mkdir(exist_ok=True)
saida.write_bytes(struct.pack(f"<{len(partes) + 1}I", len(partes), *map(len, partes)) + b"".join(partes))
print(len(partes), "quadros,", saida.stat().st_size // 1024, "KB")

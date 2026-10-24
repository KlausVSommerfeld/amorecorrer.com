"""Prepara as fotos do eval como o navegador prepara (src/lib/imagens.ts).

Uso: python3 scripts/ocr-eval/preparar.py <pasta> <saida>

<pasta>/N1/*.jpg|*.jpeg|*.png e <pasta>/N1/gabarito.json, uma subpasta por
notificação. Cada foto sai endireitada pela orientação EXIF, com no máximo
1600 px no lado maior, em JPEG de até 1 MB (qualidade 85, depois 70 e 55).
As duas pastas ficam FORA do repositório: as notificações têm dados pessoais.
"""
import io
import shutil
import sys
from pathlib import Path

from PIL import Image, ImageOps

LADO_MAXIMO = 1600
MAX_BYTES = 1_048_576
QUALIDADES = (85, 70, 55)
EXTENSOES = {".jpg", ".jpeg", ".png"}


def preparar(origem: Path, destino: Path) -> None:
    img = ImageOps.exif_transpose(Image.open(origem))
    if img.mode != "RGB":
        fundo = Image.new("RGB", img.size, "white")
        fundo.paste(img, mask=img.getchannel("A") if "A" in img.getbands() else None)
        img = fundo
    img.thumbnail((LADO_MAXIMO, LADO_MAXIMO))
    for q in QUALIDADES:
        buf = io.BytesIO()
        img.save(buf, "JPEG", quality=q)
        if buf.tell() <= MAX_BYTES:
            destino.write_bytes(buf.getvalue())
            return
    raise SystemExit(f"{origem.name}: não coube em 1 MB nem com qualidade 55")


def main() -> None:
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    pasta, saida = Path(sys.argv[1]), Path(sys.argv[2])
    for n in sorted(p for p in pasta.iterdir() if p.is_dir()):
        fotos = sorted(f for f in n.iterdir() if f.suffix.lower() in EXTENSOES)
        if not 1 <= len(fotos) <= 4:
            raise SystemExit(f"{n.name}: são {len(fotos)} fotos; o site aceita de 1 a 4")
        if not (n / "gabarito.json").exists():
            raise SystemExit(f"{n.name}: falta o gabarito.json")
        alvo = saida / n.name
        alvo.mkdir(parents=True, exist_ok=True)
        for i, f in enumerate(fotos, 1):
            preparar(f, alvo / f"{i}.jpg")
        shutil.copy(n / "gabarito.json", alvo / "gabarito.json")
        print(f"{n.name}: {len(fotos)} foto(s)")


if __name__ == "__main__":
    main()

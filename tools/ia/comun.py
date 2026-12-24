"""Motor de IA de Urbex radar: huellas de imagen, etiquetas y comparación punto por punto.
Modelos abiertos (Hugging Face, transformers):
  - facebook/dinov2-base (Apache 2.0): huella para encontrar fotos parecidas.
  - ETH-CVG/lightglue_superpoint (LightGlue Apache 2.0; pesos de SuperPoint solo para uso no comercial): puntos que coinciden entre dos fotos.
  - google/siglip2-base-patch16-224 (Apache 2.0): etiquetas sin entrenar (interior con muebles, vacío, grafitis…).
Todo en CPU: pensado para GitHub Actions gratis."""
import hashlib, json, pathlib
import numpy as np, torch, cv2
from PIL import Image, ImageOps

torch.set_num_threads(4)
DINO, LG, SIG = 'facebook/dinov2-base', 'ETH-CVG/lightglue_superpoint', 'google/siglip2-base-patch16-224'
ETIQUETAS = {
    'interior_lleno': 'the interior of an old abandoned palace or mansion still full of furniture, paintings and objects',
    'interior_vacio': 'an empty abandoned room with nothing left inside',
    'grafiti': 'walls covered with graffiti and vandalism',
    'escombros': 'a ruined interior with rubble and a collapsed ceiling',
    'fachada': 'the facade of an old chateau, palace or manor house',
    'iglesia': 'the interior of a church, chapel or monastery',
    'industrial': 'an abandoned factory or industrial building',
    'hospital_escuela': 'an abandoned hospital, school or office',
    'moderno': 'a modern house or apartment',
    'naturaleza': 'a landscape or garden without buildings',
}

# Según la versión de transformers, get_*_features devuelve el tensor o un objeto con pooler_output
def tensor(x): return x if isinstance(x, torch.Tensor) else getattr(x, 'pooler_output', None) if getattr(x, 'pooler_output', None) is not None else x[0]

def abre(ruta, lado=None):
    im = ImageOps.exif_transpose(Image.open(ruta)).convert('RGB')
    if lado and max(im.size) > lado: im.thumbnail((lado, lado), Image.LANCZOS)
    return im

def sha(ruta): return hashlib.sha1(pathlib.Path(ruta).read_bytes()).hexdigest()

class Motor:
    def __init__(self, etiquetas=True, puntos=True):
        from transformers import AutoImageProcessor, AutoModel
        self.dp = AutoImageProcessor.from_pretrained(DINO); self.dm = AutoModel.from_pretrained(DINO).eval()
        self.lp = self.lm = self.sp = self.sm = None
        if puntos:
            from transformers import AutoModelForKeypointMatching
            self.lp = AutoImageProcessor.from_pretrained(LG); self.lm = AutoModelForKeypointMatching.from_pretrained(LG).eval()
        if etiquetas:
            from transformers import AutoProcessor, AutoModel as AM
            self.sp = AutoProcessor.from_pretrained(SIG); self.sm = AM.from_pretrained(SIG).eval()
            with torch.no_grad():
                t = self.sp(text=[f'This is a photo of {v}.' for v in ETIQUETAS.values()], padding='max_length', max_length=64, return_tensors='pt')
                self.te = torch.nn.functional.normalize(tensor(self.sm.get_text_features(**t)), dim=-1)

    @torch.no_grad()
    def huella(self, im):
        """Huella DINOv2: token de clase + media de los parches, sin recortar la foto."""
        x = self.dp(images=im, do_center_crop=False, size={'shortest_edge': 336}, return_tensors='pt')
        h = self.dm(**x).last_hidden_state
        cls = torch.nn.functional.normalize(h[:, 0], dim=-1)
        gem = torch.nn.functional.normalize(h[:, 1:].mean(1), dim=-1)
        return torch.nn.functional.normalize(torch.cat([cls, gem], -1), dim=-1)[0].numpy().astype(np.float32)

    @torch.no_grad()
    def etiquetas(self, im):
        x = self.sp(images=im, return_tensors='pt')
        f = torch.nn.functional.normalize(tensor(self.sm.get_image_features(**x)), dim=-1)
        lg = (f @ self.te.T) * self.sm.logit_scale.exp() + self.sm.logit_bias
        p = torch.sigmoid(lg)[0].numpy()
        return {k: round(float(v), 3) for k, v in zip(ETIQUETAS, p)}

    @torch.no_grad()
    def puntos(self, a, b, lado=640):
        """Puntos que coinciden entre dos fotos (LightGlue) y cuántos sobreviven a una comprobación geométrica (RANSAC)."""
        ia, ib = abre(a, lado), abre(b, lado)
        x = self.lp([[ia, ib]], return_tensors='pt')
        out = self.lm(**x)
        r = self.lp.post_process_keypoint_matching(out, [[(ia.height, ia.width), (ib.height, ib.width)]], threshold=0.2)[0]
        k0, k1 = r['keypoints0'].numpy().astype(np.float32), r['keypoints1'].numpy().astype(np.float32)
        if len(k0) < 8: return {'pares': int(len(k0)), 'firmes': 0}
        m = None
        for metodo in (cv2.USAC_MAGSAC, cv2.FM_RANSAC):   # sin nada en común, MAGSAC puede fallar: entonces RANSAC, y si no, 0
            try:
                F, m = cv2.findFundamentalMat(k0, k1, metodo, 1.5, 0.999, 10000) if metodo == cv2.USAC_MAGSAC else cv2.findFundamentalMat(k0, k1, metodo, 1.5, 0.999)
                break
            except cv2.error: m = None
        return {'pares': int(len(k0)), 'firmes': int(m.sum()) if m is not None else 0}

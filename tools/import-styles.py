"""
Import the case style packs into the page. Reads only; never changes the packs.

  phone  deliveries/iPhone17PM-四种风格提案-20261030.zip
         → public/models/cases/<id>.glb  (the case-only GLBs; the phone model is already in public/models)
  pods   WorkBuddy/2026-10-30-23-38-39 (AirPods black-gold model + five retextured styles)
         → public/models/airpods-chu.glb
         → public/pods/<id>/basecolor.jpg (2048×1024) and mr.png (1024×512, G roughness, B metal)

Usage: python -I tools/import-styles.py <phone zip> <workbuddy folder>
"""
import os
import shutil
import sys
import zipfile

from PIL import Image

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC = os.path.join(HERE, 'public')
PHONE_STYLES = ['01-black-cloud', '02-ivory-seal', '03-red-relief', '04-bronze-geometry']
POD_STYLES = ['01-zhuqi-heiwen', '02-motuo', '03-miaojin-yuanwen', '04-jindi-heifeng', '05-shoumian-yupai']


def phone(zip_path):
    out = os.path.join(PUBLIC, 'models', 'cases')
    os.makedirs(out, exist_ok=True)
    with zipfile.ZipFile(zip_path) as z:
        for info in z.infolist():
            name = info.filename.rsplit('/', 1)[-1]
            for sid in PHONE_STYLES:
                if name == f'{sid}-case-only.glb':
                    with open(os.path.join(out, f'{sid}.glb'), 'wb') as f:
                        f.write(z.read(info))
                    print('case', sid, info.file_size)


def pods(root):
    model = os.path.join(root, 'model_view', 'AirPodsPro-黑金凤鸟模型-20261030', 'airpods-pro-chu-black-gold.glb')
    shutil.copyfile(model, os.path.join(PUBLIC, 'models', 'airpods-chu.glb'))
    print('pods model', os.path.getsize(model))
    for sid in POD_STYLES:
        src = os.path.join(root, 'styles', sid)
        out = os.path.join(PUBLIC, 'pods', sid)
        os.makedirs(out, exist_ok=True)
        Image.open(os.path.join(src, 'basecolor.jpg')).convert('RGB').resize((2048, 1024), Image.LANCZOS) \
            .save(os.path.join(out, 'basecolor.jpg'), quality=90)
        Image.open(os.path.join(src, 'metallic-roughness.png')).convert('RGB').resize((1024, 512), Image.LANCZOS) \
            .save(os.path.join(out, 'mr.png'), optimize=True)
        print('pods style', sid)


if __name__ == '__main__':
    phone(sys.argv[1])
    pods(sys.argv[2])

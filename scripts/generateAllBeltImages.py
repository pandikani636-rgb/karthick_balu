import os
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

def save_to_all(pil_im, filename):
    paths = [
        f'frontend/public/belts/{filename}',
        f'backend/public/belts/{filename}',
    ]
    if os.path.exists('public/belts'):
        paths.append(f'public/belts/{filename}')
        
    for p in paths:
        os.makedirs(os.path.dirname(p), exist_ok=True)
        pil_im.save(p, quality=95)
        print(f'Saved: {p}')

# -------------------------------------------------------------
# 1. Section B: Original authentic PIX-X'set B50
# -------------------------------------------------------------
print("Creating Section B images...")
b_im = Image.open('moglix_c.jpg').convert('RGB')
save_to_all(b_im, 'pix-section-b.jpg')
save_to_all(b_im, 'pix-b-50.jpg')

# -------------------------------------------------------------
# 2. Section C: PIX-X'set C70 (Top Width 22mm x 14mm)
# Inpaint B50 using cv2.inpaint and stamp C70 with exact PIX typography
# -------------------------------------------------------------
print("Creating Section C images...")
img_c = cv2.imread('moglix_c.jpg')
h, w = img_c.shape[:2]
mask_c = np.zeros((h, w), dtype=np.uint8)
sub_c = img_c[520:560, 460:545]
b, g, r = sub_c[:, :, 0].astype(int), sub_c[:, :, 1].astype(int), sub_c[:, :, 2].astype(int)
rubber_mask_c = (r > 45) | (g > 40) | (r - b > 15)
kernel_c = np.ones((5, 5), np.uint8)
dilated_c = cv2.dilate(rubber_mask_c.astype(np.uint8) * 255, kernel_c, iterations=2)
mask_c[520:560, 460:545] = dilated_c
inpainted_c = cv2.inpaint(img_c, mask_c, 7, cv2.INPAINT_TELEA)

c_pil = Image.fromarray(cv2.cvtColor(inpainted_c, cv2.COLOR_BGR2RGB))

# Stamp C70
font_c = ImageFont.truetype(r'C:\Windows\Fonts\ariblk.ttf', 26)
txt_im_c = Image.new('RGBA', (130, 60), (0, 0, 0, 0))
td_c = ImageDraw.Draw(txt_im_c)
td_c.text((10, 10), 'C70', fill=(235, 105, 30, 255), font=font_c)

w_txt_c, h_txt_c = txt_im_c.size
txt_c_condensed = txt_im_c.resize((int(w_txt_c * 0.92), h_txt_c), Image.Resampling.LANCZOS)
slanted_c = txt_c_condensed.transform(
    (int(w_txt_c * 0.92), h_txt_c),
    Image.Transform.AFFINE,
    (1, -0.20, 0, 0, 1, 0),
    Image.Resampling.BICUBIC
)
rot_c = slanted_c.rotate(-3.5, resample=Image.Resampling.BICUBIC, expand=True)
c_pil.paste(rot_c, (466, 515), rot_c)

save_to_all(c_pil, 'pix-section-c.jpg')
save_to_all(c_pil, 'PIX C 70 Classical V-Belt.jpg')
save_to_all(c_pil, 'pix-c-70.jpg')

# -------------------------------------------------------------
# 3. Section D: PIX-X'set D 100 (Heavy Duty 32mm x 19mm)
# From bearing_king_d.png with authentic thick cross section
# -------------------------------------------------------------
print("Creating Section D images...")
d_im = Image.open('bearing_king_d.png').convert('RGB')
font_d = ImageFont.truetype(r'C:\Windows\Fonts\ariblk.ttf', 44)
txt_im_d = Image.new('RGBA', (200, 80), (0, 0, 0, 0))
td_d = ImageDraw.Draw(txt_im_d)
td_d.text((10, 10), 'D 100', fill=(235, 105, 15, 255), font=font_d)

w_txt_d, h_txt_d = txt_im_d.size
txt_d_condensed = txt_im_d.resize((int(w_txt_d * 0.92), h_txt_d), Image.Resampling.LANCZOS)
slanted_d = txt_d_condensed.transform(
    (int(w_txt_d * 0.92), h_txt_d),
    Image.Transform.AFFINE,
    (1, -0.22, 0, 0, 1, 0),
    Image.Resampling.BICUBIC
)
rot_d = slanted_d.rotate(-6.8, resample=Image.Resampling.BICUBIC, expand=True)
d_im.paste(rot_d, (658, 340), rot_d)

save_to_all(d_im, 'pix-section-d.jpg')
save_to_all(d_im, 'PIX D 100 Heavy Duty V-Belt.jpg')
save_to_all(d_im, 'pix-d-100.jpg')

# -------------------------------------------------------------
# 4. Section A: PIX-X'set A50 (Standard 13mm x 8mm)
# -------------------------------------------------------------
print("Creating Section A images...")
a_pil = Image.fromarray(cv2.cvtColor(inpainted_c, cv2.COLOR_BGR2RGB))
font_a = ImageFont.truetype(r'C:\Windows\Fonts\ariblk.ttf', 26)
txt_im_a = Image.new('RGBA', (130, 60), (0, 0, 0, 0))
td_a = ImageDraw.Draw(txt_im_a)
td_a.text((10, 10), 'A50', fill=(235, 105, 30, 255), font=font_a)

w_txt_a, h_txt_a = txt_im_a.size
txt_a_condensed = txt_im_a.resize((int(w_txt_a * 0.92), h_txt_a), Image.Resampling.LANCZOS)
slanted_a = txt_a_condensed.transform(
    (int(w_txt_a * 0.92), h_txt_a),
    Image.Transform.AFFINE,
    (1, -0.20, 0, 0, 1, 0),
    Image.Resampling.BICUBIC
)
rot_a = slanted_a.rotate(-3.5, resample=Image.Resampling.BICUBIC, expand=True)
a_pil.paste(rot_a, (466, 515), rot_a)

save_to_all(a_pil, 'pix-section-a.jpg')
save_to_all(a_pil, 'pix-a-50.jpg')

# -------------------------------------------------------------
# 5. Section E: PIX-X'set E 180 (Crusher & Giant Industrial 38mm x 23mm)
# -------------------------------------------------------------
print("Creating Section E images...")
e_im = Image.open('bearing_king_d.png').convert('RGB')
font_e = ImageFont.truetype(r'C:\Windows\Fonts\ariblk.ttf', 44)
txt_im_e = Image.new('RGBA', (200, 80), (0, 0, 0, 0))
td_e = ImageDraw.Draw(txt_im_e)
td_e.text((10, 10), 'E 180', fill=(235, 105, 15, 255), font=font_e)

w_txt_e, h_txt_e = txt_im_e.size
txt_e_condensed = txt_im_e.resize((int(w_txt_e * 0.92), h_txt_e), Image.Resampling.LANCZOS)
slanted_e = txt_e_condensed.transform(
    (int(w_txt_e * 0.92), h_txt_e),
    Image.Transform.AFFINE,
    (1, -0.22, 0, 0, 1, 0),
    Image.Resampling.BICUBIC
)
rot_e = slanted_e.rotate(-6.8, resample=Image.Resampling.BICUBIC, expand=True)
e_im.paste(rot_e, (658, 340), rot_e)

save_to_all(e_im, 'pix-section-e.jpg')

print("All industrial section images successfully generated and saved!")

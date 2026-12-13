import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

base_path = 'frontend/public/belts/PIX C 70 Classical V-Belt.jpg'
base_im = Image.open(base_path).convert('RGB')
w, h = base_im.size

# Orange color matching original PIX branding
ORANGE = (215, 95, 30)
ORANGE_SUB = (200, 110, 40)
RUBBER = (35, 34, 38)

def create_section_image(section_code, section_size, filename_base, belt_scale=1.0):
    im = base_im.copy()
    
    # If scaling (e.g. for D and E section to look visibly thicker/heavier)
    if belt_scale != 1.0:
        # Scale slightly from center
        cx, cy = w // 2, h // 2
        scaled = im.resize((int(w * belt_scale), int(h * belt_scale)), Image.Resampling.LANCZOS)
        sw, sh = scaled.size
        # Crop or paste back to 447x447 with white background
        new_im = Image.new('RGB', (w, h), (255, 255, 255))
        new_im.paste(scaled, (cx - sw // 2, cy - sh // 2))
        im = new_im

    # Cover the old "B50" area with clean matte rubber texture
    draw = ImageDraw.Draw(im)
    
    # We patch from x=198 to x=240, y=274 to y=308 with rubber color and blend
    for y in range(270, 312):
        for x in range(195, 245):
            # Check if this pixel was orange in original
            orig_r, orig_g, orig_b = base_im.getpixel((min(x, w-1), min(y, h-1)))
            if orig_r > 120 and orig_g > 40 and orig_b < 75:
                # Sample a nearby rubber pixel at (x, y-15) or (x, y+15)
                sample_y = max(250, min(320, y - 16 if y > 290 else y + 16))
                sr, sg, sb = base_im.getpixel((min(x, w-1), sample_y))
                im.putpixel((x, y), (sr, sg, sb))

    # Apply subtle blur over the patched region to seamlessly blend rubber grain
    patch_box = (193, 268, 247, 314)
    patch_region = im.crop(patch_box).filter(ImageFilter.GaussianBlur(radius=1.0))
    im.paste(patch_region, patch_box)

    # Now create high-resolution angled stamp for the section code e.g. "C70", "D100"
    # Angle is ~23.5 degrees downward
    txt_im = Image.new('RGBA', (120, 60), (0, 0, 0, 0))
    txt_draw = ImageDraw.Draw(txt_im)
    
    font_bold = ImageFont.truetype(r'C:\Windows\Fonts\arialbd.ttf', 17)
    txt_draw.text((4, 4), section_code, fill=ORANGE, font=font_bold)
    
    # Rotate by -23.5 degrees (clockwise downwards)
    rot_txt = txt_im.rotate(-23.5, resample=Image.Resampling.BICUBIC, expand=True)
    
    # Paste onto the belt
    paste_x = 198
    paste_y = 276
    im.paste(rot_txt, (paste_x, paste_y), rot_txt)

    # Save to frontend and backend public directories
    out_paths = [
        f'frontend/public/belts/{filename_base}',
        f'backend/public/belts/{filename_base}',
        f'public/belts/{filename_base}' if os.path.exists('public') else None,
    ]
    
    for p in out_paths:
        if p:
            os.makedirs(os.path.dirname(p), exist_ok=True)
            im.save(p, quality=95)
            print(f'Saved {p}')

# 1. Section C (22 x 14 mm)
create_section_image('C70', '22 x 14 mm', 'pix-section-c.jpg', belt_scale=1.03)
# Also save as PIX C 70 Classical V-Belt.jpg so both names work
create_section_image('C70', '22 x 14 mm', 'PIX C 70 Classical V-Belt.jpg', belt_scale=1.03)
create_section_image('C70', '22 x 14 mm', 'pix-c-70.jpg', belt_scale=1.03)

# 2. Section D (32 x 19 mm) - noticeably thicker heavy duty belt
create_section_image('D100', '32 x 19 mm', 'pix-section-d.jpg', belt_scale=1.10)
create_section_image('D100', '32 x 19 mm', 'PIX D 100 Heavy Duty V-Belt.jpg', belt_scale=1.10)
create_section_image('D100', '32 x 19 mm', 'pix-d-100.jpg', belt_scale=1.10)

# 3. Section A (13 x 8 mm) - thinner standard belt
create_section_image('A50', '13 x 8 mm', 'pix-section-a.jpg', belt_scale=0.95)
create_section_image('A50', '13 x 8 mm', 'pix-a-50.jpg', belt_scale=0.95)

# 4. Section B (17 x 11 mm) - the authentic B50 belt
create_section_image('B50', '17 x 11 mm', 'pix-section-b.jpg', belt_scale=1.0)
create_section_image('B50', '17 x 11 mm', 'pix-b-50.jpg', belt_scale=1.0)

# 5. Section E (38 x 23 mm) - giant industrial crusher drive
create_section_image('E180', '38 x 23 mm', 'pix-section-e.jpg', belt_scale=1.18)

print('All section images created successfully!')

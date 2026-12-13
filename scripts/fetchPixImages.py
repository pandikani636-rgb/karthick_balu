import urllib.request, ssl, re

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

urls = [
    'https://pixtrans.com/products/belts/classical-belts',
    'https://pixtrans.com/products/belts/wedge-belts',
    'https://pixtrans.com/products/belts/narrow-belts',
]

for url in urls:
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    try:
        with urllib.request.urlopen(req, context=ctx, timeout=8) as r:
            html = r.read().decode('utf-8', errors='ignore')
            imgs = re.findall(r'https://[^"\']+\.(?:webp|jpg|png)', html)
            print(url)
            for img in set(imgs):
                if 'product' in img or 'belt' in img:
                    print('  ', img)
    except Exception as e:
        print(url, 'Error:', e)

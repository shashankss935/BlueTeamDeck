# BATCH 12 visual verification — assert the Signal Desk palette landed
from PIL import Image
from collections import Counter

def top_colors(path, n=8):
    im = Image.open(path).convert('RGB')
    im = im.resize((im.width // 4, im.height // 4))
    px = list(im.getdata())
    return Counter(px).most_common(n), im.size

TARGETS = {
    'dark ground #12110F': (0x12, 0x11, 0x0F),
    'dark surface #1B1815': (0x1B, 0x18, 0x15),
    'dark surface2 #24201B': (0x24, 0x20, 0x1B),
    'light paper #F6F1E7': (0xF6, 0xF1, 0xE7),
    'light card #FBF7EE': (0xFB, 0xF7, 0xEE),
    'orange #FF8A3D': (0xFF, 0x8A, 0x3D),
    'cobalt #9DB8FF': (0x9D, 0xB8, 0xFF),
}
def near(c, t, tol=10):
    return all(abs(a - b) <= tol for a, b in zip(c, t))

for shot in ['dark-home', 'dark-triage', 'dark-command', 'light-home']:
    path = f'/tmp/render/{shot}.png'
    tops, size = top_colors(path)
    found = {name: any(near(c, t) for c, _ in tops) for name, t in TARGETS.items()}
    print(f'== {shot} {size}')
    for name, hit in found.items():
        print(f'   {"HIT " if hit else "—   "} {name}')
    print('   top-5:', [(f"#{r:02X}{g:02X}{b:02X}", n) for (r, g, b), n in tops[:5]])

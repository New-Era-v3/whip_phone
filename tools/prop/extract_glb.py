"""Decode the phone page's embedded Duo model (html/core/duo_glb.js) back into a plain duo.glb.

The page carries duo.glb as a base64 string so it needs no file fetches. The prop build (build_prop.py) starts from the
same model, so the phone in the hand and the phone on the screen are one shape. Plain Python, no packages:

    python -I tools/prop/extract_glb.py

It writes tools/prop/duo.glb next to this script and checks the glTF magic.
"""
import base64
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent
SOURCE = HERE.parent.parent / 'html' / 'core' / 'duo_glb.js'
OUT = HERE / 'duo.glb'


def main():
    text = SOURCE.read_text(encoding='utf-8')
    found = re.search(r"GLB = '([^']+)'", text)
    if not found:
        sys.exit('extract_glb: no GLB string in ' + str(SOURCE))
    data = base64.b64decode(found.group(1))
    # A binary glTF starts with the ASCII magic "glTF"; anything else means the page's string is not the model.
    if data[:4] != b'glTF':
        sys.exit('extract_glb: decoded data is not a glTF binary (magic %r)' % data[:4])
    OUT.write_bytes(data)
    print('extract_glb: wrote %s (%d bytes)' % (OUT, len(data)))


if __name__ == '__main__':
    main()

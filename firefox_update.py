"""Stage a Firefox update from the exact XPI returned by Mozilla.

Never edit a signed XPI. Signature metadata checks here guard against accidental
ZIP substitution. Firefox itself verifies the cryptographic signature.
"""
from pathlib import Path
import hashlib
import json
import shutil
import sys
import tempfile
from zipfile import ZipFile
from package import build

def stage(signed, dest, *, listed=False):
    with tempfile.TemporaryDirectory() as work, ZipFile(signed) as xpi, ZipFile(build(Path(work), True, listed=listed)) as original:
        names = xpi.namelist()
        if len(set(names)) != len(names) or xpi.testzip() is not None:
            raise ValueError('Malformed XPI')
        if not {'META-INF/mozilla.rsa', 'META-INF/mozilla.sf', 'META-INF/manifest.mf'} <= set(names):
            raise ValueError('Missing Mozilla signature metadata')
        contents = {f for f in names if not f.startswith('META-INF/') and not f.endswith('/')}
        if contents != set(original.namelist()):
            raise ValueError('Unexpected files in the signed package')
        for name in contents:
            if name == 'manifest.json' and json.loads(xpi.read(name)) == json.loads(original.read(name)):
                continue
            if xpi.read(name) != original.read(name):
                raise ValueError('Signed package does not match the reviewed release')
        manifest = json.loads(xpi.read('manifest.json'))
    gecko = manifest['browser_specific_settings']['gecko']
    base = 'https://github.com/alex-manko-official/starflow/releases/download'
    version = manifest['version']
    filename = f'Starflow-{version}.xpi'
    release = {'version': version, 'update_link': f'{base}/v{version}/{filename}',
               'update_hash': 'sha256:'+hashlib.sha256(signed.read_bytes()).hexdigest(),
               'applications': {'gecko': {'strict_min_version': gecko['strict_min_version']}}}
    output = {'addons': {gecko['id']: {'updates': [release]}}}
    dest.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(signed, dest / filename)
    (dest / 'updates.json').write_text(json.dumps(output, indent=2)+'\n')
    print(release['update_link'], release['update_hash'])

if __name__ == '__main__':
    if len(sys.argv) != 3 and not (len(sys.argv) == 4 and sys.argv[3] == '--listed'):
        raise SystemExit('Usage: python3 firefox_update.py SIGNED.xpi OUTPUT_DIRECTORY [--listed]')
    stage(Path(sys.argv[1]), Path(sys.argv[2]), listed=len(sys.argv) == 4)

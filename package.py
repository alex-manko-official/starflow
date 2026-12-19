"""Build both unpacked-extension archives using only the Python standard library."""
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import sys

ROOT = Path(__file__).resolve().parent
RUNTIME = ('attention.js', 'background.js', 'content.js', 'feed.css', 'home.css',
           'privacy.html', 'options.css', 'options.html', 'options.js', 'recommender.js',
           'icons/16.png', 'icons/32.png', 'icons/48.png', 'icons/128.png')


def build(directory, firefox=False, *, listed=False):
    if listed and not firefox:
        raise ValueError("Only Firefox packages can target AMO")
    manifest = json.loads((ROOT / 'manifest.json').read_text())
    suffix = ''
    if firefox:
        suffix = '-Firefox-AMO' if listed else '-Firefox'
        del manifest['minimum_chrome_version']
        manifest['options_ui'] = {'page': manifest.pop('options_page'), 'open_in_tab': True}
        manifest['background'] = {'scripts': ['recommender.js', 'background.js']}
        manifest['browser_specific_settings'] = {'gecko': {
            'id': '{939343f5-73d2-48c8-8830-fe62142cf60e}',
            'strict_min_version': '140.0',
            'update_url': 'https://raw.githubusercontent.com/alex-manko-official/starflow/main/updates.json',
            'data_collection_permissions': {
                'required': ['authenticationInfo', 'websiteContent', 'searchTerms'],
                'optional': ['browsingActivity']
            }
        }, 'gecko_android': {'strict_min_version': '142.0'}}
        if listed:
            del manifest['browser_specific_settings']['gecko']['update_url']
    version = manifest['version']
    target = directory / f'Starflow-{version}{suffix}.zip'
    directory.mkdir(exist_ok=True, parents=True)
    with ZipFile(target, 'w') as archive:
        for name in sorted((*RUNTIME, 'manifest.json')):
            info = ZipInfo(name, (2026, 1, 1, 0, 0, 0))
            info.external_attr = 0o100644 << 16
            data = (ROOT / name).read_bytes()
            if firefox and name == 'manifest.json':
                data = (json.dumps(manifest, indent=2, ensure_ascii=False) + '\n').encode()
            archive.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    return target


if __name__ == '__main__':
    dest = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT.parent
    for use_firefox in (False, True):
        print(build(dest, use_firefox))
    print(build(dest, True, listed=True))

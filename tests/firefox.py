"""Install the actual Firefox ZIP in a clean, headless WebDriver profile."""
import base64
import hashlib
import re
from zipfile import ZipFile
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import tempfile
import time
from urllib.request import Request, urlopen
from urllib.error import URLError, HTTPError

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from package import build


def wait_for(check, seconds=15):
    until = time.monotonic() + seconds
    while time.monotonic() < until:
        if check():
            return True
        time.sleep(.15)
    return False


ADDON_ID = '{939343f5-73d2-48c8-8830-fe62142cf60e}'
UPDATE_URL = 'https://raw.githubusercontent.com/alex-manko-official/starflow/main/updates.json'
RELEASES = 'https://github.com/alex-manko-official/starflow/releases/download'


def check_channel(archive):
    """Check packaging on every run. Only main may fetch a published XPI."""
    with ZipFile(archive) as package:
        gecko = json.loads(package.read('manifest.json'))['browser_specific_settings']['gecko']
        assert gecko['id'] == ADDON_ID and gecko['update_url'] == UPDATE_URL
        manifest = json.loads(package.read('manifest.json'))
        assert manifest['browser_specific_settings']['gecko_android']['strict_min_version'] == '142.0'
        assert manifest['options_ui'] == {'page': 'options.html', 'open_in_tab': True}
        del manifest['browser_specific_settings']['gecko']['update_url']
        with ZipFile(build(archive.parent, True, listed=True)) as listed:
            assert json.loads(listed.read('manifest.json')) == manifest
            assert listed.namelist() == package.namelist()
            assert all(listed.read(n) == package.read(n) for n in package.namelist() if n != 'manifest.json')
    feed = json.loads((ROOT / 'updates.json').read_text())
    assert set(feed['addons']) == {ADDON_ID}
    updates = feed['addons'][ADDON_ID]['updates']
    assert isinstance(updates, list)
    if not updates:
        print('Firefox update channel configured. No signed release advertised.', flush=True)
        return
    assert len(updates) == 1
    entry = updates[0]
    version = entry['version']
    assert re.fullmatch(r'[0-9]+(?:[.][0-9]+){2}', version)
    link = f'{RELEASES}/v{version}/Starflow-{version}.xpi'
    assert entry['update_link'] == link
    assert re.fullmatch(r'sha256:[a-f0-9]{64}', entry['update_hash'])
    if not (os.environ.get('GITHUB_EVENT_NAME') == 'push' and
            os.environ.get('GITHUB_REF') == 'refs/heads/main' and
            os.environ.get('GITHUB_REPOSITORY') == 'alex-manko-official/starflow'):
        return
    # Check the precise URL used by Firefox, without a GitHub login. The CDN
    # can still be serving the previous release just after a push. Never use
    # a cached feed to select a package for this test.
    with urlopen(UPDATE_URL, timeout=20) as response:
        public_feed = json.load(response)
    if public_feed == feed:
        print('Anonymous Firefox update check matched the committed release and digest.', flush=True)
    else:
        print('::warning::Public update manifest differs from main. Check again after CDN propagation.', flush=True)
    with urlopen(link, timeout=30) as response:
        payload = response.read(8 * 1024 * 1024)
    assert 'sha256:' + hashlib.sha256(payload).hexdigest() == entry['update_hash']
    signed = archive.parent / 'published.xpi'
    signed.write_bytes(payload)
    with ZipFile(signed) as xpi:
        manifest = json.loads(xpi.read('manifest.json'))
        assert manifest['version'] == version
        assert manifest['browser_specific_settings']['gecko']['id'] == ADDON_ID
        settings = manifest['browser_specific_settings']
        if version == '1.6.2':
            assert settings['gecko']['update_url'] == UPDATE_URL
        else:
            assert 'update_url' not in settings['gecko']
            assert 'gecko_android' in settings
    return signed


def smoke(archive, port, published=None):
    session = ''

    def api(path, body=None, method=None):
        data = None if body is None else json.dumps(body).encode()
        req = Request(f'http://127.0.0.1:{port}'+session+path, data=data,
                      headers={'Content-Type': 'application/json'}, method=method)
        try:
            with urlopen(req, timeout=60) as response:
                return json.load(response)['value']
        except HTTPError as exc:
            value = json.load(exc)['value']
            raise RuntimeError(value.get('message', value.get('error'))) from None

    def ready():
        try:
            return api('/status')['ready']
        except URLError:
            return False

    def js(code):
        return api('/execute/sync', {'script': code, 'args': []})

    assert wait_for(ready), 'Geckodriver did not start'
    options = {'args': ['-headless'], 'binary': shutil.which('firefox')}
    if published:
        # Use a separate, disposable Firefox profile with signature checks enabled.
        signed_info = api('/session', {'capabilities': {'alwaysMatch': {
            'browserName': 'firefox', 'moz:firefoxOptions': options}}})
        session = '/session/' + signed_info['sessionId']
        try:
            # Exercise the handover from the self-hosted build to the AMO build
            # in one profile. This does not force Firefox's periodic update timer.
            with ZipFile(published) as xpi:
                version = json.loads(xpi.read('manifest.json'))['version']
            if version == '1.6.3':
                with urlopen(RELEASES + '/v1.6.2/Starflow-1.6.2.xpi', timeout=30) as response:
                    old = response.read(8 * 1024 * 1024)
                assert hashlib.sha256(old).hexdigest() == '04d7c1c338e2eb8dc1d32233886d4c8e863acba7c86092ae972d7bd5d1fc561e'
                assert api('/moz/addon/install', {
                    'addon': base64.b64encode(old).decode(), 'temporary': False}) == ADDON_ID
            installed = api('/moz/addon/install', {
                'addon': base64.b64encode(published.read_bytes()).decode(), 'temporary': False})
            assert installed == ADDON_ID
            if version == '1.6.3':
                print('Signed upgrade from 1.6.2 to 1.6.3 passed in the same profile.', flush=True)
            print('Firefox accepted the published XPI as a permanent installation.', flush=True)
        finally:
            api('', method='DELETE')
            session = ''
    info = api('/session', {'capabilities': {'alwaysMatch': {
        'browserName': 'firefox', 'moz:firefoxOptions': options}}})
    session = '/session/' + info['sessionId']
    try:
        version = info['capabilities']['browserVersion']
        addon = api('/moz/addon/install', {
            'addon': base64.b64encode(archive.read_bytes()).decode(), 'temporary': True})
        assert addon == ADDON_ID
        print('Firefox', version, 'installed the unmodified temporary ZIP', flush=True)
        if os.environ.get('GITHUB_ACTIONS') == 'true':
            # Validate the exact public listing package.
            with tempfile.TemporaryDirectory() as folder:
                with ZipFile(archive) as package:
                    package.extractall(folder)
                check = subprocess.run(['npm', 'exec', '--yes', '--package=web-ext@10.10.0', '--',
                                        'web-ext', 'lint', '--source-dir', folder],
                                       text=True, capture_output=True, timeout=100)
                if check.returncode:
                    print(check.stdout[-2500:], check.stderr[-1200:], file=sys.stderr)
                    raise RuntimeError('Firefox validation failed')
                print('Mozilla web-ext lint passed.', check.stdout[:360], flush=True)
        if os.environ.get('STARFLOW_LIVE') != '1':
            return
        # A fresh browser with no accounts, cookies or injected credentials.
        api('/timeouts', {'pageLoad': 45000})
        api('/url', {'url': 'https://github.com/'})
        assert js("return location.origin==='https://github.com' && !!document.querySelector('main')"), 'GitHub Home unavailable'
        assert js("return !document.getElementById('starflow-root') && !document.body.classList.contains('logged-in')")
        print('Live GitHub Home, signed out, no takeover', flush=True)
        # Reproduce just the observed public structure. Never authenticate the
        # test runner or read account content. Keep the actual GitHub origin.
        js("""
          const main=document.createElement('main'), target=document.createElement('div');
          main.className='flex-1';target.id='dashboard';target.className='dashboard';
          const news=document.createElement('div');news.className='news';
          target.append(document.createElement('h1'),news);main.append(target);
          document.body.classList.add('logged-in');
          document.body.replaceChildren(document.createElement('header'), document.createElement('aside'), main, document.createElement('aside'));
          document.dispatchEvent(new Event('turbo:load'));
        """)
        mounted = "return !!document.querySelector('main #dashboard > #starflow-root + .news[hidden]')"
        assert wait_for(lambda: js(mounted)), 'Firefox failed to mount the feed'
        assert js("return document.querySelectorAll('aside:not([hidden])').length===2")
        # A real message round trip to the event page creates the picker.
        root = api('/element', {'using':'css selector','value':'#starflow-root'})
        rid = next(iter(root.values()))
        shadow = next(iter(api('/element/'+rid+'/shadow').values()))
        def find(selector):
            try:
                return next(iter(api('/shadow/'+shadow+'/element',
                                      {'using':'css selector','value':selector}).values()))
            except RuntimeError as err:
                if 'Unable to locate' not in str(err):
                    raise
                return None
        assert wait_for(lambda: find('.welcome:not([hidden])')), 'Firefox worker did not initialize'
        if wait_for(lambda: find('.repo-card'), 24):
            print('Firefox received and rendered live GitHub recommendations', flush=True)
            api('/element/'+find('.repo-card .readme')+'/click', {})
            assert wait_for(lambda: find('.markdown-body') or
                            'Loading README' not in api('/element/'+find('.excerpt')+'/text',method='GET'), 22)
            if find('.markdown-body'):
                print('Live GitHub README rendered in Firefox', flush=True)
            else:
                print('Live README unavailable. Checked the fallback state.', flush=True)
            api('/element/'+find('.repo-card .readme')+'/click', {})
        else:
            assert find('.notice:not([hidden])') or find('.feed-status .empty'), 'No feed or fallback state'
            print('GitHub API unavailable or empty, fallback UI displayed', flush=True)
        api('/element/'+find('[data-view="dashboard"]')+'/click', {})
        assert wait_for(lambda: js("return !document.querySelector('#dashboard > .news').hidden"))
        print('Firefox dashboard fixture and worker handshake passed', flush=True)
    finally:
        api('', method='DELETE')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as work:
        with socket.socket() as sock:
            sock.bind(('127.0.0.1', 0))
            port = sock.getsockname()[1]
        proc = subprocess.Popen(['geckodriver', '--port', str(port), '--log', 'error'],
                                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            archive = build(Path(work), firefox=True)
            published = check_channel(archive)
            smoke(build(Path(work), True, listed=True), port, published)
        finally:
            proc.terminate()
            proc.wait(timeout=10)

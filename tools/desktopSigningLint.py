#!/usr/bin/env python3
"""Hold .github/workflows/release-desktop.yml to the sigstore-only shape: the build job signs every file the
hand-on step uploads and the publish job verifies every collected file before anything is copied, checked or
staged, under least privilege and with no key or secret. actionlint is not on the box, so this reads the YAML
with PyYAML and the few shell lines by text.

  python3 -I tools/desktopSigningLint.py [path-to-workflow]     exit 0 = holds, 1 = a listed breach, 2 = unreadable
"""
import os
import re
import sys

try:
    import yaml
except ImportError:
    print("desktopSigningLint: PyYAML is not installed (python3 -c 'import yaml')", file=sys.stderr)
    sys.exit(2)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT = os.path.join(ROOT, '.github', 'workflows', 'release-desktop.yml')
INSTALLER = 'sigstore/cosign-installer'
ISSUER = 'https://token.actions.githubusercontent.com'
IDENTITY = 'https://github.com/${{ github.repository }}/.github/workflows/release-desktop.yml@${{ github.ref }}'
BUNDLE_GLOB = '*.sigstore.json'
UPLOAD_PREFIX = 'app/release/'


def steps_of(job):
    return job.get('steps') or []


def step_named(steps, name):
    for i, s in enumerate(steps):
        if s.get('name') == name:
            return i, s
    return -1, None


def uses_index(steps, action):
    for i, s in enumerate(steps):
        if str(s.get('uses', '')).split('@')[0] == action:
            return i, s
    return -1, None


def check(path):
    breaches = []
    say = breaches.append
    with open(path, encoding='utf-8') as f:
        text = f.read()
    wf = yaml.safe_load(text)
    jobs = wf.get('jobs') or {}
    build, publish = jobs.get('build') or {}, jobs.get('publish') or {}
    if not build or not publish:
        say('no build / publish job')
        return breaches

    # least privilege: id-token only on the build job, the rest as it was
    if wf.get('permissions') != {'contents': 'read'}:
        say('top-level permissions must be exactly contents: read')
    if build.get('permissions') != {'contents': 'read', 'id-token': 'write'}:
        say('the build job must hold exactly contents: read + id-token: write')
    if publish.get('permissions') != {'contents': 'write', 'pull-requests': 'read'}:
        say('the publish job must hold exactly contents: write + pull-requests: read (no id-token: verification needs none)')
    for name, job in jobs.items():
        if name not in ('build', 'publish') and 'id-token' in (job.get('permissions') or {}):
            say(f'job {name} holds id-token for no reason')

    # the installer: a commit sha with its release named, the cosign release pinned, in both jobs
    for name, job in (('build', build), ('publish', publish)):
        i, step = uses_index(steps_of(job), INSTALLER)
        if step is None:
            say(f'{name}: no {INSTALLER} step')
            continue
        ref = str(step['uses']).split('@', 1)[1]
        if not re.fullmatch(r'[0-9a-f]{40}', ref):
            say(f'{name}: {INSTALLER} is not pinned to a commit sha ({ref})')
        if not re.search(r'uses: ' + re.escape(str(step['uses'])) + r' # v\d+\.\d+\.\d+\n', text):
            say(f'{name}: the installer pin carries no "# vX.Y.Z" note')
        rel = str((step.get('with') or {}).get('cosign-release', ''))
        if not re.fullmatch(r'v\d+\.\d+\.\d+', rel):
            say(f'{name}: cosign-release is not pinned ({rel!r})')

    # build: the sign step after the assets exist, before the hand-on, over the hand-on's own globs
    bsteps = steps_of(build)
    si, sign = step_named(bsteps, 'Sign every asset')
    ii, _ = uses_index(bsteps, INSTALLER)
    pi, _ = step_named(bsteps, 'Pack the game')
    hi, hand = step_named(bsteps, 'Hand the installers on')
    if sign is None or hand is None:
        say('build: the sign step or the hand-on step is missing')
        return breaches
    if not (pi < ii < si < hi):
        say('build: order must be Pack the game < installer < Sign every asset < Hand the installers on')
    if sign.get('shell') != 'bash':
        say('build: the sign step must name shell: bash (a Windows leg runs PowerShell by default)')
    if sign.get('working-directory') != 'app/release':
        say('build: the sign step must run in app/release')
    run = str(sign.get('run', ''))
    m = re.search(r'for f in ([^;\n]+); do', run)
    loop = set(m.group(1).split()) if m else set()
    if 'cosign sign-blob --yes --bundle "$f.sigstore.json" "$f"' not in run:
        say('build: the sign step must run cosign sign-blob --yes --bundle "$f.sigstore.json" "$f"')
    if '[ "$n" -gt 0 ] ||' not in run:
        say('build: a leg that signed nothing must fail')
    if '${{' in run:
        say('build: no expression text inside the sign script')
    paths = [p.strip() for p in str((hand.get('with') or {}).get('path', '')).splitlines() if p.strip()]
    if BUNDLE_GLOB not in {p[len(UPLOAD_PREFIX):] for p in paths if p.startswith(UPLOAD_PREFIX)}:
        say(f'build: the hand-on step must upload {UPLOAD_PREFIX}{BUNDLE_GLOB}')
    assets = {p[len(UPLOAD_PREFIX):] for p in paths if p.startswith(UPLOAD_PREFIX)} - {BUNDLE_GLOB}
    if any(not p.startswith(UPLOAD_PREFIX) for p in paths):
        say('build: every uploaded path must be under app/release/')
    if loop != assets:
        say(f'build: the sign loop {sorted(loop)} must name exactly the uploaded assets {sorted(assets)}')

    # publish: verify every collected file before the alias copies, the check and the draft
    psteps = steps_of(publish)
    ci, _ = step_named(psteps, "Collect every leg's files")
    vi_inst, _ = uses_index(psteps, INSTALLER)
    vi, verify = step_named(psteps, 'Every asset verifies against its bundle')
    ai, _ = step_named(psteps, 'Copies under the names older copies ask for')
    if verify is None:
        say('publish: no verify step')
        return breaches
    if not (0 <= ci < vi_inst < vi < ai):
        say('publish: order must be Collect < installer < Every asset verifies against its bundle < the alias copies')
    if (verify.get('env') or {}).get('IDENTITY') != IDENTITY:
        say(f'publish: the verify step must read IDENTITY = {IDENTITY}')
    if verify.get('working-directory') != 'release':
        say('publish: the verify step must run in release/')
    vrun = str(verify.get('run', ''))
    for needle, why in (
        ('cosign verify-blob --bundle "$f.sigstore.json" --certificate-identity "$IDENTITY"', 'the exact identity, never a regexp or a wildcard'),
        (f'--certificate-oidc-issuer {ISSUER} "$f"', 'the GitHub issuer, pinned'),
        ('[ -f "$f.sigstore.json" ] || { echo "::error::$f has no signature bundle"; exit 1; }', 'a file without a bundle fails the job'),
        ('for f in *; do', 'every collected file, not a list that can fall behind'),
        ('set -euo pipefail', 'fail-closed'),
    ):
        if needle not in vrun:
            say(f'publish: the verify script must carry `{needle}` ({why})')
    if '${{' in vrun:
        say('publish: no expression text inside the verify script')

    # no key, no secret, anywhere in the file
    for pat, why in ((r'secrets\.', 'no repository secret'), (r'COSIGN_(KEY|PASSWORD)', 'no key material'), (r'--key\b', 'keyless only'),
                     (r'cosign\.key|\.pem\b', 'no key file')):
        if re.search(pat, text):
            say(f'the workflow matches /{pat}/ - {why}')
    return breaches


def main(argv):
    path = argv[1] if len(argv) > 1 else DEFAULT
    try:
        breaches = check(path)
    except (OSError, yaml.YAMLError) as e:
        print(f'desktopSigningLint: cannot read {path}: {e}', file=sys.stderr)
        return 2
    for b in breaches:
        print(f'desktopSigningLint: {b}', file=sys.stderr)
    if not breaches:
        print(f'desktopSigningLint: {os.path.relpath(path, ROOT)} holds')
    return 1 if breaches else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))

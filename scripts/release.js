// Bumps the release number in pubspec.yaml, commits, pushes, and starts the CI build.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const GITHUB_ACCOUNT = 'ikaikahub';
const git = (command) => execSync(`git ${command}`, { encoding: 'utf8' }).trim();

if (git('status --porcelain --untracked-files=no')) {
  console.error('commit or stash your changes first');
  process.exit(1);
}

const pubspecPath = new URL('../pubspec.yaml', import.meta.url);
const pubspecText = readFileSync(pubspecPath, 'utf8');
const match = pubspecText.match(/^version:\s*0\.0\.(\d+)\+(\d+)/m);
if (!match) {
  console.error('Could not parse version in pubspec.yaml');
  process.exit(1);
}

const nextRelease = Number(match[1]) + 1;
writeFileSync(
  pubspecPath,
  pubspecText.replace(/^version:\s*[^\r\n]+/m, `version: 0.0.${nextRelease}+${nextRelease}`),
);

const tag = `v${nextRelease}`;
const branch = git('branch --show-current');
git('add pubspec.yaml');
git(`commit -m ${tag}`);
git('push -u origin HEAD');

const token = execSync(`gh auth token --user ${GITHUB_ACCOUNT}`, { encoding: 'utf8' }).trim();
execSync(`gh workflow run build.yml --ref ${branch} -f release_tag=${tag}`, {
  stdio: 'inherit',
  env: { ...process.env, GH_TOKEN: token },
});
console.log(`started the ${tag} build on ${branch}`);

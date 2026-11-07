const { execSync } = require('child_process');
const path = require('path');

const electronExe = path.resolve(__dirname, '..', 'node_modules', 'electron', 'dist', 'electron.exe');
const appDir = path.resolve(__dirname, '..');
// In Windows command registry, "%1" receives the URL parameter
const command = `\\"${electronExe}\\" \\"${appDir}\\" \\"%1\\"`;

function register(scheme) {
  try {
    const rootKey = `HKCU\\Software\\Classes\\${scheme}`;
    execSync(`reg add "${rootKey}" /ve /t REG_SZ /d "URL:${scheme} Protocol" /f`, { stdio: 'inherit' });
    execSync(`reg add "${rootKey}" /v "URL Protocol" /t REG_SZ /d "" /f`, { stdio: 'inherit' });
    execSync(`reg add "${rootKey}\\shell\\open\\command" /ve /t REG_SZ /d "${command}" /f`, { stdio: 'inherit' });
    console.log(`Successfully registered protocol ${scheme}://`);
  } catch (err) {
    console.error(`Failed to register ${scheme}://:`, err.message);
  }
}

register('vismrit');
register('vismrit-vpn');
console.log('Protocol registration complete.');


const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);

async function test() {
  const { stdout } = await execAsync(`yt-dlp --dump-json "https://www.youtube.com/watch?v=GRaETP5DmdA"`);
  const info = JSON.parse(stdout);
  const subs = info.subtitles?.en || info.automatic_captions?.en;
  const json3Sub = subs.find(sub => sub.ext === 'json3' || sub.ext === 'json');
  console.log(json3Sub.url);
}
test().catch(console.error);

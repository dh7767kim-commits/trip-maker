/* 가짜 claude로 연결 부분을 시험한다. 윈도우와 리눅스에서 모두 돈다 */
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert'), C = require('../claude');
const a = C.args({ model: 'x; rm', search: false }), b = C.args({ model: 'opus', search: true });
assert.equal(a[a.indexOf('--model') + 1], 'sonnet'); assert.equal(a[a.indexOf('--tools') + 1], ''); assert.equal(b[b.indexOf('--tools') + 1], 'WebSearch'); assert.equal(b[b.indexOf('--model') + 1], 'opus');
(async () => {
  if (process.platform !== 'win32') {
    const h = fs.mkdtempSync(path.join(os.tmpdir(), 'tm-')), bin = path.join(h, '.local/bin'); fs.mkdirSync(bin, { recursive: true }); os.homedir = () => h; process.env.ANTHROPIC_API_KEY = 'should-not-pass';
    const put = s => fs.writeFileSync(path.join(bin, 'claude'), '#!/usr/bin/env node\n' + s, { mode: 0o755 }), J = o => `console.log(${JSON.stringify(JSON.stringify(o))});`, T = t => J({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: t } } });
    put(`if(process.argv.includes('auth'))console.log(JSON.stringify({loggedIn:true,subscriptionType:'pro',authMethod:'claude.ai'}));else console.log('2.1.0 (Claude Code)')`); assert.deepEqual(await C.status(), { found: true, version: '2.1.0', login: true, plan: 'pro', console: false });
    put(`if(process.env.ANTHROPIC_API_KEY)process.exit(9);let s='';process.stdin.setEncoding('utf8');process.stdin.on('data',d=>s+=d).on('end',()=>{${T('한글')}console.log(JSON.stringify({type:'stream_event',event:{type:'content_block_delta',delta:{type:'text_delta',text:String(s.length)}}}));${J({ type: 'result', subtype: 'success', is_error: false, result: 'x' })}})`); const seen = []; assert.deepEqual(await C.ask('1', '가'.repeat(50000), {}, path.join(h, 'w'), m => seen.push(m.text)), { text: '한글50000', cut: false }); assert.equal(seen.length, 2);
    put(J({ type: 'result', subtype: 'success', is_error: true, result: "You've hit your limit · resets 3pm" })); assert.equal((await C.ask('2', 'a', {}, h, () => { })).error, 'limit');
    put(J({ type: 'result', subtype: 'success', is_error: true, result: 'Not logged in · Please run /login' })); assert.equal((await C.ask('3', 'a', {}, h, () => { })).error, 'login');
    put('setTimeout(()=>{},60000)'); const p = C.ask('4', 'a', {}, h, () => { }); setTimeout(() => C.stop('4'), 300); assert.equal((await p).error, 'stopped'); fs.rmSync(h, { recursive: true });
  } assert.equal(/const VER = '([^']+)'/.exec(fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'core.js'), 'utf8'))[1], require('../package.json').version, '웹과 앱의 버전 번호가 다름'); console.log('claude.js ok');
})();

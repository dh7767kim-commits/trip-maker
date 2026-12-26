/* 가짜 claude로 연결 부분을 시험한다. 윈도우와 리눅스에서 모두 돈다 */
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert'), C = require('../claude');
const a = C.args({ model: 'x; rm', search: false }), b = C.args({ model: 'opus', search: true });
assert.equal(a[a.indexOf('--model') + 1], 'sonnet'); assert.equal(a[a.indexOf('--tools') + 1], ''); assert.equal(b[b.indexOf('--tools') + 1], 'WebSearch'); assert.equal(b[b.indexOf('--model') + 1], 'opus');
/* 예약 도구 거르기 */
const N = 'mcp__claude-in-chrome__', ok = new Set(['www.booking.com']), J1 = (t, i) => C.judge(t, i, ok);
assert(C.bookArgs().includes('--chrome') && !C.bookArgs().some(x => /skip-permissions|bypass/i.test(x)));
assert(J1('Bash', { command: 'ls' }).no); assert(J1(N + 'javascript_tool', { text: '1' }).no); assert(J1(N + 'file_upload', {}).no); assert(J1(N + 'navigate', { url: 'file:///c:/x' }).no); assert(J1(N + 'navigate', { url: 'javascript:1' }).no);
assert.deepEqual(J1(N + 'navigate', { url: 'evil.example/www.booking.com' }).ask, ['evil.example']); assert(J1(N + 'navigate', { url: 'https://www.booking.com/x' }).ok); assert(J1(N + 'navigate', { url: 'back' }).ok);
assert(J1(N + 'form_input', { value: '2027-01-25' }).ok); assert(J1(N + 'form_input', { value: '4111 1111 1111 1111' }).no); assert(J1(N + 'computer', { action: 'type', text: 'a@b.com' }).no); assert(J1(N + 'computer', { action: 'type', text: '010-1234-5678' }).no);
assert(J1(N + 'browser_batch', { actions: [{ name: 'javascript_tool', input: { text: '1' } }] }).no); assert.deepEqual(J1(N + 'browser_batch', { actions: [{ name: 'navigate', input: { url: 'https://a.example' } }] }).ask, ['a.example']);
(async () => {
  if (process.platform !== 'win32') {
    const h = fs.mkdtempSync(path.join(os.tmpdir(), 'tm-')), bin = path.join(h, '.local/bin'); fs.mkdirSync(bin, { recursive: true }); os.homedir = () => h; process.env.ANTHROPIC_API_KEY = 'should-not-pass';
    const put = s => fs.writeFileSync(path.join(bin, 'claude'), '#!/usr/bin/env node\n' + s, { mode: 0o755 }), J = o => `console.log(${JSON.stringify(JSON.stringify(o))});`, T = t => J({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: t } } });
    put(`if(process.argv.includes('auth'))console.log(JSON.stringify({loggedIn:true,subscriptionType:'pro',authMethod:'claude.ai'}));else console.log('2.1.0 (Claude Code)')`); assert.deepEqual(await C.status(), { found: true, version: '2.1.0', login: true, plan: 'pro', console: false });
    put(`if(process.env.ANTHROPIC_API_KEY)process.exit(9);let s='';process.stdin.setEncoding('utf8');process.stdin.on('data',d=>s+=d).on('end',()=>{${T('한글')}console.log(JSON.stringify({type:'stream_event',event:{type:'content_block_delta',delta:{type:'text_delta',text:String(s.length)}}}));${J({ type: 'result', subtype: 'success', is_error: false, result: 'x' })}})`); const seen = []; assert.deepEqual(await C.ask('1', '가'.repeat(50000), {}, path.join(h, 'w'), m => seen.push(m.text)), { text: '한글50000', cut: false }); assert.equal(seen.length, 2);
    put(J({ type: 'result', subtype: 'success', is_error: true, result: "You've hit your limit · resets 3pm" })); assert.equal((await C.ask('2', 'a', {}, h, () => { })).error, 'limit');
    put(J({ type: 'result', subtype: 'success', is_error: true, result: 'Not logged in · Please run /login' })); assert.equal((await C.ask('3', 'a', {}, h, () => { })).error, 'login');
    put('setTimeout(()=>{},60000)'); const p = C.ask('4', 'a', {}, h, () => { }); setTimeout(() => C.stop('4'), 300); assert.equal((await p).error, 'stopped'); 
    /* 예약 대화: 사이트 허용을 묻고, 사용자가 말하기 전에 나온 결과는 버린다 */
    put(`const w=o=>console.log(JSON.stringify(o)),say=t=>{w({type:'stream_event',event:{type:'content_block_start',content_block:{type:'text'}}});w({type:'stream_event',event:{type:'content_block_delta',delta:{type:'text_delta',text:t}}});w({type:'stream_event',event:{type:'content_block_stop'}})},R='{"id":"a","status":"paid","amount":10,"currency":"JPY"}';let n=0;require('readline').createInterface({input:process.stdin}).on('line',l=>{const m=JSON.parse(l);if(m.type==='control_response'){say(m.response.response.behavior);say(R);w({type:'result',is_error:false})}else if(!n++)w({type:'control_request',request_id:'q',request:{subtype:'can_use_tool',tool_name:'${N}navigate',input:{url:'https://a.example/'}}});else{say(R);w({type:'result',is_error:false})}})`);
    const ev = [], until = async f => { for (let i = 0; i < 100 && !ev.some(f); i++) await new Promise(r => setTimeout(r, 50)); assert(ev.some(f), JSON.stringify(ev)); };
    assert(C.book('시험', path.join(h, 'b'), e => ev.push(e))); await until(e => e.t === 'ask'); assert.deepEqual(ev.find(e => e.t === 'ask').hosts, ['a.example']); assert(!C.bookAns('zz', true)); assert(C.bookAns('q', true)); await until(e => e.t === 'turn'); assert(ev.some(e => e.text === 'allow')); assert(!ev.some(e => e.t === 'done')); assert(!C.bookSay('')); assert(C.bookSay('결제했어')); await until(e => e.t === 'done'); assert.equal(ev.find(e => e.t === 'done').amount, 10); C.bookEnd(); assert(!C.bookSay('x'));
    fs.rmSync(h, { recursive: true });
  } assert.equal(/const VER = '([^']+)'/.exec(fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'core.js'), 'utf8'))[1], require('../package.json').version, '웹과 앱의 버전 번호가 다름'); console.log('claude.js ok');
})();

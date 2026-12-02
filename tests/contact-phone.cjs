const vm = require('node:vm');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const buttons = [...'123456789#0*'].map(digit => ({dataset:{digit},addEventListener(_,fn){this.click=fn;}}));
const output = {}, played = []; const cloud = {classList:{toggle(_,value){cloud.visible=value;}}}, cloudDigits = {}; let scheduled, delay;
const context = {document:{querySelector(selector){return selector === '.contact-phone' ? {querySelectorAll(){return buttons;}} : selector === '.phone-cloud' ? cloud : selector === '.phone-cloud-digits' ? cloudDigits : output;}}, Audio:class {constructor(src){this.src=src;}pause(){}play(){played.push(this.src);return Promise.resolve();}},matchMedia(){return {matches:true};},setTimeout(fn,ms){scheduled=fn;delay=ms;return 1;},clearTimeout(){scheduled=null;}};
vm.runInNewContext(fs.readFileSync(__dirname+'/../web/scripts/contact-phone.js','utf8'),context);
function press(s){for(const digit of s)buttons.find(b=>b.dataset.digit===digit).click();}
for(const number of ['9674232927','412972286']) { press('*'+number); assert.equal(delay,3000);assert.ok(!played.at(-1).endsWith('/right.mp3'));scheduled();assert.ok(played.at(-1).endsWith('/right.mp3')); }
press('*123'); scheduled();assert.ok(played.at(-1).endsWith('/wrong.mp3'));
press('*967');assert.equal(scheduled,null);press('#');scheduled();assert.ok(played.at(-1).endsWith('/wrong.mp3'));
press('*412972286');press('*');assert.equal(scheduled,null);assert.equal(output.textContent,'Dial either phone number');
console.log('Passed: both correct numbers, three-second delay, wrong number, partial check, clear cancels result.');

press('*123456789012345');assert.equal(cloudDigits.textContent,'123456789012345');assert.equal(cloud.visible,true);press('6');assert.equal(cloud.visible,false);assert.ok(played.at(-1).endsWith('/wrong.mp3'));assert.equal(scheduled,null);press('4');assert.equal(cloudDigits.textContent,'4');assert.equal(cloud.visible,true);
console.log('Passed: 15 digits displayed, overflow hides cloud with wrong audio, next attempt reopens.');

for(const number of ['9674232927','123']) { press('*'+number); scheduled(); assert.equal(cloud.visible,false); assert.equal(cloudDigits.textContent,''); assert.equal(output.textContent,''); press('4'); assert.equal(cloudDigits.textContent,'4'); }
console.log('Passed: correct and incorrect responses reset bubble and next input starts fresh.');

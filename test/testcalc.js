// 숫자 칸의 셈
const A = require('assert'), { run } = require('../app/calc.js');
for (const [s, u, v] of [['128/2', '', 64], ['10+3.5', 'mm', 13.5], ['(210-20)/3', 'mm', 63.333], ['1cm', 'mm', 10], ['72pt', 'mm', 25.4], ['25.4mm', 'pt', 72], ['-5*2', '', -10], ['2×3', '', 6], ['1,200/2', '', 600], ['5/0', '', null], ['5+', '', null], ['3kg', 'mm', null], ['1.2.3', '', null], ['12pt', '%', null], ['', '', null]]) A.equal(run(s, u), v, s);
console.log('셈 ok');

const A = require('assert'), { merge, settle } = require('../app/menu.js');
const B = [['가', ['a', 'b', 'c']], ['나', ['d', 'e']], ['다', ['f']]];
A.deepEqual(merge(B, null), B); A.deepEqual(merge(B, 'x'), B); A.notEqual(merge(B, null)[0][1], B[0][1]);
A.deepEqual(merge(B, [['다', ['f', 'a']], ['가', ['c', 'b']], ['나', ['e', 'd']]]), [['다', ['f', 'a']], ['가', ['c', 'b']], ['나', ['e', 'd']]]); // 그대로
A.deepEqual(merge(B, [['나', ['e', 'b']], ['가', ['a', 'c']]]), [['나', ['e', 'b']], ['다', ['f']], ['가', ['a', 'c']]].map((r, i) => i ? r : ['나', ['d', 'e', 'b']])); // 새 묶음과 새 탭은 처음 자리 가까이
A.deepEqual(merge(B, [['없음', ['a']], ['가', ['a', 'a', 'zz', 'd']], ['가', ['b']], 7, ['나']]).flatMap(r => r[1]).sort(), ['a', 'b', 'c', 'd', 'e', 'f']); // 잃거나 겹치는 탭이 없다
A.deepEqual(settle([['가', ['spec', 'a']], ['인쇄', ['view3d', 'riso', 'z', 'body', 'stock', 'check', 'fx']]]), [['가', ['spec', 'a']], ['인쇄', ['body', 'fx', 'stock', 'riso', 'check', 'view3d', 'z']]]);
console.log('메뉴 ok');

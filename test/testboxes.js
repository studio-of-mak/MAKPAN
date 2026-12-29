const A = require('assert'), X = require('../app/boxes.js'), f = (x, y, w, h) => ({ x, y, w, h });
const l = [f(10, 10, 20, 10), f(50, 30, 10, 20), f(90, 5, 30, 10)];
A.deepEqual(X.bounds(l), f(10, 5, 110, 45));
A.deepEqual(X.align(l, 'x0').map(q => q.x), [10, 10, 10]); A.deepEqual(X.align(l, 'x2').map(q => q.x + q.w), [120, 120, 120]); A.deepEqual(X.align(l, 'y1').map(q => q.y + q.h / 2), [27.5, 27.5, 27.5]);
A.deepEqual(X.align([l[0]], 'x1', f(0, 0, 100, 100))[0], f(40, 10, 20, 10)); A.equal(l[0].x, 10); // 받은 것은 그대로
A.deepEqual(X.even(l, 'x').map(q => q.x), [10, 55, 90]); A.deepEqual(X.even([l[2], l[0], l[1]], 'x').map(q => q.x), [90, 10, 55]); // 고른 차례와 상관없다
A.deepEqual(X.split(f(10, 0, 100, 50), 2, 4), [f(10, 0, 48, 50), f(62, 0, 48, 50)]); A.equal(X.split(f(0, 0, 10, 5), 8, 4), null);
A.deepEqual(X.clear([l[0]], l)[0], f(15, 15, 20, 10)); A.deepEqual(X.clear([l[0]], [])[0], l[0]);
const q = [1, 2, 3, 4]; A.equal(X.drop(q, [0, 2], 3), 1); A.deepEqual(q, [2, 4]); A.equal(X.drop(q, [0], 0), undefined);
console.log('글상자 셈 ok');

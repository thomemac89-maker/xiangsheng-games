/* 搭档补丁：park-data.js 是生成的，配对表有几处漏了人名，
   在载入后补上——不改生成物，只管把"明明是一对"的两个人接起来。 */
(function () {
  var D = window.PARK_DATA;
  if (!D) return;
  var PAIRS = [
    ['马军', '盛伟'],       /* 谦祥益，盛伟档里写着"马军搭档"，两人配对表却都空着 */
    ['刘春慧', '庞军'],
    ['马腾翔', '李小龙'],
    ['康达夫', '李如刚'],
    ['刘钊', '孙超']
  ];
  function link(a, b) {
    var A = D[a], B = D[b];
    if (!A || !B) return;
    A.p = A.p || [];
    B.p = B.p || [];
    if (A.p.indexOf(b) < 0) A.p.push(b);
    if (B.p.indexOf(a) < 0) B.p.push(a);
  }
  PAIRS.forEach(function (x) { link(x[0], x[1]); });
})();

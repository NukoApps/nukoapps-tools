// Pinyin <-> zhuyin conversion shared by the zhuyin table and the Taiwan readings page.
(function (root) {
  var INI = { b:'ㄅ',p:'ㄆ',m:'ㄇ',f:'ㄈ',d:'ㄉ',t:'ㄊ',n:'ㄋ',l:'ㄌ',g:'ㄍ',k:'ㄎ',h:'ㄏ',j:'ㄐ',q:'ㄑ',x:'ㄒ',zh:'ㄓ',ch:'ㄔ',sh:'ㄕ',r:'ㄖ',z:'ㄗ',c:'ㄘ',s:'ㄙ' };
  var FIN = { a:'ㄚ',o:'ㄛ',e:'ㄜ',ai:'ㄞ',ei:'ㄟ',ao:'ㄠ',ou:'ㄡ',an:'ㄢ',en:'ㄣ',ang:'ㄤ',eng:'ㄥ',er:'ㄦ',
    i:'ㄧ',ia:'ㄧㄚ',ie:'ㄧㄝ',iao:'ㄧㄠ',iu:'ㄧㄡ',ian:'ㄧㄢ','in':'ㄧㄣ',iang:'ㄧㄤ',ing:'ㄧㄥ',
    u:'ㄨ',ua:'ㄨㄚ',uo:'ㄨㄛ',uai:'ㄨㄞ',ui:'ㄨㄟ',uan:'ㄨㄢ',un:'ㄨㄣ',uang:'ㄨㄤ',ong:'ㄨㄥ',
    'ü':'ㄩ','üe':'ㄩㄝ','üan':'ㄩㄢ','ün':'ㄩㄣ',iong:'ㄩㄥ' };
  var ALONE = { yi:'ㄧ',ya:'ㄧㄚ',yo:'ㄧㄛ',ye:'ㄧㄝ',yao:'ㄧㄠ',you:'ㄧㄡ',yan:'ㄧㄢ',yin:'ㄧㄣ',yang:'ㄧㄤ',ying:'ㄧㄥ',
    wu:'ㄨ',wa:'ㄨㄚ',wo:'ㄨㄛ',wai:'ㄨㄞ',wei:'ㄨㄟ',wan:'ㄨㄢ',wen:'ㄨㄣ',wang:'ㄨㄤ',weng:'ㄨㄥ',
    yu:'ㄩ',yue:'ㄩㄝ',yuan:'ㄩㄢ',yun:'ㄩㄣ',yong:'ㄩㄥ', yai:'ㄧㄞ' };
  // Syllables in everyday use.
  var SYL = ('a ai an ang ao ba bai ban bang bao bei ben beng bi bian biao bie bin bing bo bu ca cai can cang cao ce cen ceng cha chai chan chang chao che chen cheng chi chong chou chu chuai chuan chuang chui chun chuo ci cong cou cu cuan cui cun cuo da dai dan dang dao de dei deng di dian diao die ding diu dong dou du duan dui dun duo e en er fa fan fang fei fen feng fo fou fu ga gai gan gang gao ge gei gen geng gong gou gu gua guai guan guang gui gun guo ha hai han hang hao he hei hen heng hong hou hu hua huai huan huang hui hun huo ji jia jian jiang jiao jie jin jing jiong jiu ju juan jue jun ka kai kan kang kao ke ken keng kong kou ku kua kuai kuan kuang kui kun kuo la lai lan lang lao le lei leng li lia lian liang liao lie lin ling liu long lou lu luan lun luo lü lüe ma mai man mang mao me mei men meng mi mian miao mie min ming miu mo mou mu na nai nan nang nao ne nei nen neng ni nian niang niao nie nin ning niu nong nu nuan nuo nü nüe ou pa pai pan pang pao pei pen peng pi pian piao pie pin ping po pou pu qi qia qian qiang qiao qie qin qing qiong qiu qu quan que qun ran rang rao re ren reng ri rong rou ru ruan rui run ruo sa sai san sang sao se sen seng sha shai shan shang shao she shei shen sheng shi shou shu shua shuai shuan shuang shui shun shuo si song sou su suan sui sun suo ta tai tan tang tao te teng ti tian tiao tie ting tong tou tu tuan tui tun tuo wa wai wan wang wei wen weng wo wu xi xia xian xiang xiao xie xin xing xiong xiu xu xuan xue xun ya yan yang yao ye yi yin ying yong you yu yuan yue yun za zai zan zang zao ze zei zen zeng zha zhai zhan zhang zhao zhe zhen zheng zhi zhong zhou zhu zhua zhuai zhuan zhuang zhui zhun zhuo zi zong zou zu zuan zui zun zuo').split(' ');

  function base(p) {
    if (ALONE[p]) return ALONE[p];
    var m = /^(zh|ch|sh|[bpmfdtnlgkhjqxrzcs])(.+)$/.exec(p);
    if (!m) return FIN[p] || null;
    var i = m[1], f = m[2];
    if (f === 'i' && /^(zh|ch|sh|r|z|c|s)$/.test(i)) return INI[i];
    if (/^[jqx]$/.test(i) && f.charAt(0) === 'u') f = 'ü' + f.slice(1);
    return FIN[f] ? INI[i] + FIN[f] : null;
  }
  var P2Z = {}, Z2P = {};
  // yai (崖) exists only in the Taiwan standard: convertible, but not listed among the everyday syllables.
  SYL.concat('yai').forEach(function (s) { var z = base(s); if (z) { P2Z[s] = z; Z2P[z] = s; } });

  var MARK = { '\u0304': 1, '\u0301': 2, '\u030c': 3, '\u0300': 4 }, COMB = ['', '\u0304', '\u0301', '\u030c', '\u0300'], ZT = ['', '', 'ˊ', 'ˇ', 'ˋ'];
  function split(p) { // "nǐ" / "ni3" -> [ni, 3]
    var t = 5, o = '';
    p.toLowerCase().replace(/v|u:/g, 'ü').normalize('NFD').split('').forEach(function (c) { if (MARK[c]) t = MARK[c]; else o += c; });
    o = o.normalize('NFC');
    var m = /^(.*?)([0-5])$/.exec(o);
    if (m) { o = m[1]; t = +m[2] || 5; }
    return [o, t];
  }
  function mark(s, t) { // ni, 3 -> nǐ
    if (t < 1 || t > 4) return s;
    var i = s.search(/[ae]/);
    if (i < 0) i = s.indexOf('o');
    if (i < 0) for (var k = s.length - 1; k >= 0; k--) if ('iuü'.indexOf(s[k]) >= 0) { i = k; break; }
    if (i < 0) return s;
    return (s.slice(0, i + 1) + COMB[t] + s.slice(i + 1)).normalize('NFC');
  }
  function zy(b, t) { return t === 5 ? '˙' + b : b + (ZT[t] || ''); }
  function toZhuyin(p) { var s = split(p); return P2Z[s[0]] ? zy(P2Z[s[0]], s[1]) : null; }
  function toPinyin(z) {
    var t = 1, b = z;
    if (/˙/.test(z)) t = 5; else if (/[ˊˇˋ]/.test(z)) t = { 'ˊ': 2, 'ˇ': 3, 'ˋ': 4 }[/[ˊˇˋ]/.exec(z)[0]];
    b = b.replace(/[˙ˊˇˋˉ]/g, '').replace(/一|丨/g, 'ㄧ');
    return Z2P[b] ? mark(Z2P[b], t) : null;
  }
  root.Zhuyin = { P2Z: P2Z, Z2P: Z2P, split: split, mark: mark, toZhuyin: toZhuyin, toPinyin: toPinyin, zy: zy, list: SYL };
})(window);

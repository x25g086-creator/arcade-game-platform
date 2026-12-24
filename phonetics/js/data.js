export const CATEGORIES = [
  '全部',
  '⭐ 收藏',
  '单元音',
  '双元音',
  '爆破音',
  '摩擦音',
  '破擦音',
  '鼻音与半元音'
];

export const PHONETICS = [
  // 单元音 12
  { ipa: '/iː/', cat: '单元音', file: 'audio/SOUND 1.mp3', letters: 'ee / ea / e', tip: '长音“衣”，嘴角向两边拉', ex: [['bean', '豆子'], ['see', '看']] },
  { ipa: '/ɪ/', cat: '单元音', file: 'audio/SOUND 2.mp3', letters: 'i', tip: '短促松弛的“衣”', ex: [['tip', '尖端'], ['sit', '坐']] },
  { ipa: '/e/', cat: '单元音', file: 'audio/SOUND 3.mp3', letters: 'e / ea', tip: '嘴张开约一指宽发“挨”', ex: [['met', '遇见'], ['bed', '床']] },
  { ipa: '/æ/', cat: '单元音', file: 'audio/SOUND 5.mp3', letters: 'a', tip: '梅花音，嘴大张向两边咧', ex: [['pan', '平底锅'], ['cat', '猫']] },
  { ipa: '/ɜː/', cat: '单元音', file: 'audio/SOUND 8.mp3', letters: 'ir / ur / er', tip: '长音“厄”，舌身放平', ex: [['sir', '先生'], ['bird', '鸟']] },
  { ipa: '/ə/', cat: '单元音', file: 'audio/SOUND 7.mp3', letters: 'a / e / o (弱读)', tip: '轻短弱读“厄”', ex: [['the', '这个'], ['about', '关于']] },
  { ipa: '/ʌ/', cat: '单元音', file: 'audio/SOUND 9.mp3', letters: 'u / o', tip: '短促有力“阿”', ex: [['fun', '乐趣'], ['cup', '杯子']] },
  { ipa: '/uː/', cat: '单元音', file: 'audio/SOUND 6.mp3', letters: 'oo / u / ue', tip: '长音“乌”，双唇圆小突出', ex: [['moon', '月亮'], ['blue', '蓝']] },
  { ipa: '/ʊ/', cat: '单元音', file: 'audio/SOUND 11.mp3', letters: 'oo / u (短音)', tip: '短促放松的“乌”', ex: [['shook', '摇动'], ['book', '书']] },
  { ipa: '/ɔː/', cat: '单元音', file: 'audio/SOUND 12.mp3', letters: 'or / oor / aw / al', tip: '长音“奥”，双唇收圆', ex: [['shore', '海岸'], ['door', '门']] },
  { ipa: '/ɒ/', cat: '单元音', file: 'audio/SOUND 13a.mp3', letters: 'o', tip: '短促开口圆唇“奥”', ex: [['lock', '锁'], ['hot', '热']] },
  { ipa: '/ɑː/', cat: '单元音', file: 'audio/SOUND 10.mp3', letters: 'ar / a', tip: '长音大口“啊”', ex: [['card', '卡片'], ['car', '车']] },

  // 双元音 8
  { ipa: '/eɪ/', cat: '双元音', file: 'audio/SOUND 15.mp3', letters: 'a_e / ai / ay', tip: '由 /e/ 滑向 /ɪ/，像字母 A', ex: [['same', '相同的'], ['name', '名字']] },
  { ipa: '/aɪ/', cat: '双元音', file: 'audio/SOUND 18.mp3', letters: 'i_e / y / igh', tip: '由 /a/ 滑向 /ɪ/，像字母 I', ex: [['hide', '隐藏'], ['time', '时间']] },
  { ipa: '/ɔɪ/', cat: '双元音', file: 'audio/SOUND 19.mp3', letters: 'oi / oy', tip: '由 /ɔ/ 滑向 /ɪ/“奥衣”', ex: [['choice', '选择'], ['boy', '男孩']] },
  { ipa: '/əʊ/', cat: '双元音', file: 'audio/SOUND 17.mp3', letters: 'o / o_e / oa / ow', tip: '由 /ə/ 滑向 /ʊ/，像字母 O', ex: [['go', '去'], ['home', '家']] },
  { ipa: '/aʊ/', cat: '双元音', file: 'audio/SOUND 16.mp3', letters: 'ou / ow', tip: '由 /a/ 滑向 /ʊ/“奥乌”', ex: [['loud', '大声的'], ['now', '现在']] },
  { ipa: '/ɪə/', cat: '双元音', file: 'audio/SOUND 14.mp3', letters: 'ear / eer / ere', tip: '由 /ɪ/ 滑向 /ə/“衣厄”', ex: [['dear', '亲爱的'], ['ear', '耳朵']] },
  { ipa: '/eə/', cat: '双元音', file: 'audio/SOUND 4.mp3', letters: 'air / ear / are', tip: '由 /e/ 滑向 /ə/“挨厄”', ex: [['hair', '头发'], ['bear', '熊']] },
  { ipa: '/ʊə/', cat: '双元音', file: 'audio/SOUND 20.mp3', letters: 'ur / our / ure', tip: '由 /ʊ/ 滑向 /ə/“乌厄”', ex: [['curious', '好奇的'], ['tour', '旅行']] },

  // 爆破音 6
  { ipa: '/p/', cat: '爆破音', file: 'audio/SOUND 30.mp3', letters: 'p / pp', tip: '清辅音，双唇爆破送气', ex: [['pick', '挑选'], ['pen', '笔']] },
  { ipa: '/b/', cat: '爆破音', file: 'audio/SOUND 31.mp3', letters: 'b / bb', tip: '浊辅音，双唇爆破声带振动', ex: [['bed', '床'], ['bag', '包']] },
  { ipa: '/t/', cat: '爆破音', file: 'audio/SOUND 32.mp3', letters: 't / tt', tip: '清辅音，舌尖抵上齿龈爆破', ex: [['team', '团队'], ['tea', '茶']] },
  { ipa: '/d/', cat: '爆破音', file: 'audio/SOUND 33.mp3', letters: 'd / dd', tip: '浊辅音，声带振动', ex: [['dine', '用餐'], ['desk', '书桌']] },
  { ipa: '/k/', cat: '爆破音', file: 'audio/SOUND 34.mp3', letters: 'c / k / ck', tip: '清辅音，舌后部抵软腭爆破', ex: [['code', '代码'], ['key', '钥匙']] },
  { ipa: '/ɡ/', cat: '爆破音', file: 'audio/SOUND 35.mp3', letters: 'g / gg', tip: '浊辅音，舌后部爆破振声带', ex: [['get', '得到'], ['go', '去']] },

  // 摩擦音 10
  { ipa: '/f/', cat: '摩擦音', file: 'audio/SOUND 21.mp3', letters: 'f / ph / ff', tip: '清辅音，上齿轻咬下唇吹气', ex: [['first', '第一'], ['fish', '鱼']] },
  { ipa: '/v/', cat: '摩擦音', file: 'audio/SOUND 22.mp3', letters: 'v', tip: '浊辅音，上齿轻咬下唇振动', ex: [['van', '厢式货车'], ['very', '非常']] },
  { ipa: '/θ/', cat: '摩擦音', file: 'audio/SOUND 23.mp3', letters: 'th (清)', tip: '清辅音，舌尖放上下齿间吹气', ex: [['thick', '厚的'], ['think', '想']] },
  { ipa: '/ð/', cat: '摩擦音', file: 'audio/SOUND 24.mp3', letters: 'th (浊)', tip: '浊辅音，舌尖放齿间振声带', ex: [['these', '这些'], ['this', '这']] },
  { ipa: '/s/', cat: '摩擦音', file: 'audio/SOUND 25.mp3', letters: 's / ss / c', tip: '清辅音，像蛇吐信轻吹气', ex: [['saw', '看见'], ['sun', '太阳']] },
  { ipa: '/z/', cat: '摩擦音', file: 'audio/SOUND 26.mp3', letters: 'z / s', tip: '浊辅音，像蜜蜂嗡嗡振动', ex: [['zen', '禅'], ['zoo', '动物园']] },
  { ipa: '/ʃ/', cat: '摩擦音', file: 'audio/SOUND 27.mp3', letters: 'sh / ti / ci', tip: '清辅音，双唇微凸“嘘”声', ex: [['she', '她'], ['fish', '鱼']] },
  { ipa: '/ʒ/', cat: '摩擦音', file: 'audio/SOUND 28.mp3', letters: 's / si (词中)', tip: '浊辅音，“日”声带振动', ex: [['casual', '随意的'], ['vision', '视力']] },
  { ipa: '/h/', cat: '摩擦音', file: 'audio/SOUND 29.mp3', letters: 'h / wh', tip: '清辅音，喉咙哈气', ex: [['hard', '困难的'], ['hat', '帽子']] },
  { ipa: '/r/', cat: '摩擦音', file: 'audio/SOUND 39.mp3', letters: 'r / wr / rr', tip: '浊辅音，舌尖微卷不碰上颚', ex: [['rug', '小地毯'], ['red', '红']] },

  // 破擦音 6
  { ipa: '/tʃ/', cat: '破擦音', file: 'audio/SOUND 36.mp3', letters: 'ch / tch', tip: '清辅音，短促“吃”', ex: [['choose', '选择'], ['chair', '椅子']] },
  { ipa: '/dʒ/', cat: '破擦音', file: 'audio/SOUND 37.mp3', letters: 'j / g / dge', tip: '浊辅音，声带振动“知”', ex: [['jet', '喷气机'], ['job', '工作']] },
  { ipa: '/tr/', cat: '破擦音', file: null, letters: 'tr', tip: '清辅音，“戳”', ex: [['tree', '树'], ['train', '火车']] },
  { ipa: '/dr/', cat: '破擦音', file: null, letters: 'dr', tip: '浊辅音，“捉”', ex: [['dream', '梦'], ['drink', '喝']] },
  { ipa: '/ts/', cat: '破擦音', file: null, letters: 'ts / tes', tip: '清辅音，“次”', ex: [['cats', '猫们'], ['hats', '帽子们']] },
  { ipa: '/dz/', cat: '破擦音', file: null, letters: 'ds / des', tip: '浊辅音，“资”', ex: [['beds', '床们'], ['hands', '手们']] },

  // 鼻音、舌边音与半元音 6
  { ipa: '/m/', cat: '鼻音与半元音', file: 'audio/SOUND 42.mp3', letters: 'm / mm', tip: '双唇紧闭从鼻腔出声', ex: [['mode', '模式'], ['map', '地图']] },
  { ipa: '/n/', cat: '鼻音与半元音', file: 'audio/SOUND 43.mp3', letters: 'n / kn / nn', tip: '舌尖抵上齿龈从鼻腔出声', ex: [['neck', '脖子'], ['no', '不']] },
  { ipa: '/ŋ/', cat: '鼻音与半元音', file: 'audio/SOUND 44.mp3', letters: 'ng / n', tip: '舌后部抵软腭，后鼻音', ex: [['song', '歌曲'], ['sing', '唱']] },
  { ipa: '/l/', cat: '鼻音与半元音', file: 'audio/SOUND 41.mp3', letters: 'l / ll', tip: '舌尖抵上齿龈，气流从两侧出', ex: [['look', '看'], ['like', '喜欢']] },
  { ipa: '/w/', cat: '鼻音与半元音', file: 'audio/SOUND 38.mp3', letters: 'w / wh', tip: '双唇收圆快速滑向后元音', ex: [['watch', '手表'], ['we', '我们']] },
  { ipa: '/j/', cat: '鼻音与半元音', file: 'audio/SOUND 40.mp3', letters: 'y', tip: '舌面抬高滑向元音，类似“耶”', ex: [['yet', '还'], ['yes', '是']] }
];
/* 内联真实照片 base64（Wikimedia Commons 可公开引用素材） */
const IMG={
"media/713688555.jpeg": "media/2870962012.jpeg",
"赵魁然·杜健.jpg": "media/601779775.jpeg",
"吴斌.jpg": "media/3881616542.jpeg",
"杜健.jpg": "media/624440158.jpeg",
"乔九.jpg": "media/452327167.jpeg","孙少林.jpg": "media/3053060022.jpeg","侯耀文.jpg": "media/515100195.jpeg","石富宽.jpg": "media/2896054544.jpeg","焦德海.jpg": "media/4115529964.jpeg","李德钖.jpg": "media/3075072182.jpeg","马三立.jpg": "media/14738308.jpeg","张寿臣.jpg": "media/4225041242.jpeg","常连安.jpg": "media/3826300294.jpeg","王长友.jpg": "media/1253523248.jpeg","罗荣寿.jpg": "media/3575453560.jpeg","刘宝瑞.jpg": "media/1671396871.jpeg","常宝堃.jpg": "media/1802209339.jpeg","苏文茂.jpg": "media/1964314692.jpeg","常宝华.jpg": "media/2056804022.jpeg","白全福.jpg": "media/2458812930.jpeg","高英培.jpg": "media/3049321700.jpeg","范振钰.jpg": "media/499800589.jpeg","李文华.jpg": "media/2395392574.jpeg","唐杰忠.jpg": "media/1104849712.jpeg","师胜杰.jpg": "media/3619652259.jpeg","李伯祥.jpg": "media/3605785254.jpeg","魏文亮.jpg": "media/3732791626.jpeg","杨少华.jpg": "media/3779861343.jpeg","佟守本.jpg": "media/725955318.jpeg","刘俊杰.jpg": "media/911477522.jpeg","赵伟洲.jpg": "media/2620346316.jpeg","赵世忠.jpg": "media/2080093625.jpeg","孙少林.jpg": "media/3053060022.jpeg","李金斗.jpg": "media/520013250.jpeg","于谦.jpg": "media/191883706.jpeg","高峰.jpg": "media/620680030.jpeg","赵炎.jpg": "media/192663941.jpeg","苗阜.jpg": "media/134183339.jpeg","杨议.jpg": "media/1628140677.jpeg","王声.jpg": "media/4019655256.jpeg","岳云鹏.jpg": "media/4043789512.jpeg","孙越.jpg": "media/1620296555.jpeg","阎鹤祥.jpg": "media/2736449824.jpeg","孟鹤堂.jpg": "media/3772321258.jpeg","张云雷.jpg": "media/3656144909.jpeg","高晓攀.jpg": "media/2792039524.jpeg","Dashan at the 2017 Melbourne International Comedy Festival.jpg": "media/2535507251.jpeg", "Feng Gong in December 2019.jpg": "media/3950777839.jpeg", "Feng Yi-Kang 20200118.jpg": "media/3031748221.jpeg", "Guo Degang 2023.jpg": "media/3794330111.jpeg", "Guoqilin-niutianci.jpg": "media/4189608349.jpeg", "Guoqiru.jpg": "media/3028750940.jpeg", "Hou Baolin.jpg": "media/1022492828.jpeg", "Jiang Kun at Meiji University 20111127b.jpg": "media/1720159030.jpeg", "Jim Liu 20150606.jpg": "media/619803493.jpeg", "Kitten Huang 2022 GBA.jpg": "media/1590750728.jpeg", "Lang Tzu-yun in 2023.png": "media/2015025123.jpeg", "Ma Ji 1950s (cropped).jpg": "media/3721403313.jpeg", "Wu Zhaonan.jpg": "media/1090129607.jpeg", "Zhao Peiru.jpg": "media/3350343728.jpeg", "Zhu Shaowen.jpg": "media/1401538387.jpeg", "相声表演艺术家马志明.png": "media/3383847847.jpeg",
"赵臣.jpg": "media/2245882629.jpeg",
"rw_wx.png": "media/1415105719.png",
"rw_ali.png": "media/1955002224.jpeg",
"煎饼果子.jpg": "media/4018488865.jpeg",
"赵旭.jpg": "media/1043174338.jpeg",
"羽修.jpg": "media/518570136.jpeg",
"李九春.jpg": "media/616281022.jpeg",
"赵明轩.jpg": "media/3625524053.jpeg",
"崔曙光.jpg": "media/349164342.jpeg",
"李寅飞.jpg": "media/2409778852.jpeg",
"康健翊.jpg": "media/1209806204.jpeg",
"崔津箔-2.jpg": "media/436752766.jpeg",
"机智的鸡翅.jpg": "media/450844525.jpeg",
"马驰·康云飞.jpg": "media/1012826793.jpeg",
"康云飞.jpg": "media/3764127409.jpeg",
"王雨珩.jpg": "media/2808645440.jpeg",
"杨晓彤.jpg": "media/1858249588.jpeg",
"李春熠.jpg": "media/1717586509.jpeg",
"传奇也如风.jpg": "media/3649997930.jpeg",
"朱绍文天桥.jpg": "media/2744326433.jpeg",
"常贵田.jpg": "media/781251953.jpeg",
"陈涌泉.jpg": "media/3052923402.jpeg",
"孙薪蕊.jpg": "media/574319229.jpeg",
"封飞宇.jpg": "media/3614848771.jpeg",
"皮克斯.jpg": "media/2725035631.jpeg",
"郭永佳.jpg": "media/4007960071.jpeg",
};

/* 图集：同一人物多张照片，键=封面文件名，值=全部照片（首位为默认封面） */
const ALBUM={
"崔津箔.jpg": ["崔津箔.jpg","崔津箔-2.jpg"],
};

/* v12.1 水穴 SX 群口：11 段整张同台剧照（用户提供 Excel 内嵌剧照），数据内联便于离线单文件 */
const SX_PHOTOS={
 'sx1':['media/1681719258.jpeg'],
 'sx2':['media/3864626512.jpeg'],
 'sx3':['media/3807659202.jpeg'],
 'sx4':['media/1559746892.jpeg'],
 'sx5':['media/2874564522.jpeg'],
 'sx6':['media/3005130126.jpeg'],
 'sx7':['media/1122066596.jpeg'],
 'sx8':['media/372249398.jpeg'],
 'sx9':['media/1522823122.jpeg'],
 'sx10':['media/748362299.jpeg'],
 'sx11':['media/189087581.jpeg']
};

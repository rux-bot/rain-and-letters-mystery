/**
 * 《雨夜回信：旧书店的第十七封信》
 * 四幕 + 序幕剧情节点、热点探索、心境分支与解谜衔接
 */

/** @typedef {{
 *   id: string,
 *   act: number,
 *   actTitle: string,
 *   sceneImage: string,
 *   bgm: 'gymnopedie' | 'nocturne' | 'rain_only',
 *   rainLevel: number,
 *   sfx?: string,
 *   speaker?: string,
 *   paragraphs: string[],
 *   unlockClues?: string[],
 *   hotspots?: Array<{
 *     id: string,
 *     label: string,
 *     clueId: string,
 *     reaction: string
 *   }>,
 *   requireAllHotspots?: boolean,
 *   choices?: Array<{
 *     id: string,
 *     label: string,
 *     tone?: 'warm' | 'reflective' | 'choice',
 *     nextNodeId: string,
 *     endingId?: 'ending_return' | 'ending_journey',
 *     setFlags?: Record<string, any>
 *   }>,
 *   puzzleId?: string,
 *   nextNodeId?: string
 * }} StoryNode */

export const INITIAL_NODE_ID = 'prologue_arrival';

/** @type {Record<string, StoryNode>} */
export const STORY_NODES = {
  prologue_arrival: {
    id: 'prologue_arrival',
    act: 0,
    actTitle: '序幕 · 雨落旧巷',
    sceneImage: './assets/images/scene_rain_window.jpg',
    bgm: 'rain_only',
    rainLevel: 0.85,
    sfx: 'doorbell',
    speaker: '旁白',
    paragraphs: [
      '秋末的夜雨细密而执拗，顺着老巷青瓦屋檐一串一串地敲在玻璃橱窗上。你收起湿透的雨伞，站定在“拾光旧书店”斑驳的木门前——门楣上那盏磨砂小灯不知什么时候又亮了起来，把雨帘映成一片温柔的琥珀色。',
      '三个小时前，邻家学妹沈念把一把缠着红木牌的黄铜钥匙送到你画室，附了一张短短的便签：“林栀姐，周叔前阵子转去海滨疗养院静养了，店面暂时托我照看着。他走前说，店里书桌上留了一只雪松木盒，只有你的钥匙能开。”',
      '整整三年了。从 2023 年十月那个被雨水洇湿的傍晚算起，你以为自己早已把这座江南旧巷和那个沉默寡言的老人一起留在过去。可当指尖触到那枚带着微凉铜锈的钥匙时，十岁起在这里阁楼听雨画画的记忆，还是毫无防备地涌上了喉头。',
      '黄铜钥匙顺滑地拧开旧门锁，门顶悬着的风铃轻轻晃动，发出一声清脆却有些沙哑的“叮铃”。屋里弥漫着熟悉的旧纸张、茶末与淡雪松木的气味。'
    ],
    unlockClues: ['c1_brass_key'],
    choices: [
      {
        id: 'choice_hesitate',
        label: '站在玄关停了一瞬——“三年没联系了，我还该揭开这些旧事吗？”',
        tone: 'reflective',
        nextNodeId: 'act1_study_desk',
        setFlags: { entryMood: 'hesitant' }
      },
      {
        id: 'choice_nostalgic',
        label: '轻轻关上门隔开雨声——“至少看看他最后究竟想留给我什么。”',
        tone: 'warm',
        nextNodeId: 'act1_study_desk',
        setFlags: { entryMood: 'nostalgic' }
      }
    ]
  },

  act1_study_desk: {
    id: 'act1_study_desk',
    act: 1,
    actTitle: '第一幕 · 停摆的时间',
    sceneImage: './assets/images/scene_cozy_coffee.jpg',
    bgm: 'gymnopedie',
    rainLevel: 0.55,
    sfx: 'clock',
    speaker: '林栀',
    paragraphs: [
      '书店里比想象中整洁得多。沈念显然常来打扫，靠窗那张胡桃木茶桌上甚至还温着一壶刚沏好的乌龙茶，热气顺着瓷杯边缘袅袅升起，替你驱散了裤脚沾上的寒意。',
      '可当你抬头环顾四周，心脏还是微微一沉——往日排得密密麻麻的二楼木楼梯口空了一大片，连周叔最宝贝的那几架画册书柜也稀疏了不少；而真正让整个屋子显出几分陌生的，是一种近乎凝固的安静。',
      '以前无论雨夜多深，书店里总会有老挂钟规律而厚实的“滴答”声。此刻，墙上那座挂钟静静悬在暖灯影里，一动不动。而在台灯下方的玻璃垫下，压着半张你再熟悉不过、却曾让你在北方美院宿舍里整夜失眠的信纸。',
      '三年前的怨怼与不解又一次隐隐浮现：当年他说“书屋整理，各自安好”，甚至没来火车站送你最后一程。这间屋子里，究竟还藏着多少你从未看清的细节？'
    ],
    hotspots: [
      {
        id: 'hs_clock',
        label: '走近墙角，查看停摆的老挂钟',
        clueId: 'c2_stopped_clock',
        reaction: '你踮起脚尖打开挂钟的玻璃门，却意外地发现发条依然紧绷——钟表根本没坏，是有人特意用一截折纸卡住了摆锤，让指针永远停在了 17:40。那是三年前你离开这座城市时，列车发车的整点。'
      },
      {
        id: 'hs_draft_letter',
        label: '掀起玻璃垫，检视那封旧信草稿',
        clueId: 'c3_draft_letter',
        reaction: '你把那半张发皱的信纸举向暖黄的台灯光下。正面仍是那句冰冷客套的“书屋整理，各自安好”，可纸背被灯影照透后，竟隐约显出一行被涂改划去的压痕——“医院”、“千万别告诉小栀”。你的指尖骤然收紧。'
      }
    ],
    requireAllHotspots: true,
    nextNodeId: 'act2_bookshelf'
  },

  act2_bookshelf: {
    id: 'act2_bookshelf',
    act: 2,
    actTitle: '第二幕 · 书架深处的碎影',
    sceneImage: './assets/images/scene_bookshop.jpg',
    bgm: 'gymnopedie',
    rainLevel: 0.45,
    sfx: 'page_turn',
    speaker: '林栀',
    paragraphs: [
      '“医院……千万别告诉小栀。”台灯下的那几道笔痕像一根细针，轻轻挑破了三年来你用来保护自己的外壳。你起身走进里间高大的胡桃木书架区——那里曾是你十岁之后整整七年的避风港。',
      '当年父母远行，把年幼的你托付给远亲周叔。你总觉得他沉默得像一尊旧书架，很少夸奖你的画，只是默默把阁楼最好的朝南窗台腾出来给你架画板，夜里你画累了，楼梯口永远放着一碗温好的银耳羹。',
      '书架最底层还整齐码着你中学时的水彩本，旁边紧挨着旧书店 2023 年的硬皮账册。雨声在窗外渐渐绵软下来，你蹲下身，一页一页翻开那些被刻意收拢进角落的往事碎片。'
    ],
    hotspots: [
      {
        id: 'hs_pressed_flower',
        label: '翻开十岁那年的旧水彩画册',
        clueId: 'c4_pressed_flower',
        reaction: '画册第六页滑出一枚用硫酸纸仔细封好的百日草书签。花瓣虽然变成了温暖的枯褐色，却平整得没有一丝折痕——背面周叔用毛笔写着：“等小栀办第一场个人画展那天，夹在签到册里用。”原来他一直记得你的梦想。'
      },
      {
        id: 'hs_clinic_receipt',
        label: '抽查账册夹层里的牛皮纸袋',
        clueId: 'c5_clinic_receipt',
        reaction: '牛皮纸袋里滑出一张对折得四四方方的医院单据。就诊时间刺目地印着：2023-10-14 16:55，市立第一医院眼科急诊——“突发视网膜玻璃体积血，需立即静养手术”。你的呼吸一下子停住了：那一天，正是你坐列车离开的日子。'
      },
      {
        id: 'hs_train_ticket',
        label: '捡起急诊单背后附着的蓝色票根',
        clueId: 'c6_train_ticket',
        reaction: '那是一张 2023 年 10 月 14 日 17:40 发车的短途送站车票报销凭证，右下角盖着蓝色的“未检票退票”戳记，纸角还沾着干透的泥印。他明明在 17:15 带着票溜出了医院想去月台送你，却没能赶进检票口……'
      },
      {
        id: 'hs_remittance_slip',
        label: '核对 2023 年十月的店铺收支账页',
        clueId: 'c7_remittance_slip',
        reaction: '账页里用枚生锈的回形针别着两张单据：一张是《旧书店二楼藏书转让收据》，另一张是匿名电汇回执。两张纸的金额竟然分毫不差——都是 ¥18,600，收款人栏写着“北方美院新生 林栀”。原来他盘掉珍藏的书，是为了凑足你进画室的学费，却连一分钱手术费也没留给自己。'
      }
    ],
    requireAllHotspots: true,
    puzzleId: 'timeline_act2',
    nextNodeId: 'act3_woodbox'
  },

  act3_woodbox: {
    id: 'act3_woodbox',
    act: 3,
    actTitle: '第三幕 · 雪松木盒与第十七封信',
    sceneImage: './assets/images/scene_cosy_night.jpg',
    bgm: 'gymnopedie',
    rainLevel: 0.35,
    sfx: 'page_turn',
    speaker: '林栀',
    paragraphs: [
      '把最后一张账单抚平放回桌面时，窗外的雨仿佛也变得有些哽咽。你捧起书桌正中那只沈念提到的雪松木盒，坐到音乐角温暖的台灯下。',
      '老黄铜钥匙拧开了外侧的搭扣，可盒盖掀开一条缝后，里面竟还隔着一层厚实的紫铜密码锁——锁面上用极细的刻刀雕着五个字：“出发的时刻”。',
      '你的指腹停在冰凉的密码拨轮上，心里却前所未有地安静下来。三年的隔阂并不是因为有人转身离开，而是两个笨拙的人都在各自最狼狈的时刻选择了沉默。在开启这只盒子之前，你想先把零散在书店各处的证据，在心里彻底对齐。'
    ],
    puzzleId: 'deduction_act3',
    nextNodeId: 'act3_lock'
  },

  act3_lock: {
    id: 'act3_lock',
    act: 3,
    actTitle: '第三幕 · 雪松木盒与第十七封信',
    sceneImage: './assets/images/scene_cosy_night.jpg',
    bgm: 'gymnopedie',
    rainLevel: 0.25,
    sfx: 'clock',
    speaker: '林栀',
    paragraphs: [
      '真相在脑海里落定的那一刻，眼眶终于控制不住地温热起来。那些被你误解成冷漠的句子、空荡的月台、突然转让的二楼藏书，此刻全都拼合成同一份不声不响的守望。',
      '他没来月台，是因为在赶来送你的路上倒在了巷口；他写“各自安好”，是因为怕你知道他视网膜出血、怕拖累你刚刚展开的画笔。回到空无一人的书店后，他没有留下一句埋怨，只是把挂钟拨停在了你列车启程的那一分钟。',
      '你擦掉落在木盒盖上的眼泪，双手托起内层的四位铜锁。锁面上那句“出发的时刻”，已经再清楚不过了。'
    ],
    puzzleId: 'diary_lock',
    nextNodeId: 'act4_seventeenth_letter'
  },

  act4_seventeenth_letter: {
    id: 'act4_seventeenth_letter',
    act: 4,
    actTitle: '第四幕 · 寄往那场雨的回信',
    sceneImage: './assets/images/scene_dawn_cleared.jpg',
    bgm: 'nocturne',
    rainLevel: 0.15,
    sfx: 'chime',
    speaker: '周砚（信件）',
    paragraphs: [
      '铜锁“咔哒”一声轻响落进掌心。暗格掀开后，映入眼帘的是一排整整齐齐竖放着的牛皮纸信封——从“01”到“16”，整整十六封。每一封都工工整整写着你的收件地址、贴好邮票，却永远停在了寄出之前。',
      '“01 · 2023 年冬，听说北方下第一场雪了，画室暖气足不足？”“08 · 2024 年中秋，桂花酿刚封坛，等你哪天想回来再开。”“14 · 2025 年夏，听说你在青年插画展拿了奖，我托人买了那本画集，虽然右眼看不清细节，但摸得到你画里的风很亮。”',
      '压在十六封未寄信最底层的，是一本硬壳日记的末页，以及一封没有编号的第十七封信。由于视力急剧衰退，后半段字迹写得极大、行距宽而歪斜，像是在昏暗灯影里一笔一画摸索出来的：',
      '“小栀：医生说去海边静养或许还能保住一点微光，所以我还是答应沈念，暂时把店门交给她照看。这些年我总在想，当年若没有倒在半路、若能把这些信真正寄出去，是不是你就不会一个人淋那么久的雨。”',
      '“可转念又觉得，年轻的孩子本就该往远处飞，不该被一把老骨头和一间漏雨的书店拴住脚。我不怕你忘掉这里，只盼着你越走越亮。记住——只要你走出了那场雨，这间书店永远为你留一盏灯。——周叔”',
      '抬起头时，不知什么时候雨已经停了。天边透出一抹清澈的晨青色，湿漉漉的瓦片被微光洗得发亮。台灯旁还放着半盒备好的信纸和一支灌满墨的钢笔——这一次，你想给那场持续了三年的雨，亲手写下一封回信。'
    ],
    puzzleId: 'reply_ritual',
    nextNodeId: 'act4_final_choice'
  },

  act4_final_choice: {
    id: 'act4_final_choice',
    act: 4,
    actTitle: '第四幕 · 晨光中的归途与远行',
    sceneImage: './assets/images/scene_dawn_cleared.jpg',
    bgm: 'nocturne',
    rainLevel: 0.05,
    sfx: 'chime',
    speaker: '林栀',
    paragraphs: [
      '火漆印章落下，你的回信稳稳合进了那十六封未曾寄出的思念之间。屋子里的老挂钟虽然还停在 17:40，可你伸手取下那截卡住摆锤的雪松木纸，轻轻拨动了一下——“滴答、滴答”，沉睡了三年的时间重新开始流淌。',
      '你把那枚夹了十多年的百日草书签贴身收好，推开木窗，雨后微凉却清冽的空气一下子灌满整个画室。工作室的新展邀约还在邮箱里等着确认，而海滨疗养院也不过三小时的车程。',
      '站在被晨光镀上金边的旧书桌前，心中所有委屈与愧疚都已悄然融化。接下来，你决定这样开启属于你们的新一页——'
    ],
    choices: [
      {
        id: 'choice_ending_return',
        label: '留在这里，重新点亮旧书店',
        tone: 'warm',
        nextNodeId: 'ending_return',
        endingId: 'ending_return',
        setFlags: { chosenEnding: 'ending_return' }
      },
      {
        id: 'choice_ending_journey',
        label: '带着这束光赴约远行',
        tone: 'choice',
        nextNodeId: 'ending_journey',
        endingId: 'ending_journey',
        setFlags: { chosenEnding: 'ending_journey' }
      }
    ]
  }
};
